import { createHash, createHmac } from 'crypto';

/**
 * Minimal AWS Signature Version 4 for S3-compatible storage (AWS S3, Cloudflare R2, Supabase S3,
 * MinIO). Only what the work tracker needs: sign a single request with headers.
 * Verified against the AWS documentation examples in sigv4.spec.ts.
 */

export interface SigV4Credentials {
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  service?: string; // default "s3"
}

export interface SigV4Request {
  method: string;
  /** Full URL, e.g. https://bucket.s3.amazonaws.com/key */
  url: string;
  headers?: Record<string, string>;
  /** Hex SHA-256 of the body, or UNSIGNED-PAYLOAD */
  payloadHash: string;
  /** Defaults to now */
  date?: Date;
}

export const sha256Hex = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string) =>
  createHmac('sha256', key).update(data).digest();

/** RFC 3986 encoding as S3 expects it (slashes kept in paths) */
export function encodeRfc3986(value: string, keepSlash = false): string {
  const encoded = encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return keepSlash ? encoded.replace(/%2F/g, '/') : encoded;
}

function amzDates(date: Date) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, ''); // 20130524T000000Z
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

/** Returns the headers to send (including Authorization, x-amz-date and x-amz-content-sha256) */
export function signRequest(creds: SigV4Credentials, req: SigV4Request): Record<string, string> {
  const service = creds.service ?? 's3';
  const url = new URL(req.url);
  const { amzDate, dateStamp } = amzDates(req.date ?? new Date());

  const headers: Record<string, string> = {
    ...(req.headers ?? {}),
    host: url.host,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': req.payloadHash,
  };
  const lower = Object.entries(headers).map(
    ([k, v]) => [k.toLowerCase(), String(v).trim().replace(/\s+/g, ' ')] as const
  );
  lower.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const canonicalHeaders = lower.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = lower.map(([k]) => k).join(';');

  const canonicalPath = url.pathname
    .split('/')
    .map((seg) => encodeRfc3986(decodeURIComponent(seg)))
    .join('/');
  const canonicalQuery = [...url.searchParams.entries()]
    .map(([k, v]) => [encodeRfc3986(k), encodeRfc3986(v)] as const)
    .sort(([a, av], [b, bv]) => (a === b ? (av < bv ? -1 : 1) : a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');

  const canonicalRequest = [
    req.method.toUpperCase(),
    canonicalPath || '/',
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    req.payloadHash,
  ].join('\n');

  const scope = `${dateStamp}/${creds.region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmac(`AWS4${creds.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, creds.region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) if (k !== 'host') out[k] = v;
  out.Authorization = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return out;
}
