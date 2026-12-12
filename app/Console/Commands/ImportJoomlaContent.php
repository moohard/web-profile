<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\PageMode;
use App\Enums\PostStatus;
use App\Models\Category;
use App\Models\CategoryTranslation;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\User;
use App\Support\PublicLayoutProps;
use Carbon\Carbon;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

#[Signature('import:joomla {--file=docs/papenaja_web.sql : Path ke file SQL dump Joomla} {--dry-run : Uji coba impor tanpa menyimpan ke database} {--fresh : Hapus konten hasil import sebelumnya} {--limit= : Batasi jumlah konten artikel yang diimpor}')]
#[Description('Impor dan migrasi konten bersih dari database Joomla lama (PA Penajam)')]
class ImportJoomlaContent extends Command
{
    /** @var array<int, true> Sample / default Joomla demo categories to skip */
    private const array SAMPLE_CATEGORY_IDS = [
        9 => true, 14 => true, 19 => true, 20 => true, 21 => true, 22 => true,
        23 => true, 24 => true, 25 => true, 26 => true, 27 => true, 28 => true,
        29 => true, 30 => true, 64 => true, 65 => true, 66 => true, 67 => true,
        68 => true, 69 => true, 70 => true, 72 => true, 73 => true, 75 => true,
        76 => true,
    ];

    /** @var array<string, true> Slugs of dynamic web-api.pa-penajam.go.id content to isolate and skip */
    private const array DYNAMIC_API_SLUGS = [
        'sisa-panjar-perkara' => true,
        'mou-pa-penajam' => true,
        'lra' => true,
        'panggilan-sidang-ghaib' => true,
        'pengumuman-itsbat-nikah-new' => true,
        'panggilan-ecourt-new' => true,
        'agenda-pimpinan' => true,
        'lhkpn-new' => true,
        'realisasi-anggaran-new' => true,
        'dipa-pok-new' => true,
        'aset-bmn-new' => true,
        'sakip' => true,
        'sakip-new' => true,
        'laporan-pengaduan-new' => true,
        'keuangan-perkara-new' => true,
        'prosedur-mediasi-new' => true,
        'inovasi-layanan-pengadilan-agama-penajam' => true,
        'uraian-tugas' => true,
        'survey-2' => true,
        'laporan-keuangan-2' => true,
    ];

    /** @var array<int, true> Categories that belong to static institutional Profile Pages */
    private const array PROFILE_PAGE_CATEGORY_IDS = [
        78 => true, // Tentang Pengadilan
        79 => true, // Pengantar dari ketua pengadilan
        80 => true, // Visi Misi Pengadilan
        81 => true, // Profil Pengadilan
        110 => true, // Hubungi Kami
    ];

    public function handle(): int
    {
        ini_set('memory_limit', '512M');

        $filePath = (string) $this->option('file');
        if (! file_exists($filePath)) {
            $this->error("File SQL dump tidak ditemukan di: {$filePath}");

            return self::FAILURE;
        }

        $dryRun = (bool) $this->option('dry-run');
        $fresh = (bool) $this->option('fresh');
        $limit = $this->option('limit') ? (int) $this->option('limit') : null;

        $this->info('====================================================================');
        $this->info('  MIGRASI KONTEN DATABASE JOOMLA ➔ PA PENAJAM WEB PROFILE');
        $this->info('====================================================================');
        $this->line("File Sumber  : {$filePath}");
        $this->line('Mode         : '.($dryRun ? '<fg=yellow;options=bold>DRY RUN (Simulasi - Tidak Menyimpan ke DB)</>' : '<fg=green;options=bold>EKSEKUSI PENUH (Simpan ke DB)</>'));
        if ($limit) {
            $this->line("Batas Impor  : {$limit} artikel");
        }
        $this->newLine();

        $defaultLangId = Language::defaultModel()->id;
        $adminUser = User::query()->where('email', config('admin.email'))->first()
            ?? User::query()->first();
        $adminId = $adminUser->id ?? 1;

        if ($fresh && ! $dryRun) {
            $this->warn('Menghapus data artikel dan kategori impor lama...');
            PostTranslation::query()->delete();
            Post::query()->delete();
            CategoryTranslation::query()->delete();
            Category::query()->delete();
        }

        // 1. Parse Categories
        $this->info('Memproses Kategori dari SQL dump...');
        $joomlaCategories = $this->extractCategories($filePath);
        $this->info('Ditemukan '.count($joomlaCategories).' kategori valid.');

        $categoryModelMap = [];
        if (! $dryRun) {
            DB::transaction(function () use ($joomlaCategories, $defaultLangId, &$categoryModelMap): void {
                foreach ($joomlaCategories as $catId => $catData) {
                    $slug = Str::slug(Str::limit($catData['title'], 100, '')) ?: "kategori-{$catId}";
                    // Check if category already exists by slug
                    $category = Category::query()->firstOrCreate(
                        ['slug' => $slug],
                        ['sort_order' => (int) $catId]
                    );

                    CategoryTranslation::query()->updateOrCreate(
                        [
                            'category_id' => $category->id,
                            'language_id' => $defaultLangId,
                        ],
                        [
                            'name' => Str::limit($catData['title'], 250, ''),
                        ]
                    );

                    $categoryModelMap[$catId] = $category->id;
                }
            });
        }

        // 2. Parse & Process Content
        $this->newLine();
        $this->info('Memproses Artikel dan Halaman dari SQL dump...');
        $articles = $this->extractArticles($filePath);

        $stats = [
            'total_parsed' => count($articles),
            'skipped_sample_data' => 0,
            'skipped_dynamic_api' => 0,
            'imported_pages' => 0,
            'imported_posts' => 0,
            'imported_pengumuman' => 0,
            'imported_berita' => 0,
        ];

        $postTypeBerita = ContentType::query()->where('slug', 'berita')->value('id') ?? 2;
        $postTypePengumuman = ContentType::query()->where('slug', 'pengumuman')->value('id') ?? 3;
        $postTypeAgenda = ContentType::query()->where('slug', 'agenda')->value('id') ?? 5;

        $processedCount = 0;
        $progressBar = $this->output->createProgressBar(count($articles));
        $progressBar->start();

        foreach ($articles as $art) {
            $progressBar->advance();
            $catId = (int) ($art['catid'] ?? 0);
            $rawBody = ($art['introtext'] ?? '')."\n".($art['fulltext'] ?? '');
            $title = Str::limit(trim($art['title'] ?? ''), 250, '');
            $slug = trim($art['alias'] ?? '');

            if (empty($title)) {
                continue;
            }

            // A. Filter Dynamic API Content (web-api.pa-penajam.go.id)
            $isDynamicApi = isset(self::DYNAMIC_API_SLUGS[$slug])
                || str_contains(strtolower($rawBody), 'web-api.pa-penajam.go.id')
                || str_contains(strtolower($rawBody), 'https://web-api');

            if ($isDynamicApi) {
                $stats['skipped_dynamic_api']++;

                continue;
            }

            // B. Filter Sample / Junk Categories
            if (isset(self::SAMPLE_CATEGORY_IDS[$catId])) {
                $stats['skipped_sample_data']++;

                continue;
            }

            // Clean HTML
            $cleanBody = $this->cleanHtml($rawBody);
            if (empty(strip_tags($cleanBody)) && ! str_contains($cleanBody, '<img') && ! str_contains($cleanBody, '<iframe')) {
                continue;
            }

            $createdAt = $this->parseDate($art['created'] ?? null);
            $publishedAt = $this->parseDate($art['publish_up'] ?? null) ?? $createdAt;
            $updatedAt = $this->parseDate($art['modified'] ?? null) ?? $createdAt;
            $status = ((int) ($art['state'] ?? 1)) === 1 ? PostStatus::Published : PostStatus::Draft;

            // Check if it's a Static Profile Page
            if (isset(self::PROFILE_PAGE_CATEGORY_IDS[$catId])) {
                $stats['imported_pages']++;
                if (! $dryRun) {
                    $pageSlug = Str::slug(Str::limit($slug ?: $title, 120, ''));
                    if (empty($pageSlug)) {
                        $pageSlug = 'halaman-'.$art['id'];
                    }

                    $existingTranslation = PageTranslation::query()
                        ->where('slug', $pageSlug)
                        ->where('language_id', $defaultLangId)
                        ->first();

                    if ($existingTranslation) {
                        $existingTranslation->update([
                            'title' => $title,
                            'content' => ['html' => $cleanBody],
                            'status' => 'published',
                        ]);
                    } else {
                        $page = Page::create([
                            'mode' => PageMode::Template,
                            'template_key' => 'default',
                            'hero_enabled' => true,
                            'sidebar_enabled' => true,
                        ]);

                        PageTranslation::create([
                            'page_id' => $page->id,
                            'language_id' => $defaultLangId,
                            'slug' => $pageSlug,
                            'title' => $title,
                            'content' => ['html' => $cleanBody],
                            'status' => 'published',
                        ]);
                    }
                }
            } else {
                // News / Announcement / Post
                $typeId = $postTypeBerita;
                if ($catId === 104 || $catId === 165 || str_contains(strtolower($title), 'pengumuman')) {
                    $typeId = $postTypePengumuman;
                    $stats['imported_pengumuman']++;
                } elseif ($catId === 169 || str_contains(strtolower($title), 'agenda')) {
                    $typeId = $postTypeAgenda;
                } else {
                    $stats['imported_berita']++;
                }

                $stats['imported_posts']++;
                $categoryId = $categoryModelMap[$catId] ?? null;

                if (! $dryRun) {
                    $baseSlug = Str::limit($slug ?: $title, 120, '');
                    $postSlug = Str::slug($baseSlug);
                    if (empty($postSlug)) {
                        $postSlug = 'post-'.$art['id'];
                    }

                    // Ensure unique slug
                    $originalSlug = $postSlug;
                    $counter = 1;
                    while (PostTranslation::query()->where('slug', $postSlug)->where('language_id', $defaultLangId)->exists()) {
                        $postSlug = Str::limit($originalSlug, 110, '')."-{$counter}";
                        $counter++;
                    }

                    $post = Post::create([
                        'type_id' => $typeId,
                        'category_id' => $categoryId,
                        'author_id' => $adminId,
                        'created_at' => $createdAt,
                        'updated_at' => $updatedAt,
                    ]);

                    PostTranslation::create([
                        'post_id' => $post->id,
                        'language_id' => $defaultLangId,
                        'slug' => $postSlug,
                        'title' => $title,
                        'body' => $cleanBody,
                        'status' => $status,
                        'published_at' => $publishedAt,
                        'meta_title' => $title,
                        'meta_description' => Str::limit(strip_tags($cleanBody), 150),
                        'created_at' => $createdAt,
                        'updated_at' => $updatedAt,
                    ]);
                }
            }

            $processedCount++;
            if ($limit && $processedCount >= $limit) {
                break;
            }
        }

        $progressBar->finish();
        $this->newLine(2);

        if (! $dryRun) {
            PublicLayoutProps::flushCache();
        }

        // Summary Table
        $this->info('====================================================================');
        $this->info('  RINGKASAN HASIL MIGRASI KONTEN');
        $this->info('====================================================================');
        $this->table(
            ['Metrik', 'Jumlah Konten'],
            [
                ['Total Record di Dump', $stats['total_parsed']],
                ['Dilewati: Sampah / Demo Joomla', $stats['skipped_sample_data']],
                ['Dilewati: Konten Dinamis API (web-api)', $stats['skipped_dynamic_api']],
                ['Halaman Profil Statis Terimpor (Pages)', $stats['imported_pages']],
                ['Berita Kegiatan Terimpor (Posts - Berita)', $stats['imported_berita']],
                ['Pengumuman Terimpor (Posts - Pengumuman)', $stats['imported_pengumuman']],
                ['TOTAL KONTEN BERSIH TERIMPOR', ($stats['imported_pages'] + $stats['imported_posts'])],
            ]
        );

        $this->info('Status: Migrasi Konten Berhasil diselesaikan!');

        return self::SUCCESS;
    }

    /**
     * Parse categories from SQL dump
     *
     * @return array<int, array{id: int, title: string, alias: string}>
     */
    /**
     * Parse categories from SQL dump
     *
     * @return array<int, array{id: int, title: string, alias: string}>
     */
    private function extractCategories(string $filePath): array
    {
        $categories = [];
        $rows = $this->streamTableRows($filePath, 'ydfui_categories');

        foreach ($rows as $row) {
            if (count($row) > 9 && ($row[7] ?? '') === 'com_content') {
                $catId = (int) $row[0];
                if (! isset(self::SAMPLE_CATEGORY_IDS[$catId])) {
                    $categories[$catId] = [
                        'id' => $catId,
                        'title' => (string) $row[8],
                        'alias' => (string) $row[9],
                    ];
                }
            }
        }

        return $categories;
    }

    /**
     * Parse articles from SQL dump
     *
     * Nilai bertipe nullable karena kolom dump dapat berisi NULL; lokasi pakai wajib memakai fallback.
     *
     * @return list<array{id: string, title: string|null, alias: string|null, introtext: string|null, fulltext: string|null, state: string|null, catid: string|null, created: string|null, modified: string|null, publish_up: string|null}>
     */
    private function extractArticles(string $filePath): array
    {
        $articles = [];
        $rows = $this->streamTableRows($filePath, 'ydfui_content');

        foreach ($rows as $row) {
            if (count($row) > 16) {
                $articles[] = [
                    'id' => (string) $row[0],
                    'title' => (string) $row[2],
                    'alias' => (string) $row[3],
                    'introtext' => (string) ($row[4] ?? ''),
                    'fulltext' => (string) ($row[5] ?? ''),
                    'state' => (string) ($row[6] ?? '1'),
                    'catid' => (string) ($row[7] ?? '0'),
                    'created' => (string) ($row[8] ?? ''),
                    'modified' => (string) ($row[11] ?? ''),
                    'publish_up' => (string) ($row[15] ?? ''),
                ];
            }
        }

        return $articles;
    }

    /**
     * Stream rows from MySQL INSERT INTO `table` statement
     *
     * @return list<list<?string>>
     */
    private function streamTableRows(string $filePath, string $tableName): array
    {
        $fp = fopen($filePath, 'r');
        if (! $fp) {
            return [];
        }

        $inInsert = false;
        $rows = [];
        $buffer = '';

        while (($chunk = fread($fp, 524288)) !== false && strlen($chunk) > 0) {
            $buffer .= $chunk;

            while (true) {
                if (! $inInsert) {
                    $pattern = "INSERT INTO `{$tableName}`";
                    $pos = stripos($buffer, $pattern);
                    if ($pos === false) {
                        $buffer = substr($buffer, -100);
                        break;
                    }

                    $valuesPos = stripos($buffer, 'VALUES', $pos);
                    if ($valuesPos === false) {
                        break;
                    }

                    $inInsert = true;
                    $buffer = substr($buffer, $valuesPos + 6);
                }

                $len = strlen($buffer);
                $i = 0;
                $start = -1;
                $inString = false;
                $quoteChar = '';
                $escape = false;
                $parsedAny = false;

                while ($i < $len) {
                    $c = $buffer[$i];
                    if ($escape) {
                        $escape = false;
                        $i++;

                        continue;
                    }
                    if ($c === '\\') {
                        $escape = true;
                        $i++;

                        continue;
                    }
                    if ($inString) {
                        if ($c === $quoteChar) {
                            if ($i + 1 < $len && $buffer[$i + 1] === $quoteChar) {
                                $i += 2;

                                continue;
                            }
                            $inString = false;
                        }
                        $i++;

                        continue;
                    }
                    if ($c === "'" || $c === '"') {
                        $inString = true;
                        $quoteChar = $c;
                        $i++;

                        continue;
                    }
                    if ($c === '(' && $start === -1) {
                        $start = $i;
                        $i++;

                        continue;
                    }
                    if ($c === ')' && $start !== -1) {
                        $rowStr = substr($buffer, $start + 1, $i - $start - 1);
                        $rows[] = $this->parseTupleValues($rowStr);
                        $start = -1;
                        $parsedAny = true;
                        $buffer = substr($buffer, $i + 1);
                        $len = strlen($buffer);
                        $i = 0;

                        continue;
                    }
                    if ($c === ';' && $start === -1) {
                        $inInsert = false;
                        $buffer = substr($buffer, $i + 1);
                        break;
                    }
                    $i++;
                }

                if (! $parsedAny) {
                    break;
                }
            }
        }
        fclose($fp);

        return $rows;
    }

    /**
     * Parse single row tuple values
     *
     * @return list<?string>
     */
    private function parseTupleValues(string $tuple): array
    {
        $len = strlen($tuple);
        $values = [];
        $start = 0;
        $inString = false;
        $quoteChar = '';
        $escape = false;

        for ($i = 0; $i < $len; $i++) {
            $c = $tuple[$i];
            if ($escape) {
                $escape = false;

                continue;
            }
            if ($c === '\\') {
                $escape = true;

                continue;
            }
            if ($inString) {
                if ($c === $quoteChar) {
                    if ($i + 1 < $len && $tuple[$i + 1] === $quoteChar) {
                        $i++;

                        continue;
                    }
                    $inString = false;
                }

                continue;
            }
            if ($c === "'" || $c === '"') {
                $inString = true;
                $quoteChar = $c;

                continue;
            }
            if ($c === ',') {
                $raw = trim(substr($tuple, $start, $i - $start));
                if (strtoupper($raw) === 'NULL') {
                    $values[] = null;
                } elseif (strlen($raw) >= 2 && ($raw[0] === "'" || $raw[0] === '"') && $raw[-1] === $raw[0]) {
                    $values[] = stripcslashes(substr($raw, 1, -1));
                } else {
                    $values[] = stripcslashes($raw);
                }
                $start = $i + 1;
            }
        }

        $raw = trim(substr($tuple, $start));
        if (strtoupper($raw) === 'NULL') {
            $values[] = null;
        } elseif (strlen($raw) >= 2 && ($raw[0] === "'" || $raw[0] === '"') && $raw[-1] === $raw[0]) {
            $values[] = stripcslashes(substr($raw, 1, -1));
        } else {
            $values[] = stripcslashes($raw);
        }

        return $values;
    }

    /**
     * Clean and modernize Joomla HTML
     */
    private function cleanHtml(string $rawHtml): string
    {
        if (empty($rawHtml)) {
            return '';
        }

        $text = html_entity_decode($rawHtml, ENT_QUOTES | ENT_HTML5, 'UTF-8');

        // 1. Remove Sourcerer code blocks {source}...{/source} and shortcodes
        $text = preg_replace('/\{source[\s\S]*?\{\/source\}/i', '', $text) ?? $text;
        $text = preg_replace('/\{[a-zA-Z0-9_\- ]+\}/', '', $text) ?? $text;
        $text = preg_replace('/\[[a-zA-Z0-9_\- ]+\]/', '', $text) ?? $text;

        // 2. Remove script and style tags
        $text = preg_replace('/<script[\s\S]*?<\/script>/i', '', $text) ?? $text;
        $text = preg_replace('/<style[\s\S]*?<\/style>/i', '', $text) ?? $text;

        // 3. Remove font tags
        $text = preg_replace('/<\/?font[^>]*>/i', '', $text) ?? $text;

        // 4. Strip inline style attributes
        $text = preg_replace('/\sstyle="[^"]*"/i', '', $text) ?? $text;
        $text = preg_replace("/\sstyle='[^']*'/i", '', $text) ?? $text;

        // 5. Strip layout table sizing attributes
        $text = preg_replace('/\s(width|height|border|cellpadding|cellspacing|align|valign|bgcolor)="[^"]*"/i', '', $text) ?? $text;

        // 6. Clean empty spans, repeated line breaks and empty paragraphs
        $text = preg_replace('/<span>([\s\S]*?)<\/span>/i', '$1', $text) ?? $text;
        $text = preg_replace('/<p>\s*(&nbsp;|\s)*\s*<\/p>/i', '', $text) ?? $text;

        // 7. Clean residual SQL line break artifacts
        $text = str_replace(["\r\n", "\r"], "\n", $text);
        $text = preg_replace('/(\n|^)rn\s*/', "\n", $text) ?? $text;
        $text = preg_replace('/rn(\n|$)/', "\n", $text) ?? $text;
        $text = str_replace(['>rn<', '>rn', 'rn<'], ['><', '>', '<'], $text);

        return trim($text);
    }

    /**
     * Parse date or return current time
     */
    private function parseDate(?string $dateStr): ?Carbon
    {
        if (empty($dateStr) || str_starts_with($dateStr, '0000-00-00')) {
            return null;
        }

        try {
            return Carbon::parse($dateStr);
        } catch (\Throwable) {
            return null;
        }
    }
}
