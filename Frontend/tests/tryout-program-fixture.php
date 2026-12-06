<?php

use App\Models\AccessGrant;
use App\Models\Program;
use App\Models\User;
use App\Support\DatabaseSafety;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../../Backend/vendor/autoload.php';
$app = require __DIR__.'/../../Backend/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
try {
    DatabaseSafety::assertTarget(true);
    $schema = getenv('HIRU_TEST_SCHEMA');
    if (! $app->environment('testing') || $app->configurationIsCached()
        || ! is_string($schema) || ! preg_match('/^hiru_browser_test_[a-z0-9_]+$/D', $schema)
        || DB::selectOne('SELECT current_schema() AS name')->name !== $schema) {
        throw new RuntimeException('Isolated browser schema required.');
    }
    DB::transaction(function () {
        (new Database\Seeders\ProgramSeeder)->run();
        (new Database\Seeders\ProgramOfferSeeder)->run();
        foreach (['admin', 'student', 'lms'] as $index => $role) {
            $user = new User([
                'name' => "Browser $role", 'email' => "browser.$role@example.test",
                'whatsapp' => '628199900001'.$index, 'password' => 'BrowserTesting123!', 'target_jlpt' => 'N5',
            ]);
            $user->role = $role === 'admin' ? 'admin' : 'student';
            $user->save();
            if ($role === 'lms') {
                foreach (['n5', 'ssw-food'] as $code) {
                    AccessGrant::create([
                        'user_id' => $user->id, 'program_id' => Program::where('code', $code)->sole()->id,
                        'plan_code' => 'lms', 'starts_at' => now()->subDay(), 'ends_at' => now()->addMonth(), 'status' => 'active',
                    ]);
                }
            }
        }
    });
} catch (Throwable $error) {
    fwrite(STDERR, 'Try Out browser fixture failed: '.$error->getMessage().PHP_EOL);
    exit(1);
}
