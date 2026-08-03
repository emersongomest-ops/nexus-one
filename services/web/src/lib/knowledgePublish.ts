/** KI-02 — client payload for knowledge publish (mirrors KI routes validation). */

export type KnowledgePublishScope = 'tenant' | 'platform';

export type KnowledgePublishInput = {
  title: string;
  body: string;
  approved?: boolean;
  visibleToUsers?: boolean;
  scope: KnowledgePublishScope;
  tenantIds: string[];
  platformSuper: boolean;
};

export type KnowledgePublishBody = {
  title: string;
  body: string;
  approved?: boolean;
  visible_to_users?: boolean;
  scope: KnowledgePublishScope;
  tenant_ids?: string[];
};

export type KnowledgePublishBuildResult =
  | { ok: true; body: KnowledgePublishBody }
  | {
      ok: false;
      error: 'PLATFORM_SUPER_REQUIRED' | 'TENANT_IDS_REQUIRED';
    };

/**
 * Build BFF/KI JSON body. Platform scope requires platform.super + ≥1 tenant_id.
 * Tenant scope never sends tenant_ids (KI uses principal tenant).
 */
export function buildKnowledgePublishPayload(
  input: KnowledgePublishInput,
): KnowledgePublishBuildResult {
  const base: KnowledgePublishBody = {
    title: input.title,
    body: input.body,
    approved: input.approved,
    visible_to_users: input.visibleToUsers,
    scope: input.scope,
  };

  if (input.scope === 'tenant') {
    return { ok: true, body: base };
  }

  if (!input.platformSuper) {
    return { ok: false, error: 'PLATFORM_SUPER_REQUIRED' };
  }

  const tenant_ids = [
    ...new Set(input.tenantIds.map((id) => id.trim()).filter(Boolean)),
  ].slice(0, 50);

  if (tenant_ids.length === 0) {
    return { ok: false, error: 'TENANT_IDS_REQUIRED' };
  }

  return { ok: true, body: { ...base, tenant_ids } };
}
