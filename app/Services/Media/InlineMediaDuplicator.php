<?php

declare(strict_types=1);

namespace App\Services\Media;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Spatie\MediaLibrary\HasMedia;
use Spatie\MediaLibrary\MediaCollections\Models\Media;
use Throwable;

/**
 * Membuat salinan konten independen dari berkas media yang terikat pada
 * model asal (mis. gambar inline legacy di koleksi `content`, hero
 * `hero_image`, atau featured yang juga dirujuk dari body).
 *
 * Media terikat yang dirujuk URL-nya di dokumen (body/content/hero) disalin
 * ke model klon dengan koleksi yang sama, lalu setiap kemunculan URL asal
 * ditulis ulang menunjuk berkas salinan. URL eksternal, URL pustaka media
 * bersama, dan URL yang tidak dikenal tidak diubah sama sekali: pencocokan
 * dilakukan per token URL utuh, bukan substring, sehingga URL pihak ketiga
 * yang kebetulan mengandung path yang sama tidak ikut rusak.
 *
 * Kegagalan menyalin (berkas asal hilang dari disk, dsb.) melempar
 * ValidationException sebelum salinan dianggap jadi — pemanggil menjalankan
 * ini di dalam transaksi database sehingga klon setengah jadi yang masih
 * menunjuk berkas asal tidak pernah tersimpan.
 */
class InlineMediaDuplicator
{
    /**
     * Token URL kandidat di dalam HTML/teks: URL absolut http(s), path
     * absolut, atau path relatif `storage/...` legacy. Token berhenti pada
     * spasi, tanda kutip, dan kurung siku/sudut penutup atribut/markdown.
     */
    private const URL_TOKEN_PATTERN = '~(?:https?://[^\s"\'<>()]+|/[^\s"\'<>()]+|(?<![\w/.-])storage/[^\s"\'<>()]+)~';

    /**
     * Salin media terikat model asal yang dirujuk dokumen (ditambah seluruh
     * media pada $alwaysCopyCollections, mis. featured/hero) ke model klon,
     * lalu tulis ulang URL asal di dokumen menjadi URL salinan.
     *
     * @template TKey of array-key
     *
     * @param  Model&HasMedia  $source
     * @param  Model&HasMedia  $clone
     * @param  array<TKey, ?string>  $documents  dokumen HTML/URL dengan kunci bebas pemanggil
     * @param  list<string>  $alwaysCopyCollections  koleksi yang selalu disalin walau tak dirujuk dokumen
     * @return array<TKey, ?string> dokumen dengan URL terikat yang sudah ditulis ulang
     *
     * @throws ValidationException bila berkas media terikat yang harus disalin tidak ada/gagal disalin
     */
    public function copyBoundMediaAndRewrite(
        Model $source,
        Model $clone,
        array $documents,
        array $alwaysCopyCollections = [],
    ): array {
        $boundMedia = Media::query()
            ->where('model_type', $source->getMorphClass())
            ->where('model_id', $source->getKey())
            ->get();

        if ($boundMedia->isEmpty()) {
            return $documents;
        }

        $variants = $this->urlVariants($boundMedia->all());
        $referencedIds = $this->referencedMediaIds($documents, $variants);

        $mediaToCopy = $boundMedia->filter(
            fn (Media $media): bool => isset($referencedIds[$media->id])
                || in_array($media->collection_name, $alwaysCopyCollections, true),
        );

        if ($mediaToCopy->isEmpty()) {
            return $documents;
        }

        // Validasi seluruh berkas asal SEBELUM menyalin apa pun, supaya
        // kegagalan tidak meninggalkan salinan setengah jadi.
        foreach ($mediaToCopy as $media) {
            if (! Storage::disk($media->disk)->exists($media->getPathRelativeToRoot())) {
                throw ValidationException::withMessages([
                    'duplicate' => "Berkas media \"{$media->file_name}\" tidak ditemukan di penyimpanan, "
                        .'sehingga duplikasi dibatalkan agar salinan tidak menunjuk berkas asal yang hilang.',
                ]);
            }
        }

        /** @var list<Media> $copiedMedia */
        $copiedMedia = [];
        /** @var array<int, Media> $copiesBySourceId */
        $copiesBySourceId = [];

        try {
            foreach ($mediaToCopy as $media) {
                $copy = $media->copy($clone, $media->collection_name);
                $copiedMedia[] = $copy;
                $copiesBySourceId[$media->id] = $copy;

                if (! Storage::disk($copy->disk)->exists($copy->getPathRelativeToRoot())) {
                    throw ValidationException::withMessages([
                        'duplicate' => "Berkas media \"{$media->file_name}\" gagal disalin, "
                            .'sehingga duplikasi dibatalkan.',
                    ]);
                }
            }

            $replacements = $this->replacementMap($variants, $copiesBySourceId);

            // Loop manual (bukan array_map) agar kunci integer dokumen —
            // mis. ID translation — tidak ter-reindex.
            $rewritten = [];

            foreach ($documents as $key => $document) {
                $rewritten[$key] = $document === null
                    ? null
                    : $this->rewriteDocument($document, $replacements);
            }

            return $rewritten;
        } catch (Throwable $e) {
            // Transaksi database pemanggil akan rollback baris klon/media;
            // berkas yang sudah terlanjur tersalin dibersihkan manual karena
            // filesystem tidak ikut rollback.
            foreach ($copiedMedia as $copy) {
                try {
                    $copy->delete();
                } catch (Throwable) {
                    // Abaikan: kegagalan bersih-bersih tidak boleh menutupi
                    // error asal; berkas yatim masih bisa diprune terpisah.
                }
            }

            throw $e;
        }
    }

    /**
     * Petakan setiap varian URL media terikat (URL penuh, path absolut,
     * path relatif, protocol-relative, bentuk ter-decode, dan URL konversi)
     * ke media + konversi + bentuknya, agar penulisan ulang mempertahankan
     * bentuk URL yang dipakai dokumen.
     *
     * @param  array<int, Media>  $mediaItems
     * @return array<string, array{media_id: int, conversion: string, form: string}>
     */
    private function urlVariants(array $mediaItems): array
    {
        $variants = [];

        foreach ($mediaItems as $media) {
            $conversions = array_merge(
                [''],
                array_keys(array_filter(
                    $media->generated_conversions ?? [],
                    fn (mixed $generated): bool => $generated === true,
                )),
            );

            foreach ($conversions as $conversion) {
                $fullUrl = $media->getUrl($conversion);

                if ($fullUrl === '') {
                    continue;
                }

                $path = (string) (parse_url($fullUrl, PHP_URL_PATH) ?: '');
                $host = parse_url($fullUrl, PHP_URL_HOST);

                $forms = ['full' => $fullUrl];

                if ($path !== '') {
                    $forms['path'] = $path;
                    $forms['relative'] = ltrim($path, '/');
                }

                if (is_string($host) && $host !== '' && $path !== '') {
                    $forms['protocol_relative'] = '//'.$host.$path;
                }

                foreach ($forms as $form => $variant) {
                    $descriptor = [
                        'media_id' => $media->id,
                        'conversion' => $conversion,
                        'form' => $form,
                    ];

                    // Varian pertama menang: URL penuh media lain tidak boleh
                    // tertimpa varian path media yang kebetulan sama.
                    $variants[$variant] ??= $descriptor;

                    $decoded = rawurldecode($variant);

                    if ($decoded !== $variant) {
                        $variants[$decoded] ??= $descriptor;
                    }
                }
            }
        }

        return $variants;
    }

    /**
     * ID media terikat yang benar-benar dirujuk token URL utuh di dokumen.
     *
     * @param  array<array-key, ?string>  $documents
     * @param  array<string, array{media_id: int, conversion: string, form: string}>  $variants
     * @return array<int, true>
     */
    private function referencedMediaIds(array $documents, array $variants): array
    {
        $referenced = [];

        foreach ($documents as $document) {
            if ($document === null || $document === '') {
                continue;
            }

            foreach ($this->urlTokens($document) as $token) {
                [$base] = $this->splitToken($token);
                $descriptor = $variants[$base] ?? null;

                if ($descriptor !== null) {
                    $referenced[$descriptor['media_id']] = true;
                }
            }
        }

        return $referenced;
    }

    /**
     * @param  array<string, array{media_id: int, conversion: string, form: string}>  $variants
     * @param  array<int, Media>  $copiesBySourceId
     * @return array<string, string> varian URL asal => URL salinan sebentuk
     */
    private function replacementMap(array $variants, array $copiesBySourceId): array
    {
        $replacements = [];

        foreach ($variants as $variant => $descriptor) {
            $copy = $copiesBySourceId[$descriptor['media_id']] ?? null;

            if ($copy === null) {
                continue;
            }

            $copyFullUrl = $copy->getUrl($descriptor['conversion']);
            $copyPath = (string) (parse_url($copyFullUrl, PHP_URL_PATH) ?: $copyFullUrl);
            $copyHost = parse_url($copyFullUrl, PHP_URL_HOST);

            $replacements[$variant] = match ($descriptor['form']) {
                'path' => $copyPath,
                'relative' => ltrim($copyPath, '/'),
                'protocol_relative' => is_string($copyHost) && $copyHost !== ''
                    ? '//'.$copyHost.$copyPath
                    : $copyFullUrl,
                default => $copyFullUrl,
            };
        }

        return $replacements;
    }

    /**
     * Tulis ulang hanya token URL utuh yang dikenal; suffix query/fragment
     * dan tanda baca penutup kalimat dipertahankan, token lain (eksternal/
     * tidak dikenal) dibiarkan persis seperti semula.
     *
     * @param  array<string, string>  $replacements
     */
    private function rewriteDocument(string $document, array $replacements): string
    {
        if ($replacements === []) {
            return $document;
        }

        $rewritten = preg_replace_callback(
            self::URL_TOKEN_PATTERN,
            function (array $matches) use ($replacements): string {
                $token = $matches[0];
                [$base, $suffix, $trailing] = $this->splitToken($token);
                $replacement = $replacements[$base] ?? null;

                return $replacement === null
                    ? $token
                    : $replacement.$suffix.$trailing;
            },
            $document,
        );

        return $rewritten ?? $document;
    }

    /**
     * @return list<string>
     */
    private function urlTokens(string $document): array
    {
        preg_match_all(self::URL_TOKEN_PATTERN, $document, $matches);

        return $matches[0];
    }

    /**
     * Pisahkan token menjadi URL dasar, suffix query/fragment, dan tanda
     * baca penutup (mis. koma srcset atau titik akhir kalimat).
     *
     * @return array{string, string, string}
     */
    private function splitToken(string $token): array
    {
        $trailing = '';

        while ($token !== '' && str_contains(',.;:!?)]}', substr($token, -1))) {
            $trailing = substr($token, -1).$trailing;
            $token = substr($token, 0, -1);
        }

        $suffixStart = strcspn($token, '?#');

        if ($suffixStart < strlen($token)) {
            return [
                substr($token, 0, $suffixStart),
                substr($token, $suffixStart),
                $trailing,
            ];
        }

        return [$token, '', $trailing];
    }
}
