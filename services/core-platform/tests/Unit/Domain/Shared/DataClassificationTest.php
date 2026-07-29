<?php

declare(strict_types=1);

namespace Tests\Unit\Domain\Shared;

use App\Domain\Shared\DataClassification;
use PHPUnit\Framework\TestCase;

final class DataClassificationTest extends TestCase
{
    public function test_restricted_blocks_default_ai_retrieval(): void
    {
        $this->assertFalse(DataClassification::Restricted->allowsAiRetrievalByDefault());
        $this->assertTrue(DataClassification::Restricted->requiresEncryptionAtRest());
    }

    public function test_public_allows_default_ai_retrieval(): void
    {
        $this->assertTrue(DataClassification::Public->allowsAiRetrievalByDefault());
        $this->assertFalse(DataClassification::Public->requiresEncryptionAtRest());
    }

    public function test_rank_comparison(): void
    {
        $this->assertTrue(
            DataClassification::Restricted->atLeastAsStrictAs(DataClassification::Confidential)
        );
        $this->assertFalse(
            DataClassification::Internal->atLeastAsStrictAs(DataClassification::Confidential)
        );
    }
}
