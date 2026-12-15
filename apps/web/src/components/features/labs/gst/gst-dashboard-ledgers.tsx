'use client';

import { useMemo, useState } from 'react';
import { ChevronRight, MapPin, RefreshCw, X } from 'lucide-react';
import {
  computeGstr3bSetOff,
  formatGstRupee,
  sumTaxHeads,
  type GstFullPortalState,
} from './gst-portal-types';
import { GstDetailGrid, GstPageHeading } from './gst-portal-ui';

export type GstPortalModuleTarget =
  | 'taxpayer-welcome'
  | 'taxpayer-dashboard'
  | 'returns-dashboard'
  | 'gstr-1'
  | 'gstr-2b'
  | 'gstr-3b'
  | 'create-challan'
  | 'challan-history'
  | 'taxpayer-profile'
  | 'ledgers'
  | 'eway-bill'
  | 'e-invoice'
  | 'reg-services'
  | 'track-status'
  | 'search-taxpayer'
  | 'new-registration'
  | 'saved-applications';

function RedDot() {
  return (
    <span
      aria-hidden="true"
      className="ml-1 inline-block h-[6px] w-[6px] -translate-y-[2px] rounded-full bg-[#e50000]"
    />
  );
}

// =============================================================================
// 1. REAL GST.GOV.IN STYLE LOGIN (`gst-login`)
// =============================================================================
export function GstTaxpayerLoginView({
  captchaCode,
  onRefreshCaptcha,
  onLoginSuccess,
  onGoToRegister,
}: {
  portal: GstFullPortalState;
  captchaCode: string;
  onRefreshCaptcha: () => void;
  onLoginSuccess: () => void;
  onGoToRegister: () => void;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please enter Username and Password.');
      return;
    }
    if (captchaInput.trim() !== captchaCode) {
      setError('Characters entered do not match the image. Please try again.');
      return;
    }
    setError('');
    setUsername('');
    setPassword('');
    setCaptchaInput('');
    onLoginSuccess();
  };

  const inputClass =
    'h-[34px] w-full rounded-none border border-[#CCCCCC] bg-white px-3 text-[14px] text-[#555555] shadow-[inset_0_1px_1px_rgba(0,0,0,0.075)] placeholder:text-[#999999] focus:border-[#66AFE9] focus:outline-none focus:shadow-[inset_0_1px_1px_rgba(0,0,0,0.075),0_0_8px_rgba(102,175,233,0.6)]';

  return (
    <div className="mx-auto max-w-[555px] px-[15px] pb-10 text-[14px] text-[#212121]">
      <h1 className="mb-2.5 border-b border-[#eeeeee] pb-2 text-[18px] font-medium">Login</h1>
      <p className="mb-2 flex items-center justify-end text-[12px] text-[#212121]">
        <span className="mr-1 inline-block h-[6px] w-[6px] rounded-full bg-[#e50000]" />
        indicates mandatory fields
      </p>

      <form onSubmit={handleSubmit} noValidate className="space-y-[15px]">
        <div>
          <label htmlFor="gst-login-username" className="mb-[5px] inline-block">
            Username
            <RedDot />
          </label>
          <input
            id="gst-login-username"
            type="text"
            maxLength={15}
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter Username"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="gst-login-password" className="mb-[5px] inline-block">
            Password
            <RedDot />
          </label>
          <input
            id="gst-login-password"
            type="password"
            maxLength={15}
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter Password"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="gst-login-captcha" className="mb-[5px] inline-block">
            Type the characters you see in the image below
            <RedDot />
          </label>
          <input
            id="gst-login-captcha"
            type="text"
            maxLength={6}
            autoComplete="off"
            value={captchaInput}
            onChange={(e) => {
              setCaptchaInput(e.target.value);
              if (error) setError('');
            }}
            placeholder="Enter Characters shown below"
            className={inputClass}
          />
          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex h-[42px] w-[156px] select-none items-center justify-center border border-[#cccccc] bg-[repeating-linear-gradient(135deg,#f2f2f2_0,#f2f2f2_6px,#e6e6e6_6px,#e6e6e6_12px)] font-mono text-[22px] font-bold italic tracking-[0.2em] text-[#333333]">
              {captchaCode}
            </div>
            <button
              type="button"
              onClick={onRefreshCaptcha}
              title="Refresh Captcha"
              aria-label="Refresh Captcha"
              className="flex h-[34px] w-[34px] items-center justify-center text-[#2C4E86] hover:text-[#0B1E59]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && <p className="text-[12px] text-[#a94442]">{error}</p>}

        <div className="pt-[5px]">
          <button
            type="submit"
            className="h-[34px] rounded-none border border-[#264373] bg-[#2C4E86] px-[25px] text-[14px] uppercase text-white hover:bg-[#204070]"
          >
            Login
          </button>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() =>
              setError('Practice portal: any username works. Enter one of your choice to log in.')
            }
            className="text-[#337ab7] hover:underline"
          >
            Forgot Username
          </button>
          <button
            type="button"
            onClick={() =>
              setError('Practice portal: any password works. Enter one of your choice to log in.')
            }
            className="text-[#337ab7] hover:underline"
          >
            Forgot Password
          </button>
        </div>

        <p className="text-[14px] text-[#616161]">
          <strong className="text-[#212121]">First time login:</strong> If you are a new taxpayer,
          click{' '}
          <button type="button" onClick={onGoToRegister} className="text-[#337ab7] underline">
            here
          </button>{' '}
          to register.
        </p>
      </form>
    </div>
  );
}

// =============================================================================
// 2. REAL GST.GOV.IN POST-LOGIN TAXPAYER DASHBOARD (`taxpayer-dashboard`)
//    Matches services.gst.gov.in/services/auth/fowelcome layout
// =============================================================================
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTHS_FULL = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

function buildLastFivePeriods(activePeriodLabel: string): string[] {
  const parts = activePeriodLabel.trim().split(/\s+/);
  const monthIdx = MONTHS_FULL.findIndex((m) =>
    m.startsWith((parts[0] || '').toLowerCase().slice(0, 3))
  );
  const yearNum = Number.parseInt(parts[1] || '', 10);
  const baseMonth = monthIdx >= 0 ? monthIdx : 10; // default Nov
  const baseYear = Number.isFinite(yearNum) ? yearNum : 2026;

  const out: string[] = [];
  for (let offset = 4; offset >= 0; offset -= 1) {
    let m = baseMonth - offset;
    let y = baseYear;
    while (m < 0) {
      m += 12;
      y -= 1;
    }
    out.push(`${MONTHS_SHORT[m]} - ${y}`);
  }
  return out;
}

function getQuarterLabel(activePeriodLabel: string): string {
  const parts = activePeriodLabel.trim().split(/\s+/);
  const monthIdx = MONTHS_FULL.findIndex((m) =>
    m.startsWith((parts[0] || '').toLowerCase().slice(0, 3))
  );
  const yearNum = Number.parseInt(parts[1] || '', 10);
  const m = monthIdx >= 0 ? monthIdx : 10;
  const y = Number.isFinite(yearNum) ? yearNum : 2026;
  if (m <= 2) return `Jan-Mar ${y}`;
  if (m <= 5) return `Apr-Jun ${y}`;
  if (m <= 8) return `Jul-Sep ${y}`;
  return `Oct-Dec ${y}`;
}

function formatLoginTimestamp(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function GstTaxpayerWelcomeView({
  portal,
  onNavigate,
  onChangeFilingFrequency,
}: {
  portal: GstFullPortalState;
  onNavigate: (target: GstPortalModuleTarget) => void;
  onChangeFilingFrequency?: (freq: 'Monthly' | 'Quarterly (QRMP)') => void;
}) {
  const { profile, activeReturnPeriod } = portal;

  const [loginStamp] = useState(() => formatLoginTimestamp());
  const [showPrefEditor, setShowPrefEditor] = useState(false);
  const [localFreq, setLocalFreq] = useState<'Monthly' | 'Quarterly (QRMP)'>(
    profile.filingFrequency
  );
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showGeocodeBox, setShowGeocodeBox] = useState(false);
  const [geocodeSaved, setGeocodeSaved] = useState(false);

  const displayName = (profile.tradeName || profile.legalName).toUpperCase();
  const periods = useMemo(
    () => buildLastFivePeriods(activeReturnPeriod.periodLabel),
    [activeReturnPeriod.periodLabel]
  );
  const quarterLabel = useMemo(
    () => getQuarterLabel(activeReturnPeriod.periodLabel),
    [activeReturnPeriod.periodLabel]
  );

  const gstr1Statuses = periods.map((label, idx) => ({
    label,
    filed: idx < 4 ? true : activeReturnPeriod.gstr1Status === 'Filed',
  }));
  const gstr3bStatuses = periods.map((label, idx) => ({
    label,
    filed: idx < 4 ? true : activeReturnPeriod.gstr3bStatus === 'Filed',
  }));

  const handleSavePreference = (next: 'Monthly' | 'Quarterly (QRMP)') => {
    setLocalFreq(next);
    onChangeFilingFrequency?.(next);
    setShowPrefEditor(false);
  };

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      {/* Official services.gst.gov.in/services/auth/fowelcome Main Panel */}
      <div className="rounded-[2px] border border-[#e0e0e0] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
        {/* Top Metadata Strip: Last logged in & IP */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efefef] bg-[#fafafa] px-6 py-2.5 text-[12px] text-[#333333]">
          <div>
            Last logged in on{' '}
            <strong className="font-semibold text-[#111111]">{loginStamp}</strong>
          </div>
          <div>
            Currently logged in from IP:{' '}
            <strong className="font-semibold text-[#111111]">223.181.10.1</strong>
          </div>
        </div>

        {/* 2-Column Official Dashboard Layout */}
        <div className="grid grid-cols-1 gap-8 bg-white px-6 py-7 lg:grid-cols-12">
          {/* LEFT 9 COLUMNS: Welcome + Return Filing Preference + Returns Calendar + Callout Boxes */}
          <div className="space-y-5 lg:col-span-9">
            {/* Centered Welcome Heading & Return Filing Preference */}
            <div className="text-center">
              <h1 className="text-[19px] font-normal text-[#333333]">
                Welcome {displayName} to GST Common Portal
              </h1>
              <p className="mt-1.5 text-[13px] text-[#222222]">
                <strong>Return filing preference ({quarterLabel}) :</strong>{' '}
                <span>{localFreq}</span>{' '}
                <button
                  type="button"
                  onClick={() => setShowPrefEditor((prev) => !prev)}
                  className="text-[#1f6fb2] hover:underline"
                >
                  (Change)
                </button>
              </p>

              {showPrefEditor && (
                <div className="mx-auto mt-2.5 inline-flex flex-wrap items-center gap-2 rounded-[2px] border border-[#bcd4ea] bg-white px-3.5 py-2 text-[12px] shadow-2xs">
                  <span className="font-medium text-[#333333]">Select Filing Frequency:</span>
                  <button
                    type="button"
                    onClick={() => handleSavePreference('Monthly')}
                    className={`rounded-[2px] border px-2.5 py-1 font-medium ${
                      localFreq === 'Monthly'
                        ? 'border-[#144a86] bg-[#144a86] text-white'
                        : 'border-[#cccccc] bg-[#f8f9fa] text-[#333333] hover:bg-[#e9ecef]'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSavePreference('Quarterly (QRMP)')}
                    className={`rounded-[2px] border px-2.5 py-1 font-medium ${
                      localFreq === 'Quarterly (QRMP)'
                        ? 'border-[#144a86] bg-[#144a86] text-white'
                        : 'border-[#cccccc] bg-[#f8f9fa] text-[#333333] hover:bg-[#e9ecef]'
                    }`}
                  >
                    Quarterly (QRMP)
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPrefEditor(false)}
                    className="ml-1 text-[#666666] hover:text-[#111111]"
                    aria-label="Close preference editor"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Returns Calendar (Last 5 return periods) */}
            <div className="mx-auto max-w-[740px]">
              <h2 className="mb-2 text-[15px] font-bold text-[#222222]">
                Returns Calendar (Last 5 return periods)
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-center text-[12.5px]">
                  <tbody>
                    {/* GSTR-1 / IFF Row */}
                    <tr>
                      <td className="w-[140px] border border-white/30 bg-[#0B4C8C] px-3 py-3.5 font-semibold text-white">
                        GSTR-1 / IFF
                      </td>
                      {gstr1Statuses.map((cell) => (
                        <td key={`gstr1-${cell.label}`} className="border border-white/30 p-0">
                          <button
                            type="button"
                            onClick={() => onNavigate('gstr-1')}
                            className={`flex h-full w-full flex-col items-center justify-center px-2 py-3 text-white transition-opacity hover:opacity-90 ${
                              cell.filed ? 'bg-[#00B37E]' : 'bg-[#E68A00]'
                            }`}
                          >
                            <span className="font-semibold leading-tight">{cell.label}</span>
                            <span className="mt-1 text-[11.5px] leading-tight">
                              {cell.filed ? 'Filed' : 'To be Filed'}
                            </span>
                          </button>
                        </td>
                      ))}
                    </tr>
                    {/* GSTR-3B Row */}
                    <tr>
                      <td className="w-[140px] border border-white/30 bg-[#0B4C8C] px-3 py-3.5 font-semibold text-white">
                        GSTR-3B
                      </td>
                      {gstr3bStatuses.map((cell) => (
                        <td key={`gstr3b-${cell.label}`} className="border border-white/30 p-0">
                          <button
                            type="button"
                            onClick={() => onNavigate('gstr-3b')}
                            className={`flex h-full w-full flex-col items-center justify-center px-2 py-3 text-white transition-opacity hover:opacity-90 ${
                              cell.filed ? 'bg-[#00B37E]' : 'bg-[#E68A00]'
                            }`}
                          >
                            <span className="font-semibold leading-tight">{cell.label}</span>
                            <span className="mt-1 text-[11.5px] leading-tight">
                              {cell.filed ? 'Filed' : 'To be Filed'}
                            </span>
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Official Italic Callout Box 1: Navigation Panel Hint */}
            <div className="mx-auto max-w-[600px] border border-[#dcdcdc] bg-white px-5 py-2.5 text-center text-[13px] italic text-[#444444]">
              You can navigate to your chosen page through navigation panel given below
            </div>

            {/* Official Italic Callout Box 2: Geocode Address Facility */}
            <div className="mx-auto max-w-[600px] border border-[#dcdcdc] bg-white px-5 py-3.5 text-[13px] italic leading-relaxed text-[#333333]">
              A facility is provided to you to Geocode the existing business addresses saved in GST
              system. Kindly click on Continue to update the Geocoded Addresses. Please note that
              the existing addresses appearing in the GST system/Registration Certificate will not
              be impacted.{' '}
              <button
                type="button"
                onClick={() => setShowGeocodeBox((prev) => !prev)}
                className="inline-flex items-center gap-1 font-medium not-italic text-[#1f6fb2] hover:underline"
              >
                Continue
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1f6fb2] text-white">
                  <ChevronRight className="h-3 w-3" />
                </span>
              </button>

              {showGeocodeBox && (
                <div className="mt-3 rounded-[2px] border border-[#cfe2f3] bg-white p-3.5 text-[12px] not-italic text-[#222222]">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1f6fb2]" />
                    <div className="flex-1 space-y-1.5">
                      <div className="font-semibold text-[#14315d]">
                        Principal Place of Business — Geocoding (Practice Mode)
                      </div>
                      <p className="text-[#444444]">{profile.address}</p>
                      <p className="font-mono text-[11.5px] text-[#555555]">
                        Detected Coordinates: 9.9312° N, 76.2673° E ({profile.district},{' '}
                        {profile.stateName})
                      </p>
                      {geocodeSaved ? (
                        <p className="font-semibold text-[#1b7a3d]">
                          Geocoded address updated successfully in practice mode.
                        </p>
                      ) : (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setGeocodeSaved(true)}
                            className="rounded-[2px] bg-[#144a86] px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-[#0e3663]"
                          >
                            Accept Geocoded Address
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowGeocodeBox(false)}
                            className="rounded-[2px] border border-[#cccccc] px-3 py-1 text-[11.5px] text-[#444444] hover:bg-[#f2f2f2]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* RIGHT 3 COLUMNS: Taxpayer Trade Name, GSTIN, View Profile & Quick Links */}
          <div className="border-t border-[#eaeaea] pt-4 lg:col-span-3 lg:border-t-0 lg:pl-4 lg:pt-0">
            <div className="border-b border-[#e0e0e0] pb-3">
              <div className="text-[13px] font-bold uppercase tracking-wide text-[#222222]">
                {displayName}
              </div>
              <div className="mt-1 font-mono text-[13px] font-bold text-[#222222]">
                {profile.gstin}
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal((prev) => !prev)}
                className="mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#1f6fb2] hover:underline"
              >
                View Profile
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1f6fb2] text-white">
                  <ChevronRight className="h-3 w-3" />
                </span>
              </button>
            </div>

            {showProfileModal && (
              <div className="mt-3 rounded-[2px] border border-[#cfe2f3] bg-white p-3 text-[11.5px] text-[#333333] shadow-2xs">
                <div className="mb-1.5 flex items-center justify-between border-b border-[#eeeeee] pb-1">
                  <span className="font-semibold text-[#14315d]">Taxpayer Profile</span>
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(false)}
                    className="text-[#666666] hover:text-[#111111]"
                    aria-label="Close profile"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  <div>
                    <span className="text-[#666666]">Legal Name:</span>{' '}
                    <strong>{profile.legalName}</strong>
                  </div>
                  <div>
                    <span className="text-[#666666]">State:</span>{' '}
                    <strong>
                      {profile.stateName} ({profile.stateCode})
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#666666]">District:</span>{' '}
                    <strong>{profile.district}</strong>
                  </div>
                  <div>
                    <span className="text-[#666666]">Constitution:</span>{' '}
                    <strong>{profile.constitution}</strong>
                  </div>
                  <div>
                    <span className="text-[#666666]">Effective Date:</span>{' '}
                    <strong>{profile.registrationDate}</strong>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-4">
              <h2 className="mb-3 text-center text-[14px] font-medium text-[#333333]">
                Quick Links
              </h2>
              <ul className="space-y-2.5 text-[12.5px]">
                {[
                  { label: 'Check Cash Balance', target: 'ledgers' as GstPortalModuleTarget },
                  { label: 'Liability ledger', target: 'ledgers' as GstPortalModuleTarget },
                  { label: 'Credit ledger', target: 'ledgers' as GstPortalModuleTarget },
                  {
                    label: 'Electronic Credit Reversal and Re-claimed Statement',
                    target: 'ledgers' as GstPortalModuleTarget,
                  },
                  {
                    label: 'Negative Liability Statement - Regular Taxpayers',
                    target: 'ledgers' as GstPortalModuleTarget,
                  },
                  {
                    label: 'RCM Liability/ITC Statement',
                    target: 'ledgers' as GstPortalModuleTarget,
                  },
                  {
                    label: 'Application for Unbarring Returns',
                    target: 'returns-dashboard' as GstPortalModuleTarget,
                  },
                ].map((link) => (
                  <li key={link.label}>
                    <button
                      type="button"
                      onClick={() => onNavigate(link.target)}
                      className="text-left leading-snug text-[#1f6fb2] hover:underline"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 2B. REAL GST.GOV.IN DASHBOARD TAB (`services.gst.gov.in/services/auth/dashboard`)
//     6-Row Ledger Balance + FILE RETURNS / PAY TAX + View Turnover Details +
//     Right Sidebar with Notices/Orders & Saved Forms tabs
// =============================================================================
export function GstTaxpayerDashboardView({
  portal,
  onNavigate,
}: {
  portal: GstFullPortalState;
  onNavigate: (target: GstPortalModuleTarget) => void;
}) {
  const { profile, cashLedger, creditLedger, activeReturnPeriod } = portal;
  const setoff = computeGstr3bSetOff(activeReturnPeriod, cashLedger, creditLedger);
  const liab =
    activeReturnPeriod.gstr3bStatus === 'Filed'
      ? { igst: 0, cgst: 0, sgst: 0, cess: 0 }
      : setoff.totalLiability;

  const [rightTab, setRightTab] = useState<'notices' | 'saved'>('notices');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [turnoverFy, setTurnoverFy] = useState<'2025-26' | '2026-27'>('2025-26');
  const [showTurnoverModal, setShowTurnoverModal] = useState(false);
  const [todayStr] = useState(() => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  });

  const displayName = (profile.tradeName || profile.legalName).toUpperCase();

  const ledgerRows = [
    {
      label: 'Electronic Liability Register (Return related)',
      igst: liab.igst,
      cgst: liab.cgst,
      sgst: liab.sgst,
      cess: liab.cess,
    },
    {
      label: 'Electronic Cash Ledger',
      igst: cashLedger.igst,
      cgst: cashLedger.cgst,
      sgst: cashLedger.sgst,
      cess: cashLedger.cess,
    },
    {
      label: 'Electronic Credit Ledger',
      igst: creditLedger.igst,
      cgst: creditLedger.cgst,
      sgst: creditLedger.sgst,
      cess: creditLedger.cess,
    },
    {
      label: 'Electronic Credit Reversal and Re-claimed Statement',
      igst: 0,
      cgst: 0,
      sgst: 0,
      cess: 0,
    },
    {
      label: 'RCM Liability/ITC Statement',
      igst: 0,
      cgst: 0,
      sgst: 0,
      cess: 0,
    },
    {
      label: 'Negative liability statement - Regular Taxpayers',
      igst: 0,
      cgst: 0,
      sgst: 0,
      cess: 0,
    },
  ];

  const turnoverData =
    turnoverFy === '2025-26'
      ? {
          finalTurnover: '1,52,81,503.78',
          estimatedTurnover: '1,66,70,731.40',
          filedTurnover: '1,52,81,503.78',
        }
      : {
          finalTurnover: '98,45,210.00',
          estimatedTurnover: '1,12,40,000.00',
          filedTurnover: '98,45,210.00',
        };

  const handleDownloadLedgers = () => {
    const csvLines = [
      'Ledger Name,IGST,CGST,SGST,CESS',
      ...ledgerRows.map((r) => `"${r.label}",${r.igst},${r.cgst},${r.sgst},${r.cess}`),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GST_Ledger_Balance_${profile.gstin}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-[2px] border border-[#e0e0e0] bg-white p-6 text-[13px] text-[#222222] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* LEFT 9 COLUMNS: Ledger Balance + Action Buttons + View Turnover Details */}
        <div className="space-y-6 lg:col-span-9">
          {/* Ledger Balance Header */}
          <div>
            <div className="mb-3 flex flex-wrap items-baseline gap-4 border-b border-[#dcdcdc] pb-2">
              <h1 className="text-[22px] font-normal text-[#333333]">Ledger Balance</h1>
              <span className="border-l border-[#cccccc] pl-4 text-[13px] font-semibold text-[#222222]">
                {todayStr}
              </span>
              <button
                type="button"
                onClick={handleDownloadLedgers}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[#1f6fb2] hover:underline"
              >
                Download
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1f6fb2] text-white">
                  <ChevronRight className="h-3 w-3" />
                </span>
              </button>
            </div>

            {/* Official 6-Row Borderless Striped Ledger Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#c9c9c9] text-[#222222]">
                    <th className="px-4 py-3 text-left font-semibold" />
                    <th className="px-4 py-3 text-right font-semibold">IGST (₹)</th>
                    <th className="px-4 py-3 text-right font-semibold">CGST (₹)</th>
                    <th className="px-4 py-3 text-right font-semibold">SGST (₹)</th>
                    <th className="px-4 py-3 text-right font-semibold">CESS (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerRows.map((row, idx) => (
                    <tr
                      key={row.label}
                      onClick={() => onNavigate('ledgers')}
                      className={`cursor-pointer transition-colors hover:bg-[#eaf2fb] ${
                        idx % 2 === 0 ? 'bg-[#f4f4f4]' : 'bg-[#e6e6e6]'
                      }`}
                    >
                      <td className="px-4 py-3 font-medium text-[#222222]">{row.label}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#222222]">
                        {Math.round(row.igst).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#222222]">
                        {Math.round(row.cgst).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#222222]">
                        {Math.round(row.sgst).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#222222]">
                        {Math.round(row.cess).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Official Centered Action Buttons: FILE RETURNS > | PAY TAX > */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('returns-dashboard')}
                className="inline-flex h-[36px] min-w-[140px] items-center justify-center gap-1 rounded-[2px] bg-[#1c4b8f] px-5 text-[12px] font-semibold uppercase tracking-wide text-white hover:bg-[#14376b]"
              >
                FILE RETURNS &rsaquo;
              </button>
              <button
                type="button"
                onClick={() => onNavigate('create-challan')}
                className="inline-flex h-[36px] min-w-[116px] items-center justify-center gap-1 rounded-[2px] bg-[#1c4b8f] px-5 text-[12px] font-semibold uppercase tracking-wide text-white hover:bg-[#14376b]"
              >
                PAY TAX &rsaquo;
              </button>
            </div>
          </div>

          {/* View Turnover Details Section (Exact Match to Photo 3) */}
          <div className="border-t border-[#dcdcdc] pt-5">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 className="text-[15px] font-bold text-[#222222]">
                View Turnover Details of {profile.gstin}
              </h2>
              <span className="border-l border-[#cccccc] pl-3 text-[13px] text-[#1f6fb2] underline">
                Advisory
              </span>
            </div>

            <div className="mb-3 flex items-center gap-3 text-[13px]">
              <label htmlFor="gst-turnover-fy" className="font-semibold text-[#222222]">
                Financial Year
              </label>
              <select
                id="gst-turnover-fy"
                value={turnoverFy}
                onChange={(e) => setTurnoverFy(e.target.value as '2025-26' | '2026-27')}
                className="h-[32px] rounded-[2px] border border-[#cccccc] bg-white px-3 text-[13px]"
              >
                <option value="2025-26">2025-26</option>
                <option value="2026-27">2026-27</option>
              </select>
            </div>

            <div className="mb-3 max-w-[440px] space-y-2">
              <div className="bg-[#cfcfcf] px-3.5 py-2 text-[13px] font-semibold text-[#222222]">
                Final Turnover : ₹ {turnoverData.finalTurnover}
              </div>
              <div className="bg-[#cfcfcf] px-3.5 py-2 text-[13px] font-semibold text-[#222222]">
                Final Aggregate Turnover : ₹ {turnoverData.finalTurnover}
              </div>
            </div>

            <div className="mb-1 text-right text-[11.5px] font-medium text-[#444444]">
              (Amount in ₹)
            </div>
            <div className="overflow-x-auto border border-[#dcdcdc] bg-white">
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#dcdcdc] bg-[#ebebeb] text-[#222222]">
                    <th className="border-r border-[#dcdcdc] px-4 py-2.5 text-left font-semibold" />
                    <th className="border-r border-[#dcdcdc] px-4 py-2.5 text-center font-semibold">
                      Estimated
                    </th>
                    <th className="px-4 py-2.5 text-center font-semibold">
                      Based on Returns Filed
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#dcdcdc]">
                    <td className="border-r border-[#dcdcdc] px-4 py-3 font-semibold text-[#222222]">
                      Turnover
                    </td>
                    <td className="border-r border-[#dcdcdc] px-4 py-3 text-center">
                      <div className="font-semibold text-[#222222]">
                        {turnoverData.estimatedTurnover}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTurnoverModal((prev) => !prev)}
                        className="mt-1.5 rounded-[2px] bg-[#1c4b8f] px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-[#14376b]"
                      >
                        View/Update
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-[#222222]">
                      {turnoverData.filedTurnover}
                    </td>
                  </tr>
                  <tr>
                    <td className="border-r border-[#dcdcdc] px-4 py-3 font-semibold text-[#222222]">
                      Aggregate Turnover (PAN Based)
                    </td>
                    <td className="border-r border-[#dcdcdc] px-4 py-3 text-center font-semibold text-[#222222]">
                      {turnoverData.estimatedTurnover}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-[#222222]">
                      {turnoverData.filedTurnover}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {showTurnoverModal && (
              <div className="mt-3 rounded-[2px] border border-[#cfe2f3] bg-white p-3 text-[12px] text-[#333333]">
                <div className="flex items-center justify-between">
                  <strong className="text-[#14315d]">
                    Turnover Estimation Summary ({turnoverFy} — Practice Mode)
                  </strong>
                  <button
                    type="button"
                    onClick={() => setShowTurnoverModal(false)}
                    className="text-[#666666] hover:text-[#111111]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1 text-[#555555]">
                  Calculated from filed GSTR-3B Table 3.1(a)/(b)/(c)/(e) outward supplies across
                  PAN <strong>{profile.pan}</strong>.
                </p>
              </div>
            )}

            <div className="mt-3 space-y-1 text-[12px]">
              <p>
                <span className="font-semibold text-[#1f6fb2] underline">Click here</span>{' '}
                <strong className="text-[#222222]">to know Turnover Calculation Methodology</strong>
              </p>
              <p className="font-medium text-[#b91c1c]">
                Note - The values displayed above are as on {todayStr}. Turnover value is updated
                dynamically as per filing of returns. Aggregate turnover is updated dynamically
                based upon the filings done by all GSTINs under the same PAN.
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT 3 COLUMNS: Taxpayer Trade Name, GSTIN, View Profile + Notices/Orders | Saved Forms */}
        <div className="border-t border-[#e0e0e0] pt-4 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <div className="border-b border-[#e0e0e0] pb-3">
            <div className="text-[13px] font-bold uppercase tracking-wide text-[#222222]">
              {displayName}
            </div>
            <div className="mt-1 font-mono text-[13px] font-bold text-[#222222]">
              {profile.gstin}
            </div>
            <button
              type="button"
              onClick={() => setShowProfileModal((prev) => !prev)}
              className="mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#1f6fb2] hover:underline"
            >
              View Profile
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1f6fb2] text-white">
                <ChevronRight className="h-3 w-3" />
              </span>
            </button>
          </div>

          {showProfileModal && (
            <div className="mt-3 rounded-[2px] border border-[#cfe2f3] bg-white p-3 text-[11.5px] text-[#333333] shadow-2xs">
              <div className="mb-1.5 flex items-center justify-between border-b border-[#eeeeee] pb-1">
                <span className="font-semibold text-[#14315d]">Taxpayer Profile</span>
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="text-[#666666] hover:text-[#111111]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-1">
                <div>
                  <span className="text-[#666666]">Legal Name:</span>{' '}
                  <strong>{profile.legalName}</strong>
                </div>
                <div>
                  <span className="text-[#666666]">State:</span>{' '}
                  <strong>
                    {profile.stateName} ({profile.stateCode})
                  </strong>
                </div>
                <div>
                  <span className="text-[#666666]">Constitution:</span>{' '}
                  <strong>{profile.constitution}</strong>
                </div>
                <div>
                  <span className="text-[#666666]">Effective Date:</span>{' '}
                  <strong>{profile.registrationDate}</strong>
                </div>
              </div>
            </div>
          )}

          {/* Notices/Orders | Saved Forms Tabs (Exact Match to Photo 2) */}
          <div className="mt-4">
            <div className="flex border-b border-[#dcdcdc] text-[12.5px]">
              <button
                type="button"
                onClick={() => setRightTab('notices')}
                className={`flex-1 pb-2 text-center font-medium transition-colors ${
                  rightTab === 'notices'
                    ? 'border-b-2 border-[#00B37E] text-[#222222]'
                    : 'text-[#666666] hover:text-[#222222]'
                }`}
              >
                Notices/Orders
              </button>
              <button
                type="button"
                onClick={() => setRightTab('saved')}
                className={`flex-1 pb-2 text-center font-medium transition-colors ${
                  rightTab === 'saved'
                    ? 'border-b-2 border-[#00B37E] text-[#222222]'
                    : 'text-[#666666] hover:text-[#222222]'
                }`}
              >
                Saved Forms
              </button>
            </div>

            {rightTab === 'notices' ? (
              <div className="pt-3 text-[12.5px] leading-relaxed text-[#333333]">
                To view all the notices and orders issued by the tax authorities, kindly click on
                this hyperlink:{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('track-status')}
                  className="inline-flex items-center gap-1 font-medium text-[#1f6fb2] hover:underline"
                >
                  Notices and Orders
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1f6fb2] text-white">
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-2 pt-3 text-[12px] text-[#333333]">
                <div className="rounded-[2px] border border-[#dcdcdc] bg-white p-2.5">
                  <div className="font-semibold text-[#14315d]">GST REG-01 (Draft)</div>
                  <div className="text-[11px] text-[#666666]">Application for New Registration</div>
                  <button
                    type="button"
                    onClick={() => onNavigate('saved-applications')}
                    className="mt-1.5 text-[11.5px] font-medium text-[#1f6fb2] hover:underline"
                  >
                    Open Saved Applications &rsaquo;
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 3. REAL GST.GOV.IN ELECTRONIC LEDGERS (`ledgers`)
// =============================================================================
export function GstLedgersView({
  portal,
  onNavigate,
}: {
  portal: GstFullPortalState;
  onNavigate: (target: GstPortalModuleTarget) => void;
}) {
  const [activeTab, setActiveTab] = useState<'cash' | 'credit' | 'liability'>('cash');
  const setoff = computeGstr3bSetOff(
    portal.activeReturnPeriod,
    portal.cashLedger,
    portal.creditLedger,
  );

  return (
    <div className="space-y-4 text-[13px]">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#2c4e86] px-4 py-2.5 text-white">
        <h1 className="text-[14px] font-semibold">
          Electronic Ledgers — GSTIN: {portal.profile.gstin}
        </h1>
        <button
          type="button"
          onClick={() => onNavigate('create-challan')}
          className="rounded-[2px] bg-white px-3 py-1 text-[11px] font-semibold uppercase text-[#14315d] hover:bg-[#eef3f8]"
        >
          CREATE CHALLAN
        </button>
      </div>

      {/* Classic gst.gov.in Horizontal Tabs */}
      <div className="flex flex-wrap border-b border-[#cccccc]">
        {[
          { key: 'cash' as const, label: 'Electronic Cash Ledger' },
          { key: 'credit' as const, label: 'Electronic Credit Ledger' },
          { key: 'liability' as const, label: 'Electronic Liability Register' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`border border-b-0 px-4 py-2 text-[12.5px] font-semibold ${activeTab === t.key
              ? 'border-[#14315d] bg-[#14315d] text-white'
              : 'border-[#d6d6d6] bg-[#f2f4f8] text-[#333333] hover:bg-[#e8edf5]'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'cash' && (
        <div className="border border-[#d6d6d6] bg-white p-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 border border-[#d6d6d6] bg-[#f7f9fc] p-3 text-[12px] sm:grid-cols-4">
            <div>IGST: <strong>{formatGstRupee(portal.cashLedger.igst)}</strong></div>
            <div>CGST: <strong>{formatGstRupee(portal.cashLedger.cgst)}</strong></div>
            <div>SGST: <strong>{formatGstRupee(portal.cashLedger.sgst)}</strong></div>
            <div>CESS: <strong>{formatGstRupee(portal.cashLedger.cess)}</strong></div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
              <thead>
                <tr className="bg-[#f2f4f8]">
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Date</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Reference No.</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Description</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Transaction Type</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">IGST (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">CGST (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">SGST (₹)</th>
                </tr>
              </thead>
              <tbody>
                {portal.cashTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">{tx.date}</td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 font-mono text-[#1f5d9c]">
                      {tx.refNo}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">{tx.description}</td>
                    <td
                      className={`border border-[#d6d6d6] px-3 py-1.5 font-semibold ${tx.type === 'Credit' ? 'text-[#1b7a3d]' : 'text-[#cc0000]'
                        }`}
                    >
                      {tx.type}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(tx.igst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(tx.cgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(tx.sgst)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'credit' && (
        <div className="border border-[#d6d6d6] bg-white p-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 border border-[#d6d6d6] bg-[#f7f9fc] p-3 text-[12px] sm:grid-cols-4">
            <div>IGST ITC: <strong>{formatGstRupee(portal.creditLedger.igst)}</strong></div>
            <div>CGST ITC: <strong>{formatGstRupee(portal.creditLedger.cgst)}</strong></div>
            <div>SGST ITC: <strong>{formatGstRupee(portal.creditLedger.sgst)}</strong></div>
            <div>CESS ITC: <strong>{formatGstRupee(portal.creditLedger.cess)}</strong></div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
              <thead>
                <tr className="bg-[#f2f4f8]">
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Date</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Reference / ARN</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Description</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Dr / Cr</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">IGST (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">CGST (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">SGST (₹)</th>
                </tr>
              </thead>
              <tbody>
                {portal.creditTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">{tx.date}</td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 font-mono text-[#1f5d9c]">
                      {tx.refNo}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">{tx.description}</td>
                    <td
                      className={`border border-[#d6d6d6] px-3 py-1.5 font-semibold ${tx.type === 'Credit' ? 'text-[#1b7a3d]' : 'text-[#b45309]'
                        }`}
                    >
                      {tx.type}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(tx.igst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(tx.cgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(tx.sgst)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'liability' && (
        <div className="border border-[#d6d6d6] bg-white p-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
              <thead>
                <tr className="bg-[#f2f4f8]">
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Tax Head</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Return Liability</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Discharged via ITC</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Discharged via Cash</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {(['igst', 'cgst', 'sgst', 'cess'] as const).map((h) => (
                  <tr key={h}>
                    <td className="border border-[#d6d6d6] px-3 py-2 font-semibold uppercase">
                      {h}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(setoff.totalLiability[h])}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(setoff.paidThroughItc[h])}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(setoff.taxPayableInCash[h])}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 font-semibold">
                      {portal.activeReturnPeriod.gstr3bStatus === 'Filed' ? (
                        <span className="text-[#1b7a3d]">Discharged</span>
                      ) : (
                        <span className="text-[#b45309]">Pending GSTR-3B</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// MY PROFILE (`taxpayer-profile`): the sample business's registration details
// =============================================================================
export function GstTaxpayerProfileView({
  portal,
  onNavigate,
}: {
  portal: GstFullPortalState;
  onNavigate: (target: GstPortalModuleTarget) => void;
}) {
  const p = portal.profile;
  const [section, setSection] = useState<'registration' | 'business' | 'contact'>('registration');
  const menu = [
    { key: 'registration', label: 'Registration Details' },
    { key: 'business', label: 'Place and Nature of Business' },
    { key: 'contact', label: 'Authorized Signatory & Contacts' },
  ] as const;

  return (
    <div className="pb-6 text-[14px] text-[#212121]">
      <GstPageHeading>My Profile</GstPageHeading>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[240px_1fr]">
        <ul className="h-fit border border-[#DDDDDD] bg-[#F5F5F5]">
          {menu.map((item) => (
            <li key={item.key} className="border-b border-[#DDDDDD] last:border-b-0">
              <button
                type="button"
                aria-current={section === item.key}
                onClick={() => setSection(item.key)}
                className={`w-full px-3 py-2.5 text-left ${
                  section === item.key
                    ? 'bg-[#2C4E86] text-white'
                    : 'text-[#0B1E59] hover:bg-white'
                }`}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>

        <div>
          <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1 border border-[#DDDDDD] px-3 py-2">
            <span>
              GSTIN: <strong className="font-mono">{p.gstin}</strong>
            </span>
            <span>
              Status: <strong className="text-[#3C763D]">Active</strong>
            </span>
            <span className="text-[12px] text-[#616161]">Practice taxpayer · fictional data</span>
          </div>

          {section === 'registration' && (
            <GstDetailGrid
              items={[
                { label: 'Legal Name of Business', value: p.legalName },
                { label: 'Trade Name', value: p.tradeName },
                { label: 'PAN', value: <span className="font-mono">{p.pan}</span> },
                { label: 'Constitution of Business', value: p.constitution },
                { label: 'Taxpayer Type', value: p.taxpayerType },
                { label: 'Effective Date of Registration', value: p.registrationDate },
                { label: 'Return Filing Frequency', value: p.filingFrequency },
                { label: 'State Jurisdiction', value: `${p.stateName} (${p.stateCode}) - ${p.district}` },
                { label: 'Centre Jurisdiction', value: 'Practice Commissionerate, Range-I' },
              ]}
            />
          )}

          {section === 'business' && (
            <>
              <GstDetailGrid
                columns={2}
                items={[
                  { label: 'Principal Place of Business', value: p.address },
                  { label: 'Nature of Possession of Premises', value: 'Own' },
                  { label: 'Nature of Business Activities', value: 'Wholesale Business, Retail Business' },
                  { label: 'Additional Places of Business', value: 'NA' },
                ]}
              />
            </>
          )}

          {section === 'contact' && (
            <GstDetailGrid
              columns={2}
              items={[
                { label: 'Primary Authorized Signatory', value: p.authorizedSignatory },
                { label: 'Username', value: <span className="font-mono">{p.username}</span> },
                { label: 'Registered Mobile Number', value: '9XXXXX0001' },
                {
                  label: 'Registered Email Address',
                  value: `${p.username.slice(0, 2).toUpperCase()}XXXXXXX@XXXXXX.IN`,
                },
              ]}
            />
          )}

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => onNavigate('reg-services')}
              className="h-[34px] rounded-none border border-[#CCCCCC] bg-white px-[25px] text-[14px] uppercase text-[#333333] hover:bg-[#E6E6E6]"
            >
              Amend Registration
            </button>
            <button
              type="button"
              onClick={() => onNavigate('taxpayer-dashboard')}
              className="h-[34px] rounded-none border border-[#264373] bg-[#2C4E86] px-[25px] text-[14px] uppercase text-white hover:bg-[#204070]"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
