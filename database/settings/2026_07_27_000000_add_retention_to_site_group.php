<?php

declare(strict_types=1);

use Spatie\LaravelSettings\Migrations\SettingsMigration;

return new class extends SettingsMigration
{
    public function up(): void
    {
        // Retensi data pribadi (bulan). 0 = simpan selamanya (nonaktif).
        $this->migrator->add('site.retention_contact_months', 0);
        $this->migrator->add('site.retention_rating_months', 0);
    }

    public function down(): void
    {
        $this->migrator->delete('site.retention_contact_months');
        $this->migrator->delete('site.retention_rating_months');
    }
};
