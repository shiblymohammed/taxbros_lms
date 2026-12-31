'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { notificationsApi, timeAgo, type AppNotification } from '@/lib/notifications';
import { InlineWave } from '@/components/ui/wave-loader';

const POLL_MS = 120_000;

/**
 * Bell with the unread count; opens the latest notifications. Polls every minute while the tab is
 * visible and refreshes when the window regains focus.
 */
export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const refreshCount = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    try {
      setUnread(await notificationsApi.unreadCount());
    } catch {
      // Keep the last count; the session guard handles sign-outs
    }
  }, []);

  useEffect(() => {
    refreshCount();
    const t = setInterval(refreshCount, POLL_MS);
    window.addEventListener('focus', refreshCount);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', refreshCount);
    };
  }, [refreshCount]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationsApi.list(30);
      setItems(res.items);
      setUnread(res.unread);
    } catch {
      setItems((prev) => prev ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) loadList();
  };

  // Close on outside click and Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openItem = async (n: AppNotification) => {
    setOpen(false);
    if (!n.readAt) {
      setItems(
        (prev) =>
          prev?.map((i) => (i.id === n.id ? { ...i, readAt: new Date().toISOString() } : i)) ?? null
      );
      setUnread((u) => Math.max(0, u - 1));
      notificationsApi.markRead(n.id).catch(() => undefined);
    }
    if (n.link) router.push(n.link);
  };

  const readAll = async () => {
    setItems(
      (prev) => prev?.map((i) => ({ ...i, readAt: i.readAt ?? new Date().toISOString() })) ?? null
    );
    setUnread(0);
    notificationsApi.markAllRead().catch(() => undefined);
  };

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          'relative inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
          open
            ? 'border-flame/40 bg-flame/15 text-[#a8560c]'
            : 'border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:border-border lg:bg-slate-50 lg:hover:bg-white'
        )}
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96"
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={readAll}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-strong hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {loading && !items ? (
              <div className="flex justify-center py-8">
                <InlineWave label="Loading notifications" />
              </div>
            ) : !items || items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate-500">
                You&apos;re all caught up.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openItem(n)}
                      className={cn(
                        'flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50',
                        !n.readAt && 'bg-brand-soft/40'
                      )}
                    >
                      <span
                        className={cn(
                          'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                          n.readAt ? 'bg-transparent' : 'bg-flame'
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            'block text-sm text-slate-900',
                            !n.readAt && 'font-semibold'
                          )}
                        >
                          {n.title}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">
                          {n.body}
                        </span>
                        <span className="mt-1 block text-[11px] text-slate-400">
                          {timeAgo(n.createdAt)}
                        </span>
                      </span>
                      {!n.readAt && <span className="sr-only">Unread</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
