'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api';
import {
  getAccessToken,
  getStoredUser,
  homePathForRole,
  setSession,
  type SessionUser,
} from '@/lib/auth';
import { InlineWave, WaveLoader } from '@/components/ui/wave-loader';
import { formatWait, wrongPasswordText } from '@/lib/sign-in-wait';

function loginErrorMessage(err: any): string {
  const status = err?.response?.status;
  const message = err?.response?.data?.message;
  const text = Array.isArray(message) ? message.join('; ') : message;

  if (status === 401) return wrongPasswordText(err?.response?.data?.attemptsLeft);
  // A sign-in wait (retryAfterSeconds) is shown as a countdown; this is the general traffic limit
  if (status === 429) return 'The server is busy. Please try again in a moment.';
  if (status === 403) return text || 'This account is not allowed to sign in.';
  if (status === 400) return text || 'Please enter a valid email and password.';
  if (!err?.response) return 'Cannot reach the server. Check your connection and try again.';
  return 'Sign-in failed. Please try again.';
}

function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** End of the wait after too many wrong passwords (ms), and the clock that counts it down */
  const [waitUntil, setWaitUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const waitLeft = waitUntil ? Math.max(0, Math.ceil((waitUntil - now) / 1000)) : 0;
  const waiting = waitLeft > 0;

  useEffect(() => {
    if (!waitUntil) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= waitUntil) {
        setWaitUntil(null);
        setError(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [waitUntil]);

  // Already signed in: go straight to the role's dashboard; otherwise ensure clean form state
  // (Next.js App Router / Activity cache can preserve `submitting=true` across logout -> /login)
  useEffect(() => {
    const user = getStoredUser();
    if (getAccessToken() && user) {
      router.replace(homePathForRole(user.role));
      return;
    }
    setSubmitting(false);
    setPassword('');
    return () => {
      setSubmitting(false);
      setPassword('');
    };
  }, [router]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (waiting) return;
    setError(null);

    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiClient.post<{ accessToken: string; user: SessionUser }>(
        '/auth/login',
        {
          email: email.trim(),
          password,
        }
      );
      setSession(data.accessToken, data.user);
      // Always open the user's dashboard first on sign-in rather than jumping back
      // to a previously opened page from before logout
      const destination = homePathForRole(data.user.role);
      // R36.3: new accounts and admin resets must set a new password first
      router.replace(
        data.user.mustChangePassword
          ? `/change-password?next=${encodeURIComponent(destination)}`
          : destination
      );
    } catch (err: any) {
      const retryAfter = Number(err?.response?.data?.retryAfterSeconds);
      if (err?.response?.status === 429 && retryAfter > 0) {
        const t = Date.now();
        setNow(t);
        setWaitUntil(t + retryAfter * 1000);
        setError(null);
      } else {
        setError(loginErrorMessage(err));
      }
      setPassword('');
      setSubmitting(false);
    }
  };

  return (
    <Card className="h-fit w-full max-w-sm rounded-2xl shadow-lg sm:p-2 lg:shadow-sm">
      <CardHeader className="items-center text-center">
        <CardTitle role="heading" aria-level={1} className="text-2xl">
          Sign in
        </CardTitle>
        <CardDescription>TAXBROS Learning Management System</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {waiting && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Too many wrong passwords. You can try again in{' '}
                <span className="font-semibold tabular-nums">{formatWait(waitLeft)}</span>.
              </span>
            </div>
          )}

          {error && !waiting && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={submitting || waiting}>
            {waiting ? (
              <>
                <Clock className="mr-2 h-4 w-4" /> Wait {formatWait(waitLeft)}
              </>
            ) : submitting ? (
              <>
                <InlineWave className="mr-2" /> Signing in…
              </>
            ) : (
              <>
                <LogIn className="mr-2 h-4 w-4" /> Sign in
              </>
            )}
          </Button>

          <p className="text-center text-xs text-gray-500">
            Forgotten your password? Ask the institute administrator to reset it.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <WaveLoader size="md" label="Loading…" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
