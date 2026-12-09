<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('placement_lead_deletions', function (Blueprint $table) {
            $table->foreignId('placement_attempt_id')->primary()->constrained();
            $table->timestampTz('deleted_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('placement_lead_deletions');
    }
};
