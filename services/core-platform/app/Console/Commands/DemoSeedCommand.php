<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Console\Command;

final class DemoSeedCommand extends Command
{
    protected $signature = 'nexus:demo-seed';

    protected $description = 'Seed deterministic demo user/tenants via factories';

    public function handle(DatabaseSeeder $seeder): int
    {
        $seeder->run();
        $this->info('Demo seed complete (demo@nexus.local).');

        return self::SUCCESS;
    }
}
