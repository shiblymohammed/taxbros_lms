import type { ThrottlerOptions } from '@nestjs/throttler';

/**
 * API rate limits (Task 61, Requirement R38)
 *
 *  - user : 120 requests / minute per authenticated user (R38.1)
 *  - ip   : 2000 requests / minute per client IP for unauthenticated traffic (R38.2)
 *  Sign-in has no extra limit or waiting time (removed on request).
 *
 * Authenticated requests with a valid JWT are bucketed per-user only, so 50+ office
 * computers sharing one public NAT IP never trip each other's rate limits.
 * All limits can be tuned with environment variables without a code change.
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
      limit: num(env.USER_RATE_LIMIT, 120),
    },
    {
      name: THROTTLER_NAMES.ip,
      ttl: MINUTE,
      limit: num(env.IP_RATE_LIMIT, 2000),
    },
  ];
}
