export type AccountSegment = 'enterprise' | 'smb';
export type AccountChannel = 'direct' | 'partner';
export type AccountHealth = 'healthy' | 'watch' | 'risk';

export type AccountRecord = {
  id: string;
  tenant_id: string;
  name: string;
  segment: AccountSegment;
  channel: AccountChannel;
  mrr_minor: number;
  owner: string;
  touches: number;
  primary_contact_email: string | null;
  /** Computed server-side — RN-CX-001 */
  health: AccountHealth;
  created_at: string;
  updated_at: string;
};

export type AccountInput = {
  name: string;
  segment: AccountSegment;
  channel: AccountChannel;
  mrr_minor: number;
  owner: string;
  touches?: number;
  primary_contact_email?: string | null;
};

/** Health score never computed only on the front (RN-CX-001). */
export function computeAccountHealth(input: {
  mrr_minor: number;
  touches: number;
}): AccountHealth {
  if (input.touches < 3 || input.mrr_minor < 400_000) return 'risk';
  if (input.touches < 8 || input.mrr_minor < 1_500_000) return 'watch';
  return 'healthy';
}
