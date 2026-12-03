'use client';

import { useState } from 'react';
import { CheckCircle2, FileSpreadsheet, ShieldCheck, UserPlus } from 'lucide-react';
import { validateEmail, validateFictionalDin } from '@/lib/lab-validation';
import { useToast } from '@/hooks/use-toast';
import { formatMcaRupee, type McaMasterCompanyRecord } from './mca-types';

// =============================================================================
// 1. FULL-PAGE MCA21 V3 USER REGISTRATION (`mca-register`)
// =============================================================================
export function McaRegisterView({
  onRegisterSuccess,
  onGoToLogin,
}: {
  onRegisterSuccess: (fullName: string, email: string, userCategory: string) => void;
  onGoToLogin: () => void;
}) {
  const { toast } = useToast();
  const [userCategory, setUserCategory] = useState<'Business User' | 'Registered User'>(
    'Business User',
  );
  const [userRole, setUserRole] = useState('Director / Designated Partner');
  const [pan, setPan] = useState('');
  const [din, setDin] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [address1, setAddress1] = useState('');
  const [city, setCity] = useState('Kochi');
  const [state, setState] = useState('Kerala');
  const [pinCode, setPinCode] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hintQuestion, setHintQuestion] = useState('What is your birth city?');
  const [hintAnswer, setHintAnswer] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');

  const handleFillDemo = () => {
    setUserCategory('Business User');
    setUserRole('Director / Designated Partner');
    setPan('PRACT1234A');
    setDin('TEST0001');
    setFirstName('ARJUN');
    setMiddleName('');
    setLastName('NAIR');
    setDob('1994-05-14');
    setAddress1('Door No. 14/320, Panampilly Nagar');
    setCity('Kochi');
    setState('Kerala');
    setPinCode('682036');
    setMobile('9847012345');
    setEmail('arjun.nair.demo@taxbros.test');
    setPassword('Demo@1234');
    setConfirmPassword('Demo@1234');
    setHintAnswer('Kochi');
    setOtpSent(true);
    setOtp('123456');
  };

  const handleSendOtp = () => {
    const emailErr = validateEmail(email);
    if (emailErr) {
      toast({ title: 'Invalid Email', description: emailErr, variant: 'destructive' });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
      toast({
        title: 'Invalid Mobile',
        description: 'Enter a 10-digit demo mobile number (e.g. 9847012345).',
        variant: 'destructive',
      });
      return;
    }
    setOtpSent(true);
    toast({ title: 'Demo Registration OTP Sent', description: 'Enter OTP 123456 to verify.' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      toast({ title: 'Name Required', description: 'Enter First Name and Last Name.', variant: 'destructive' });
      return;
    }
    if (userCategory === 'Business User' && din.trim()) {
      const dinErr = validateFictionalDin(din);
      if (dinErr) {
        toast({ title: 'Invalid Fictional DIN', description: dinErr, variant: 'destructive' });
        return;
      }
    }
    const emailErr = validateEmail(email);
    if (emailErr) {
      toast({ title: 'Invalid Email', description: emailErr, variant: 'destructive' });
      return;
    }
    if (password.length < 6 || password !== confirmPassword) {
      toast({
        title: 'Password Mismatch',
        description: 'Password must be at least 6 characters and match Confirm Password.',
        variant: 'destructive',
      });
      return;
    }
    if (!otpSent || otp.trim() !== '123456') {
      toast({
        title: 'OTP Verification Required',
        description: 'Click SEND OTP and enter Demo OTP 123456.',
        variant: 'destructive',
      });
      return;
    }

    const fullName = [firstName, middleName, lastName].filter(Boolean).join(' ').toUpperCase();
    const userEmail = email.trim();

    // Auto-clear all registration inputs
    setPan('');
    setDin('');
    setFirstName('');
    setMiddleName('');
    setLastName('');
    setDob('');
    setAddress1('');
    setPinCode('');
    setMobile('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setHintAnswer('');
    setOtpSent(false);
    setOtp('');

    onRegisterSuccess(fullName, userEmail, userCategory);
  };

  return (
    <div className="w-full border border-[#d8e0ea] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d8e0ea] bg-[#003c71] px-6 py-3 text-white">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4" />
          <span className="text-[15px] font-semibold">
            MCA21 V3 Portal &mdash; New User Registration (Registered User / Business User)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleFillDemo}
            className="h-[28px] rounded-[2px] border border-white/60 bg-white/10 px-3 text-[13px] font-semibold uppercase text-white hover:bg-white/20"
          >
            Fill Demo Kerala User
          </button>
          <button
            type="button"
            onClick={onGoToLogin}
            className="h-[28px] rounded-[2px] bg-white px-3 text-[13px] font-semibold uppercase text-[#003c71] hover:bg-[#eef4fb]"
          >
            Already Registered? Sign In
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 p-6 text-[14px]">
        {/* Section 1: User Category & Role */}
        <section className="space-y-3 border-b border-[#e2e8f0] pb-5">
          <h3 className="border-l-[3px] border-[#003c71] pl-2.5 text-[13px] font-bold uppercase text-[#003c71]">
            1. User Category &amp; Role
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold">
                User Category <span className="text-[#c62828]">*</span>
              </label>
              <div className="flex gap-2">
                {(['Business User', 'Registered User'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setUserCategory(cat)}
                    className={`h-[40px] flex-1 rounded-[2px] border font-semibold ${
                      userCategory === cat
                        ? 'border-[#003c71] bg-[#eef4fb] text-[#003c71]'
                        : 'border-[#cbd5e1] bg-white text-[#475569]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold">
                User Role <span className="text-[#c62828]">*</span>
              </label>
              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value)}
                disabled={userCategory === 'Registered User'}
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 disabled:bg-[#f1f5f9]"
              >
                <option value="Director / Designated Partner">Director / Designated Partner</option>
                <option value="Company / LLP">Company / LLP</option>
                <option value="Manager / Secretary / Authorized Representative">
                  Manager / Secretary / Authorized Representative
                </option>
                <option value="Professional (CA / CS / CMA)">Professional (CA / CS / CMA)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold">
                {userCategory === 'Business User'
                  ? 'Fictional DIN / DPIN (e.g. TEST0001)'
                  : 'Fictional PAN (e.g. PRACT1234A)'}
              </label>
              {userCategory === 'Business User' ? (
                <input
                  type="text"
                  value={din}
                  onChange={(e) => setDin(e.target.value.toUpperCase())}
                  placeholder="TEST0001"
                  maxLength={8}
                  className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono uppercase"
                />
              ) : (
                <input
                  type="text"
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="PRACT1234A"
                  maxLength={10}
                  className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono uppercase"
                />
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Personal Details */}
        <section className="space-y-3 border-b border-[#e2e8f0] pb-5">
          <h3 className="border-l-[3px] border-[#003c71] pl-2.5 text-[13px] font-bold uppercase text-[#003c71]">
            2. Personal Details
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold">
                First Name <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="ARJUN"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Middle Name</label>
              <input
                type="text"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                placeholder="(Optional)"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                Last Name <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="NAIR"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Contact Details */}
        <section className="space-y-3 border-b border-[#e2e8f0] pb-5">
          <h3 className="border-l-[3px] border-[#003c71] pl-2.5 text-[13px] font-bold uppercase text-[#003c71]">
            3. Contact Details
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="mb-1 block font-semibold">Address Line 1</label>
              <input
                type="text"
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
                placeholder="Door No. 14/320, Panampilly Nagar"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">State</label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">PIN Code</label>
              <input
                type="text"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="682036"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                Mobile Number <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="text"
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                placeholder="9847012345"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block font-semibold">
                Email ID (Used as MCA V3 User ID) <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="arjun.nair.demo@taxbros.test"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleSendOtp}
                className="h-[40px] w-full rounded-[2px] border border-[#003c71] bg-[#eef4fb] font-semibold uppercase text-[#003c71] hover:bg-[#dce8f7]"
              >
                SEND DEMO OTP
              </button>
            </div>
          </div>
        </section>

        {/* Section 4: Login Credentials & OTP */}
        <section className="space-y-3">
          <h3 className="border-l-[3px] border-[#003c71] pl-2.5 text-[13px] font-bold uppercase text-[#003c71]">
            4. Login Credentials &amp; Verification
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold">
                Password <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                Confirm Password <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Hint Question</label>
              <select
                value={hintQuestion}
                onChange={(e) => setHintQuestion(e.target.value)}
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
              >
                <option value="What is your birth city?">What is your birth city?</option>
                <option value="What is your first school name?">
                  What is your first school name?
                </option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Hint Answer</label>
              <input
                type="text"
                value={hintAnswer}
                onChange={(e) => setHintAnswer(e.target.value)}
                placeholder="e.g. Kochi"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
              />
            </div>
          </div>

          {otpSent ? (
            <div className="max-w-[320px] border border-[#c5d7f2] bg-[#f8fafc] p-3">
              <label className="mb-1 block font-semibold">
                Enter Verification OTP (Demo: 123456) <span className="text-[#c62828]">*</span>
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="123456"
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 font-mono"
              />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e8f0] pt-4">
            <span className="text-[13px] text-[#64748b]">
              Note: Registering creates a training session account and clears all fields upon
              completion.
            </span>
            <button
              type="submit"
              className="h-[42px] rounded-[2px] bg-[#003c71] px-7 text-[14px] font-bold uppercase text-white hover:bg-[#002b52]"
            >
              CREATE MY ACCOUNT
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}

// =============================================================================
// 2. FORM AOC-4 — FILING OF FINANCIAL STATEMENTS (`aoc-4`)
// =============================================================================
export function McaAoc4View({
  companies,
  onSubmitAoc4,
}: {
  companies: McaMasterCompanyRecord[];
  onSubmitAoc4: (payload: {
    cin: string;
    companyName: string;
    fy: string;
    revenue: number;
    netProfit: number;
  }) => string;
}) {
  const { toast } = useToast();
  const [cin, setCin] = useState(companies[0]?.cin ?? '');
  const [fy, setFy] = useState('2025-26');
  const [agmDate, setAgmDate] = useState('2026-09-25');
  const [revenue, setRevenue] = useState('');
  const [netProfit, setNetProfit] = useState('');
  const [auditorFirm, setAuditorFirm] = useState('');
  const [auditorFrn, setAuditorFrn] = useState('');
  const [attachedFs, setAttachedFs] = useState(false);
  const [dscPin, setDscPin] = useState('');
  const [lastSrn, setLastSrn] = useState<string | null>(null);

  const matched = companies.find((c) => c.cin === cin);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revenue.trim() || !auditorFirm.trim()) {
      toast({
        title: 'Required Fields Missing',
        description: 'Enter Total Revenue and Statutory Auditor Firm Name.',
        variant: 'destructive',
      });
      return;
    }
    if (!attachedFs) {
      toast({
        title: 'Financial Statements Required',
        description: 'Confirm dummy Balance Sheet, P&L, and Auditor Report attachment.',
        variant: 'destructive',
      });
      return;
    }
    if (dscPin.trim() !== '123456') {
      toast({ title: 'Invalid Demo DSC PIN', description: 'Enter 123456 to submit AOC-4.', variant: 'destructive' });
      return;
    }

    const srn = onSubmitAoc4({
      cin,
      companyName: matched?.companyName || cin,
      fy,
      revenue: Number(revenue) || 0,
      netProfit: Number(netProfit) || 0,
    });
    setLastSrn(srn);

    // Clear inputs
    setRevenue('');
    setNetProfit('');
    setAuditorFirm('');
    setAuditorFrn('');
    setAttachedFs(false);
    setDscPin('');
  };

  return (
    <div className="w-full border border-[#d8e0ea] bg-white">
      <div className="flex items-center gap-2 border-b border-[#d8e0ea] bg-[#003c71] px-6 py-3 text-[14px] font-semibold text-white">
        <FileSpreadsheet className="h-4 w-4" />
        Company e-Filing &mdash; Form AOC-4 (Filing of Financial Statements — Section 137)
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 p-6 text-[14px]">
        {lastSrn ? (
          <div className="border border-[#bbf7d0] bg-[#f0fdf4] p-3 text-[#15803d]">
            <CheckCircle2 className="mr-1.5 inline h-4 w-4" />
            <strong>Form AOC-4 Filed &amp; Approved (STP)!</strong> SRN:{' '}
            <span className="font-mono font-bold">{lastSrn}</span> | GAR-7 Fee Paid: ₹400. Form
            cleared automatically.
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block font-semibold">1. Corporate Identity Number (CIN) *</label>
            <select
              value={cin}
              onChange={(e) => setCin(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 font-mono"
            >
              {companies.map((c) => (
                <option key={c.cin} value={c.cin}>
                  {c.cin} — {c.companyName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">2. Financial Year *</label>
            <select
              value={fy}
              onChange={(e) => setFy(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
            >
              <option value="2025-26">FY 2025-26 (01/04/2025 to 31/03/2026)</option>
              <option value="2024-25">FY 2024-25 (01/04/2024 to 31/03/2025)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">3. Date of AGM *</label>
            <input
              type="date"
              value={agmDate}
              onChange={(e) => setAgmDate(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">4. Total Revenue from Operations (₹) *</label>
            <input
              type="text"
              value={revenue}
              onChange={(e) => setRevenue(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="e.g. 4850000"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">5. Net Profit / (Loss) After Tax (₹)</label>
            <input
              type="text"
              value={netProfit}
              onChange={(e) => setNetProfit(e.target.value.replace(/[^0-9-]/g, ''))}
              placeholder="e.g. 620000"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">6. Paid-up Capital (Pre-filled)</label>
            <input
              type="text"
              readOnly
              value={formatMcaRupee(matched?.paidUpCapital ?? 100000)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-[#f1f5f9] px-2.5 font-mono"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-semibold">7. Statutory Auditor Firm Name *</label>
            <input
              type="text"
              value={auditorFirm}
              onChange={(e) => setAuditorFirm(e.target.value)}
              placeholder="e.g. MENON & ASSOCIATES, CHARTERED ACCOUNTANTS"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">8. Firm Registration Number (FRN)</label>
            <input
              type="text"
              value={auditorFrn}
              onChange={(e) => setAuditorFrn(e.target.value.toUpperCase())}
              placeholder="e.g. 004128S"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono uppercase"
            />
          </div>
        </div>

        <label className="flex items-start gap-2 border border-[#e2e8f0] bg-[#f8fafc] p-3">
          <input
            type="checkbox"
            checked={attachedFs}
            onChange={(e) => setAttachedFs(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            Attach dummy signed <strong>Balance Sheet, Statement of Profit &amp; Loss, Board Report
            &amp; Independent Auditor&apos;s Report</strong> (Due within 30 days of AGM).
          </span>
        </label>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#e2e8f0] pt-4">
          <div className="w-[220px]">
            <label className="mb-1 block font-semibold">Director + CA Demo DSC PIN (123456) *</label>
            <input
              type="password"
              value={dscPin}
              onChange={(e) => setDscPin(e.target.value)}
              placeholder="123456"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setRevenue('4850000');
                setNetProfit('620000');
                setAuditorFirm('MENON & ASSOCIATES, CHARTERED ACCOUNTANTS');
                setAuditorFrn('004128S');
                setAttachedFs(true);
                setDscPin('123456');
              }}
              className="h-[40px] rounded-[2px] border border-[#94a3b8] bg-white px-4 font-semibold uppercase text-[#334155]"
            >
              FILL DEMO AOC-4
            </button>
            <button
              type="submit"
              className="h-[40px] rounded-[2px] bg-[#003c71] px-6 font-semibold uppercase text-white hover:bg-[#002b52]"
            >
              SUBMIT FORM AOC-4 (₹400)
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

// =============================================================================
// 3. FORM MGT-7A — ANNUAL RETURN FOR SMALL COMPANIES / OPC (`mgt-7a`)
// =============================================================================
export function McaMgt7AView({
  companies,
  onSubmitMgt7A,
}: {
  companies: McaMasterCompanyRecord[];
  onSubmitMgt7A: (payload: {
    cin: string;
    companyName: string;
    fy: string;
    turnover: number;
    boardMeetings: number;
  }) => string;
}) {
  const { toast } = useToast();
  const [cin, setCin] = useState(companies[0]?.cin ?? '');
  const [fy, setFy] = useState('2025-26');
  const [agmDate, setAgmDate] = useState('2026-09-25');
  const [turnover, setTurnover] = useState('');
  const [netWorth, setNetWorth] = useState('');
  const [shareholders, setShareholders] = useState('2');
  const [boardMeetings, setBoardMeetings] = useState('4');
  const [dscPin, setDscPin] = useState('');
  const [lastSrn, setLastSrn] = useState<string | null>(null);

  const matched = companies.find((c) => c.cin === cin);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnover.trim()) {
      toast({ title: 'Turnover Required', variant: 'destructive' });
      return;
    }
    if (dscPin.trim() !== '123456') {
      toast({ title: 'Invalid Demo DSC PIN', description: 'Enter 123456 to submit MGT-7A.', variant: 'destructive' });
      return;
    }

    const srn = onSubmitMgt7A({
      cin,
      companyName: matched?.companyName || cin,
      fy,
      turnover: Number(turnover) || 0,
      boardMeetings: Number(boardMeetings) || 4,
    });
    setLastSrn(srn);

    setTurnover('');
    setNetWorth('');
    setDscPin('');
  };

  return (
    <div className="w-full border border-[#d8e0ea] bg-white">
      <div className="flex items-center gap-2 border-b border-[#d8e0ea] bg-[#003c71] px-6 py-3 text-[14px] font-semibold text-white">
        <ShieldCheck className="h-4 w-4" />
        Company e-Filing &mdash; Form MGT-7A (Annual Return for OPC &amp; Small Companies — Sec 92)
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 p-6 text-[14px]">
        {lastSrn ? (
          <div className="border border-[#bbf7d0] bg-[#f0fdf4] p-3 text-[#15803d]">
            <strong>Form MGT-7A Approved (STP)!</strong> SRN:{' '}
            <span className="font-mono font-bold">{lastSrn}</span> | Due within 60 days of AGM.
            Inputs cleared automatically.
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block font-semibold">1. Corporate Identity Number (CIN) *</label>
            <select
              value={cin}
              onChange={(e) => setCin(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 font-mono"
            >
              {companies.map((c) => (
                <option key={c.cin} value={c.cin}>
                  {c.cin} — {c.companyName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">2. Financial Year *</label>
            <select
              value={fy}
              onChange={(e) => setFy(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
            >
              <option value="2025-26">FY 2025-26</option>
              <option value="2024-25">FY 2024-25</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">3. Date of AGM *</label>
            <input
              type="date"
              value={agmDate}
              onChange={(e) => setAgmDate(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">4. Turnover (₹) *</label>
            <input
              type="text"
              value={turnover}
              onChange={(e) => setTurnover(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="e.g. 4850000"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">5. Net Worth (₹)</label>
            <input
              type="text"
              value={netWorth}
              onChange={(e) => setNetWorth(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="e.g. 1250000"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold">6. Shareholders</label>
              <input
                type="number"
                min={1}
                value={shareholders}
                onChange={(e) => setShareholders(e.target.value)}
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">7. Board Meetings</label>
              <input
                type="number"
                min={2}
                value={boardMeetings}
                onChange={(e) => setBoardMeetings(e.target.value)}
                className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#e2e8f0] pt-4">
          <div className="w-[220px]">
            <label className="mb-1 block font-semibold">Director Demo DSC PIN (123456) *</label>
            <input
              type="password"
              value={dscPin}
              onChange={(e) => setDscPin(e.target.value)}
              placeholder="123456"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setTurnover('4850000');
                setNetWorth('1250000');
                setShareholders('2');
                setBoardMeetings('4');
                setDscPin('123456');
              }}
              className="h-[40px] rounded-[2px] border border-[#94a3b8] bg-white px-4 font-semibold uppercase text-[#334155]"
            >
              FILL DEMO MGT-7A
            </button>
            <button
              type="submit"
              className="h-[40px] rounded-[2px] bg-[#003c71] px-6 font-semibold uppercase text-white hover:bg-[#002b52]"
            >
              SUBMIT FORM MGT-7A (₹400)
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

// =============================================================================
// 4. FORM ADT-1 — NOTICE OF APPOINTMENT OF AUDITOR (`adt-1`)
// =============================================================================
export function McaAdt1View({
  companies,
  onSubmitAdt1,
}: {
  companies: McaMasterCompanyRecord[];
  onSubmitAdt1: (payload: {
    cin: string;
    companyName: string;
    auditorFirm: string;
    frn: string;
  }) => string;
}) {
  const { toast } = useToast();
  const [cin, setCin] = useState(companies[0]?.cin ?? '');
  const [auditorFirm, setAuditorFirm] = useState('');
  const [frn, setFrn] = useState('');
  const [membershipNo, setMembershipNo] = useState('');
  const [termYears, setTermYears] = useState('5');
  const [dscPin, setDscPin] = useState('');
  const [lastSrn, setLastSrn] = useState<string | null>(null);

  const matched = companies.find((c) => c.cin === cin);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditorFirm.trim() || !frn.trim()) {
      toast({ title: 'Auditor Firm & FRN Required', variant: 'destructive' });
      return;
    }
    if (dscPin.trim() !== '123456') {
      toast({ title: 'Invalid Demo DSC PIN', description: 'Enter 123456 to submit ADT-1.', variant: 'destructive' });
      return;
    }

    const srn = onSubmitAdt1({
      cin,
      companyName: matched?.companyName || cin,
      auditorFirm: auditorFirm.trim().toUpperCase(),
      frn: frn.trim().toUpperCase(),
    });
    setLastSrn(srn);

    setAuditorFirm('');
    setFrn('');
    setMembershipNo('');
    setDscPin('');
  };

  return (
    <div className="w-full border border-[#d8e0ea] bg-white">
      <div className="border-b border-[#d8e0ea] bg-[#003c71] px-6 py-3 text-[14px] font-semibold text-white">
        Company e-Filing &mdash; Form ADT-1 (Information to Registrar by Company for Appointment of
        Auditor — Sec 139)
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 p-6 text-[14px]">
        {lastSrn ? (
          <div className="border border-[#bbf7d0] bg-[#f0fdf4] p-3 text-[#15803d]">
            <strong>Form ADT-1 Approved (STP)!</strong> SRN:{' '}
            <span className="font-mono font-bold">{lastSrn}</span>. Inputs cleared automatically.
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block font-semibold">1. Company CIN *</label>
            <select
              value={cin}
              onChange={(e) => setCin(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 font-mono"
            >
              {companies.map((c) => (
                <option key={c.cin} value={c.cin}>
                  {c.cin} — {c.companyName}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-semibold">2. Name of Auditor / Audit Firm *</label>
            <input
              type="text"
              value={auditorFirm}
              onChange={(e) => setAuditorFirm(e.target.value)}
              placeholder="e.g. MENON & ASSOCIATES, CHARTERED ACCOUNTANTS"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">3. Firm Registration Number (FRN) *</label>
            <input
              type="text"
              value={frn}
              onChange={(e) => setFrn(e.target.value.toUpperCase())}
              placeholder="e.g. 004128S"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">4. Signing Partner Membership No.</label>
            <input
              type="text"
              value={membershipNo}
              onChange={(e) => setMembershipNo(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder="e.g. 214590"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">5. Number of Financial Years</label>
            <select
              value={termYears}
              onChange={(e) => setTermYears(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
            >
              <option value="5">5 Financial Years (Standard AGM Term)</option>
              <option value="1">1 Financial Year (First Auditor)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#e2e8f0] pt-4">
          <div className="w-[220px]">
            <label className="mb-1 block font-semibold">Director Demo DSC PIN (123456) *</label>
            <input
              type="password"
              value={dscPin}
              onChange={(e) => setDscPin(e.target.value)}
              placeholder="123456"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setAuditorFirm('MENON & ASSOCIATES, CHARTERED ACCOUNTANTS');
                setFrn('004128S');
                setMembershipNo('214590');
                setDscPin('123456');
              }}
              className="h-[40px] rounded-[2px] border border-[#94a3b8] bg-white px-4 font-semibold uppercase text-[#334155]"
            >
              FILL DEMO ADT-1
            </button>
            <button
              type="submit"
              className="h-[40px] rounded-[2px] bg-[#003c71] px-6 font-semibold uppercase text-white hover:bg-[#002b52]"
            >
              SUBMIT FORM ADT-1 (₹400)
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
