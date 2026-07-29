<?php

declare(strict_types=1);

namespace App\Transport\Soap;

use App\Application\Auth\IssueAuthTokenAction;
use App\Domain\Auth\InvalidCredentialsException;
use App\Domain\Auth\MembershipRequiredException;

/**
 * SOAP transport adapter (ADR-NX-007) — thin; RN stays in Actions.
 *
 * @phpstan-type SoapIssueTokenResult array{
 *     ok: bool,
 *     token?: string,
 *     token_type?: string,
 *     default_tenant_id?: string,
 *     error?: string,
 *     message?: string
 * }
 */
final class AuthSoapHandler
{
    public function __construct(
        private readonly IssueAuthTokenAction $issueToken,
    ) {}

    /**
     * @return SoapIssueTokenResult
     */
    public function issueToken(
        string $email,
        string $password,
        string $deviceName = 'soap',
        string $ip = '0.0.0.0',
    ): array {
        try {
            $issued = $this->issueToken->execute(
                email: $email,
                password: $password,
                deviceName: $deviceName,
                ip: $ip,
            );
        } catch (InvalidCredentialsException $e) {
            return [
                'ok' => false,
                'error' => 'INVALID_CREDENTIALS',
                'message' => $e->getMessage(),
            ];
        } catch (MembershipRequiredException $e) {
            return [
                'ok' => false,
                'error' => 'MEMBERSHIP_REQUIRED',
                'message' => $e->getMessage(),
            ];
        }

        return [
            'ok' => true,
            'token' => $issued['token'],
            'token_type' => $issued['token_type'],
            'default_tenant_id' => $issued['default_tenant_id'],
        ];
    }
}
