import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { openAccountStore } from '../src/accounts/store.js';

/**
 * Security review P1 (2nd pass) — the JSON-file account store used to silently treat a
 * corrupt/unparsable file as an empty dataset, and wrote in place with no atomicity or
 * cross-process lock. These tests cover the mitigations: atomic write, `.bak` recovery, and
 * refusing to silently report zero accounts when both the primary and backup are unreadable.
 */
describe('customer-experience account store durability', () => {
  function tmpDbPath(): string {
    const dir = mkdtempSync(path.join(tmpdir(), 'cx-store-'));
    return path.join(dir, 'accounts.json');
  }

  it('does not leave temp files behind after a write', () => {
    const dbPath = tmpDbPath();
    const store = openAccountStore(dbPath);
    store.create('t1', {
      name: 'Acme',
      segment: 'smb',
      channel: 'direct',
      mrr_minor: 1000,
      owner: 'demo',
    });
    const dir = path.dirname(dbPath);
    const leftovers = fs.readdirSync(dir).filter((f) => f.includes('.tmp-'));
    expect(leftovers).toHaveLength(0);
    expect(fs.existsSync(dbPath)).toBe(true);
  });

  it('keeps a .bak snapshot of the previous good write', () => {
    const dbPath = tmpDbPath();
    const store = openAccountStore(dbPath);
    store.create('t1', {
      name: 'First',
      segment: 'smb',
      channel: 'direct',
      mrr_minor: 1000,
      owner: 'demo',
    });
    const afterFirst = fs.readFileSync(dbPath, 'utf8');

    store.create('t1', {
      name: 'Second',
      segment: 'smb',
      channel: 'direct',
      mrr_minor: 2000,
      owner: 'demo',
    });

    const backup = fs.readFileSync(`${dbPath}.bak`, 'utf8');
    expect(backup).toBe(afterFirst);
    expect(JSON.parse(backup).accounts).toHaveLength(1);
  });

  it('recovers from .bak when the primary file is corrupt', () => {
    const dbPath = tmpDbPath();
    const store = openAccountStore(dbPath);
    store.create('t1', {
      name: 'Recoverable',
      segment: 'smb',
      channel: 'direct',
      mrr_minor: 1000,
      owner: 'demo',
    });
    // Simulate a good backup existing, then corrupt the primary (e.g. crash mid-write).
    fs.copyFileSync(dbPath, `${dbPath}.bak`);
    fs.writeFileSync(dbPath, '{not valid json', 'utf8');

    const recovered = openAccountStore(dbPath);
    const rows = recovered.listByTenant('t1');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.name).toBe('Recoverable');
  });

  it('seals primary_contact_email at rest (ADR-NX-037)', () => {
    const dbPath = tmpDbPath();
    const key = 'cx-test-pii-key-material';
    const store = openAccountStore(dbPath, { piiKey: key });
    store.create('t1', {
      name: 'Aurora',
      segment: 'smb',
      channel: 'direct',
      mrr_minor: 1000,
      owner: 'Ana',
      primary_contact_email: 'ana@aurora.example',
    });
    const raw = JSON.parse(fs.readFileSync(dbPath, 'utf8')) as {
      accounts: Array<{ primary_contact_email: string | null }>;
    };
    expect(raw.accounts[0]!.primary_contact_email).toMatch(/^enc:v1:/);
    expect(raw.accounts[0]!.primary_contact_email).not.toContain('ana@aurora');
    expect(store.listByTenant('t1')[0]!.primary_contact_email).toBe(
      'ana@aurora.example',
    );
  });

  it('throws instead of silently reporting zero accounts when primary and backup are both unreadable', () => {
    const dbPath = tmpDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, '{not valid json', 'utf8');
    fs.writeFileSync(`${dbPath}.bak`, 'also not valid json', 'utf8');

    expect(() => openAccountStore(dbPath)).toThrow(/corrupt/i);
  });

  it('a genuinely new store (no file yet) is legitimately empty, not an error', () => {
    const dbPath = tmpDbPath();
    const store = openAccountStore(dbPath);
    expect(store.listByTenant('t1')).toHaveLength(0);
  });
});
