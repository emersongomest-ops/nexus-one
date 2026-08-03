import type { BoardStore } from './boardStore.js';
import type { GmudStore } from './gmudStore.js';
import type { TicketStore } from './ticketStore.js';

/** Combined ticket-intelligence persistence (ADR-NX-043). */
export type TiStore = TicketStore & BoardStore & GmudStore & {
  /** Assign TK numbers to tickets missing `number` (migration helper). */
  backfillTicketNumbers(): Promise<number>;
};
