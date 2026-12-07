'use client';

import Image, { type ImageProps } from 'next/image';
import { useState, type ReactNode } from 'react';

/**
 * A course cover that shows `fallback` (the usual no-cover design) when there is no image
 * or the file cannot be loaded, instead of a broken image.
 */
export function CoverImage({
  src,
  fallback = null,
  ...props
}: Omit<ImageProps, 'src'> & { src?: string | null; fallback?: ReactNode }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return <>{fallback}</>;
  return <Image {...props} src={src} onError={() => setFailed(src)} />;
}
