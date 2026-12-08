<?php

// Run: php Backend/tests/check-category-progress.php
require __DIR__.'/../vendor/autoload.php';

use App\Models\Chapter;
use App\Models\Program;
use App\Services\ChapterAccessPolicy;
use App\Services\EntitlementService;
use App\Services\LearningProgressService;

$service = new LearningProgressService(new ChapterAccessPolicy(new EntitlementService));
$program = new Program(['family' => 'jlpt', 'code' => 'n5']);
$chapter = new Chapter;
$resources = ['video' => [1], 'module' => [2], 'flashcard' => range(3, 20), 'audio' => [21], 'reading' => [22]];
$check = static function (array $progress, int $required, int $completed, int $percentage) use ($service): void {
    $counts = $progress['activity_counts'];
    if ($counts !== ['required' => $required, 'completed' => $completed]
        || $service->completionPercent($counts['completed'], $counts['required']) !== $percentage) {
        throw new RuntimeException('Unexpected progress: '.json_encode($counts));
    }
};

foreach ([0, 17, 33, 50, 67, 83, 100] as $done => $percent) {
    $completions = array_slice($resources, 0, $done, true);
    $check($service->assemble($program, $chapter, $resources, $completions, true, true, $done === 6, true, true), 6, $done, $percent);
}

$check($service->assemble($program, $chapter, ['video' => [1]], ['video' => [1]], true, false, false, false, true), 5, 1, 20);
$check($service->assemble($program, $chapter, $resources, ['flashcard' => [3]], true, true, false, false, true), 6, 0, 0);
$check($service->assemble($program, $chapter, $resources, $resources, true, true), 5, 5, 100);
$check($service->assemble(new Program(['family' => 'interview']), $chapter, $resources, $resources, true), 2, 2, 100);
$check($service->assemble(new Program, $chapter, [], [], true), 0, 0, 0);
