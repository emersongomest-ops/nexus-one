import { describe, expect, it } from 'vitest';
import {
  assertAllowedEnqueueTemplate,
  isAllowedEnqueueTemplate,
  normalizeEnqueueTemplate,
  NOTIFICATION_TEMPLATE_IDS,
} from '../src/notificationTemplates.js';

describe('notificationTemplates', () => {
  it('catalog lists known ids', () => {
    expect(NOTIFICATION_TEMPLATE_IDS).toContain('ops_manual');
    expect(NOTIFICATION_TEMPLATE_IDS).toContain('welcome');
    expect(NOTIFICATION_TEMPLATE_IDS).toContain('ticket_sla_breached');
  });

  it('allows catalog templates', () => {
    for (const id of NOTIFICATION_TEMPLATE_IDS) {
      expect(isAllowedEnqueueTemplate(id)).toBe(true);
    }
  });

  it('rejects arbitrary templates', () => {
    expect(isAllowedEnqueueTemplate('ssrf')).toBe(false);
    expect(isAllowedEnqueueTemplate('e2e-welcome')).toBe(false);
    expect(isAllowedEnqueueTemplate('{{7*7}}')).toBe(false);
  });

  it('normalizes case and whitespace', () => {
    expect(normalizeEnqueueTemplate('  Welcome  ')).toBe('welcome');
    expect(assertAllowedEnqueueTemplate(' ALERT ')).toBe('alert');
  });

  it('assert throws on invalid template', () => {
    expect(() => assertAllowedEnqueueTemplate('evil')).toThrow('INVALID_TEMPLATE');
  });
});
