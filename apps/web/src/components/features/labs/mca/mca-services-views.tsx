'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Landmark,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { validateEmail, validateFictionalDin } from '@/lib/lab-validation';
import { useToast } from '@/hooks/use-toast';
import {
  formatMcaRupee,
  type McaApplicationRecord,
  type McaMasterCompanyRecord,
  type McaPortalSessionState,
  type McaPortalView,
} from './mca-types';

const CAPTCHA_POOL = ['M3K8P2', 'V3N7C4', 'R9T2B6', 'K5M4W8'];

// =============================================================================
// 1. MCA21 V3 SIGN IN (`mca-login`) — Authentic Split Sign-In UI
// =============================================================================
export function McaLoginView({
  onLoginSuccess,
  onGoToRegister,
}: {
  onLoginSuccess: (fullName: string, email: string) => void;
  onGoToRegister: () => void;
}) {
  const { toast } = useToast();
  const [userCategory, setUserCategory] = useState<'Business User' | 'Registered User'>(
    'Business User',
  );
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [captchaIdx, setCaptchaIdx] = useState(0);
  const [captcha, setCaptcha] = useState('');
  const captchaCode = CAPTCHA_POOL[captchaIdx] ?? 'M3K8P2';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId.trim()) {
      toast({ title: 'User ID required', description: 'Enter Email ID / User ID.', variant: 'destructive' });
      return;
    }
    if (!password.trim()) {
      toast({ title: 'Password required', description: 'Enter your password.', variant: 'destructive' });
      return;
    }
    if (captcha.trim().toUpperCase() !== captchaCode) {
      toast({
        title: 'Invalid Captcha',
        description: `Enter captcha ${captchaCode} to sign in to the MCA V3 training portal.`,
        variant: 'destructive',
      });
      return;
    }
    const email = userId.includes('@') ? userId.trim() : `${userId.trim().toLowerCase()}@taxbros.test`;
    setUserId('');
    setPassword('');
    setCaptcha('');
    onLoginSuccess('ARJUN NAIR', email);
  };

  const handleQuickDemo = () => {
    setUserId('');
    setPassword('');
    setCaptcha('');
    onLoginSuccess('ARJUN NAIR', 'arjun.nair.demo@taxbros.test');
  };

  return (
    <div className="w-full overflow-hidden border border-[#cfd8e3] bg-white">
      <div className="grid min-h-[540px] grid-cols-1 md:grid-cols-12">
        {/* Left Official MCA21 V3 Info Column */}
        <div className="flex flex-col justify-between bg-[#003c71] p-6 text-white md:col-span-5">
          <div>
            <div className="mb-3 inline-block rounded-[2px] bg-[#1d4f91] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              MCA21 V3 Portal Login
            </div>
            <h2 className="text-[19px] font-bold leading-snug">
              Welcome to Ministry of Corporate Affairs
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#dbe7f8]">
              Sign in as a <strong>Business User</strong> (Director, Practicing CA/CS/CMA, Company
              Manager) or <strong>Registered User</strong> to access SPICe+ (INC-32), Application
              History, Mini Dashboard, and DIR-3 KYC Web.
            </p>

            <div className="mt-5 space-y-2 border-t border-white/20 pt-4 text-[14px]">
              <div className="font-bold text-[#ffd699]">Training Demo Credentials</div>
              <div>
                <strong>Profile:</strong> ARJUN NAIR (Business User &mdash; Kochi)
              </div>
              <div>
                <strong>User ID:</strong>{' '}
                <span className="font-mono text-[#ffd699]">arjun.nair.demo@taxbros.test</span>
              </div>
              <div>
                <strong>Password:</strong> <span className="font-mono text-[#ffd699]">Demo@123</span>
              </div>
              <div>
                <strong>Captcha:</strong>{' '}
                <span className="font-mono text-[#ffd699]">{captchaCode}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-white/20 pt-3 text-[13px] text-[#a9c0e2]">
            Educational Simulation Only &mdash; Do not enter real MCA credentials.
          </div>
        </div>

        {/* Right Official Login Form */}
        <div className="p-6 text-[14px] md:col-span-7">
          <div className="mb-4 flex items-center justify-between border-b border-[#e2e8f0] pb-2.5">
            <h3 className="text-[16px] font-bold text-[#003c71]">Sign In to MCA21 V3</h3>
            <ShieldCheck className="h-5 w-5 text-[#003c71]" />
          </div>

          {/* User Category Radio Tabs */}
          <div className="mb-4 flex gap-2">
            {(['Business User', 'Registered User'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setUserCategory(cat)}
                className={`flex-1 rounded-[2px] border py-1.5 text-[14px] font-semibold ${
                  userCategory === cat
                    ? 'border-[#003c71] bg-[#eef4fb] text-[#003c71]'
                    : 'border-[#cfd8e3] bg-white text-[#64748b]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block font-semibold text-[#1e293b]">
                User ID / Registered Email ID <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="arjun.nair.demo@taxbros.test"
                className="h-[42px] w-full rounded-[2px] border border-[#c6d0de] px-3 text-[14px] focus:border-[#003c71] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#1e293b]">
                Password <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-[42px] w-full rounded-[2px] border border-[#c6d0de] px-3 text-[14px] focus:border-[#003c71] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#1e293b]">
                Enter Captcha <span className="text-[#c62828]">*</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-[42px] select-none items-center border border-[#94a3b8] bg-[#eef2f7] px-3 font-mono text-[15px] font-bold tracking-[0.25em] text-[#003c71] line-through">
                  {captchaCode}
                </span>
                <button
                  type="button"
                  onClick={() => setCaptchaIdx((i) => (i + 1) % CAPTCHA_POOL.length)}
                  title="Refresh Captcha"
                  className="inline-flex h-[42px] w-[36px] items-center justify-center rounded-[2px] border border-[#c6d0de] bg-white text-[#003c71] hover:bg-[#f1f5f9]"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={captcha}
                  onChange={(e) => setCaptcha(e.target.value.toUpperCase())}
                  placeholder={`Type ${captchaCode}`}
                  className="h-[42px] flex-1 rounded-[2px] border border-[#c6d0de] px-3 font-mono text-[14px] uppercase focus:border-[#003c71] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="submit"
                className="h-[42px] rounded-[2px] bg-[#003c71] px-6 text-[14px] font-bold uppercase text-white hover:bg-[#002b52]"
              >
                SIGN IN
              </button>
              <button
                type="button"
                onClick={handleQuickDemo}
                className="h-[42px] rounded-[2px] bg-[#1d4f91] px-4 text-[14px] font-bold uppercase text-white hover:bg-[#153d73]"
              >
                QUICK DEMO SIGN IN (ARJUN NAIR)
              </button>
              <button
                type="button"
                onClick={onGoToRegister}
                className="h-[42px] rounded-[2px] border border-[#003c71] bg-white px-4 text-[14px] font-semibold uppercase text-[#003c71] hover:bg-[#eef4fb]"
              >
                NEW USER? REGISTER HERE
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 2. APPLICATION HISTORY + RIGHT-SIDE SPICe+ MINI DASHBOARD (`my-application`)
// =============================================================================
export function McaMyApplicationView({
  state,
  onNavigate,
  onOpenCoi,
}: {
  state: McaPortalSessionState;
  onNavigate: (view: McaPortalView) => void;
  onOpenCoi: (record: McaApplicationRecord) => void;
}) {
  const [filterTab, setFilterTab] = useState<'ALL' | 'PENDING' | 'APPROVED'>('ALL');
  const [searchSrn, setSearchSrn] = useState('');
  const [selectedSrn, setSelectedSrn] = useState<string>(state.applications[0]?.srn ?? '');

  const filteredApps = state.applications.filter((app) => {
    if (filterTab === 'PENDING' && app.status !== 'Name Reserved' && app.status !== 'Submitted') {
      return false;
    }
    if (filterTab === 'APPROVED' && app.status !== 'Incorporated' && app.status !== 'Approved') {
      return false;
    }
    if (searchSrn.trim()) {
      const q = searchSrn.trim().toUpperCase();
      return (
        app.srn.toUpperCase().includes(q) ||
        app.entityName.toUpperCase().includes(q) ||
        (app.cin?.toUpperCase().includes(q) ?? false)
      );
    }
    return true;
  });

  const activeApp =
    state.applications.find((a) => a.srn === selectedSrn) ?? filteredApps[0] ?? null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left 8 Columns: Official MCA V3 Application History Table */}
      <div className="border border-[#cfd8e3] bg-white lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#cfd8e3] bg-[#003c71] px-4 py-2.5 text-white">
          <span className="text-[14px] font-bold">
            My Application &mdash; Application History
          </span>
          <button
            type="button"
            onClick={() => onNavigate('spice-part-a')}
            className="h-[28px] rounded-[2px] bg-[#1d4f91] px-3 text-[13px] font-bold uppercase text-white hover:bg-[#153d73]"
          >
            + NEW SPICe+ APPLICATION
          </button>
        </div>

        {/* Filter Tabs + Search Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5 text-[14px]">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL' as const, label: `All (${state.applications.length})` },
              { id: 'PENDING' as const, label: 'Pending / Name Reserved' },
              { id: 'APPROVED' as const, label: 'Incorporated / Approved' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterTab(t.id)}
                className={`rounded-[2px] border px-2.5 py-1 text-[13px] font-semibold ${
                  filterTab === t.id
                    ? 'border-[#003c71] bg-[#003c71] text-white'
                    : 'border-[#cfd8e3] bg-white text-[#334155] hover:bg-[#eef4fb]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={searchSrn}
            onChange={(e) => setSearchSrn(e.target.value)}
            placeholder="Filter by SRN / Company..."
            className="h-[30px] w-[200px] rounded-[2px] border border-[#c6d0de] bg-white px-2.5 text-[13px]"
          />
        </div>

        <div className="overflow-x-auto p-3 text-[14px]">
          <table className="w-full border-collapse border border-[#cfd8e3]">
            <thead>
              <tr className="bg-[#f1f5f9] text-[#1e293b]">
                <th className="w-[36px] border border-[#cfd8e3] px-2 py-2 text-center">Sel</th>
                <th className="border border-[#cfd8e3] px-2.5 py-2 text-left">SRN</th>
                <th className="border border-[#cfd8e3] px-2.5 py-2 text-left">Form / Purpose</th>
                <th className="border border-[#cfd8e3] px-2.5 py-2 text-left">Entity Name</th>
                <th className="border border-[#cfd8e3] px-2.5 py-2 text-left">Status</th>
                <th className="border border-[#cfd8e3] px-2.5 py-2 text-right">Fee</th>
              </tr>
            </thead>
            <tbody>
              {filteredApps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="border border-[#cfd8e3] px-3 py-6 text-center text-[#64748b]">
                    No applications match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredApps.map((app) => {
                  const isSelected = activeApp?.srn === app.srn;
                  return (
                    <tr
                      key={app.srn}
                      onClick={() => setSelectedSrn(app.srn)}
                      className={`cursor-pointer ${
                        isSelected ? 'bg-[#eef4fb]' : 'hover:bg-[#f8fafc]'
                      }`}
                    >
                      <td className="border border-[#cfd8e3] px-2 py-2 text-center">
                        <input
                          type="radio"
                          name="selectedSrn"
                          checked={isSelected}
                          onChange={() => setSelectedSrn(app.srn)}
                        />
                      </td>
                      <td className="border border-[#cfd8e3] px-2.5 py-2 font-mono font-bold text-[#003c71]">
                        {app.srn}
                      </td>
                      <td className="border border-[#cfd8e3] px-2.5 py-2">
                        <div>{app.formName}</div>
                        <div className="text-[10px] text-[#64748b]">{app.submittedDate}</div>
                      </td>
                      <td className="border border-[#cfd8e3] px-2.5 py-2 font-semibold">
                        <div>{app.entityName}</div>
                        {app.cin ? (
                          <div className="font-mono text-[10px] font-normal text-[#475569]">
                            CIN: {app.cin}
                          </div>
                        ) : null}
                      </td>
                      <td className="border border-[#cfd8e3] px-2.5 py-2">
                        <span
                          className={`inline-block rounded-[2px] border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            app.status === 'Incorporated' || app.status === 'Approved'
                              ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]'
                              : 'border-[#fed7aa] bg-[#fff7ed] text-[#c2410c]'
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="border border-[#cfd8e3] px-2.5 py-2 text-right font-mono">
                        {formatMcaRupee(app.feePaid)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right 4 Columns: Official MCA21 V3 Mini Dashboard */}
      <aside className="border border-[#cfd8e3] bg-white lg:col-span-4">
        <div className="border-b border-[#cfd8e3] bg-[#133b72] px-4 py-2.5 text-[13px] font-bold text-white">
          Mini Dashboard &mdash; SRN Action Center
        </div>

        {activeApp ? (
          <div className="space-y-3 p-4 text-[14px]">
            <div className="border border-[#dce3ec] bg-[#f8fafc] p-3">
              <div className="text-[13px] font-semibold uppercase text-[#64748b]">Selected SRN</div>
              <div className="font-mono text-[15px] font-bold text-[#003c71]">{activeApp.srn}</div>
              <div className="mt-1 font-semibold text-[#1e293b]">{activeApp.entityName}</div>
              <div className="mt-0.5 text-[13px] text-[#475569]">
                {activeApp.formName} &bull; {activeApp.submittedDate}
              </div>
            </div>

            {/* Linked Webforms Pipeline (Signature MCA V3 Mini Dashboard Checklist) */}
            <div>
              <div className="mb-1.5 text-[13px] font-bold uppercase text-[#003c71]">
                SPICe+ Linked Forms Status
              </div>
              <ul className="divide-y divide-[#edf2f7] border border-[#dce3ec] text-[13px]">
                {[
                  {
                    label: 'SPICe+ Part A (Name Reservation)',
                    done: true,
                  },
                  {
                    label: 'SPICe+ Part B (INC-32 Incorporation)',
                    done: activeApp.status === 'Incorporated',
                  },
                  {
                    label: 'e-MOA (INC-33) & e-AOA (INC-34)',
                    done: activeApp.status === 'Incorporated',
                  },
                  {
                    label: 'AGILE-PRO-S (INC-35) & INC-9',
                    done: activeApp.status === 'Incorporated',
                  },
                  {
                    label: 'Certificate of Incorporation (INC-11)',
                    done: Boolean(activeApp.cin),
                  },
                ].map((step) => (
                  <li key={step.label} className="flex items-center justify-between px-3 py-2">
                    <span className="font-medium text-[#1e293b]">{step.label}</span>
                    {step.done ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#15803d]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Done
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#c2410c]">
                        <Clock className="h-3.5 w-3.5" />
                        Pending
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Contextual Action Buttons */}
            <div className="space-y-2 pt-1">
              {activeApp.cin ? (
                <button
                  type="button"
                  onClick={() => onOpenCoi(activeApp)}
                  className="h-[40px] w-full rounded-[2px] bg-[#003c71] font-bold uppercase text-white hover:bg-[#002b52]"
                >
                  DOWNLOAD / VIEW COI (FORM INC-11)
                </button>
              ) : activeApp.status === 'Name Reserved' ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('spice-part-b')}
                    className="h-[40px] w-full rounded-[2px] bg-[#1d4f91] font-bold uppercase text-white hover:bg-[#153d73]"
                  >
                    PROCEED TO FILL SPICe+ PART B
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('linked-forms')}
                    className="h-[32px] w-full rounded-[2px] border border-[#003c71] bg-white font-semibold uppercase text-[#003c71] hover:bg-[#eef4fb]"
                  >
                    OPEN LINKED FORMS
                  </button>
                </>
              ) : (
                <div className="border border-[#bbf7d0] bg-[#f0fdf4] p-2.5 text-center text-[13px] font-semibold text-[#15803d]">
                  Filing Completed &amp; Approved on MCA21 V3
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 text-[14px] text-[#64748b]">
            Select any SRN on the left to view its SPICe+ Mini Dashboard.
          </div>
        )}
      </aside>
    </div>
  );
}

// =============================================================================
// 3. CERTIFICATE OF INCORPORATION — FORM INC-11 (`coi-receipt`)
// =============================================================================
export function McaCoiReceiptView({
  record,
  onStartNew,
  onViewMasterData,
  onBackToApplications,
}: {
  record: McaApplicationRecord | null;
  onStartNew: () => void;
  onViewMasterData: (cin: string) => void;
  onBackToApplications: () => void;
}) {
  if (!record || !record.cin) {
    return (
      <div className="border border-[#cfd8e3] bg-white p-6 text-center text-[14px]">
        <p className="mb-3 font-semibold text-[#1e293b]">
          No Certificate of Incorporation selected.
        </p>
        <button
          type="button"
          onClick={onBackToApplications}
          className="h-[40px] rounded-[2px] bg-[#003c71] px-5 font-bold uppercase text-white"
        >
          GO TO APPLICATION HISTORY
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="border-2 border-[#003c71] bg-white p-6 text-[14px] text-[#1f2937]">
        <div className="mb-4 border-b-2 border-[#003c71] pb-4 text-center">
          <div className="mx-auto mb-1.5 flex h-11 w-11 items-center justify-center rounded-full border border-[#003c71] bg-[#f8fafc] text-[#003c71]">
            <Landmark className="h-6 w-6" />
          </div>
          <p className="text-[13px] font-bold uppercase tracking-widest text-[#003c71]">
            GOVERNMENT OF INDIA &mdash; MINISTRY OF CORPORATE AFFAIRS
          </p>
          <p className="mt-0.5 text-[14px] font-semibold text-[#334155]">
            Central Registration Centre
          </p>
          <h2 className="mt-2 text-[19px] font-bold uppercase tracking-wide text-[#003c71]">
            Certificate of Incorporation
          </h2>
          <p className="mt-1 text-[13px] text-[#475569]">
            [Pursuant to sub-section (2) of section 7 and sub-section (1) of section 8 of the
            Companies Act, 2013 and rule 18 of the Companies (Incorporation) Rules, 2014] &mdash;
            Form INC-11
          </p>
          <div className="mt-2 inline-block border border-[#d97706] bg-[#fffbeb] px-3 py-1 text-[13px] font-bold text-[#92400e]">
            DEMO / PRACTICE CERTIFICATE &mdash; NOT AN OFFICIAL GOVERNMENT RECORD
          </div>
        </div>

        <p className="mb-4 leading-relaxed text-[#1e293b]">
          I hereby certify that <strong>{record.entityName}</strong> is incorporated on this{' '}
          <strong>{record.submittedDate}</strong> under the Companies Act, 2013 (18 of 2013) and
          that the company is limited by shares.
        </p>

        <table className="mb-4 w-full border-collapse border border-[#cbd5e1]">
          <tbody>
            <tr>
              <td className="w-[34%] border border-[#cbd5e1] bg-[#f1f5f9] px-3 py-2 font-semibold">
                Corporate Identity Number (CIN)
              </td>
              <td className="border border-[#cbd5e1] px-3 py-2 font-mono text-[13px] font-bold text-[#003c71]">
                {record.cin}
              </td>
            </tr>
            <tr>
              <td className="border border-[#cbd5e1] bg-[#f1f5f9] px-3 py-2 font-semibold">
                Service Request Number (SRN)
              </td>
              <td className="border border-[#cbd5e1] px-3 py-2 font-mono font-semibold">
                {record.srn}
              </td>
            </tr>
            <tr>
              <td className="border border-[#cbd5e1] bg-[#f1f5f9] px-3 py-2 font-semibold">
                Permanent Account Number (PAN)
              </td>
              <td className="border border-[#cbd5e1] px-3 py-2 font-mono">
                {record.allottedPan || 'PRACT0001C'} (Allotted via SPICe+)
              </td>
            </tr>
            <tr>
              <td className="border border-[#cbd5e1] bg-[#f1f5f9] px-3 py-2 font-semibold">
                Tax Deduction Account Number (TAN)
              </td>
              <td className="border border-[#cbd5e1] px-3 py-2 font-mono">
                {record.allottedTan || 'CHNI00001F'} (Allotted via SPICe+)
              </td>
            </tr>
            <tr>
              <td className="border border-[#cbd5e1] bg-[#f1f5f9] px-3 py-2 font-semibold">
                Registrar of Companies (RoC)
              </td>
              <td className="border border-[#cbd5e1] px-3 py-2">
                {record.rocName || 'RoC-Ernakulam'}
              </td>
            </tr>
            <tr>
              <td className="border border-[#cbd5e1] bg-[#f1f5f9] px-3 py-2 font-semibold">
                Authorised / Paid-up Capital
              </td>
              <td className="border border-[#cbd5e1] px-3 py-2">
                {formatMcaRupee(record.authorizedCapital ?? 1000000)} /{' '}
                {formatMcaRupee(record.paidUpCapital ?? 100000)}
              </td>
            </tr>
            {record.registeredAddress ? (
              <tr>
                <td className="border border-[#cbd5e1] bg-[#f1f5f9] px-3 py-2 font-semibold">
                  Registered Office Address
                </td>
                <td className="border border-[#cbd5e1] px-3 py-2">{record.registeredAddress}</td>
              </tr>
            ) : null}
          </tbody>
        </table>

        {record.directors && record.directors.length > 0 ? (
          <div className="mb-4">
            <p className="mb-1.5 font-bold text-[#003c71]">First Directors / Subscribers</p>
            <table className="w-full border-collapse border border-[#cbd5e1]">
              <thead>
                <tr className="bg-[#f1f5f9]">
                  <th className="border border-[#cbd5e1] px-3 py-1.5 text-left">DIN (Fictional)</th>
                  <th className="border border-[#cbd5e1] px-3 py-1.5 text-left">Director Name</th>
                  <th className="border border-[#cbd5e1] px-3 py-1.5 text-left">Designation</th>
                </tr>
              </thead>
              <tbody>
                {record.directors.map((d) => (
                  <tr key={`${d.din}-${d.name}`}>
                    <td className="border border-[#cbd5e1] px-3 py-1.5 font-mono">{d.din}</td>
                    <td className="border border-[#cbd5e1] px-3 py-1.5 font-semibold">{d.name}</td>
                    <td className="border border-[#cbd5e1] px-3 py-1.5">{d.designation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#cbd5e1] pt-3 text-[13px] text-[#475569]">
          <span>
            Note: SPICe+ form fields have been cleared automatically so you can practice a fresh
            incorporation filing.
          </span>
          <span className="font-bold text-[#003c71]">
            Digitally Signed (Demo CRC Registrar)
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-[40px] items-center gap-1.5 rounded-[2px] border border-[#003c71] bg-white px-4 text-[14px] font-bold uppercase text-[#003c71] hover:bg-[#eef4fb]"
          >
            <Printer className="h-3.5 w-3.5" />
            PRINT CERTIFICATE (INC-11)
          </button>
          <button
            type="button"
            onClick={() => onViewMasterData(record.cin || '')}
            className="h-[40px] rounded-[2px] border border-[#94a3b8] bg-white px-4 text-[14px] font-semibold uppercase text-[#334155] hover:bg-[#f8fafc]"
          >
            VIEW IN MASTER DATA
          </button>
        </div>

        <button
          type="button"
          onClick={onStartNew}
          className="h-[40px] rounded-[2px] bg-[#003c71] px-5 text-[14px] font-bold uppercase text-white hover:bg-[#002b52]"
        >
          FILE ANOTHER SPICe+ APPLICATION
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// 4. VIEW COMPANY / LLP MASTER DATA (`master-data`)
// =============================================================================
export function McaMasterDataView({
  companies,
  initialQuery,
}: {
  companies: McaMasterCompanyRecord[];
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery ?? '');
  const [selected, setSelected] = useState<McaMasterCompanyRecord | null>(() => {
    if (!initialQuery) return companies[0] ?? null;
    const q = initialQuery.trim().toUpperCase();
    return (
      companies.find(
        (c) => c.cin.toUpperCase() === q || c.companyName.toUpperCase().includes(q),
      ) ?? companies[0] ?? null
    );
  });
  const [notFound, setNotFound] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim().toUpperCase();
    if (!q) {
      setSelected(companies[0] ?? null);
      setNotFound(false);
      return;
    }
    const found = companies.find(
      (c) =>
        c.cin.toUpperCase().includes(q) ||
        c.companyName.toUpperCase().includes(q) ||
        c.registrationNumber.includes(q),
    );
    if (found) {
      setSelected(found);
      setNotFound(false);
    } else {
      setSelected(null);
      setNotFound(true);
    }
  };

  return (
    <div className="border border-[#cfd8e3] bg-white">
      <div className="border-b border-[#cfd8e3] bg-[#003c71] px-4 py-2.5 text-[14px] font-bold text-white">
        MCA Services &mdash; View Company / LLP Master Data (V3)
      </div>

      <div className="space-y-4 p-4 text-[14px]">
        <form
          onSubmit={handleSearch}
          className="flex flex-wrap items-end gap-3 border border-[#dce3ec] bg-[#f8fafc] p-3"
        >
          <div className="min-w-[260px] flex-1">
            <label className="mb-1 block font-semibold">
              Company CIN or Company Name <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. U62099KL2023PTC081420 or INFOPARK"
              className="h-[40px] w-full rounded-[2px] border border-[#c6d0de] bg-white px-2.5 font-mono text-[14px]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-[40px] items-center gap-1.5 rounded-[2px] bg-[#003c71] px-5 text-[14px] font-bold uppercase text-white hover:bg-[#002b52]"
          >
            <Search className="h-3.5 w-3.5" />
            SUBMIT
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="font-semibold text-[#475569]">Demo Registry Companies:</span>
          {companies.map((c) => (
            <button
              key={c.cin}
              type="button"
              onClick={() => {
                setQuery(c.cin);
                setSelected(c);
                setNotFound(false);
              }}
              className="rounded-[2px] border border-[#c5d7f2] bg-[#eef4fb] px-2 py-0.5 font-mono text-[#003c71] hover:bg-[#dce8f7]"
            >
              {c.cin}
            </button>
          ))}
        </div>

        {notFound ? (
          <div className="border border-[#f5c6cb] bg-[#fff5f5] p-3 text-[#9b1c1c]">
            No matching company record found in the MCA V3 training registry for &ldquo;{query}&rdquo;.
          </div>
        ) : null}

        {selected ? (
          <div className="space-y-4">
            <table className="w-full border-collapse border border-[#cfd8e3]">
              <thead>
                <tr className="bg-[#f1f5f9]">
                  <th colSpan={4} className="border border-[#cfd8e3] px-3 py-2 text-left text-[#003c71]">
                    Company Master Data
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="w-[22%] border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    CIN
                  </td>
                  <td className="w-[28%] border border-[#cfd8e3] px-3 py-2 font-mono font-bold text-[#003c71]">
                    {selected.cin}
                  </td>
                  <td className="w-[22%] border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Company Name
                  </td>
                  <td className="w-[28%] border border-[#cfd8e3] px-3 py-2 font-semibold">
                    {selected.companyName}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    ROC Code
                  </td>
                  <td className="border border-[#cfd8e3] px-3 py-2">{selected.rocCode}</td>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Registration Number
                  </td>
                  <td className="border border-[#cfd8e3] px-3 py-2 font-mono">
                    {selected.registrationNumber}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Company Category
                  </td>
                  <td className="border border-[#cfd8e3] px-3 py-2">{selected.companyCategory}</td>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Class of Company
                  </td>
                  <td className="border border-[#cfd8e3] px-3 py-2">{selected.classOfCompany}</td>
                </tr>
                <tr>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Authorised Capital (₹)
                  </td>
                  <td className="border border-[#cfd8e3] px-3 py-2">
                    {formatMcaRupee(selected.authorizedCapital)}
                  </td>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Paid-up Capital (₹)
                  </td>
                  <td className="border border-[#cfd8e3] px-3 py-2">
                    {formatMcaRupee(selected.paidUpCapital)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Date of Incorporation
                  </td>
                  <td className="border border-[#cfd8e3] px-3 py-2">
                    {selected.dateOfIncorporation}
                  </td>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Company Status (for eFiling)
                  </td>
                  <td className="border border-[#cfd8e3] px-3 py-2 font-bold text-[#15803d]">
                    {selected.status}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Registered Address
                  </td>
                  <td colSpan={3} className="border border-[#cfd8e3] px-3 py-2">
                    {selected.registeredAddress}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#cfd8e3] bg-[#f8fafc] px-3 py-2 font-semibold">
                    Email Id
                  </td>
                  <td colSpan={3} className="border border-[#cfd8e3] px-3 py-2 font-mono">
                    {selected.email}
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="w-full border-collapse border border-[#cfd8e3]">
              <thead>
                <tr className="bg-[#f1f5f9]">
                  <th colSpan={4} className="border border-[#cfd8e3] px-3 py-2 text-left text-[#003c71]">
                    Directors / Signatory Details
                  </th>
                </tr>
                <tr className="bg-[#f8fafc]">
                  <th className="border border-[#cfd8e3] px-3 py-1.5 text-left">DIN / PAN</th>
                  <th className="border border-[#cfd8e3] px-3 py-1.5 text-left">Name</th>
                  <th className="border border-[#cfd8e3] px-3 py-1.5 text-left">Designation</th>
                  <th className="border border-[#cfd8e3] px-3 py-1.5 text-left">Begin Date</th>
                </tr>
              </thead>
              <tbody>
                {selected.directors.map((d) => (
                  <tr key={`${selected.cin}-${d.din}`}>
                    <td className="border border-[#cfd8e3] px-3 py-1.5 font-mono">{d.din}</td>
                    <td className="border border-[#cfd8e3] px-3 py-1.5 font-semibold">{d.name}</td>
                    <td className="border border-[#cfd8e3] px-3 py-1.5">{d.designation}</td>
                    <td className="border border-[#cfd8e3] px-3 py-1.5">{d.beginDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// =============================================================================
// 5. TRACK SRN / TRANSACTION STATUS (`track-srn`)
// =============================================================================
export function McaTrackSrnView({
  applications,
  onOpenCoi,
}: {
  applications: McaApplicationRecord[];
  onOpenCoi: (record: McaApplicationRecord) => void;
}) {
  const [srnInput, setSrnInput] = useState('');
  const [result, setResult] = useState<McaApplicationRecord | null>(applications[0] ?? null);
  const [notFound, setNotFound] = useState(false);

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const target = srnInput.trim().toUpperCase();
    const found = applications.find((a) => a.srn.toUpperCase() === target);
    if (found) {
      setResult(found);
      setNotFound(false);
    } else {
      setResult(null);
      setNotFound(true);
    }
  };

  return (
    <div className="border border-[#cfd8e3] bg-white">
      <div className="border-b border-[#cfd8e3] bg-[#003c71] px-4 py-2.5 text-[14px] font-bold text-white">
        MCA Services &mdash; Track SRN / Transaction Status
      </div>
      <div className="space-y-4 p-4 text-[14px]">
        <form
          onSubmit={handleTrack}
          className="flex flex-wrap items-end gap-3 border border-[#dce3ec] bg-[#f8fafc] p-3"
        >
          <div className="min-w-[240px] flex-1">
            <label className="mb-1 block font-semibold">
              Service Request Number (SRN) <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={srnInput}
              onChange={(e) => setSrnInput(e.target.value.toUpperCase())}
              placeholder="e.g. AA9482103"
              className="h-[40px] w-full rounded-[2px] border border-[#c6d0de] bg-white px-2.5 font-mono uppercase"
            />
          </div>
          <button
            type="submit"
            className="h-[40px] rounded-[2px] bg-[#003c71] px-5 text-[14px] font-bold uppercase text-white hover:bg-[#002b52]"
          >
            TRACK STATUS
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="font-semibold text-[#475569]">Session SRNs:</span>
          {applications.map((a) => (
            <button
              key={a.srn}
              type="button"
              onClick={() => {
                setSrnInput(a.srn);
                setResult(a);
                setNotFound(false);
              }}
              className="rounded-[2px] border border-[#c5d7f2] bg-[#eef4fb] px-2 py-0.5 font-mono text-[#003c71] hover:bg-[#dce8f7]"
            >
              {a.srn} ({a.formName})
            </button>
          ))}
        </div>

        {notFound ? (
          <div className="border border-[#f5c6cb] bg-[#fff5f5] p-3 text-[#9b1c1c]">
            No transaction found for SRN &ldquo;{srnInput}&rdquo;.
          </div>
        ) : null}

        {result ? (
          <table className="w-full border-collapse border border-[#cfd8e3]">
            <thead>
              <tr className="bg-[#f1f5f9]">
                <th className="border border-[#cfd8e3] px-3 py-2 text-left">SRN</th>
                <th className="border border-[#cfd8e3] px-3 py-2 text-left">Form</th>
                <th className="border border-[#cfd8e3] px-3 py-2 text-left">Entity Name</th>
                <th className="border border-[#cfd8e3] px-3 py-2 text-left">Date</th>
                <th className="border border-[#cfd8e3] px-3 py-2 text-left">SRN Status</th>
                <th className="border border-[#cfd8e3] px-3 py-2 text-center">Certificate</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-[#cfd8e3] px-3 py-2 font-mono font-bold text-[#003c71]">
                  {result.srn}
                </td>
                <td className="border border-[#cfd8e3] px-3 py-2">{result.formName}</td>
                <td className="border border-[#cfd8e3] px-3 py-2 font-semibold">
                  {result.entityName}
                </td>
                <td className="border border-[#cfd8e3] px-3 py-2">{result.submittedDate}</td>
                <td className="border border-[#cfd8e3] px-3 py-2 font-bold text-[#15803d]">
                  {result.status}
                </td>
                <td className="border border-[#cfd8e3] px-3 py-2 text-center">
                  {result.cin ? (
                    <button
                      type="button"
                      onClick={() => onOpenCoi(result)}
                      className="rounded-[2px] bg-[#003c71] px-2.5 py-1 text-[13px] font-bold uppercase text-white"
                    >
                      VIEW INC-11
                    </button>
                  ) : (
                    <span className="text-[13px] text-[#64748b]">N/A</span>
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        ) : null}
      </div>
    </div>
  );
}

// =============================================================================
// 6. DIR-3 KYC WEB (`dir3-kyc`)
// =============================================================================
export function McaDir3KycView({
  onSubmitKyc,
}: {
  onSubmitKyc: (payload: { din: string; directorName: string; email: string; mobile: string }) => string;
}) {
  const { toast } = useToast();
  const [din, setDin] = useState('');
  const [directorName, setDirectorName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [mobileOtp, setMobileOtp] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [lastKycSrn, setLastKycSrn] = useState<string | null>(null);

  const handleSendOtp = () => {
    const dinErr = validateFictionalDin(din);
    if (dinErr) {
      toast({ title: 'Invalid Fictional DIN', description: dinErr, variant: 'destructive' });
      return;
    }
    if (!directorName.trim()) {
      toast({ title: 'Director Name required', variant: 'destructive' });
      return;
    }
    const emailErr = validateEmail(email);
    if (emailErr) {
      toast({ title: 'Invalid Email', description: emailErr, variant: 'destructive' });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
      toast({
        title: 'Invalid Mobile Number',
        description: 'Enter a 10-digit demo mobile number (e.g. 9847012345).',
        variant: 'destructive',
      });
      return;
    }
    setOtpSent(true);
    toast({
      title: 'Demo OTPs Dispatched',
      description: 'Use Mobile OTP: 123456 and Email OTP: 654321.',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSent) {
      toast({ title: 'Send OTP First', description: 'Click SEND OTP before verifying.', variant: 'destructive' });
      return;
    }
    if (mobileOtp.trim() !== '123456' || emailOtp.trim() !== '654321') {
      toast({
        title: 'OTP Verification Failed',
        description: 'Enter Mobile OTP 123456 and Email OTP 654321.',
        variant: 'destructive',
      });
      return;
    }

    const srn = onSubmitKyc({
      din: din.trim().toUpperCase(),
      directorName: directorName.trim().toUpperCase(),
      email: email.trim(),
      mobile: mobile.trim(),
    });
    setLastKycSrn(srn);

    // Clear all form fields after submission
    setDin('');
    setDirectorName('');
    setMobile('');
    setEmail('');
    setMobileOtp('');
    setEmailOtp('');
    setOtpSent(false);
  };

  return (
    <div className="border border-[#cfd8e3] bg-white">
      <div className="border-b border-[#cfd8e3] bg-[#003c71] px-4 py-2.5 text-[14px] font-bold text-white">
        DIN Services &mdash; Form DIR-3 KYC Web (Annual Director KYC Verification)
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-4 text-[14px]">
        <div className="border border-[#c5d7f2] bg-[#f4f8fd] p-3 text-[#1e3a5f]">
          <strong>DIR-3 KYC Web Practice:</strong> Use a fictional 8-character alphanumeric DIN
          (e.g. <span className="font-mono font-semibold">TEST0001</span>). Fee is{' '}
          <strong>₹0</strong> when filed on or before 30th September. All fields reset automatically
          after SRN generation.
        </div>

        {lastKycSrn ? (
          <div className="border border-[#bbf7d0] bg-[#f0fdf4] p-3 text-[#15803d]">
            <strong>DIR-3 KYC Approved (Demo)!</strong> Generated SRN:{' '}
            <span className="font-mono font-bold">{lastKycSrn}</span>. Recorded in{' '}
            <strong>Application History</strong> and <strong>Track SRN</strong>.
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold">
              1. Director Identification Number (Fictional DIN){' '}
              <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={din}
              onChange={(e) => setDin(e.target.value.toUpperCase())}
              placeholder="e.g. TEST0001"
              maxLength={8}
              className="h-[40px] w-full rounded-[2px] border border-[#c6d0de] px-2.5 font-mono uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              2. Director Full Name <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={directorName}
              onChange={(e) => setDirectorName(e.target.value)}
              placeholder="e.g. ARJUN NAIR"
              className="h-[40px] w-full rounded-[2px] border border-[#c6d0de] px-2.5 uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              3. Personal Mobile Number <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
              placeholder="e.g. 9847012345"
              className="h-[40px] w-full rounded-[2px] border border-[#c6d0de] px-2.5 font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              4. Personal Email ID <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. arjun.nair.demo@taxbros.test"
              className="h-[40px] w-full rounded-[2px] border border-[#c6d0de] px-2.5"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSendOtp}
            className="h-[40px] rounded-[2px] bg-[#1d4f91] px-4 text-[14px] font-bold uppercase text-white hover:bg-[#153d73]"
          >
            SEND OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setDin('TEST0001');
              setDirectorName('ARJUN NAIR');
              setMobile('9847012345');
              setEmail('arjun.nair.demo@taxbros.test');
            }}
            className="h-[40px] rounded-[2px] border border-[#94a3b8] bg-white px-4 text-[14px] font-semibold uppercase text-[#334155]"
          >
            FILL DEMO DIRECTOR
          </button>
        </div>

        {otpSent ? (
          <div className="grid grid-cols-1 gap-4 border border-[#c5d7f2] bg-[#f8fafc] p-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">
                Mobile OTP (Demo: 123456) <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="text"
                value={mobileOtp}
                onChange={(e) => setMobileOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="123456"
                className="h-[40px] w-full rounded-[2px] border border-[#c6d0de] bg-white px-2.5 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                Email OTP (Demo: 654321) <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="text"
                value={emailOtp}
                onChange={(e) => setEmailOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="654321"
                className="h-[40px] w-full rounded-[2px] border border-[#c6d0de] bg-white px-2.5 font-mono"
              />
            </div>
          </div>
        ) : null}

        <div className="border-t border-[#e2e8f0] pt-3">
          <button
            type="submit"
            disabled={!otpSent}
            className="h-[40px] rounded-[2px] bg-[#003c71] px-6 text-[14px] font-bold uppercase text-white hover:bg-[#002b52] disabled:opacity-50"
          >
            VERIFY OTP &amp; SUBMIT DIR-3 KYC
          </button>
        </div>
      </form>
    </div>
  );
}
