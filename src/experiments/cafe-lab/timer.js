// The optional quiet minute. Pure state machine driven by timestamps (not by counting intervals): idle -> running <-> paused -> done.
export const DURATION_MS = 60_000;

export const createTimer = () => ({ status: 'idle', elapsed: 0, startedAt: 0 });

export const elapsedAt = (t, now) => Math.min(DURATION_MS, t.elapsed + (t.status === 'running' ? Math.max(0, now - t.startedAt) : 0));
export const remainingAt = (t, now) => DURATION_MS - elapsedAt(t, now);
export const secondsLeft = (t, now) => Math.ceil(remainingAt(t, now) / 1000);

export const startTimer = (t, now) => (t.status === 'idle' ? { status: 'running', elapsed: 0, startedAt: now } : t);
export const pauseTimer = (t, now) => (t.status === 'running' ? { status: 'paused', elapsed: elapsedAt(t, now), startedAt: 0 } : t);
export const resumeTimer = (t, now) => (t.status === 'paused' ? { ...t, status: 'running', startedAt: now } : t);
export const restartTimer = (t, now) => ({ status: 'running', elapsed: 0, startedAt: now });
export const tickTimer = (t, now) => (t.status === 'running' && elapsedAt(t, now) >= DURATION_MS ? { status: 'done', elapsed: DURATION_MS, startedAt: 0 } : t);
