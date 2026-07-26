<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\ContactMessage;
use App\Models\Rating;
use App\Settings\SiteSettings;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Retensi data pribadi: hapus pesan kontak & penilaian yang lebih tua dari
 * N bulan (dikonfigurasi admin di Pengaturan; 0 = nonaktif), plus bersihkan
 * hash pengunjung harian yang sudah lewat (dedup hanya perlu untuk hari berjalan).
 */
class PruneRetentionData extends Command
{
    protected $signature = 'retention:prune';

    protected $description = 'Hapus data pribadi (pesan kontak, penilaian) yang melewati masa retensi';

    public function handle(SiteSettings $settings): int
    {
        $deletedContacts = 0;
        $deletedRatings = 0;

        if ($settings->retention_contact_months > 0) {
            $deletedContacts = ContactMessage::query()
                ->where('created_at', '<', now()->subMonths($settings->retention_contact_months))
                ->delete();
        }

        if ($settings->retention_rating_months > 0) {
            // rating_scores ikut terhapus via FK cascade.
            $deletedRatings = Rating::query()
                ->where('created_at', '<', now()->subMonths($settings->retention_rating_months))
                ->delete();
        }

        // Hash pengunjung hari-hari sebelumnya selalu dibuang (agregat viewsvisitors tetap).
        $deletedHashes = DB::table('visit_daily_visitors')
            ->where('date', '<', now()->toDateString())
            ->delete();

        if ($deletedContacts > 0 || $deletedRatings > 0) {
            activity('retention')
                ->event('pruned')
                ->log("Retensi data: {$deletedContacts} pesan kontak dan {$deletedRatings} penilaian dihapus otomatis");
        }

        $this->info("Retensi: {$deletedContacts} pesan kontak, {$deletedRatings} penilaian, {$deletedHashes} hash pengunjung dihapus.");

        return self::SUCCESS;
    }
}
