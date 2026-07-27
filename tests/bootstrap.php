<?php

declare(strict_types=1);

require dirname(__DIR__).'/vendor/autoload.php';

$envPath = dirname(__DIR__).'/.env';
$createdTemporaryEnv = ! is_file($envPath);

if ($createdTemporaryEnv) {
    touch($envPath);
}

register_shutdown_function(static function () use ($envPath, $createdTemporaryEnv): void {
    if ($createdTemporaryEnv && is_file($envPath) && filesize($envPath) === 0) {
        unlink($envPath);
    }
});
