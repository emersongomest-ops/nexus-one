import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';

/**
 * Quality review finding: executions used to live in a plain in-memory Map — a restart
 * silently erased the whole automation run history. This proves an execution survives a
 * process restart by using a real file-backed SQLite db and building the app twice, exactly
 * like a redeploy would.
 */
describe('workflow-engine execution persistence (RN — no more in-memory Map)', () => {
  let dir: string;
  let dbPath: string;
  let app: FastifyInstance | null = null;

  afterEach(async () => {
    if (app) await app.close();
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('an execution recorded before "restart" is still readable after it', async () => {
    dir = mkdtempSync(join(tmpdir(), 'nexus-wf-'));
    dbPath = join(dir, 'wf.sqlite');
    __resetIntrospectGateForTests();

    const auth = {
      authorization: 'Bearer lab',
      'x-tenant-id': 'ten-restart-demo',
      'x-user-id': '1',
      'x-tenant-role': 'admin',
    };

    // "Boot 1" — start rule, execute it, note the execution id.
    app = await buildApp({
      PORT: '8006',
      SERVICE_NAME: 'workflow-engine',
      NEXUS_AUTH_MODE: 'dev',
      LOG_LEVEL: 'silent',
      DATABASE_PATH: dbPath,
    });
    await app.ready();

    const rules = await app.inject({
      method: 'GET',
      url: '/api/v1/workflows/rules',
      headers: auth,
    });
    const ruleId = rules.json().data[0].id as string;

    const started = await app.inject({
      method: 'POST',
      url: '/api/v1/workflows/executions',
      headers: auth,
      payload: { rule_id: ruleId, input: { source: 'persistence-test' } },
    });
    expect(started.statusCode).toBe(201);
    const executionId = started.json().id as string;

    // Simulate a process restart: close this app instance entirely (no shared in-memory
    // state can leak between "Boot 1" and "Boot 2" — only the file on disk can).
    await app.close();

    // "Boot 2" — a fresh app instance, same file-backed database.
    app = await buildApp({
      PORT: '8006',
      SERVICE_NAME: 'workflow-engine',
      NEXUS_AUTH_MODE: 'dev',
      LOG_LEVEL: 'silent',
      DATABASE_PATH: dbPath,
    });
    await app.ready();

    const fetched = await app.inject({
      method: 'GET',
      url: `/api/v1/workflows/executions/${executionId}`,
      headers: auth,
    });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json()).toMatchObject({
      id: executionId,
      rule_id: ruleId,
      status: 'completed',
      input: { source: 'persistence-test' },
    });

    const list = await app.inject({
      method: 'GET',
      url: '/api/v1/workflows/executions',
      headers: auth,
    });
    expect(list.json().data.map((e: { id: string }) => e.id)).toContain(executionId);
  });
});
