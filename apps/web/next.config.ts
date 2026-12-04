import path from 'node:path';
import type { NextConfig } from 'next';
import { buildSecurityHeaders } from './security-headers';

// Dev over https (pnpm dev:https): the browser calls the API through this server at /api, set
// NEXT_PUBLIC_API_URL=/api and API_PROXY_TARGET=http://localhost:4000 in .env.local. An https page
// may not call a plain-http API, and phones then only need to accept one certificate.
const apiProxyTarget = process.env.API_PROXY_TARGET;

// Origin of the NestJS API (e.g. http://localhost:4000), derived from the public API URL
const apiOrigin = apiProxyTarget
  ? new URL(apiProxyTarget).origin
  : new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api').origin;

const isProduction = process.env.NODE_ENV === 'production';

const nextConfig: NextConfig = {
  // Self-contained server bundle for deployment (Task 69): .next/standalone/apps/web/server.js
  output: 'standalone',
  // Trace dependencies from the pnpm workspace root so the bundle includes hoisted packages
  outputFileTracingRoot: path.join(__dirname, '../..'),
  poweredByHeader: false,
  // Dev only: hosts other than localhost that may load the dev server, e.g. a phone on the
  // same Wi-Fi (DEV_ALLOWED_ORIGINS=192.168.1.48 in .env.local)
  allowedDevOrigins: (process.env.DEV_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean),
  // Uploaded files (course covers) are stored as `/uploads/...` paths and served
  // by the API. Proxy them so they load from the web origin and work with next/image.
  async rewrites() {
    return [
      { source: '/uploads/:path*', destination: `${apiOrigin}/uploads/:path*` },
      ...(apiProxyTarget
        ? [{ source: '/api/:path*', destination: `${apiOrigin}/api/:path*` }]
        : []),
    ];
  },
  // The service worker must always be revalidated so updates reach installed apps (Task 63)
  async headers() {
    return [
      { source: '/:path*', headers: buildSecurityHeaders(apiOrigin, isProduction) },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Signed-in pages are Client Components behind AppShell, which shows a spinner until the
    // session is confirmed in the browser, so they can never prerender an instant UI. The default
    // ('warning') validates every page and logs "Could not validate ... instant navigation" on each
    // one. Validate only segments that opt in with `export const instant = true`.
    instantInsights: {
      validationLevel: 'manual-warning',
    },
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
