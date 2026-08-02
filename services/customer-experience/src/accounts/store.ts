import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  computeAccountHealth,
  type AccountInput,
  type AccountRecord,
} from './types.js';

type StoreFile = { accounts: AccountRecord[] };

export type AccountStore = {
  listByTenant(tenantId: string): AccountRecord[];
  findForTenant(tenantId: string, accountId: string): AccountRecord | null;
  create(tenantId: string, input: AccountInput): AccountRecord;
  update(
    tenantId: string,
    accountId: string,
    patch: Partial<AccountInput>,
  ): AccountRecord | null;
  remove(tenantId: string, accountId: string): boolean;
  /**
   * ADR-NX-033 — scrub contact email exact match; owner only when email+name match.
   */
  scrubSubjectPii(input: {
    email?: string | null;
    name?: string | null;
  }): { contacts_cleared: number; owners_redacted: number };
};

function newId(): string {
  return randomUUID().replace(/-/g, '').slice(0, 26);
}

function hydrate(row: AccountRecord): AccountRecord {
  return {
    ...row,
    health: computeAccountHealth({
      mrr_minor: row.mrr_minor,
      touches: row.touches,
    }),
  };
}

export function openAccountStore(databasePath: string): AccountStore {
  const resolved =
    databasePath === ':memory:'
      ? null
      : path.resolve(databasePath);
  if (resolved) {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }

  let memory: StoreFile = { accounts: [] };

  function load(): StoreFile {
    if (!resolved) return memory;
    if (!fs.existsSync(resolved)) {
      memory = { accounts: [] };
      return memory;
    }
    try {
      memory = JSON.parse(fs.readFileSync(resolved, 'utf8')) as StoreFile;
      if (!Array.isArray(memory.accounts)) memory = { accounts: [] };
    } catch {
      memory = { accounts: [] };
    }
    return memory;
  }

  function save(): void {
    if (!resolved) return;
    fs.writeFileSync(resolved, JSON.stringify(memory, null, 2), 'utf8');
  }

  load();

  return {
    listByTenant(tenantId) {
      load();
      return memory.accounts
        .filter((a) => a.tenant_id === tenantId)
        .map(hydrate)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },
    findForTenant(tenantId, accountId) {
      load();
      const row = memory.accounts.find(
        (a) => a.tenant_id === tenantId && a.id === accountId,
      );
      return row ? hydrate(row) : null;
    },
    create(tenantId, input) {
      load();
      const now = new Date().toISOString();
      const touches = input.touches ?? 0;
      const row: AccountRecord = {
        id: newId(),
        tenant_id: tenantId,
        name: input.name.trim(),
        segment: input.segment,
        channel: input.channel,
        mrr_minor: Math.max(0, Math.trunc(input.mrr_minor)),
        owner: input.owner.trim(),
        touches,
        primary_contact_email: input.primary_contact_email?.trim() || null,
        health: computeAccountHealth({
          mrr_minor: input.mrr_minor,
          touches,
        }),
        created_at: now,
        updated_at: now,
      };
      memory.accounts.push(row);
      save();
      return hydrate(row);
    },
    update(tenantId, accountId, patch) {
      load();
      const idx = memory.accounts.findIndex(
        (a) => a.tenant_id === tenantId && a.id === accountId,
      );
      if (idx < 0) return null;
      const prev = memory.accounts[idx]!;
      const next: AccountRecord = {
        ...prev,
        name: patch.name !== undefined ? patch.name.trim() : prev.name,
        segment: patch.segment ?? prev.segment,
        channel: patch.channel ?? prev.channel,
        mrr_minor:
          patch.mrr_minor !== undefined
            ? Math.max(0, Math.trunc(patch.mrr_minor))
            : prev.mrr_minor,
        owner: patch.owner !== undefined ? patch.owner.trim() : prev.owner,
        touches:
          patch.touches !== undefined
            ? Math.max(0, Math.trunc(patch.touches))
            : prev.touches,
        primary_contact_email:
          patch.primary_contact_email !== undefined
            ? patch.primary_contact_email?.trim() || null
            : prev.primary_contact_email,
        updated_at: new Date().toISOString(),
        health: prev.health,
      };
      next.health = computeAccountHealth({
        mrr_minor: next.mrr_minor,
        touches: next.touches,
      });
      memory.accounts[idx] = next;
      save();
      return hydrate(next);
    },
    remove(tenantId, accountId) {
      load();
      const before = memory.accounts.length;
      memory.accounts = memory.accounts.filter(
        (a) => !(a.tenant_id === tenantId && a.id === accountId),
      );
      const changed = memory.accounts.length !== before;
      if (changed) save();
      return changed;
    },
    scrubSubjectPii(input) {
      load();
      const email = input.email?.trim().toLowerCase() || null;
      const name = input.name?.trim().toLowerCase() || null;
      if (!email) {
        return { contacts_cleared: 0, owners_redacted: 0 };
      }
      let contacts = 0;
      let owners = 0;
      const now = new Date().toISOString();
      for (const row of memory.accounts) {
        const contact = row.primary_contact_email?.trim().toLowerCase() || null;
        if (!contact || contact !== email) continue;
        row.primary_contact_email = null;
        contacts += 1;
        if (name && row.owner.trim().toLowerCase() === name) {
          row.owner = '[erased]';
          owners += 1;
        }
        row.updated_at = now;
      }
      if (contacts > 0) save();
      return { contacts_cleared: contacts, owners_redacted: owners };
    },
  };
}
