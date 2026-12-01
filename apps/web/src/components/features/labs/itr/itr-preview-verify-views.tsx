'use client';

import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCheck2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  computeItr1Summary,
  formatIndianRupee,
  validateItrReturn,
  type ItrFormType,
  type ItrPortalSessionState,
  type ItrSummarySectionKey,
  type ItrVerificationMethod,
} from './itr-types';
import { InlineWave } from '@/components/ui/wave-loader';

function downloadDemoReturnJson(state: ItrPortalSessionState) {
  const summary = computeItr1Summary(state);
  const payload = {
    meta: {
      portal: 'TaxBros LMS — Income Tax e-Filing 2.0 Training Simulation (DEMO ONLY)',
      assessmentYear: state.assessmentYear,
      formType: state.selectedForm || 'ITR - 1',
      taxRegime: state.personalInfo.optOutNewRegime
        ? 'Old Tax Regime'
        : 'Default New Tax Regime u/s 115BAC',
      generatedAt: new Date().toISOString(),
    },
    personalInfo: state.personalInfo,
    income: state.income,
    deductions: state.deductions,
    taxPaid: state.taxPaid,
    computedSummary: summary,
    acknowledgementNumber: state.submittedAckNumber || 'DRAFT-PREVIEW',
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const cleanPan = (state.personalInfo.pan || 'PRACT1698N').toUpperCase();
  anchor.href = url;
  anchor.download = `${(state.selectedForm || 'ITR-1').replace(/\s+/g, '')}_${cleanPan}_Demo.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

// =============================================================================
// VIEW A: PREVIEW AND SUBMIT YOUR RETURN (`preview-return`)
// =============================================================================
export function ItrPreviewReturnView({
  state,
  onChange,
  onBackToSummary,
  onProceedToValidation,
}: {
  state: ItrPortalSessionState;
  onChange: (updater: (prev: ItrPortalSessionState) => ItrPortalSessionState) => void;
  onBackToSummary: () => void;
  onProceedToValidation: () => void;
}) {
  const { toast } = useToast();
  const summary = computeItr1Summary(state);
  const p = state.personalInfo;
  const activeForm: ItrFormType = state.selectedForm || 'ITR - 1';
  const fullName = [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ') || 'ARJUN NAIR';

  const handleProceed = () => {
    if (!state.declarationAccepted) {
      toast({
        title: 'Declaration Required',
        description: 'Please tick the self-declaration checkbox before proceeding to validation.',
        variant: 'destructive',
      });
      return;
    }
    if (!p.fatherName.trim()) {
      toast({
        title: "Father's Name Required",
        description: "Please enter Father's Name in the verification declaration.",
        variant: 'destructive',
      });
      return;
    }
    if (!state.verificationPlace.trim()) {
      toast({
        title: 'Place Required',
        description: 'Please enter Place of verification (e.g., Kochi).',
        variant: 'destructive',
      });
      return;
    }
    onProceedToValidation();
  };

  const nominatedBank =
    (p.bankAccounts ?? []).find((b) => b.nominateForRefund) ?? (p.bankAccounts ?? [])[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold text-[#111827]">
            Preview and Submit Your Return ({activeForm})
          </h1>
          <p className="mt-1 text-xs text-[#4b5563]">
            Review your declaration and complete return schedules before running e-Filing validation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadDemoReturnJson(state)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#213f8f] bg-white px-3.5 text-xs font-semibold text-[#213f8f] hover:bg-blue-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download JSON (Demo)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#4b5563] bg-white px-3.5 text-xs font-semibold text-[#111827] hover:bg-gray-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Preview</span>
          </button>
        </div>
      </div>

      {/* 1. Official Verification Declaration Card */}
      <div className="rounded-[4px] border border-[#cbd5e1] bg-white p-6 shadow-2xs space-y-4">
        <h2 className="border-b border-[#e5e7eb] pb-3 text-[16px] font-bold text-[#111827]">
          Declaration
        </h2>

        <label className="flex cursor-pointer items-start gap-3 rounded-[4px] border border-[#dbeafe] bg-[#f8faff] p-4 text-[13px] leading-relaxed text-[#111827]">
          <input
            type="checkbox"
            checked={state.declarationAccepted}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, declarationAccepted: e.target.checked }))
            }
            className="mt-1 h-4 w-4 shrink-0 accent-[#1d4ed8]"
          />
          <span>
            I, <strong>{fullName}</strong>, son / daughter of{' '}
            <input
              type="text"
              value={p.fatherName}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  personalInfo: {
                    ...prev.personalInfo,
                    fatherName: e.target.value.toUpperCase(),
                  },
                }))
              }
              placeholder="FATHER'S NAME"
              className="mx-1 inline-block h-7 w-48 rounded border border-[#9ca3af] bg-white px-2 text-xs font-bold text-[#111827]"
            />
            , solemnly declare that to the best of my knowledge and belief, the information given in
            the return is correct and complete and is in accordance with the provisions of the
            Income-tax Act, 1961. I am making this return in my capacity as{' '}
            <strong>{p.isRepresentativeAssessee ? 'Representative Assessee' : 'Self'}</strong> and I
            am also competent to make this return and verify it. I am holding Permanent Account
            Number <strong className="font-mono text-[#1e3a8a]">{p.pan}</strong>.
          </span>
        </label>

        <div className="grid grid-cols-1 gap-4 pt-1 text-xs sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-bold text-[#111827]">Place *</label>
            <input
              type="text"
              value={state.verificationPlace}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, verificationPlace: e.target.value }))
              }
              className="h-9 w-full rounded border border-[#9ca3af] px-3 text-sm"
            />
          </div>
          <div>
            <div className="mb-1 font-bold text-[#111827]">Date</div>
            <div className="flex h-9 items-center rounded border border-[#e5e7eb] bg-[#f8fafc] px-3 text-sm font-medium text-[#374151]">
              {new Date().toLocaleDateString('en-IN')}
            </div>
          </div>
          <div>
            <div className="mb-1 font-bold text-[#111827]">IP Address (Simulated)</div>
            <div className="flex h-9 items-center rounded border border-[#e5e7eb] bg-[#f8fafc] px-3 font-mono text-xs text-[#4b5563]">
              127.0.0.1 (Demo Practice Environment)
            </div>
          </div>
        </div>
      </div>

      {/* 2. Printable Structured Form Preview */}
      <div className="rounded-[4px] border border-[#cbd5e1] bg-white p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1f3a8a] pb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#1e3a8a]">
              INDIAN INCOME TAX RETURN (DEMO / TRAINING PREVIEW)
            </div>
            <h2 className="text-lg font-extrabold text-[#111827]">
              Form {activeForm} — Assessment Year {state.assessmentYear}
            </h2>
          </div>
          <span className="rounded bg-amber-100 px-2.5 py-1 text-[11px] font-bold uppercase text-amber-900">
            Practice Simulation Only
          </span>
        </div>

        {/* Part A: General Information */}
        <div>
          <h3 className="bg-[#f1f5f9] px-3 py-2 text-xs font-bold uppercase text-[#1e3a8a]">
            Part A — General Information
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-3 px-3 text-xs sm:grid-cols-4">
            <div>
              <span className="text-[#6b7280]">Name:</span>{' '}
              <strong className="block text-[#111827]">{fullName}</strong>
            </div>
            <div>
              <span className="text-[#6b7280]">PAN (Fictional):</span>{' '}
              <strong className="block font-mono text-[#111827]">{p.pan}</strong>
            </div>
            <div>
              <span className="text-[#6b7280]">Town / State:</span>{' '}
              <strong className="block text-[#111827]">
                {p.city}, {p.state} - {p.pinCode}
              </strong>
            </div>
            <div>
              <span className="text-[#6b7280]">Filing Section &amp; Regime:</span>{' '}
              <strong className="block text-[#111827]">
                {p.filingModeType === 'NORMAL' ? p.normalFilingSection : p.noticeFilingSection} •{' '}
                {p.optOutNewRegime ? 'Old Regime' : 'New Regime'}
              </strong>
            </div>
          </div>
        </div>

        {/* Part B - D: Income, Deductions & Tax Table */}
        <div>
          <h3 className="bg-[#f1f5f9] px-3 py-2 text-xs font-bold uppercase text-[#1e3a8a]">
            Part B, C &amp; D — Summary of Income, Deductions &amp; Tax Computation
          </h3>
          <div className="mt-2 divide-y divide-[#e5e7eb] px-3 text-xs">
            <div className="flex justify-between py-2">
              <span>B1. Income chargeable under Salaries</span>
              <span className="font-semibold">{formatIndianRupee(summary.netSalaryIncome)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span>B2. Income chargeable under House Property</span>
              <span className="font-semibold">
                {formatIndianRupee(summary.housePropertyIncome)}
              </span>
            </div>
            {(activeForm === 'ITR - 3' || activeForm === 'ITR - 4') && (
              <div className="flex justify-between py-2">
                <span>Schedule BP — Income from Business or Profession</span>
                <span className="font-semibold">
                  {formatIndianRupee(summary.businessProfessionIncome)}
                </span>
              </div>
            )}
            {(activeForm === 'ITR - 2' || activeForm === 'ITR - 3') && (
              <div className="flex justify-between py-2">
                <span>Schedule CG — Taxable Capital Gains</span>
                <span className="font-semibold">
                  {formatIndianRupee(summary.totalCapitalGainsIncome)}
                </span>
              </div>
            )}
            <div className="flex justify-between py-2">
              <span>B3. Income from Other Sources</span>
              <span className="font-semibold">{formatIndianRupee(summary.otherSourcesIncome)}</span>
            </div>
            <div className="flex justify-between bg-[#f8fafc] py-2.5 font-bold text-[#111827]">
              <span>Gross Total Income</span>
              <span>{formatIndianRupee(summary.grossTotalIncome)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span>Less: Chapter VI-A Eligible Deductions</span>
              <span className="font-semibold">{formatIndianRupee(summary.eligibleDeductions)}</span>
            </div>
            <div className="flex justify-between bg-[#f8fafc] py-2.5 font-bold text-[#111827]">
              <span>Total Taxable Income</span>
              <span>{formatIndianRupee(summary.totalTaxableIncome)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span>Total Tax, Surcharge, Cess &amp; Interest/Fee Liability</span>
              <span className="font-semibold">{formatIndianRupee(summary.totalTaxLiability)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span>Total Taxes Paid (TDS + TCS + Advance/Self-Assessment)</span>
              <span className="font-semibold">{formatIndianRupee(summary.totalTaxesPaid)}</span>
            </div>
            <div className="flex justify-between bg-[#ebf3fe] px-2 py-2.5 text-sm font-extrabold text-[#1e3a8a]">
              <span>{summary.refundDue > 0 ? 'Refund Due' : 'Net Tax Payable'}</span>
              <span>
                {formatIndianRupee(
                  summary.refundDue > 0 ? summary.refundDue : summary.netTaxPayable,
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Nominated Bank Account */}
        {nominatedBank && (
          <div className="rounded bg-[#f8fafc] px-4 py-3 text-xs text-[#374151]">
            <strong>Refund Bank Account:</strong> {nominatedBank.bankName} • A/c{' '}
            <span className="font-mono">{nominatedBank.accountNo}</span> • IFSC{' '}
            <span className="font-mono">{nominatedBank.ifsc}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBackToSummary}
          className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={handleProceed}
          className="inline-flex h-[40px] items-center gap-1.5 rounded-[4px] bg-[#213f8f] px-6 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
        >
          <span>Proceed to Validation</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// VIEW B: VALIDATION SCREEN (`validation-screen`)
// =============================================================================
export function ItrValidationScreenView({
  state,
  onBackToPreview,
  onJumpToSection,
  onProceedToVerify,
}: {
  state: ItrPortalSessionState;
  onBackToPreview: () => void;
  onJumpToSection: (section: ItrSummarySectionKey) => void;
  onProceedToVerify: () => void;
}) {
  const issues = validateItrReturn(state);
  const errors = issues.filter((i) => i.severity === 'ERROR');
  const warnings = issues.filter((i) => i.severity === 'WARNING');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] font-bold text-[#111827]">
          {errors.length === 0 ? 'Validation Successful' : 'Validation Completed — Action Required'}
        </h1>
        <p className="mt-1 text-xs text-[#4b5563]">
          e-Filing 2.0 schema and eligibility rule checks for {state.selectedForm || 'ITR - 1'}
        </p>
      </div>

      <div className="rounded-[4px] border border-[#cbd5e1] bg-white p-6 shadow-2xs space-y-5">
        {errors.length === 0 ? (
          <div className="flex items-center gap-4 rounded-[4px] border border-emerald-300 bg-emerald-50 p-5">
            <CheckCircle2 className="h-9 w-9 shrink-0 text-emerald-700" />
            <div>
              <div className="text-base font-bold text-emerald-950">
                Validation Successful — 0 Errors Found!
              </div>
              <p className="mt-0.5 text-xs text-emerald-900">
                All mandatory fields, fictional PAN checks, and {state.selectedForm || 'ITR - 1'}{' '}
                statutory limits passed validation. Click <strong>Proceed to Verification</strong>{' '}
                to submit and e-Verify your practice return.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-red-700">
              <AlertTriangle className="h-5 w-5" />
              <span>
                {errors.length} Validation Error(s) Found — Click any row below to fix it:
              </span>
            </div>
            {errors.map((err) => (
              <div
                key={err.code}
                className="flex flex-wrap items-center justify-between gap-3 rounded border border-red-200 bg-red-50/70 p-4 text-xs"
              >
                <div>
                  <span className="mr-2 rounded bg-red-100 px-2 py-0.5 font-mono font-bold text-red-800">
                    {err.code}
                  </span>
                  <span className="font-medium text-[#111827]">{err.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToSection(err.section)}
                  className="rounded border border-[#1e40af] bg-white px-3 py-1.5 font-semibold text-[#1e40af] hover:bg-blue-50"
                >
                  Fix in Section →
                </button>
              </div>
            ))}
          </div>
        )}

        {warnings.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <div className="text-xs font-bold uppercase tracking-wide text-amber-900">
              Advisory Notices ({warnings.length})
            </div>
            {warnings.map((warn) => (
              <div
                key={warn.code}
                className="flex flex-wrap items-center justify-between gap-3 rounded border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
              >
                <span>{warn.message}</span>
                <button
                  type="button"
                  onClick={() => onJumpToSection(warn.section)}
                  className="rounded border border-amber-600 bg-white px-3 py-1 font-semibold text-amber-950 hover:bg-amber-100"
                >
                  Open Tax Paid
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToPreview}
          className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Back to Preview</span>
        </button>

        <button
          type="button"
          disabled={errors.length > 0}
          onClick={onProceedToVerify}
          className="inline-flex h-[40px] items-center gap-1.5 rounded-[4px] bg-[#213f8f] px-6 text-[13.5px] font-semibold text-white hover:bg-[#193170] disabled:cursor-not-allowed disabled:bg-[#cbd5e1] disabled:text-[#6b7280]"
        >
          <span>Proceed to Verification</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// VIEW C: COMPLETE YOUR VERIFICATION (`verify-return`)
// =============================================================================
export function ItrVerifyReturnView({
  state,
  onChange,
  evcOtp,
  setEvcOtp,
  evcError,
  setEvcError,
  submittingReturn,
  onBackToValidation,
  onSubmitReturn,
}: {
  state: ItrPortalSessionState;
  onChange: (updater: (prev: ItrPortalSessionState) => ItrPortalSessionState) => void;
  evcOtp: string;
  setEvcOtp: (v: string) => void;
  evcError: string;
  setEvcError: (v: string) => void;
  submittingReturn: boolean;
  onBackToValidation: () => void;
  onSubmitReturn: (e: React.FormEvent) => void;
}) {
  const activeForm: ItrFormType = state.selectedForm || 'ITR - 1';
  const method = state.verificationMethod;
  const needsOtp = method === 'EVC_AADHAAR_OTP' || method === 'EVC_BANK_ACCOUNT';

  const options: Array<{
    key: ItrVerificationMethod;
    title: string;
    subtitle: string;
    recommended?: boolean;
  }> = [
    {
      key: 'EVC_AADHAAR_OTP',
      title: 'e-Verify Now — OTP on Mobile Number Registered with Aadhaar',
      subtitle:
        'Instant verification using a 6-digit Demo OTP (e.g., 123456). No need to send physical ITR-V.',
      recommended: true,
    },
    {
      key: 'EVC_BANK_ACCOUNT',
      title: 'e-Verify Now — Pre-validated Bank Account EVC (Federal Bank, Kochi)',
      subtitle:
        'Generate Electronic Verification Code (EVC) on mobile/email linked with your pre-validated Kerala bank account.',
    },
    {
      key: 'E_VERIFY_LATER',
      title: 'e-Verify Later',
      subtitle:
        'Submit your return now and complete e-Verification within 30 days from the date of filing.',
    },
    {
      key: 'ITR_V_BY_POST',
      title: 'Verify via ITR-V (Physical Post to CPC, Bengaluru)',
      subtitle:
        'Download, sign and send ITR-V by Speed Post to CPC, Post Bag No. 1, Electronic City Post Office, Bengaluru - 560500 within 30 days.',
    },
  ];

  return (
    <form onSubmit={onSubmitReturn} className="space-y-6">
      <div>
        <h1 className="text-[24px] font-bold text-[#111827]">
          Complete your Verification ({activeForm})
        </h1>
        <p className="mt-1 text-xs text-[#4b5563]">
          How would you like to verify your Income Tax Return? (Mandatory to complete return filing)
        </p>
      </div>

      <div className="space-y-3.5 rounded-[4px] border border-[#cbd5e1] bg-white p-6 shadow-2xs">
        {options.map((opt) => {
          const selected = method === opt.key;
          return (
            <label
              key={opt.key}
              className={`flex cursor-pointer items-start gap-3.5 rounded-[4px] border p-4 transition-colors ${
                selected
                  ? 'border-[#1e40af] bg-[#f5f9ff]'
                  : 'border-[#e5e7eb] bg-white hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name="itr-verify-method"
                checked={selected}
                onChange={() => {
                  setEvcError('');
                  onChange((prev) => ({ ...prev, verificationMethod: opt.key }));
                }}
                className="mt-1 h-4 w-4 shrink-0 accent-[#1d4ed8]"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#111827]">
                  <span>{opt.title}</span>
                  {opt.recommended && (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
                      Recommended
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#4b5563]">{opt.subtitle}</p>
              </div>
            </label>
          );
        })}

        {needsOtp && (
          <div className="mt-2 max-w-md rounded-[4px] border border-emerald-300 bg-emerald-50/70 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>
                Enter 6-Digit Demo {method === 'EVC_AADHAAR_OTP' ? 'Aadhaar OTP' : 'Bank EVC'} (Any
                6 digits, e.g. 123456)
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={evcOtp}
              onChange={(e) => {
                setEvcOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (evcError) setEvcError('');
              }}
              placeholder="123456"
              className="h-10 w-full rounded border border-emerald-500 bg-white px-3 font-mono text-sm tracking-widest"
            />
            {evcError && <p className="text-xs font-semibold text-red-600">{evcError}</p>}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToValidation}
          className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <button
          type="submit"
          disabled={submittingReturn}
          className="inline-flex h-[40px] items-center gap-1.5 rounded-[4px] bg-[#213f8f] px-7 text-[13.5px] font-semibold text-white hover:bg-[#193170] disabled:opacity-60"
        >
          {submittingReturn ? <InlineWave /> : <FileCheck2 className="h-4 w-4" />}
          <span>{submittingReturn ? 'Submitting Return...' : 'Submit Return'}</span>
        </button>
      </div>
    </form>
  );
}

// =============================================================================
// VIEW D: OFFICIAL ITR ACKNOWLEDGEMENT / ITR-V RECEIPT (`itr-submitted`)
// =============================================================================
export function ItrSubmittedAcknowledgementView({
  state,
  onResetPractice,
  onSwitchForm,
}: {
  state: ItrPortalSessionState;
  onResetPractice: () => void;
  onSwitchForm: () => void;
}) {
  const summary = computeItr1Summary(state);
  const p = state.personalInfo;
  const activeForm: ItrFormType = state.selectedForm || 'ITR - 1';
  const fullName = [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ') || 'ARJUN NAIR';
  const isInstantVerified =
    state.verificationMethod === 'EVC_AADHAAR_OTP' ||
    state.verificationMethod === 'EVC_BANK_ACCOUNT';

  return (
    <div className="space-y-6">
      {/* Success Banner */}
      <div className="rounded-[4px] border border-emerald-300 bg-emerald-50 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-emerald-700" />
            <div>
              <h1 className="text-xl font-bold text-emerald-950">
                {isInstantVerified
                  ? `You have successfully filed and e-Verified your ${activeForm} Return!`
                  : `Your ${activeForm} Return has been submitted (Pending Verification within 30 days)`}
              </h1>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-amber-900">
                DEMO / PRACTICE PORTAL SUBMISSION — FOR STUDENT TRAINING ONLY (NOT FILED WITH
                GOVERNMENT)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded border border-emerald-800 bg-white px-3.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-100"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Acknowledgement</span>
            </button>
            <button
              type="button"
              onClick={() => downloadDemoReturnJson(state)}
              className="inline-flex h-9 items-center gap-1.5 rounded border border-[#1e40af] bg-white px-3.5 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Official Indian Income Tax Return Acknowledgement Sheet */}
      <div className="rounded-[4px] border-2 border-[#1f2937] bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#1f2937] pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#374151]">
              GOVERNMENT OF INDIA — INCOME TAX DEPARTMENT (TRAINING SIMULATION)
            </div>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#111827]">
              INDIAN INCOME TAX RETURN ACKNOWLEDGEMENT ({isInstantVerified ? 'ACKNOWLEDGEMENT' : 'ITR-V'})
            </h2>
            <div className="text-xs text-[#4b5563]">
              [Where the data of the Return of Income in Form {activeForm} is transmitted
              electronically]
            </div>
          </div>

          <div className="rounded border border-[#1f2937] bg-[#f8fafc] px-4 py-2 text-right">
            <div className="text-[10px] font-bold uppercase text-[#6b7280]">Assessment Year</div>
            <div className="text-base font-extrabold text-[#111827]">{state.assessmentYear}</div>
          </div>
        </div>

        {/* Taxpayer & Filing Metadata Grid */}
        <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
          <div>
            <span className="text-[#6b7280]">Name</span>
            <div className="mt-0.5 font-bold text-[#111827]">{fullName}</div>
          </div>
          <div>
            <span className="text-[#6b7280]">PAN (Demo Fictional)</span>
            <div className="mt-0.5 font-mono font-bold text-[#1e3a8a]">{p.pan}</div>
          </div>
          <div>
            <span className="text-[#6b7280]">Acknowledgement Number</span>
            <div className="mt-0.5 font-mono font-bold text-[#111827]">
              {state.submittedAckNumber || '482910384756192'}
            </div>
          </div>
          <div>
            <span className="text-[#6b7280]">Date of Filing</span>
            <div className="mt-0.5 font-bold text-[#111827]">
              {state.submittedDate || new Date().toLocaleDateString('en-IN')}
            </div>
          </div>
          <div>
            <span className="text-[#6b7280]">Address</span>
            <div className="mt-0.5 font-medium text-[#111827]">
              {p.addressArea}, {p.city}, {p.state} - {p.pinCode}
            </div>
          </div>
          <div>
            <span className="text-[#6b7280]">Status &amp; Form</span>
            <div className="mt-0.5 font-medium text-[#111827]">
              {state.taxpayerStatus} • {activeForm}
            </div>
          </div>
          <div>
            <span className="text-[#6b7280]">Filed u/s</span>
            <div className="mt-0.5 font-medium text-[#111827]">
              {p.filingModeType === 'NORMAL' ? p.normalFilingSection : p.noticeFilingSection}
            </div>
          </div>
          <div>
            <span className="text-[#6b7280]">e-Verification Status</span>
            <div
              className={`mt-0.5 font-bold ${
                isInstantVerified ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isInstantVerified ? 'e-Verified Instantly' : 'Pending Verification (30 Days)'}
            </div>
          </div>
        </div>

        {/* Income & Tax Summary Table */}
        <div className="overflow-x-auto border border-[#9ca3af]">
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-[#cbd5e1]">
              <tr>
                <td className="px-4 py-2.5 font-medium">1. Gross Total Income</td>
                <td className="px-4 py-2.5 text-right font-semibold">
                  {formatIndianRupee(summary.grossTotalIncome)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">2. Deductions under Chapter VI-A</td>
                <td className="px-4 py-2.5 text-right font-semibold">
                  {formatIndianRupee(summary.eligibleDeductions)}
                </td>
              </tr>
              <tr className="bg-[#f8fafc] font-bold">
                <td className="px-4 py-2.5">3. Total Income</td>
                <td className="px-4 py-2.5 text-right">
                  {formatIndianRupee(summary.totalTaxableIncome)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  4. Net Tax Payable (incl. Surcharge, Cess &amp; Interest/Fee)
                </td>
                <td className="px-4 py-2.5 text-right font-semibold">
                  {formatIndianRupee(summary.totalTaxLiability)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  5. Taxes Paid (TDS + TCS + Advance Tax + Self-Assessment Tax)
                </td>
                <td className="px-4 py-2.5 text-right font-semibold">
                  {formatIndianRupee(summary.totalTaxesPaid)}
                </td>
              </tr>
              <tr className="bg-[#ebf3fe] text-sm font-extrabold text-[#1e3a8a]">
                <td className="px-4 py-3">
                  6. {summary.refundDue > 0 ? '(+) Refund Due' : '(-) Balance Tax Payable'}
                </td>
                <td className="px-4 py-3 text-right">
                  {formatIndianRupee(
                    summary.refundDue > 0 ? summary.refundDue : summary.netTaxPayable,
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rounded bg-[#f8fafc] p-3 text-center text-[11px] font-semibold text-[#374151]">
          {isInstantVerified
            ? 'DO NOT SEND THIS ACKNOWLEDGEMENT TO CPC, BENGALURU — ELECTRONICALLY VERIFIED (DEMO SIMULATION)'
            : 'PLEASE E-VERIFY OR SEND SIGNED ITR-V TO CPC, BENGALURU - 560500 WITHIN 30 DAYS (DEMO SIMULATION)'}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onResetPractice}
          className="h-10 rounded-[4px] bg-[#213f8f] px-6 text-sm font-semibold text-white hover:bg-[#193170]"
        >
          Practice Fresh Return
        </button>
        <button
          type="button"
          onClick={onSwitchForm}
          className="h-10 rounded-[4px] border border-[#213f8f] bg-white px-5 text-sm font-semibold text-[#213f8f] hover:bg-blue-50"
        >
          Try Another ITR Form (ITR-1 / 2 / 3 / 4)
        </button>
      </div>
    </div>
  );
}
