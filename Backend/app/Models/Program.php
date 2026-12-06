<?php

namespace App\Models;

use App\Services\TryOutService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Program extends Model
{
    protected $fillable = ['code', 'slug', 'name', 'description', 'family', 'cumulative_rank', 'status', 'sort_order', 'show_on_programs', 'free_preview'];

    public function supportsTryOut(): bool
    {
        return TryOutService::format($this) === 'jlpt' || $this->family === 'ssw'
            // ponytail: Retain legacy SSW records created before program type could be selected.
            || ($this->family === 'interview' && strtolower(trim($this->name, ' ')) === 'ssw' && preg_match('/^ssw(?:-|$)/i', $this->code));
    }

    public function scopeForTryOut(Builder $query): Builder
    {
        return $query->where(fn (Builder $eligible) => $eligible->where('family', 'ssw')
            ->orWhere(fn (Builder $jlpt) => $jlpt->where('family', 'jlpt')->whereIn('code', TryOutService::JLPT_CODES))
            ->orWhere(fn (Builder $legacy) => $legacy->where('family', 'interview')
                ->whereRaw("lower(btrim(name)) = 'ssw' AND code ~* '^ssw(-|$)'")));
    }

    protected function casts(): array
    {
        return ['cumulative_rank' => 'integer', 'sort_order' => 'integer', 'show_on_programs' => 'boolean', 'free_preview' => 'boolean'];
    }
}
