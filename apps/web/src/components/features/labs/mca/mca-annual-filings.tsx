'use client';

import { useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Info, ShieldCheck } from 'lucide-react';
import { validateEmail, validateFictionalDin } from '@/lib/lab-validation';
import { useToast } from '@/hooks/use-toast';
import { formatMcaRupee, type McaMasterCompanyRecord } from './mca-types';

// =============================================================================
// 1. EXACT 4-STEP MCA21 V3 USER REGISTRATION (`mca-register`) — Matches Screenshot
// =============================================================================
const REGISTER_STEPS = [
  { id: 1, label: 'User Category' },
  { id: 2, label: 'Personal Details' },
  { id: 3, label: 'Contact Details' },
  { id: 4, label: 'Login Details' },
] as const;

export function McaRegisterView({
  onRegisterSuccess,
  onGoToLogin,
}: {
  onRegisterSuccess: (fullName: string, email: string, userCategory: string) => void;
  onGoToLogin: () => void;
}) {
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [userCategory, setUserCategory] = useState<'Business User' | 'Registered User'>(
    'Business User',
  );
  const [userRole, setUserRole] = useState('');
  const [pan, setPan] = useState('DEMOS4248E');
  const [din, setDin] = useState('TEST0001');
  const [firstName, setFirstName] = useState('ARJUN');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('NAIR');
  const [dob, setDob] = useState('1994-05-14');
  const [gender, setGender] = useState('Male');
  const [address1, setAddress1] = useState('Door No. 14/320, Panampilly Nagar');
  const [city, setCity] = useState('Kochi');
  const [state, setState] = useState('Kerala');
  const [pinCode, setPinCode] = useState('682036');
  const [mobile, setMobile] = useState('9847012345');
  const [email, setEmail] = useState('arjun.nair.demo@taxbros.test');
  const [password, setPassword] = useState('Demo@1234');
  const [confirmPassword, setConfirmPassword] = useState('Demo@1234');
  const [hintQuestion, setHintQuestion] = useState('What is your birth city?');
  const [hintAnswer, setHintAnswer] = useState('Kochi');
  const [otp, setOtp] = useState('123456');

  const handleNext = () => {
    if (step === 1) {
      if (userCategory === 'Business User' && !userRole) {
        toast({
          title: 'User Role Required',
          description: 'Please select a User Role from the dropdown.',
          variant: 'destructive',
        });
        return;
      }
      if (!pan.trim() || pan.trim().length < 10) {
        toast({
          title: 'Income Tax PAN Required',
          description: 'Enter a 10-character demo PAN (e.g. DEMOS4248E).',
          variant: 'destructive',
        });
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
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
      setStep(3);
      return;
    }
    if (step === 3) {
      const emailErr = validateEmail(email);
      if (emailErr) {
        toast({ title: 'Invalid Email', description: emailErr, variant: 'destructive' });
        return;
      }
      if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
        toast({
          title: 'Invalid Mobile',
          description: 'Enter a 10-digit demo mobile number.',
          variant: 'destructive',
        });
        return;
      }
      setStep(4);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6 || password !== confirmPassword) {
      toast({
        title: 'Password Mismatch',
        description: 'Password must be at least 6 characters and match Confirm Password.',
        variant: 'destructive',
      });
      return;
    }
    if (otp.trim() !== '123456') {
      toast({
        title: 'Invalid Demo OTP',
        description: 'Enter Demo OTP 123456 to complete registration.',
        variant: 'destructive',
      });
      return;
    }

    const fullName = [firstName, middleName, lastName].filter(Boolean).join(' ').toUpperCase();
    const userEmail = email.trim();

    // Auto-clear all registration inputs after completion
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
    setOtp('');
    setStep(1);

    onRegisterSuccess(fullName, userEmail, userCategory);
  };

  return (
    <div className="w-full space-y-6 bg-white">
      {/* Pale-Blue Title Strip (Exact Screenshot Match) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#eef4fb] px-5 py-3.5">
        <h1 className="text-[16px] font-semibold text-[#0059b3]">User Registration</h1>
        <button
          type="button"
          onClick={onGoToLogin}
          className="text-[13px] font-medium text-[#0059b3] hover:underline"
        >
          Already Registered? Sign In
        </button>
      </div>

      {/* Exact 4-Step Horizontal Dot Progress Stepper */}
      <div className="relative px-2 py-2">
        <div className="absolute left-6 right-6 top-[18px] h-[2px] bg-[#e2e8f0]" />
        <div className="relative flex items-start justify-between">
          {REGISTER_STEPS.map((s) => {
            const isActive = step === s.id;
            const isCompleted = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id <= step) setStep(s.id as 1 | 2 | 3 | 4);
                }}
                className="flex flex-col items-center gap-2 bg-white px-2 text-center"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors ${
                    isActive
                      ? 'border-[#0059b3] bg-[#0059b3]'
                      : isCompleted
                        ? 'border-[#15803d] bg-[#15803d]'
                        : 'border-[#cbd5e1] bg-[#cbd5e1]'
                  }`}
                >
                  {isCompleted ? <CheckCircle2 className="h-3.5 w-3.5 text-white" /> : null}
                </span>
                <span
                  className={`text-[13px] ${
                    isActive
                      ? 'font-semibold text-[#1e293b]'
                      : isCompleted
                        ? 'font-medium text-[#15803d]'
                        : 'text-[#64748b]'
                  }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Soft Pale-Blue Form Panel (Exact Screenshot Match) */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-[#eef4fb] p-6 sm:p-8">
          {/* Step Heading + Horizontal Rule */}
          <div className="mb-4 flex items-center gap-4">
            <span className="shrink-0 text-[15px] font-medium text-[#0059b3]">
              {step === 1
                ? 'User Details'
                : step === 2
                  ? 'Personal Details'
                  : step === 3
                    ? 'Contact Details'
                    : 'Login Details'}
            </span>
            <div className="h-[1px] flex-1 bg-[#d3dfec]" />
          </div>

          <p className="mb-4 text-[13px] text-[#334155]">
            Note: All fields marked in <span className="text-[#c62828]">*</span> are to be
            mandatorily filled.
          </p>

          {/* Simulator Prefilled Info Banner (Exact Screenshot Match) */}
          <div className="mb-6 rounded-[3px] border border-[#a9c7e8] bg-[#e6f0fb] px-4 py-3 text-[13px] text-[#0059b3]">
            Simulator: all fields are prefilled with a demo identity. You can change any of them.
          </div>

          {/* STEP 1: User Category */}
          {step === 1 ? (
            <div className="space-y-6">
              <div>
                <div className="mb-2.5 flex items-center gap-1.5 text-[14px] font-semibold text-[#1e293b]">
                  <span>
                    User Category <span className="text-[#c62828]">*</span>
                  </span>
                  <Info className="h-4 w-4 text-[#0059b3]" />
                </div>
                <div className="flex flex-wrap items-center gap-8">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[14px] text-[#1e293b]">
                    <input
                      type="radio"
                      name="userCategory"
                      checked={userCategory === 'Registered User'}
                      onChange={() => setUserCategory('Registered User')}
                      className="h-4 w-4 accent-[#0059b3]"
                    />
                    <span>Registered User</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[14px] text-[#1e293b]">
                    <input
                      type="radio"
                      name="userCategory"
                      checked={userCategory === 'Business User'}
                      onChange={() => setUserCategory('Business User')}
                      className="h-4 w-4 accent-[#0059b3]"
                    />
                    <span>Business User</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                    User Role <span className="text-[#c62828]">*</span>
                  </label>
                  <select
                    value={userRole}
                    onChange={(e) => setUserRole(e.target.value)}
                    disabled={userCategory === 'Registered User'}
                    className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px] text-[#1e293b] focus:border-[#0059b3] focus:outline-none disabled:bg-[#f1f5f9]"
                  >
                    <option value="">Select User Role</option>
                    <option value="Company/LLP">Company/LLP</option>
                    <option value="Deputy Nodal Officer - IEPF">Deputy Nodal Officer - IEPF</option>
                    <option value="Director/Designated Partner">Director/Designated Partner</option>
                    <option value="Manager/Secretary/Authorized Representative">
                      Manager/Secretary/Authorized Representative
                    </option>
                    <option value="Nodal Officer - IEPF">Nodal Officer - IEPF</option>
                    <option value="Officer in default">Officer in default</option>
                    <option value="Professional Staff Member">Professional Staff Member</option>
                    <option value="Professional">Professional</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                    Income Tax PAN <span className="text-[#c62828]">*</span>
                  </label>
                  <input
                    type="text"
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase())}
                    placeholder="DEMOS4248E"
                    maxLength={10}
                    className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 font-mono text-[14px] uppercase text-[#1e293b] focus:border-[#0059b3] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 2: Personal Details */}
          {step === 2 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  First Name <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px] uppercase"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Middle Name
                </label>
                <input
                  type="text"
                  value={middleName}
                  onChange={(e) => setMiddleName(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px] uppercase"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Last Name <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px] uppercase"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Date of Birth <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Gender <span className="text-[#c62828]">*</span>
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Fictional DIN / DPIN (e.g. TEST0001)
                </label>
                <input
                  type="text"
                  value={din}
                  onChange={(e) => setDin(e.target.value.toUpperCase())}
                  maxLength={8}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 font-mono text-[14px] uppercase"
                />
              </div>
            </div>
          ) : null}

          {/* STEP 3: Contact Details */}
          {step === 3 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="md:col-span-2">
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Address Line 1 <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={address1}
                  onChange={(e) => setAddress1(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  City <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  State <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  PIN Code <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 font-mono text-[14px]"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Mobile Number <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 font-mono text-[14px]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Email ID (Used as MCA21 V3 User ID) <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                />
              </div>
            </div>
          ) : null}

          {/* STEP 4: Login Details */}
          {step === 4 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Password <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Confirm Password <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Hint Question <span className="text-[#c62828]">*</span>
                </label>
                <select
                  value={hintQuestion}
                  onChange={(e) => setHintQuestion(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                >
                  <option value="What is your birth city?">What is your birth city?</option>
                  <option value="What is your first school name?">
                    What is your first school name?
                  </option>
                  <option value="What is your mother's maiden name?">
                    What is your mother&apos;s maiden name?
                  </option>
                  <option value="What is the name of your first pet?">
                    What is the name of your first pet?
                  </option>
                  <option value="What is your favourite book?">What is your favourite book?</option>
                  <option value="What is your childhood nickname?">
                    What is your childhood nickname?
                  </option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Hint Answer <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={hintAnswer}
                  onChange={(e) => setHintAnswer(e.target.value)}
                  className="h-[44px] w-full rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 text-[14px]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-2 block text-[14px] font-semibold text-[#1e293b]">
                  Verification OTP (Demo OTP: 123456) <span className="text-[#c62828]">*</span>
                </label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  className="h-[44px] w-full max-w-[320px] rounded-[3px] border border-[#e2e8f0] bg-white px-3.5 font-mono text-[14px]"
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* Bottom-Right Action Buttons on Pure White Canvas (Exact Screenshot Match) */}
        <div className="flex items-center justify-end gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="h-[42px] rounded-[4px] border border-[#cbd5e1] bg-white px-7 text-[14px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              Previous
            </button>
          ) : null}

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="h-[42px] rounded-[4px] bg-[#0059b3] px-8 text-[14px] font-semibold text-white hover:bg-[#00448a]"
            >
              Next
            </button>
          ) : (
            <button
              type="submit"
              className="h-[42px] rounded-[4px] bg-[#0059b3] px-8 text-[14px] font-semibold text-white hover:bg-[#00448a]"
            >
              Create Account
            </button>
          )}
        </div>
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
