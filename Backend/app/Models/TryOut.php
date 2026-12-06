<?php

namespace App\Models;

use App\Services\TryOutService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TryOut extends Model
{
    public const CATALOG_RULES = ['required', 'string', 'regex:/^(jlpt|[1-9][0-9]{0,17})$/D'];

    protected $fillable = ['session_format', 'session_count', 'collection_id', 'access_type', 'program_id', 'title', 'status', 'total_passing_score', 'duration_minutes', 'max_score', 'sort_order', 'session_passing_scores', 'session_duration_minutes', 'break_duration_minutes'];

    protected function casts(): array
    {
        return ['session_count' => 'integer', 'collection_id' => 'integer', 'program_id' => 'integer', 'total_passing_score' => 'integer', 'duration_minutes' => 'integer', 'max_score' => 'integer', 'sort_order' => 'integer', 'session_passing_scores' => 'array', 'session_duration_minutes' => 'array', 'break_duration_minutes' => 'integer'];
    }

    protected function sessionDurationMinutes(): Attribute
    {
        return Attribute::make(get: fn ($value) => $value === null
            ? ['vocabulary_kanji' => 30, 'grammar_reading' => 60, 'audio' => 30]
            : ($this->session_format === 'flexible' ? $this->fromJson($value) : TryOutService::normalizeTiming($this->fromJson($value))));
    }

    protected function breakDurationMinutes(): Attribute
    {
        return Attribute::make(get: fn ($value) => $value === null ? 5 : (int) $value);
    }

    public function scopeForCatalog(Builder $query, ?string $program): Builder
    {
        if ($program === null) {
            return $query;
        }

        return $query->whereHas('program', fn (Builder $catalog) => $program === 'jlpt'
            ? $catalog->where('family', 'jlpt')->whereIn('code', TryOutService::JLPT_CODES)
            : $catalog->whereKey($program));
    }

    public function collection(): BelongsTo
    {
        return $this->belongsTo(TryOutCollection::class, 'collection_id');
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function questions(): HasMany
    {
        return $this->hasMany(TryOutQuestion::class);
    }
}
