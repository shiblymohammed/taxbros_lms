'use client';

import { Suspense, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { labsApi, type Lab } from '@/lib/api';
import { McaV3Portal } from '@/components/features/labs/mca/mca-v3-portal';

function McaLabContent() {
  const [lab, setLab] = useState<Lab | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await labsApi.getLabByType('MCA_INCORPORATION');
        if (!cancelled) setLab(data);
      } catch {
        // Portal works standalone even if metadata endpoint is temporarily unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return <McaV3Portal labTitle={lab?.title} />;
}

export default function McaIncorporationLabPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f2f5f9]">
          <Loader2 className="h-6 w-6 animate-spin text-[#003366]" />
        </div>
      }
    >
      <McaLabContent />
    </Suspense>
  );
}
