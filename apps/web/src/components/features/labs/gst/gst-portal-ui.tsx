'use client';

/**
 * Building blocks styled after the real GST portal's pages (Bootstrap 3 look:
 * 18px navy page headings, 34px square inputs, #2C4E86 primary buttons, grey
 * detail blocks with bold values, bordered tables). Shared by the practice
 * portal's screens so they all look alike.
 */

import type { ButtonHTMLAttributes, ReactNode } from 'react';

export const gstInputClass =
  'h-[34px] w-full rounded-none border border-[#CCCCCC] bg-white px-3 text-[14px] text-[#555555] shadow-[inset_0_1px_1px_rgba(0,0,0,0.075)] placeholder:text-[#999999] focus:border-[#66AFE9] focus:outline-none focus:shadow-[inset_0_1px_1px_rgba(0,0,0,0.075),0_0_8px_rgba(102,175,233,0.6)] disabled:cursor-not-allowed disabled:bg-[#EEEEEE]';

export const gstInputErrorClass = 'border-[#A94442] focus:border-[#843534]';

export const gstTableClass = 'w-full border-collapse border border-[#DDDDDD] text-[14px]';
export const gstThClass = 'border border-[#DDDDDD] px-2 py-2 text-center font-bold text-[#212121]';
export const gstTdClass = 'border border-[#DDDDDD] px-2 py-2 align-middle';

export function GstRedDot() {
  return (
    <span
      aria-hidden="true"
      className="ml-0.5 inline-block h-[6px] w-[6px] -translate-y-[3px] rounded-full bg-[#E50000]"
    />
  );
}

export function GstMandatoryNote() {
  return (
    <p className="flex items-center justify-end text-[12px] text-[#212121]">
      <span className="mr-1 inline-block h-[6px] w-[6px] rounded-full bg-[#E50000]" />
      indicates mandatory fields
    </p>
  );
}

/** Page title, e.g. "Create Challan", "Search Taxpayer". */
export function GstPageHeading({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex flex-wrap items-start justify-between gap-2">
      <h1 className="text-[18px] font-medium text-[#0B1E59]">{children}</h1>
      {right}
    </div>
  );
}

/** Section title inside a page, e.g. "Details of Taxpayer", with an optional link on the right. */
export function GstSectionTitle({
  children,
  action,
}: {
  children: ReactNode;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="mt-5 flex items-end justify-between border-b border-[#DDDDDD] pb-1.5">
      <h2 className="text-[16px] font-normal text-[#0B1E59]">{children}</h2>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="text-[13px] text-[#337AB7] hover:underline"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

/** Grey block of label / bold value pairs, as used for "Details of Taxpayer". */
export function GstDetailGrid({
  items,
  columns = 3,
}: {
  items: { label: string; value: ReactNode }[];
  columns?: 2 | 3 | 4;
}) {
  const cols =
    columns === 4 ? 'sm:grid-cols-4' : columns === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3';
  return (
    <dl className={`grid grid-cols-1 gap-x-6 gap-y-4 bg-[#F5F5F5] px-3 py-3 ${cols}`}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-[13px] text-[#212121]">{item.label}</dt>
          <dd className="mt-1 break-words text-[14px] font-bold text-[#212121]">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

type ButtonVariant = 'primary' | 'default';

export function GstButton({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const look =
    variant === 'primary'
      ? 'border-[#264373] bg-[#2C4E86] text-white hover:bg-[#204070] disabled:border-[#c5cfdf] disabled:bg-[#c5cfdf] disabled:text-white'
      : 'border-[#CCCCCC] bg-white text-[#333333] hover:bg-[#E6E6E6] disabled:text-[#AAAAAA] disabled:hover:bg-white';
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-[34px] items-center justify-center rounded-none border px-[25px] text-[14px] uppercase disabled:cursor-not-allowed ${look} ${className}`}
    >
      {children}
    </button>
  );
}

type AlertTone = 'success' | 'info' | 'warning' | 'danger';

const ALERT_TONES: Record<AlertTone, string> = {
  success: 'border-[#D6E9C6] bg-[#DFF0D8] text-[#3C763D]',
  info: 'border-[#BCE8F1] bg-[#D9EDF7] text-[#31708F]',
  warning: 'border-[#FAEBCC] bg-[#FCF8E3] text-[#8A6D3B]',
  danger: 'border-[#EBCCD1] bg-[#F2DEDE] text-[#A94442]',
};

export function GstAlert({
  tone,
  children,
  onClose,
}: {
  tone: AlertTone;
  children: ReactNode;
  onClose?: () => void;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 border px-[15px] py-[10px] text-[14px] ${ALERT_TONES[tone]}`}
    >
      <div>{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Close" className="opacity-60 hover:opacity-100">
          ×
        </button>
      )}
    </div>
  );
}

/** Radio button in the portal's style (green dot when chosen). */
export function GstRadioOption({
  name,
  checked,
  onChange,
  label,
  disabled,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label
      className={`inline-flex items-center gap-2 text-[14px] ${
        disabled ? 'cursor-not-allowed text-[#999999]' : 'cursor-pointer text-[#212121]'
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="h-4 w-4 accent-[#2A7B1D]"
      />
      {label}
    </label>
  );
}
