<?php

namespace Tests\Feature;

use App\Models\Program;
use App\Models\TryOut;
use App\Models\TryOutCollection;
use App\Models\User;
use App\Services\TryOutService;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class TryOutProgramCatalogTest extends TestCase
{
    use DatabaseTransactions;

    public function test_only_jlpt_and_ssw_programs_can_use_try_out(): void
    {
        $this->seed(ProgramSeeder::class);
        $admin = new User(array_diff_key(User::factory()->raw(), ['status' => true]));
        $admin->role = 'admin';
        $admin->save();
        $this->actingAs($admin);
        $legacy = Program::create(['code' => 'ssw-legacy', 'slug' => 'ssw-legacy', 'name' => 'SSW', 'family' => 'interview', 'sort_order' => 99, 'status' => 'active']);
        $endpoint = '/api/admin/try-outs';

        foreach (Program::whereIn('code', ['dasar', 'interview'])->get() as $program) {
            $this->postJson($endpoint, ['program_id' => $program->id, 'title' => 'Paket ditolak'])
                ->assertUnprocessable()->assertJsonValidationErrors('program_id');
            $this->getJson("$endpoint?program={$program->id}")->assertUnprocessable()->assertJsonValidationErrors('program');
            $old = TryOut::create(['program_id' => $program->id, 'title' => 'Paket lama']);
            $this->getJson("$endpoint/{$old->id}")->assertNotFound();
            $this->assertModelExists($old);
        }

        $this->postJson($endpoint, ['program_id' => $legacy->id, 'title' => 'SSW lama', 'session_duration_minutes' => ['session_1' => 5], 'session_passing_scores' => ['session_1' => 0]])
            ->assertCreated()->assertJsonPath('data.session_format', 'flexible');
    }

    public function test_flat_jlpt_catalog_lists_and_orders_packages_across_years(): void
    {
        $this->seed(ProgramSeeder::class);
        $admin = new User(array_diff_key(User::factory()->raw(), ['status' => true]));
        $admin->forceFill(['role' => 'admin', 'account_status' => 'active'])->save();
        $student = new User(array_diff_key(User::factory()->raw(), ['status' => true]));
        $student->forceFill(['role' => 'student', 'account_status' => 'active'])->save();
        $n5 = Program::where('code', 'n5')->sole();
        $n4 = Program::where('code', 'n4')->sole();
        $early = TryOutCollection::create(['year' => 2098, 'sort_order' => 1]);
        $late = TryOutCollection::create(['year' => 2099, 'sort_order' => 2]);
        $first = TryOut::create(['title' => 'Earlier year', 'program_id' => $n5->id, 'collection_id' => $early->id, 'sort_order' => 1]);
        $second = TryOut::create(['title' => 'Later year', 'program_id' => $n4->id, 'collection_id' => $late->id, 'sort_order' => 2]);
        $base = '/api/admin/try-outs';

        $this->actingAs($admin);
        $new = $this->postJson($base, ['title' => 'No year', 'program_id' => $n5->id, 'sort_order' => 1])
            ->assertCreated()->assertJsonPath('data.collection_id', null)->json('data.id');
        $draft = $this->postJson($base, ['title' => 'Draft', 'program_id' => $n4->id])
            ->assertCreated()->assertJsonPath('data.status', 'draft')->json('data.id');
        $this->patchJson("$base/{$second->id}", ['title' => 'Later year edited', 'sort_order' => 1])
            ->assertOk()->assertJsonPath('data.collection_id', $late->id);
        $this->assertSame(2, TryOut::findOrFail($new)->sort_order);
        $this->assertSame($early->id, $first->fresh()->collection_id);

        $published = [$second->id, $new, $first->id];
        $fixtureIds = [...$published, $draft];
        $adminRows = $this->getJson("$base?program=jlpt")->assertOk()->json('data');
        $this->assertSame($fixtureIds, collect($adminRows)->pluck('id')->intersect($fixtureIds)->values()->all());

        TryOut::whereKey($published)->update(['status' => 'published']); // Catalog fixtures do not need runnable exams.
        $this->actingAs($student);
        foreach (['?program=jlpt', ''] as $query) {
            $studentRows = $this->getJson('/api/student/try-outs'.$query)->assertOk()->json('data');
            $this->assertSame($published, collect($studentRows)->pluck('id')->intersect($fixtureIds)->values()->all());
        }
    }

    public function test_shared_collection_counts_and_deletion_stay_in_program_scope(): void
    {
        $this->seed(ProgramSeeder::class);
        $admin = new User(array_diff_key(User::factory()->raw(), ['status' => true]));
        $admin->role = 'admin';
        $admin->save();
        $collection = TryOutCollection::create(['year' => 2097, 'sort_order' => 1]);
        $ssw = Program::where('code', 'ssw-food')->sole();
        $jlpt = Program::where('code', 'n5')->sole();
        $packages = app(TryOutService::class);
        $base = '/api/admin/try-out-collections';
        $scope = (string) $ssw->id;
        $this->actingAs($admin);
        $sswPackage = $packages->save([
            'title' => 'SSW', 'program_id' => $ssw->id, 'collection_id' => $collection->id,
            'session_duration_minutes' => ['session_1' => 1], 'session_passing_scores' => ['session_1' => 1],
        ]);
        $confirmation = $this->getJson("$base/{$collection->id}/deletion-summary?program=$scope")
            ->assertOk()->assertJsonPath('data.shared', false)->json('data');
        unset($confirmation['shared']);
        // Model the stored legacy assignment without modifying the global JLPT order.
        $jlptPackage = TryOut::create(['title' => 'JLPT', 'program_id' => $jlpt->id, 'collection_id' => $collection->id, 'sort_order' => 1]);

        $this->getJson("$base?program=$scope")->assertOk()->assertJsonFragment(['id' => $collection->id, 'package_count' => 1]);
        $this->getJson("/api/admin/try-outs?program=$scope&collection={$collection->id}")
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $sswPackage->id);
        $this->getJson("/api/admin/try-outs?program=jlpt&collection={$collection->id}")
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $jlptPackage->id);
        $this->deleteJson("$base/{$collection->id}", $confirmation)->assertUnprocessable()->assertJsonValidationErrors('program');
        $this->deleteJson("$base/{$collection->id}", $confirmation + ['program' => $scope])->assertUnprocessable()->assertJsonValidationErrors('collection');
        $this->assertSame(2, TryOut::where('collection_id', $collection->id)->count());
        $this->assertSame([1, 1], TryOut::where('collection_id', $collection->id)->orderBy('id')->pluck('sort_order')->all());
        $this->getJson("/api/admin/try-outs?program=$scope&search=JLPT")->assertOk()->assertJsonCount(0, 'data');

        $second = $packages->save([
            'title' => 'SSW kedua', 'program_id' => $ssw->id, 'collection_id' => $collection->id, 'sort_order' => 1,
            'session_duration_minutes' => ['session_1' => 1], 'session_passing_scores' => ['session_1' => 1],
        ]);
        $this->assertSame(1, $second->sort_order);
        $this->assertSame(2, $sswPackage->fresh()->sort_order);
        $this->assertSame(1, $jlptPackage->fresh()->sort_order);
        $packages->delete($second);
        $packages->delete($jlptPackage);
        $this->deleteJson("$base/{$collection->id}", $confirmation + ['program' => $scope])->assertOk();
        $this->assertModelMissing($sswPackage);
        $this->assertModelMissing($collection);
    }
}
