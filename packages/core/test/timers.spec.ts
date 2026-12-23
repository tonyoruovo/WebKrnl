import { afterEach, describe, expect, it, vi } from 'vitest';

import { after, every, sleep } from '../src';

afterEach(() => {
  vi.useRealTimers();
});

describe('timer helpers (CC-09 item 1.5)', () => {
  it('after calls once, and its cleanup cancels the call', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    after(100, run);
    const cancel = after(100, run);
    cancel();
    vi.advanceTimersByTime(100);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('every calls at each interval until its cleanup runs', () => {
    vi.useFakeTimers();
    const tick = vi.fn();
    const stop = every(50, tick, { unref: true });
    vi.advanceTimersByTime(150);
    stop();
    vi.advanceTimersByTime(150);
    expect(tick).toHaveBeenCalledTimes(3);
  });

  it('sleep resolves after the delay', async () => {
    vi.useFakeTimers();
    const done = vi.fn();
    const wait = sleep(200).then(done);
    vi.advanceTimersByTime(199);
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await wait;
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('sleep rejects with the reason of the signal', async () => {
    const controller = new AbortController();
    const wait = sleep(10_000, controller.signal);
    controller.abort(new Error('stopped'));
    await expect(wait).rejects.toThrow('stopped');
    const aborted = AbortSignal.abort(new Error('early'));
    await expect(sleep(10, aborted)).rejects.toThrow('early');
  });
});
