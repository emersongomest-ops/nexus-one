/** GMUD change entity — supersedes ticket status `gmud` for new work (ADR-NX-043). */

export type GmudStage =
  | 'aguardando_aprovacao'
  | 'aprovado'
  | 'analise'
  | 'desenvolvimento'
  | 'testes'
  | 'encerrada'
  | 'cancelada';

export const GMUD_STAGE_ORDER: GmudStage[] = [
  'aguardando_aprovacao',
  'aprovado',
  'analise',
  'desenvolvimento',
  'testes',
  'encerrada',
];

export type GmudApprover = {
  user_id: number;
  approved: boolean;
  approved_at: string | null;
};

export type GmudPlanning = {
  what_why?: string | null;
  scheduled_at?: string | null;
  risk_level?: string | null;
  impl_window?: string | null;
  validation_window?: string | null;
  rollback_plan?: string | null;
  pre_tests?: string | null;
  impacted_areas?: string | null;
  user_impact_during?: string | null;
  user_impact_after?: string | null;
  end_users_impacts?: string | null;
  post_verification?: string | null;
  closing_notes?: string | null;
  notes?: string | null;
  [key: string]: unknown;
};

export type GmudRow = {
  id: string;
  tenant_id: string;
  number: string;
  stage: GmudStage;
  requesting_area: string;
  description: string;
  impl_team_ids: string[];
  impl_user_ids: number[];
  linked_ticket_ids: string[];
  linked_card_ids: string[];
  approvers: GmudApprover[];
  planning: GmudPlanning;
  created_by: number;
  created_at: string;
  updated_at: string;
  cancelled_at: string | null;
};

export function nextGmudStage(current: GmudStage): GmudStage | null {
  if (current === 'cancelada' || current === 'encerrada') return null;
  const idx = GMUD_STAGE_ORDER.indexOf(current);
  if (idx < 0 || idx >= GMUD_STAGE_ORDER.length - 1) return null;
  return GMUD_STAGE_ORDER[idx + 1]!;
}

export function allApproversApproved(approvers: GmudApprover[]): boolean {
  return approvers.length >= 1 && approvers.every((a) => a.approved);
}
