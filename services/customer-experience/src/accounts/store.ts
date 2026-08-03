import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  computeAccountHealth,
  type AccountInput,
  type AccountRecord,
} from './types.js';
import { openPii, sealPii } from './piiCrypto.js';

type StoreFile = { accounts: AccountRecord[] };

export type AccountStore = {
  listByTenant(tenantId: string, opts?: { limit?: number; offset?: number }): AccountRecord[];
  countByTenant(tenantId: string): number;
  /** Unbounded — for aggregate stats only (e.g. /summary risk count). Never expose to a list UI. */
  summaryByTenant(tenantId: string): { total: number; risk: number };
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

const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 50;
const LOCK_MAX_WAIT_MS = 2000;
const LOCK_RETRY_MS = 20;
const LOCK_STALE_MS = 5000;

function newId(): string {
  return randomUUID().replace(/-/g, '').slice(0, 26);
}

function hydrate(row: AccountRecord, piiKey: string): AccountRecord {
  return {
    ...row,
    primary_contact_email: openPii(row.primary_contact_email, piiKey),
    health: computeAccountHealth({
      mrr_minor: row.mrr_minor,
      touches: row.touches,
    }),
  };
}

function isValidStoreFile(value: unknown): value is StoreFile {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { accounts?: unknown }).accounts)
  );
}

/**
 * Security review P1 (2nd pass) — this JSON-file "database" used to: (a) reset silently to
 * `{ accounts: [] }` on any parse error, turning a corrupted file into total data loss, and
 * (b) write with a bare `writeFileSync`, so two processes writing concurrently — or a crash
 * mid-write — could produce a half-written/corrupt file. This is still not a substitute for a
 * transactional database (that migration is tracked separately), but while it's the store:
 *   - writes go to a temp file + atomic rename, never in-place;
 *   - a `.bak` copy of the last known-good file is kept before every write;
 *   - a simple lockfile serializes writes across processes (best-effort, single-node);
 *   - a parse failure on the primary file falls back to `.bak` instead of silently becoming
 *     an empty dataset; if both are unreadable, `load()` throws instead of pretending the
 *     tenant has zero accounts.
 */
function acquireLock(lockPath: string): void {
  const deadline = Date.now() + LOCK_MAX_WAIT_MS;
  for (;;) {
    try {
      fs.closeSync(fs.openSync(lockPath, 'wx'));
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'EEXIST') throw err;
      try {
        const age = Date.now() - fs.statSync(lockPath).mtimeMs;
        if (age > LOCK_STALE_MS) {
          // Holder almost certainly crashed without releasing — steal the lock rather than
          // deadlocking every future request against this store forever.
          fs.rmSync(lockPath, { force: true });
          continue;
        }
      } catch {
        continue; // lock vanished between the check and the stat — just retry
      }
      if (Date.now() > deadline) {
        throw new Error(`Timed out waiting for CX account store lock at ${lockPath}`);
      }
      // Synchronous sleep — all store operations here are sync by design (see class docblock),
      // so this can't be an await; Atomics.wait on a throwaway buffer is the standard trick.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, LOCK_RETRY_MS);
    }
  }
}

function releaseLock(lockPath: string): void {
  try {
    fs.rmSync(lockPath, { force: true });
  } catch {
    /* best effort */
  }
}

export function openAccountStore(
  databasePath: string,
  opts?: { piiKey?: string },
): AccountStore {
  const piiKey =
    opts?.piiKey?.trim() ||
    process.env.CX_PII_KEY?.trim() ||
    process.env.NEXUS_INTERNAL_TOKEN?.trim() ||
    'dev-only-cx-pii-key';
  const resolved =
    databasePath === ':memory:'
      ? null
      : path.resolve(databasePath);
  const lockPath = resolved ? `${resolved}.lock` : null;
  const backupPath = resolved ? `${resolved}.bak` : null;
  if (resolved) {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }

  let memory: StoreFile = { accounts: [] };

  function tryReadValid(filePath: string): StoreFile | null {
    if (!fs.existsSync(filePath)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return isValidStoreFile(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  function load(): StoreFile {
    if (!resolved) return memory;
    if (!fs.existsSync(resolved)) {
      // Genuinely new store — the only case where "empty" is the correct interpretation.
      memory = { accounts: [] };
      return memory;
    }
    const primary = tryReadValid(resolved);
    if (primary) {
      memory = primary;
      return memory;
    }
    // Primary is present but unreadable/corrupt. Never treat that as "zero accounts" — recover
    // from the last known-good backup instead.
    const fromBackup = backupPath ? tryReadValid(backupPath) : null;
    if (fromBackup) {
      // eslint-disable-next-line no-console
      console.error(
        `[customer-experience] account store at ${resolved} is corrupt; recovered from ${backupPath}.`,
      );
      memory = fromBackup;
      return memory;
    }
    throw new Error(
      `[customer-experience] account store at ${resolved} is corrupt and no valid backup exists at ` +
        `${backupPath}. Refusing to silently treat this as an empty dataset — restore the file manually.`,
    );
  }

  function save(): void {
    if (!resolved || !lockPath) return;
    acquireLock(lockPath);
    try {
      // Snapshot the current on-disk file as the backup BEFORE overwriting it, so a bad write
      // (or a bug in this process) never destroys the only known-good copy.
      if (backupPath && fs.existsSync(resolved)) {
        try {
          fs.copyFileSync(resolved, backupPath);
        } catch {
          /* best effort — a failed backup shouldn't block the write itself */
        }
      }
      const tmpPath = `${resolved}.tmp-${randomUUID()}`;
      fs.writeFileSync(tmpPath, JSON.stringify(memory, null, 2), 'utf8');
      fs.renameSync(tmpPath, resolved); // atomic on the same filesystem (POSIX + NTFS)
    } finally {
      releaseLock(lockPath);
    }
  }

  load();

  return {
    listByTenant(tenantId, opts) {
      load();
      const limit = Math.max(1, Math.min(MAX_PAGE_SIZE, opts?.limit ?? DEFAULT_PAGE_SIZE));
      const offset = Math.max(0, opts?.offset ?? 0);
      return memory.accounts
        .filter((a) => a.tenant_id === tenantId)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(offset, offset + limit)
        .map((row) => hydrate(row, piiKey));
    },
    countByTenant(tenantId) {
      load();
      return memory.accounts.filter((a) => a.tenant_id === tenantId).length;
    },
    summaryByTenant(tenantId) {
      load();
      const rows = memory.accounts
        .filter((a) => a.tenant_id === tenantId)
        .map((row) => hydrate(row, piiKey));
      return {
        total: rows.length,
        risk: rows.filter((a) => a.health === 'risk').length,
      };
    },
    findForTenant(tenantId, accountId) {
      load();
      const row = memory.accounts.find(
        (a) => a.tenant_id === tenantId && a.id === accountId,
      );
      return row ? hydrate(row, piiKey) : null;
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
        primary_contact_email: sealPii(
          input.primary_contact_email?.trim() || null,
          piiKey,
        ),
        health: computeAccountHealth({
          mrr_minor: input.mrr_minor,
          touches,
        }),
        created_at: now,
        updated_at: now,
      };
      memory.accounts.push(row);
      save();
      return hydrate(row, piiKey);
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
            ? sealPii(patch.primary_contact_email?.trim() || null, piiKey)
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
      return hydrate(next, piiKey);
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
        const contact =
          openPii(row.primary_contact_email, piiKey)?.trim().toLowerCase() ||
          null;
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
