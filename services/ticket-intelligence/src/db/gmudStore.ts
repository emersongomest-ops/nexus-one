import type { GmudApprover, GmudPlanning, GmudRow, GmudStage } from './gmudTypes.js';

export type GmudStore = {
  createGmud(input: {
    tenantId: string;
    userId: number;
    requestingArea: string;
    description: string;
    approverUserIds: number[];
    implTeamIds?: string[];
    implUserIds?: number[];
    linkedTicketIds?: string[];
    linkedCardIds?: string[];
    planning?: GmudPlanning;
  }): Promise<GmudRow>;
  listGmuds(tenantId: string, limit?: number): Promise<GmudRow[]>;
  findGmud(tenantId: string, gmudId: string): Promise<GmudRow | null>;
  updateGmud(
    tenantId: string,
    gmudId: string,
    fields: {
      requestingArea?: string;
      description?: string;
      implTeamIds?: string[];
      implUserIds?: number[];
      linkedTicketIds?: string[];
      linkedCardIds?: string[];
      planning?: GmudPlanning;
      /** Only while not all approved (and stage still awaiting). */
      approverUserIds?: number[];
    },
  ): Promise<GmudRow>;
  approveGmud(tenantId: string, gmudId: string, userId: number): Promise<GmudRow>;
  advanceGmud(tenantId: string, gmudId: string): Promise<GmudRow>;
  cancelGmud(tenantId: string, gmudId: string): Promise<GmudRow>;
};

export type { GmudApprover, GmudPlanning, GmudRow, GmudStage };
