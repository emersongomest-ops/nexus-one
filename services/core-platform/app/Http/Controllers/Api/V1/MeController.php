<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Profile\ChangePasswordRequest;
use App\Http\Requests\Profile\UpdateProfileRequest;
use App\Models\User;
use App\Models\UserActivityEvent;
use App\Support\Authz\MembershipCapabilityChecker;
use App\Support\Authz\PlatformAbac;
use App\Support\Tenant\TenantContext;
use App\Support\Tenant\TenantMembershipService;
use App\Support\Validation\Cpf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

/**
 * Perfil do usuário autenticado no tenant corrente.
 *
 * R7 — extraído de closures em routes/api.php por três razões:
 *
 * 1. PERFORMANCE: `php artisan route:cache` não serializa closure, então UMA rota com
 *    closure impedia o cache de rotas do arquivo inteiro. `GET /v1/me` é o endpoint mais
 *    chamado da plataforma — todo satélite Node/PHP bate aqui a cada request para fazer
 *    introspect do token (ver `IntrospectGate`). Deixá-lo fora do cache de rotas custava
 *    a reconstrução da tabela de rotas em cima do caminho mais quente do sistema.
 *
 * 2. BUG: o payload de resposta era copiado entre GET e PATCH, e a cópia do PATCH ficou
 *    para trás — não devolvia `capabilities`. O front que usasse a resposta do PATCH para
 *    reidratar o estado perdia as permissões do usuário até o próximo GET.
 *
 * 3. SRP: montagem do payload agora vive num lugar só ({@see profilePayload()}).
 */
final class MeController extends Controller
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
        private readonly PlatformAbac $abac,
        private readonly MembershipCapabilityChecker $capabilities,
    ) {}

    /** Contexto mínimo do tenant — não exige autenticação de usuário. */
    public function context(): JsonResponse
    {
        return response()->json([
            'tenant_id' => TenantContext::id(),
            'service' => config('nexus.service'),
        ]);
    }

    public function show(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json($this->profilePayload($user));
    }

    public function update(UpdateProfileRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $update = ['name' => $request->string('name')->toString()];
        if ($request->exists('cpf')) {
            $cpf = $request->input('cpf');
            $update['cpf'] = is_string($cpf) && trim($cpf) !== ''
                ? Cpf::normalize($cpf)
                : null;
        }
        $user->forceFill($update)->save();

        return response()->json($this->profilePayload($user));
    }

    /** RN request: "readline igual do Instagram" — atividade própria, mais recente primeiro. */
    public function activity(Request $request): JsonResponse
    {
        $user = $request->user();
        $limit = max(1, min(100, (int) $request->integer('limit', 30)));
        $offset = max(0, (int) $request->integer('offset', 0));

        $rows = UserActivityEvent::query()
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->offset($offset)
            ->limit($limit)
            ->get(['id', 'tenant_id', 'type', 'meta', 'created_at']);

        return response()->json([
            'data' => $rows,
            'meta' => [
                'limit' => $limit,
                'offset' => $offset,
                'has_more' => $rows->count() >= $limit,
            ],
        ]);
    }

    public function updatePassword(ChangePasswordRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $user->forceFill([
            'password' => Hash::make($request->string('password')->toString()),
        ])->save();

        return response()->json([
            'ok' => true,
            'message' => 'Password updated.',
        ]);
    }

    /**
     * Fonte única do payload de perfil (GET e PATCH devolvem o mesmo contrato).
     *
     * `cpf` e `avatar_url` são dados do próprio dono e só saem aqui, no /me — nunca
     * pelos endpoints de diretório.
     *
     * @return array<string, mixed>
     */
    private function profilePayload(User $user): array
    {
        $tenantId = TenantContext::id();
        $role = $this->memberships->activeRoleForUser((int) $user->id, (string) $tenantId);

        return [
            'tenant_id' => $tenantId,
            'user_id' => $user->id,
            'email' => $user->email,
            'name' => $user->name,
            'cpf' => $user->cpf,
            'avatar_url' => $user->avatar_path
                ? Storage::disk('public')->url($user->avatar_path)
                : null,
            'role' => $role ?? ($this->abac->isPlatformSuper($user) ? 'super' : null),
            'membership_role' => $role,
            'platform_super' => $this->abac->isPlatformSuper($user),
            'platform_diagnostics' => $this->abac->canPlatformDiagnostics($user),
            // B3 R5-01 — null = nenhum permission_profile atribuído (satélites caem no
            // gating só por papel); array = allowlist exata de capabilities a aplicar.
            'capabilities' => $this->capabilities->capabilitiesFor($user, $tenantId),
            'attributes' => $this->abac->subjectAttributes($user, (string) $tenantId),
            'service' => config('nexus.service'),
        ];
    }
}
