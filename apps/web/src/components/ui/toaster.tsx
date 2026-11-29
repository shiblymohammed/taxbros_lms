'use client';

import { AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '@/components/ui/toast';
import { useToast } from '@/hooks/use-toast';

/** Success toasts get a green tick and accent, errors a red alert: readable at a glance. */
export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider duration={4500}>
      {toasts.map(function ({ id, title, description, action, variant, className, ...props }) {
        const isError = variant === 'destructive';
        return (
          <Toast
            key={id}
            variant={variant}
            className={
              isError
                ? className
                : `border-l-4 border-l-emerald-500 bg-white shadow-xl shadow-slate-900/10 ${className ?? ''}`
            }
            {...props}
          >
            <div className="flex items-start gap-3">
              {isError ? (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-white" aria-hidden="true" />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              )}
              <div className="grid gap-1">
                {title && <ToastTitle>{title}</ToastTitle>}
                {description && <ToastDescription>{description}</ToastDescription>}
              </div>
            </div>
            {action}
            <ToastClose />
          </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  );
}
