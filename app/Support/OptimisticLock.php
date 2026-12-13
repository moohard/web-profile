<?php

declare(strict_types=1);

namespace App\Support;

use App\Exceptions\StaleRecordException;
use Illuminate\Database\Eloquent\Model;

/**
 * Optimistic locking berbasis kolom integer `lock_version` (bukan
 * timestamp agar tak bergantung pada resolusi detik database).
 */
class OptimisticLock
{
    /**
     * Pastikan token form cocok dengan versi kini. Panggil dalam transaksi
     * setelah lockForUpdate.
     *
     * @throws StaleRecordException
     */
    public static function assertFresh(Model $model, mixed $token): void
    {
        $current = (int) $model->getAttribute('lock_version');

        if (! is_int($token) && ! (is_string($token) && ctype_digit($token))) {
            throw new StaleRecordException(self::unknownTokenMessage());
        }

        if ((int) $token !== $current) {
            throw new StaleRecordException(self::message());
        }
    }

    public static function message(): string
    {
        return 'Data ini baru saja diubah orang lain. Muat ulang halaman dan ulangi perubahan Anda.';
    }

    /**
     * Pesan untuk token yang tak diketahui (hilang/null) — bukan karena orang
     * lain mengubah data. Sumbernya: tab dibuka sebelum locking ada (klien lama
     * tanpa tombol rebase) atau draft dipulihkan dari cadangan tanpa token.
     * Pesan ini datang dari server, jadi satu-satunya cara menyampaikan
     * instruksi ke tab lama: salin pekerjaan dulu, jangan langsung muat ulang.
     */
    public static function unknownTokenMessage(): string
    {
        return 'Perubahan belum bisa disimpan karena versi data form ini tidak diketahui. Salin dulu pekerjaan yang belum tersimpan sebelum meninggalkan atau memuat ulang halaman ini.';
    }
}
