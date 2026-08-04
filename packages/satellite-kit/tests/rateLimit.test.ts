import { describe, expect, it, vi } from 'vitest';
import { ConcurrencyLimiter, FixedWindowLimiter } from '../src/rateLimit.js';

describe('FixedWindowLimiter', () => {
  it('allows up to max requests per key within the window, then blocks', () => {
    const limiter = new FixedWindowLimiter(60_000, 3);
    expect(limiter.tryAcquire('a')).toBe(true);
    expect(limiter.tryAcquire('a')).toBe(true);
    expect(limiter.tryAcquire('a')).toBe(true);
    expect(limiter.tryAcquire('a')).toBe(false);
  });

  it('tracks separate keys independently', () => {
    const limiter = new FixedWindowLimiter(60_000, 1);
    expect(limiter.tryAcquire('tenant-a:user-1')).toBe(true);
    expect(limiter.tryAcquire('tenant-a:user-1')).toBe(false);
    expect(limiter.tryAcquire('tenant-b:user-2')).toBe(true);
  });

  it('resets after the window elapses', () => {
    vi.useFakeTimers();
    try {
      const limiter = new FixedWindowLimiter(1000, 1);
      expect(limiter.tryAcquire('a')).toBe(true);
      expect(limiter.tryAcquire('a')).toBe(false);
      vi.advanceTimersByTime(1001);
      expect(limiter.tryAcquire('a')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('ConcurrencyLimiter', () => {
  it('caps concurrent entries and frees a slot on leave', () => {
    const gate = new ConcurrencyLimiter(2);
    expect(gate.tryEnter()).toBe(true);
    expect(gate.tryEnter()).toBe(true);
    expect(gate.tryEnter()).toBe(false);
    gate.leave();
    expect(gate.tryEnter()).toBe(true);
  });
});
