<?php

declare(strict_types=1);

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Seeder bukan aksi admin — jangan penuhi audit log.
        activity()->disableLogging();

        $this->call([
            LanguageSeeder::class,
            RolePermissionSeeder::class,
            WritingStyleSeeder::class,
            ContentTypeSeeder::class,
            RatingCriteriaSeeder::class,
            AiConfigSeeder::class,
            AdminUserSeeder::class,
            DemoPostSeeder::class,
            ContactPageSeeder::class,
            TestimonialPageSeeder::class,
            HomepageContentSeeder::class,
            BannerSeeder::class,
            PublicNavigationSeeder::class,
            WidgetSeeder::class,
        ]);

        activity()->enableLogging();
    }
}
