'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { labsApi, type Lab } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { useToast } from '@/hooks/use-toast';
import { GstPortalRegistration } from '@/components/features/labs/gst/gst-portal-registration';
import { useLabsHome } from '@/lib/labs-home';

export default function GstRegistrationLabPage() {
  const router = useRouter();
  const labsHome = useLabsHome();
  const { toast } = useToast();
  const [lab, setLab] = useState<Lab | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadLab = async () => {
      try {
        setLoading(true);
        const labData = await labsApi.getLabByType('GST_REGISTRATION');
        setLab(labData);
      } catch (err: unknown) {
        toast({
          title: 'Error',
          description: getApiErrorMessage(err, 'Failed to load GST Registration lab'),
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    loadLab();
  }, [toast]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
        <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
      </div>
    );
  }

  if (!lab) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg text-red-600">GST Registration Lab is not available</p>
        <Button onClick={() => router.push(labsHome)}>Back to Practice Labs</Button>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
          <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
        </div>
      }
    >
      <GstPortalRegistration />
    </Suspense>
  );
}
