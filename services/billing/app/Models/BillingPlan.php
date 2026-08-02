<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\Billing\PlanInterval;
use App\Domain\Shared\Money;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BillingPlan extends Model
{
    /** @use HasFactory<\Database\Factories\BillingPlanFactory> */
    use HasFactory;
    use HasUlids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'code',
        'name',
        'price_minor',
        'currency',
        'interval',
        'active',
        'max_seats',
        'features',
    ];

    protected function casts(): array
    {
        return [
            'price_minor' => 'integer',
            'active' => 'boolean',
            'interval' => PlanInterval::class,
            'max_seats' => 'integer',
            'features' => 'array',
        ];
    }

    public function money(): Money
    {
        return Money::of((int) $this->price_minor, $this->currency);
    }

    /** @return HasMany<TenantSubscription, $this> */
    public function subscriptions(): HasMany
    {
        return $this->hasMany(TenantSubscription::class);
    }
}
