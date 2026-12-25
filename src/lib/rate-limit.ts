import { NextResponse } from "next/server";

/** At most `max` times within `minutes`. */
export type Limit = { key: string; max: number; minutes: number };

// Kept in the memory of the server: nothing to wait for, and a restart clears it. With several
// servers side by side each one counts for itself. On globalThis because Next.js bundles this
// module into every route separately.
const globalForLimits = globalThis as unknown as { __rateLimits?: Map<string, number[]> };
const hits: Map<string, number[]> = (globalForLimits.__rateLimits ??= new Map());

const MAX_KEYS = 20_000;
const LONGEST_MINUTES = 24 * 60;

/** Forgets what is too old to count for any limit, so the memory cannot be filled up. */
function forgetOldKeys(now: number) {
  for (const [key, times] of hits) {
    if (now - times[times.length - 1] > LONGEST_MINUTES * 60_000) hits.delete(key);
  }
  // Still too many: the ones that were not used for the longest time
  for (const key of hits.keys()) {
    if (hits.size < MAX_KEYS) break;
    hits.delete(key);
  }
}

const recent = ({ key, minutes }: Limit, now: number) =>
  (hits.get(key) ?? []).filter((time) => now - time < minutes * 60_000);

/**
 * Counts one attempt against all of these limits, unless one of them is already used up:
 * then nothing is counted and `retryMinutes` says how long to wait. `undo` takes the attempt
 * back, for one that turned out not to count (an order that failed, a login that was right).
 */
export function takeAttempt(limits: Limit[]): { retryMinutes: number; undo: () => void } {
  const now = Date.now();

  for (const limit of limits) {
    const times = recent(limit, now);
    if (times.length >= limit.max) {
      const freeAt = times[times.length - limit.max] + limit.minutes * 60_000;
      return { retryMinutes: Math.max(1, Math.ceil((freeAt - now) / 60_000)), undo: () => {} };
    }
  }

  if (hits.size >= MAX_KEYS) forgetOldKeys(now);
  // One entry per key, whichever of its limits it is for
  const keys = [...new Set(limits.map((limit) => limit.key))];
  for (const key of keys) {
    const longest = Math.max(...limits.filter((limit) => limit.key === key).map((limit) => limit.minutes));
    const times = [...recent({ key, max: 0, minutes: longest }, now), now];
    hits.delete(key); // to the end: the most recently used
    hits.set(key, times);
  }

  return {
    retryMinutes: 0,
    undo: () => {
      for (const key of keys) {
        const times = hits.get(key);
        const index = times?.lastIndexOf(now) ?? -1;
        if (!times || index < 0) continue;
        times.splice(index, 1);
        if (times.length === 0) hits.delete(key);
      }
    },
  };
}

export const forgetAttempts = (key: string) => hits.delete(key);

/**
 * The visitor's address, as told by the proxy in front of the app. A visitor can make up the
 * first entries of x-forwarded-for, only the last one was added by the proxy itself.
 */
export function clientIp(req: Request): string {
  const header = (name: string) => req.headers.get(name)?.trim();
  return (
    header("cf-connecting-ip") ||
    header("x-real-ip") ||
    header("x-forwarded-for")?.split(",").pop()?.trim() ||
    "unknown"
  );
}

const banglaNumber = (value: number) => value.toLocaleString("bn-BD");

/** The answer to an attempt that is over a limit. */
export function tooManyAttempts(retryMinutes: number, what = "অনেকবার চেষ্টা করা হয়েছে।") {
  const wait =
    retryMinutes >= 90 ? `${banglaNumber(Math.ceil(retryMinutes / 60))} ঘণ্টা` : `${banglaNumber(retryMinutes)} মিনিট`;
  const message = `${what} ${wait} পর আবার চেষ্টা করুন।`;
  return NextResponse.json(
    { success: false, message, error: message },
    { status: 429, headers: { "Retry-After": String(retryMinutes * 60) } }
  );
}
