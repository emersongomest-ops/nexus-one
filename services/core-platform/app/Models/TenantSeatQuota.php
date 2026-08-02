<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantSeatQuota extends Model
{
    public $incrementing = false;

    protected $primaryKey = 'tenant_id';

    protected $keyType = 'string';

    protected $fillable = [
        'tenant_id',
        'max_seats',
        'source',
        'synced_at',
    ];

    protected function casts(): array
    {
        return [
            'max_seats' => 'integer',
            'synced_at' => 'datetime',
        ];
    }
}
