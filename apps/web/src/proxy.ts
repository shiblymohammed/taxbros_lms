import { NextResponse, type NextRequest } from 'next/server';

/**
 * Dev over https (pnpm dev:https) sends API calls through this server at /api (see next.config.ts).
 * Next's rewrite does not tell the API who the caller is, so pass the device's address on as
 * X-Forwarded-For: the API's "on the institute Wi-Fi" check for attendance depends on it
 * (with TRUST_PROXY=loopback in apps/api/.env). Only runs on /api.
 */
export function proxy(request: NextRequest) {
  const client = request.headers.get('x-forwarded-for');
  if (!process.env.API_PROXY_TARGET || !client) return NextResponse.next();
  const headers = new Headers(request.headers);
  headers.set('x-forwarded-for', client);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: '/api/:path*' };
