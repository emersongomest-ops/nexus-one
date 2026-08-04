import type { Logger } from 'pino';
import type { EvaluateFirstResponseSlaAction } from './application/evaluateFirstResponseSla.js';
import type { TicketStore } from './db/ticketStore.js';

/**
 * RN request: SLA must auto-breach on its own — before this, `evaluateFirstResponseSla` only
 * ran as a side effect of someone loading the ticket list/detail/dashboard, so an overdue
 * ticket nobody looked at stayed "open" forever. This is a standing background poll instead:
 * every tick, find every tenant with open work and evaluate it, independent of any HTTP
 * request. One tenant's failure is logged and skipped — it must never stop the others.
 */
export function startSlaScheduler(options: {
  tickets: TicketStore;
  evaluateSla: EvaluateFirstResponseSlaAction;
  logger: Logger;
  intervalMs: number;
}): { stop: () => void } {
  let stopped = false;
  let timer: NodeJS.Timeout | null = null;

  async function tick(): Promise<void> {
    if (stopped) return;
    let tenantIds: string[] = [];
    try {
      tenantIds = await options.tickets.listTenantIdsWithOpenTickets();
    } catch (err) {
      options.logger.error({ err }, 'sla_scheduler.list_tenants_failed');
      return;
    }

    for (const tenantId of tenantIds) {
      if (stopped) return;
      try {
        const breached = await options.evaluateSla.execute(
          tenantId,
          `sla-scheduler-${Date.now()}`,
        );
        if (breached.length > 0) {
          options.logger.info(
            { tenant_id: tenantId, breached: breached.length },
            'sla_scheduler.breached',
          );
        }
      } catch (err) {
        options.logger.error({ err, tenant_id: tenantId }, 'sla_scheduler.tenant_tick_failed');
      }
    }
  }

  function scheduleNext(): void {
    if (stopped) return;
    timer = setTimeout(() => {
      void tick().finally(scheduleNext);
    }, options.intervalMs);
    timer.unref?.();
  }

  // Fire once at boot (don't wait a full interval before the first pass) then keep polling.
  void tick().finally(scheduleNext);

  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
}
