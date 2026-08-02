import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDeliverySink, FileJsonlSink } from '../src/deliverySink.js';

describe('deliverySink ADR-NX-025', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'nexus-sink-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('FileJsonlSink appends durable JSON line', async () => {
    const path = join(dir, 'delivered.jsonl');
    const sink = new FileJsonlSink(path);
    await sink.deliver({
      outbox_id: 'ob-1',
      channel: 'email',
      template: 'welcome',
      correlation_id: 'c-1',
    });
    const raw = readFileSync(path, 'utf8').trim();
    const row = JSON.parse(raw) as { outbox_id: string; sink: string };
    expect(row.outbox_id).toBe('ob-1');
    expect(row.sink).toBe('file_jsonl');
  });

  it('createDeliverySink uses NOTIFICATION_SINK_PATH', async () => {
    const path = join(dir, 'out.jsonl');
    const sink = createDeliverySink({ NOTIFICATION_SINK_PATH: path });
    expect(sink.name).toBe('file_jsonl');
    await sink.deliver({
      outbox_id: 'ob-2',
      channel: 'push',
      template: 'alert',
      correlation_id: 'c-2',
    });
    expect(readFileSync(path, 'utf8')).toContain('ob-2');
  });
});
