'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  computeGstr3bSetOff,
  formatGstRupee,
  sumTaxHeads,
  type GstFullPortalState,
} from './gst-portal-types';
import { GstDetailGrid, GstPageHeading } from './gst-portal-ui';

export type GstPortalModuleTarget =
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
// =============================================================================
export function GstTaxpayerDashboardView({
  portal,
  onNavigate,
}: {
  portal: GstFullPortalState;
  onNavigate: (target: GstPortalModuleTarget) => void;
}) {
  const { profile, cashLedger, creditLedger, activeReturnPeriod, filedReturnHistory } = portal;
  const setoff = computeGstr3bSetOff(activeReturnPeriod, cashLedger, creditLedger);
  const liab =
    activeReturnPeriod.gstr3bStatus === 'Filed'
      ? { igst: 0, cgst: 0, sgst: 0, cess: 0 }
      : setoff.totalLiability;

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      {/* Top Welcome Bar (Matches real gst.gov.in Dashboard header) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#cfe2f3] bg-[#edf4fc] px-4 py-2.5 text-[12.5px]">
        <div>
          <span className="font-semibold text-[#14315d]">Welcome {profile.legalName}</span>
          <span className="mx-2 text-[#999999]">|</span>
          <span>{profile.tradeName}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[12px]">
          <span>
            GSTIN: <strong className="font-mono text-[#14315d]">{profile.gstin}</strong>
          </span>
          <span>
            Filing Frequency: <strong>{profile.filingFrequency}</strong>
          </span>
          <button
            type="button"
            onClick={() => onNavigate('taxpayer-profile')}
            className="h-[28px] rounded-none border border-[#264373] bg-[#2C4E86] px-3 text-[12px] uppercase text-white hover:bg-[#204070]"
          >
            View Profile
          </button>
        </div>
      </div>

      {/* 4-Color Semantic Ledger Summary Tiles (GST Simulator Style) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('ledgers')}
          className="border border-[#d6d6d6] bg-white text-left transition-shadow hover:shadow-md"
        >
          <div className="bg-[#2B4E84] px-3.5 py-2 text-[12px] font-semibold uppercase text-white">
            Electronic Liability
          </div>
          <div className="px-3.5 py-3">
            <div className="text-[20px] font-bold text-[#2B4E84]">
              {formatGstRupee(sumTaxHeads(liab))}
            </div>
            <div className="mt-0.5 text-[11px] text-[#666666]">Return-related liability</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ledgers')}
          className="border border-[#d6d6d6] bg-white text-left transition-shadow hover:shadow-md"
        >
          <div className="bg-[#35BD97] px-3.5 py-2 text-[12px] font-semibold uppercase text-white">
            Electronic Cash Ledger
          </div>
          <div className="px-3.5 py-3">
            <div className="text-[20px] font-bold text-[#1b7a3d]">
              {formatGstRupee(sumTaxHeads(cashLedger))}
            </div>
            <div className="mt-0.5 text-[11px] text-[#666666]">Available cash balance</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ledgers')}
          className="border border-[#d6d6d6] bg-white text-left transition-shadow hover:shadow-md"
        >
          <div className="bg-[#18C3BD] px-3.5 py-2 text-[12px] font-semibold uppercase text-white">
            Electronic Credit Ledger
          </div>
          <div className="px-3.5 py-3">
            <div className="text-[20px] font-bold text-[#0e6b67]">
              {formatGstRupee(sumTaxHeads(creditLedger))}
            </div>
            <div className="mt-0.5 text-[11px] text-[#666666]">Available ITC balance</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('returns-dashboard')}
          className="border border-[#d6d6d6] bg-white text-left transition-shadow hover:shadow-md"
        >
          <div className="bg-[#F09B0A] px-3.5 py-2 text-[12px] font-semibold uppercase text-white">
            Active Return Period
          </div>
          <div className="px-3.5 py-3">
            <div className="text-[16px] font-bold text-[#222222]">
              {activeReturnPeriod.periodLabel}
            </div>
            <div className="mt-0.5 text-[11px] text-[#666666]">
              GSTR-1: <strong>{activeReturnPeriod.gstr1Status}</strong> &bull; 3B:{' '}
              <strong>{activeReturnPeriod.gstr3bStatus}</strong>
            </div>
          </div>
        </button>
      </div>

      {/* Main 2-Column Real gst.gov.in Dashboard Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left 9 Columns: Ledger Balance Table + Action Buttons + Return Filing Status */}
        <div className="space-y-4 lg:col-span-9">
          {/* Official Ledger Balance Box */}
          <div className="border border-[#d6d6d6] bg-white">
            <div className="bg-[#2c4e86] px-4 py-2 text-[13px] font-semibold text-white">
              Ledger Balance
            </div>
            <div className="overflow-x-auto p-3">
              <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
                <thead>
                  <tr className="bg-[#f2f4f8] text-[#222222]">
                    <th className="border border-[#d6d6d6] px-3 py-2 text-left font-semibold">
                      Ledger Name
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                      IGST (₹)
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                      CGST (₹)
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                      SGST (₹)
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                      CESS (₹)
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                      Total (₹)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-[#d6d6d6] px-3 py-2 font-medium text-[#1f5d9c]">
                      Electronic Liability Register (Return Related)
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(liab.igst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(liab.cgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(liab.sgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(liab.cess)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                      {formatGstRupee(sumTaxHeads(liab))}
                    </td>
                  </tr>
                  <tr className="bg-[#fafbfd]">
                    <td className="border border-[#d6d6d6] px-3 py-2 font-medium text-[#1f5d9c]">
                      Electronic Cash Ledger
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(cashLedger.igst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(cashLedger.cgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(cashLedger.sgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(cashLedger.cess)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold text-[#1b7a3d]">
                      {formatGstRupee(sumTaxHeads(cashLedger))}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#d6d6d6] px-3 py-2 font-medium text-[#1f5d9c]">
                      Electronic Credit Ledger
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(creditLedger.igst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(creditLedger.cgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(creditLedger.sgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(creditLedger.cess)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold text-[#14315d]">
                      {formatGstRupee(sumTaxHeads(creditLedger))}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Official gst.gov.in Rectangular Navy Action Buttons Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { label: 'RETURN DASHBOARD', target: 'returns-dashboard' as GstPortalModuleTarget },
              { label: 'CREATE CHALLAN', target: 'create-challan' as GstPortalModuleTarget },
              { label: 'VIEW LEDGERS', target: 'ledgers' as GstPortalModuleTarget },
              { label: 'E-WAY BILL SYSTEM', target: 'eway-bill' as GstPortalModuleTarget },
              { label: 'E-INVOICE (IRP)', target: 'e-invoice' as GstPortalModuleTarget },
              { label: 'AMENDMENT / LUT / CANCEL', target: 'reg-services' as GstPortalModuleTarget },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => onNavigate(btn.target)}
                className="h-[46px] rounded-[2px] bg-[#14315d] px-4 text-[12px] font-semibold uppercase tracking-wide text-white hover:bg-[#0e2447]"
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Last 5 Return Status Table (Official gst.gov.in style) */}
          <div className="border border-[#d6d6d6] bg-white">
            <div className="bg-[#2c4e86] px-4 py-2 text-[13px] font-semibold text-white">
              Last 5 Return Filing Details
            </div>
            <div className="overflow-x-auto p-3">
              <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
                <thead>
                  <tr className="bg-[#f2f4f8]">
                    <th className="border border-[#d6d6d6] px-3 py-2 text-left font-semibold">
                      Return Type
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-left font-semibold">
                      Tax Period
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-left font-semibold">
                      ARN
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-left font-semibold">
                      Date of Filing
                    </th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-left font-semibold">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filedReturnHistory.slice(0, 5).map((item) => (
                    <tr key={`${item.arn}-${item.returnType}`}>
                      <td className="border border-[#d6d6d6] px-3 py-1.5 font-semibold">
                        {item.returnType}
                      </td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5">{item.period}</td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5 font-mono text-[#1f5d9c]">
                        {item.arn}
                      </td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5">{item.filedDate}</td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5 font-semibold text-[#1b7a3d]">
                        {item.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right 3 Columns: Official Quick Links Panel */}
        <div className="space-y-4 lg:col-span-3">
          <div className="border border-[#d6d6d6] bg-white">
            <div className="bg-[#2c4e86] px-3.5 py-2 text-[13px] font-semibold text-white">
              Quick Links
            </div>
            <ul className="divide-y divide-[#e6e6e6] text-[12px]">
              {[
                { label: 'File Returns (GSTR-1 / 3B)', target: 'returns-dashboard' as GstPortalModuleTarget },
                { label: 'View GSTR-2B ITC Statement', target: 'gstr-2b' as GstPortalModuleTarget },
                { label: 'Create Challan (PMT-06)', target: 'create-challan' as GstPortalModuleTarget },
                { label: 'Check Cash / Credit Balance', target: 'ledgers' as GstPortalModuleTarget },
                { label: 'New Registration (REG-01)', target: 'new-registration' as GstPortalModuleTarget },
                { label: 'Amendment / LUT (RFD-11)', target: 'reg-services' as GstPortalModuleTarget },
                { label: 'Track Application Status', target: 'track-status' as GstPortalModuleTarget },
                { label: 'Search Taxpayer (GSTIN)', target: 'search-taxpayer' as GstPortalModuleTarget },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.target)}
                    className="block w-full px-3.5 py-2.5 text-left text-[#1f5d9c] hover:bg-[#f2f6fb] hover:underline"
                  >
                    &rsaquo; {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-[#d6d6d6] bg-white">
            <div className="bg-[#2c4e86] px-3.5 py-2 text-[13px] font-semibold text-white">
              Taxpayer Profile
            </div>
            <div className="space-y-1.5 p-3.5 text-[11.5px] text-[#333333]">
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
