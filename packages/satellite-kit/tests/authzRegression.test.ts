import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerAuth } from '../src/auth.js';
import { allowsCapability, requireCapability, requireRole } from '../src/authz.js';

/**
 * Regressão de autorização — R6.
 *
 * Cada bloco abaixo corresponde a uma vulnerabilidade REAL encontrada nas rodadas de
 * auditoria. A ordem segue TDD: primeiro o caso de FALHA (status + código + mensagem
 * exatos, porque um 403 com corpo errado quebra a UI tanto quanto um 500), depois o caso
 * VÁLIDO que prova que a correção não fechou demais.
 *
 * Roda contra um Fastify de verdade com o mesmo `registerAuth` que os satélites usam em
 * produção — não contra mocks. É esse acoplamento que pega a classe de bug que originou
 * tudo isso: o principal chegava sem `capabilities` e o gate virava no-op silencioso.
 */

const STAFF_MSG = 'Only owner/admin/agent can do this.';

function buildTestApp(): FastifyInstance {
  const app = Fastify();

  // correlationId é preenchido pelo registerCorrelation em produção; aqui só o suficiente
  // para o payload de negação ser idêntico ao real.
  app.addHook('onRequest', async (request) => {
    request.correlationId = 'test-correlation-id';
  });

  registerAuth(app, {
    serviceName: 'authz-regression',
    authMode: 'dev',
    coreIntrospectUrl: null,
  });

  app.get(
    '/guarded',
    { preHandler: requireCapability('tickets.manage', { message: STAFF_MSG }) },
    async () => ({ ok: true }),
  );

  app.get(
    '/role-only',
    { preHandler: requireRole({ message: STAFF_MSG }) },
    async () => ({ ok: true }),
  );

  app.get('/open', async (request) => ({
    tenantId: request.principal?.tenantId,
    // Espelha o padrão do knowledge-intelligence: a capability decide QUANTO retorna,
    // não se retorna.
    staffView: allowsCapability(request.principal, 'tickets.manage'),
  }));

  return app;
}

type Actor = {
  role?: string;
  capabilities?: string;
  tenantId?: string;
  userId?: string;
  noAuth?: boolean;
};

function headersFor(actor: Actor): Record<string, string> {
  const h: Record<string, string> = {};
  if (!actor.noAuth) h.authorization = 'Bearer test-token';
  h['x-tenant-id'] = actor.tenantId ?? 'tenant-a';
  h['x-user-id'] = actor.userId ?? '1';
  if (actor.role !== undefined) h['x-tenant-role'] = actor.role;
  if (actor.capabilities !== undefined) h['x-tenant-capabilities'] = actor.capabilities;
  return h;
}

describe('regressão authz', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = buildTestApp();
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('VULN-1 — capability perdida no transporte (fork de auth.ts)', () => {
    /**
     * Bug original: ticket-intelligence e analytics mantinham um fork de auth.ts sem o campo
     * `capabilities`. O gate existia e parecia correto lendo o código, mas recebia sempre
     * `undefined` e liberava tudo. Este teste falha se o campo voltar a se perder.
     */
    it('FALHA: staff cujo perfil não lista a capability é bloqueado (403 + FORBIDDEN + mensagem)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/guarded',
        headers: headersFor({ role: 'agent', capabilities: 'billing.manage' }),
      });

      expect(res.statusCode).toBe(403);
      expect(res.json()).toEqual({
        message: STAFF_MSG,
        error: 'FORBIDDEN',
        correlation_id: 'test-correlation-id',
      });
    });

    it('VÁLIDO: staff cujo perfil lista a capability passa', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/guarded',
        headers: headersFor({ role: 'agent', capabilities: 'tickets.manage' }),
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ ok: true });
    });

    it('VÁLIDO (compat): staff sem perfil atribuído mantém comportamento role-only', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/guarded',
        headers: headersFor({ role: 'admin' }),
      });

      expect(res.statusCode).toBe(200);
    });

    it('FALHA: perfil atribuído porém vazio não concede nada', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/guarded',
        headers: { ...headersFor({ role: 'owner' }), 'x-tenant-capabilities': '' },
      });

      expect(res.statusCode).toBe(403);
      expect(res.json().error).toBe('FORBIDDEN');
    });
  });

  describe('VULN-2 — escalação de privilégio: capability não pode conceder papel', () => {
    it('FALHA: member com a capability no perfil continua bloqueado', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/guarded',
        headers: headersFor({ role: 'member', capabilities: 'tickets.manage' }),
      });

      expect(res.statusCode).toBe(403);
      expect(res.json().error).toBe('FORBIDDEN');
    });

    it('FALHA: papel inventado pelo cliente não vira staff', async () => {
      // 'owner ' com espaço entra aqui de propósito: o kit normaliza caixa mas NÃO faz trim,
      // então qualquer sujeira no valor cai no lado seguro (nega).
      for (const role of ['superadmin', 'root', 'owner ', 'admin;agent', 'owner,admin', '']) {
        const res = await app.inject({
          method: 'GET',
          url: '/guarded',
          headers: headersFor({ role }),
        });
        expect(res.statusCode, `role forjado "${role}" não pode passar`).toBe(403);
      }
    });

    /**
     * Normalização de caixa é INTENCIONAL e precisa continuar existindo: o Core devolve o
     * papel via /me com `.toLowerCase()`, e o modo dev faz o mesmo. Se alguém remover essa
     * normalização, um tenant cujo papel venha 'Owner' perderia acesso silenciosamente —
     * por isso isto é um caso VÁLIDO fixado, não uma folga de segurança.
     */
    it('VÁLIDO: papel é comparado sem diferenciar maiúscula/minúscula', async () => {
      for (const role of ['OWNER', 'Admin', 'aGeNt']) {
        const res = await app.inject({
          method: 'GET',
          url: '/guarded',
          headers: headersFor({ role }),
        });
        expect(res.statusCode, `papel "${role}" deveria ser aceito normalizado`).toBe(200);
      }
    });
  });

  describe('VULN-3 — endpoint sem authz nenhuma (publish do knowledge-intelligence)', () => {
    /**
     * O endpoint de publicação da Base não tinha gate algum: qualquer membro autenticado
     * publicava documento na base de conhecimento do tenant. Fail-closed é o contrato.
     */
    it('FALHA: sem principal (rota protegida sem token) → 401, nunca 200', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/guarded',
        headers: headersFor({ role: 'owner', noAuth: true }),
      });

      expect(res.statusCode).toBe(401);
      expect(res.statusCode).not.toBe(200);
    });

    it('FALHA: member sem perfil não passa em rota de escrita', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/guarded',
        headers: headersFor({ role: 'member' }),
      });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('VULN-4 — papel ausente não pode virar staff por omissão', () => {
    it('FALHA: sem header de papel, o default (member) é negado', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/guarded',
        headers: headersFor({}),
      });

      expect(res.statusCode).toBe(403);
    });

    it('FALHA: o mesmo vale para o gate role-only (CRM/Contas)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/role-only',
        headers: headersFor({}),
      });

      expect(res.statusCode).toBe(403);
      expect(res.json()).toEqual({
        message: STAFF_MSG,
        error: 'FORBIDDEN',
        correlation_id: 'test-correlation-id',
      });
    });
  });

  describe('VULN-5 — isolamento de tenant e identidade vinda do cliente', () => {
    it('FALHA: requisição sem X-Tenant-Id é rejeitada (400 TENANT_REQUIRED)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/open',
        headers: { authorization: 'Bearer t', 'x-user-id': '1', 'x-tenant-role': 'owner' },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().code ?? res.json().error).toBe('TENANT_REQUIRED');
    });

    it('VÁLIDO: o tenant do principal é o do header, sem vazar para outro', async () => {
      const a = await app.inject({
        method: 'GET',
        url: '/open',
        headers: headersFor({ role: 'owner', tenantId: 'tenant-a' }),
      });
      const b = await app.inject({
        method: 'GET',
        url: '/open',
        headers: headersFor({ role: 'owner', tenantId: 'tenant-b' }),
      });

      expect(a.json().tenantId).toBe('tenant-a');
      expect(b.json().tenantId).toBe('tenant-b');
    });

    it('VÁLIDO: capability também filtra leitura parcial (visão staff vs comum)', async () => {
      const staff = await app.inject({
        method: 'GET',
        url: '/open',
        headers: headersFor({ role: 'agent', capabilities: 'tickets.manage' }),
      });
      const restrito = await app.inject({
        method: 'GET',
        url: '/open',
        headers: headersFor({ role: 'agent', capabilities: 'billing.manage' }),
      });

      expect(staff.json().staffView).toBe(true);
      expect(restrito.json().staffView).toBe(false);
    });
  });

  describe('VULN-6 — modo dev nunca pode vazar para produção', () => {
    /**
     * `NEXUS_AUTH_MODE=dev` confia nos headers X-User-Id/X-Tenant-Role, ou seja, é
     * personificação livre. resolveAuthMode é fail-closed, mas o teste fica aqui junto do
     * resto do contrato de autorização para não se perder.
     */
    it('FALHA: headers de identidade não são aceitos sem Bearer, mesmo em dev', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/open',
        headers: { 'x-tenant-id': 'tenant-a', 'x-user-id': '99', 'x-tenant-role': 'owner' },
      });

      expect(res.statusCode).toBe(401);
    });

    it('FALHA: Bearer vazio é tratado como ausente', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/open',
        headers: { authorization: 'Bearer   ', 'x-tenant-id': 'tenant-a', 'x-user-id': '1' },
      });

      expect(res.statusCode).toBe(401);
    });

    it('FALHA: user id inválido não vira usuário 0/NaN', async () => {
      for (const userId of ['0', '-1', 'abc', '1.5']) {
        const res = await app.inject({
          method: 'GET',
          url: '/open',
          headers: headersFor({ role: 'owner', userId }),
        });
        expect(res.statusCode, `x-user-id "${userId}" deve ser rejeitado`).toBe(401);
      }
    });
  });

  describe('VULN-7 — rotas públicas não podem virar bypass', () => {
    it('FALHA: prefixo parecido com rota pública não escapa da autenticação', async () => {
      // /health é público; /healthz-ish ou /guarded?x=/health não podem ser.
      const res = await app.inject({
        method: 'GET',
        url: '/guarded?next=/health',
        headers: headersFor({ role: 'member' }),
      });

      expect(res.statusCode).toBe(403);
      expect(res.statusCode).not.toBe(200);
    });
  });
});
