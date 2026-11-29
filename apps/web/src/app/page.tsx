'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getAccessToken, getStoredUser, homePathForRole } from '@/lib/auth';
import { WaveLoader } from '@/components/ui/wave-loader';

/** Entry point: send signed-in users to their area, everyone else to /login. */
export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const user = getStoredUser();
    router.replace(getAccessToken() && user ? homePathForRole(user.role) : '/login');
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center" aria-busy="true">
      <WaveLoader size="md" label="Opening TAXBROS…" />
    </div>
  );
}
