import type { ThrottlerOptions } from '@nestjs/throttler';

/**
 * API rate limits (Task 61, Requirement R38)
 *
 *  - user : 100 requests / minute per authenticated user (R38.1)
 *  - ip   : 500 requests / minute per client IP          (R38.2)
 *  Sign-in has no extra limit or waiting time (removed on request).
 *
 * All limits can be tuned with environment variables without a code change.
 * NOTE: an institute classroom often shares one public IP. If many students
 * use the app at once from the same network, raise IP_RATE_LIMIT, and set
 * TRUST_PROXY behind Nginx so real client IPs are used.
 */

const MINUTE = 60_000;

const num = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const THROTTLER_NAMES = { user: 'user', ip: 'ip' } as const;

export function buildThrottlers(env: NodeJS.ProcessEnv = process.env): ThrottlerOptions[] {
  return [
    {
      name: THROTTLER_NAMES.user,
      ttl: MINUTE,
      limit: num(env.USER_RATE_LIMIT, 100),
    },
    {
      name: THROTTLER_NAMES.ip,
      ttl: MINUTE,
      limit: num(env.IP_RATE_LIMIT, 500),
    },
  ];
}
