<?php

declare(strict_types=1);

namespace App\Exceptions;

use RuntimeException;

/**
 * Dilempar saat token optimistic locking tak cocok — record diubah pihak
 * lain setelah form dibuka. Controller menangkapnya menjadi redirect back
 * dengan error agar transaksi rollback dan form menampilkan peringatan.
 */
class StaleRecordException extends RuntimeException {}
