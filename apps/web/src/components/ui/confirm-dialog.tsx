'use client';

import { useId, useState, type ReactNode } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { InlineWave } from '@/components/ui/wave-loader';
import { cn } from '@/lib/utils';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** Label while the action runs, e.g. "Deleting…" */
  busyLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  /** Extra content under the description, e.g. a list of what will be removed */
  children?: ReactNode;
  /**
   * For permanent actions: the user must type this text (e.g. the person's name) before the
   * confirm button unlocks. Matching ignores case and surrounding spaces.
   */
  requireText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * In-app confirmation. Use instead of window.confirm(), which some browsers and embedded
 * webviews (including the Android app) block or answer "no" to without showing anything.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  busyLabel,
  destructive = false,
  busy = false,
  children,
  requireText,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');
  const inputId = useId();

  // Start empty every time the dialog opens (adjusting state during render, not in an effect)
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setTyped('');
  }

  const unlocked = !requireText || typed.trim().toLowerCase() === requireText.trim().toLowerCase();

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader className="sm:flex-row sm:items-start sm:gap-4 sm:space-y-0 sm:text-left">
          <span
            className={cn(
              'mx-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full sm:mx-0',
              destructive ? 'bg-red-100 text-red-600' : 'bg-brand-soft text-brand-strong'
            )}
            aria-hidden="true"
          >
            {destructive ? (
              <AlertTriangle className="h-5 w-5" />
            ) : (
              <HelpCircle className="h-5 w-5" />
            )}
          </span>
          <div className="space-y-1.5">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription asChild={typeof description !== 'string'}>
              {typeof description === 'string' ? description : <div>{description}</div>}
            </DialogDescription>
          </div>
        </DialogHeader>

        {children}

        {requireText && (
          <form
            className="space-y-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (unlocked && !busy) onConfirm();
            }}
          >
            <label htmlFor={inputId} className="block text-sm text-slate-700">
              Type <span className="select-all font-semibold text-slate-900">{requireText}</span> to
              confirm
            </label>
            <Input
              id={inputId}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoFocus
              disabled={busy}
              aria-invalid={typed.length > 0 && !unlocked}
            />
          </form>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={onConfirm}
            disabled={busy || !unlocked}
            className="gap-2"
          >
            {busy && <InlineWave />}
            {busy && busyLabel ? busyLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
