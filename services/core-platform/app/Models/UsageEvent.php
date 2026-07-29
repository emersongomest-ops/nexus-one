<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Token/meter usage bound to request_id (RN-BILL-002). */
class UsageEvent extends Model
{
    use BelongsToTenant;
    use HasUlids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'tenant_id',
        'request_id',
        'meter',
        'units',
        'meta',
        'recorded_at',
    ];

    protected function casts(): array
    {
        return [
            'units' => 'integer',
            'meta' => 'array',
            'recorded_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Tenant, $this> */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
