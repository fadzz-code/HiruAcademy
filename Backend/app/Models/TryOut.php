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
    public static function catalogRules(): array
    {
        return ['bail', 'required', 'string', 'regex:/^(jlpt|[1-9][0-9]{0,17})$/D', function ($attribute, $value, $fail) {
            if ($value !== 'jlpt' && ! Program::forTryOut()->where('family', '!=', 'jlpt')->whereKey($value)->exists()) {
                $fail('Pilih katalog Try Out JLPT atau SSW yang valid.');
            }
        }];
    }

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
        return $query->whereHas('program', fn (Builder $catalog) => $catalog->forTryOut()
            ->when($program === 'jlpt', fn (Builder $jlpt) => $jlpt->where('family', 'jlpt'))
            ->when($program !== null && $program !== 'jlpt', fn (Builder $ssw) => $ssw->whereKey($program)->where('family', '!=', 'jlpt')));
    }

    public function resolveRouteBindingQuery($query, $value, $field = null)
    {
        return parent::resolveRouteBindingQuery($query, $value, $field)->forCatalog(null);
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
