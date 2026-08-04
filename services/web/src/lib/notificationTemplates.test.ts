import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_TEMPLATE,
  isAllowedNotificationTemplate,
  normalizeNotificationTemplate,
  NOTIFICATION_TEMPLATE_IDS,
} from './notificationTemplates';

describe('notificationTemplates (web catalog)', () => {
  it('default is ops_manual', () => {
    expect(DEFAULT_NOTIFICATION_TEMPLATE).toBe('ops_manual');
  });

  it('allows catalog ids', () => {
    for (const id of NOTIFICATION_TEMPLATE_IDS) {
      expect(isAllowedNotificationTemplate(id)).toBe(true);
    }
  });

  it('rejects free-text templates', () => {
    expect(isAllowedNotificationTemplate('{{7*7}}')).toBe(false);
    expect(isAllowedNotificationTemplate('custom stuff')).toBe(false);
  });

  it('normalize falls back to default for unknown', () => {
    expect(normalizeNotificationTemplate('evil')).toBe('ops_manual');
    expect(normalizeNotificationTemplate('welcome')).toBe('welcome');
  });
});
