import type { FastifyInstance } from 'fastify';
import { buildOverview, normalizePeriod } from '../catalog/demoCatalog.js';
import type { MetricsRegistry } from '../observability/metrics.js';

export async function resolveLive(
  app: FastifyInstance,
  request: { headers: Record<string, string | string[] | undefined>; correlationId: string },
): Promise<{ open_tickets: number | null; has_subscription: boolean | null }> {
  const auth = request.headers.authorization;
  const tenantId = request.headers['x-tenant-id'];
  if (typeof auth !== 'string' || typeof tenantId !== 'string') {
    return { open_tickets: null, has_subscription: null };
  }

  let openTickets: number | null = null;
  let hasSubscription: boolean | null = null;

  const ti = app.config.ticketIntelligenceUrl;
  if (ti) {
    try {
      const res = await fetch(`${ti.replace(/\/$/, '')}/api/v1/tickets`, {
        headers: {
          Authorization: auth,
          'X-Tenant-Id': tenantId,
          'X-Correlation-Id': request.correlationId,
          'X-User-Id': String(request.headers['x-user-id'] ?? ''),
        },
      });
      if (res.ok) {
        const body = (await res.json()) as { data?: Array<{ status: string }> };
        openTickets = (body.data ?? []).filter((t) => t.status === 'open').length;
      }
    } catch {
      openTickets = null;
    }
  }

  const billing = app.config.billingUrl;
  if (billing) {
    try {
      const res = await fetch(`${billing.replace(/\/$/, '')}/api/v1/billing/subscription`, {
        headers: {
          Authorization: auth,
          'X-Tenant-Id': tenantId,
          'X-Correlation-Id': request.correlationId,
          'X-User-Id': String(request.headers['x-user-id'] ?? ''),
          'X-Tenant-Role': String(request.headers['x-tenant-role'] ?? 'member'),
        },
      });
      if (res.status === 404) {
        hasSubscription = false;
      } else if (res.ok) {
        const body = (await res.json()) as { status?: string };
        hasSubscription = body.status === 'active';
      }
    } catch {
      hasSubscription = null;
    }
  }

  return { open_tickets: openTickets, has_subscription: hasSubscription };
}

export function registerOverviewRoutes(app: FastifyInstance, metrics: MetricsRegistry): void {
  app.get('/api/v1/analytics/overview', async (request, reply) => {
    const periodRaw = Number((request.query as { period?: string }).period ?? 30);
    const slugHeader = request.headers['x-tenant-slug'];
    const tenantSlug = typeof slugHeader === 'string' ? slugHeader : undefined;
    const overview = buildOverview(normalizePeriod(periodRaw), {
      tenantSlug,
      tenantId: request.principal?.tenantId,
    });
    const live = await resolveLive(app, {
      headers: request.headers as Record<string, string | string[] | undefined>,
      correlationId: request.correlationId,
    });

    metrics.incOverviewServed();
    return reply.send({ ...overview, live });
  });
}
