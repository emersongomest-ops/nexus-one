import { describe, expect, it } from 'vitest';
import { buildKnowledgePublishPayload } from './knowledgePublish';

describe('buildKnowledgePublishPayload (KI-02)', () => {
  it('tenant scope omits tenant_ids', () => {
    const res = buildKnowledgePublishPayload({
      title: 'Doc',
      body: 'Body text',
      approved: true,
      visibleToUsers: false,
      scope: 'tenant',
      tenantIds: ['ignored'],
      platformSuper: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.body.scope).toBe('tenant');
    expect(res.body.tenant_ids).toBeUndefined();
    expect(res.body.visible_to_users).toBe(false);
  });

  it('platform scope without platform.super fails', () => {
    const res = buildKnowledgePublishPayload({
      title: 'Doc',
      body: 'Body',
      scope: 'platform',
      tenantIds: ['t1'],
      platformSuper: false,
    });
    expect(res).toEqual({ ok: false, error: 'PLATFORM_SUPER_REQUIRED' });
  });

  it('platform scope requires at least one tenant id', () => {
    const res = buildKnowledgePublishPayload({
      title: 'Doc',
      body: 'Body',
      scope: 'platform',
      tenantIds: ['  ', ''],
      platformSuper: true,
    });
    expect(res).toEqual({ ok: false, error: 'TENANT_IDS_REQUIRED' });
  });

  it('platform scope dedupes tenant_ids', () => {
    const res = buildKnowledgePublishPayload({
      title: 'Doc',
      body: 'Body',
      approved: true,
      scope: 'platform',
      tenantIds: ['ten-a', 'ten-a', ' ten-b '],
      platformSuper: true,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.body.tenant_ids).toEqual(['ten-a', 'ten-b']);
  });
});
