/**
 * Keeps one visitor, or a script, from using up the AI quota. Counts are held
 * in memory, which suits a single server. Several servers would need a shared store.
 */
export interface RateLimit {
  max: number;
  windowMs: number;
}

const MINUTE = 60_000;
export const PER_VISITOR: RateLimit = { max: 15, windowMs: 10 * MINUTE };
/** A visitor's address can be faked, so this cap is the one that protects the quota. */
export const EVERYONE: RateLimit = { max: 200, windowMs: 60 * MINUTE };

const MAX_KEYS = 1000;

export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  /** Counts the request only if every limit allows it. Returns the seconds to wait, or null when allowed. */
  take(limits: Array<[key: string, limit: RateLimit]>, now = Date.now()): number | null {
    let wait = 0;
    const recent = limits.map(([key, { max, windowMs }]) => {
      const times = (this.hits.get(key) ?? []).filter((at) => now - at < windowMs);
      if (times.length >= max) wait = Math.max(wait, times[0] + windowMs - now);
      return times;
    });
    if (wait > 0) return Math.ceil(wait / 1000);

    if (this.hits.size > MAX_KEYS) this.forgetOld(now, Math.max(...limits.map(([, limit]) => limit.windowMs)));
    limits.forEach(([key], i) => this.hits.set(key, [...recent[i], now]));
    return null;
  }

  private forgetOld(now: number, windowMs: number) {
    for (const [key, times] of this.hits) {
      if (now - times[times.length - 1] >= windowMs) this.hits.delete(key);
    }
  }
}
