<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PrivacyConsent extends Model
{
    protected $fillable = [
        'user_id',
        'policy_version',
        'purpose',
        'accepted_at',
        'ip',
        'user_agent',
    ];

    protected function casts(): array
    {
        return [
            'accepted_at' => 'datetime',
            // ADR-NX-037 / RN-SEC-001 — Confidencial (PII de consentimento) at rest.
            'ip' => 'encrypted',
            'user_agent' => 'encrypted',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
