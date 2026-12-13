<?php

declare(strict_types=1);

namespace App\Support;

use App\Exceptions\StaleRecordException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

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
     * Respons penolakan update: redirect back dengan error field lock_version.
     *
     * Form pra-deploy (payload tanpa field lock_version) tidak merender error
     * field itu, sehingga pesan penolakan juga dikirim sebagai toast flash —
     * satu-satunya jalur UI yang dikenali klien lama. Payload yang membawa
     * field (angka basi, atau null dari snapshot lama) berasal dari klien kini,
     * yang menampilkan error fieldnya sendiri; tanpa syarat itu klien kini
     * menerima toast dan peringatan yang sama sekaligus.
     *
     * @param  array<string, mixed>  $validated  Hasil $request->validated()
     */
    public static function rejectedUpdateRedirect(StaleRecordException $exception, array $validated): RedirectResponse
    {
        if (! array_key_exists('lock_version', $validated)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $exception->getMessage()]);
        }

        return back()->withErrors(['lock_version' => $exception->getMessage()])->withInput();
    }

    /**
     * Pesan untuk token yang tak diketahui (hilang/null) — bukan karena orang
     * lain mengubah data. Sumbernya: tab dibuka sebelum locking ada (klien lama
     * tanpa tombol rebase) atau draft dipulihkan dari cadangan tanpa token.
     *
     * Pesan ini datang dari server, jadi satu-satunya yang bisa menjangkau tab
     * pra-deploy; jalur sampainya bergantung pada versi aset Inertia:
     *  - ASSET_URL diisi → versi konstan, tab lama tak dimuat ulang. Klien lama
     *    memproses redirect back dan menampilkan toast flash (lihat
     *    rejectedUpdateRedirect); isi form lamanya tetap utuh.
     *  - ASSET_URL kosong → versi mengikuti manifest, redirect back berakhir
     *    409 → full reload. Toast ikut hilang bersama respons yang dibuang,
     *    sedangkan error sesi bertahan: yang menampilkannya adalah klien baru
     *    saat load awal (hook useLockRejection membaca errors dari props
     *    halaman). Ketikan sejak snapshot autosave terakhir (interval 30
     *    detik) hilang — karena itu prosedur deploy meminta editor menyimpan
     *    dan menutup tab editor sebelum deploy.
     */
    public static function unknownTokenMessage(): string
    {
        return 'Perubahan belum bisa disimpan karena versi data form ini tidak diketahui. Salin dulu pekerjaan yang belum tersimpan sebelum meninggalkan atau memuat ulang halaman ini.';
    }
}
