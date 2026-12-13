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
            throw new StaleRecordException(self::message());
        }

        if ((int) $token !== $current) {
            throw new StaleRecordException(self::message());
        }
    }

    public static function message(): string
    {
        return 'Data ini baru saja diubah orang lain. Muat ulang halaman dan ulangi perubahan Anda.';
    }
}
