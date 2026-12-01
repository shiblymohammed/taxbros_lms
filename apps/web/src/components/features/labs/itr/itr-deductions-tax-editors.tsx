'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Info,
  Plus,
  Trash2,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  computeItr1Summary,
  formatIndianRupee,
  type AdvanceSelfTaxChallanEntry,
  type ItrPortalSessionState,
  type TcsEntry,
  type Tds1SalaryEntry,
  type Tds2OtherEntry,
  type Tds3TenantBuyerEntry,
} from './itr-types';

let taxRowSeq = 500;
function nextTaxRowId(prefix: string): string {
  taxRowSeq += 1;
  return `${prefix}-${taxRowSeq}`;
}

function parseNonNeg(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

function RupeeBox({
  value,
  onChangeValue,
  disabled = false,
  readOnly = false,
}: {
  value: number;
  onChangeValue?: (val: number) => void;
  disabled?: boolean;
  readOnly?: boolean;
}) {
  const locked = disabled || readOnly;
  const shown = locked ? String(Math.round(value)) : value > 0 ? String(Math.round(value)) : '';
  return (
    <div className="inline-flex h-[38px] w-full max-w-[235px] overflow-hidden rounded-[4px] border border-[#9ca3af] focus-within:border-[#1d4ed8] focus-within:ring-1 focus-within:ring-[#1d4ed8]">
      <span className="flex w-[34px] shrink-0 items-center justify-center border-r border-[#9ca3af] bg-[#ebebeb] text-xs font-semibold text-[#374151]">
        ₹
      </span>
      <input
        type="text"
        inputMode="numeric"
        disabled={disabled}
        readOnly={readOnly}
        value={shown}
        onChange={(e) => {
          if (!locked && onChangeValue) {
            onChangeValue(parseNonNeg(e.target.value));
          }
        }}
        className={`h-full w-full px-3 text-right text-sm text-[#111827] focus:outline-none ${
          locked ? 'cursor-not-allowed bg-[#ebebeb] text-[#6b7280]' : 'bg-white'
        }`}
      />
    </div>
  );
}

interface SectionEditorCommonProps {
  state: ItrPortalSessionState;
  onChange: (updater: (prev: ItrPortalSessionState) => ItrPortalSessionState) => void;
  onBackToSummary: () => void;
  onConfirm: () => void;
}

// =============================================================================
// SECTION 3: TOTAL DEDUCTIONS (CHAPTER VI-A) — OFFICIAL e-FILING 2.0 SCHEDULE
// =============================================================================
export function ItrTotalDeductionsSection({
  state,
  onChange,
  onBackToSummary,
  onConfirm,
}: SectionEditorCommonProps) {
  const [showAllSchedules, setShowAllSchedules] = useState(true);
  const summary = computeItr1Summary(state);
  const ded = state.deductions;
  const isNewRegime = !state.personalInfo.optOutNewRegime;

  const updateDed = (patch: Partial<typeof ded>) => {
    onChange((prev) => ({
      ...prev,
      deductions: { ...prev.deductions, ...patch },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#111827]">Total Deductions</h1>
          <p className="mt-1 text-xs text-[#374151]">
            Please verify your Chapter VI-A tax-saving deduction details and proceed further
          </p>
        </div>
        <div className="text-right text-xs">
          <div className="text-[#4b5563]">
            <span className="text-[#dc2626]">*</span> Indicates mandatory fields
          </div>
          <div className="mt-1 flex items-center justify-end gap-3 font-semibold text-[#1e40af]">
            <button
              type="button"
              onClick={() => setShowAllSchedules(true)}
              className="hover:underline"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={() => setShowAllSchedules(false)}
              className="hover:underline"
            >
              Collapse All
            </button>
          </div>
        </div>
      </div>

      {/* Regime Advisory Banner */}
      {isNewRegime ? (
        <div className="flex items-start gap-2.5 rounded-[4px] border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Default New Tax Regime u/s 115BAC(1A) Selected:</strong> Deductions u/s{' '}
            <strong>80CCD(2)</strong> (Employer contribution to NPS) and <strong>80CCH</strong>{' '}
            (Agnipath Scheme) are eligible. Deductions u/s 80C, 80D, 80E, 80G, 80TTA, 80TTB, and 80U
            are disabled unless you select <strong>Yes (Opt out to Old Tax Regime)</strong> in{' '}
            <em>Personal Information</em>.
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-[4px] border border-emerald-300 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-950">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <div>
            <strong>Old Tax Regime Active:</strong> All Chapter VI-A deductions (80C, 80CCD(1B),
            80CCD(2), 80D, 80E, 80G, 80TTA/80TTB, 80U) are unlocked and applied subject to statutory
            ceilings.
          </div>
        </div>
      )}

      <div className="space-y-5 rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs">
        {/* 1. Deductions Allowed in BOTH New & Old Regimes */}
        <div className="rounded-[4px] border border-[#dbeafe] bg-[#f8faff] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dbeafe] pb-2.5">
            <h2 className="text-[15.5px] font-bold text-[#1e3a8a]">
              Part C1 — Deductions Eligible under Both New &amp; Old Tax Regimes
            </h2>
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
              Active in Current Regime
            </span>
          </div>

          <div className="divide-y divide-[#e5e7eb] text-[13px] text-[#111827]">
            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="max-w-xl">
                <div className="font-medium">
                  80CCD(2) — Contribution to Pension Scheme of Central Government (NPS) by Employer
                </div>
                <div className="text-[11px] text-[#4b5563]">
                  Up to 14% of Basic + DA under New Tax Regime (10% for non-govt under Old Regime)
                </div>
              </div>
              <RupeeBox
                value={ded.sec80CCD2}
                onChangeValue={(v) => updateDed({ sec80CCD2: v })}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>80CCH — Contribution to Agnipath Scheme (Agniveer Corpus Fund)</span>
              <RupeeBox
                value={ded.sec80CCH_agnipath}
                onChangeValue={(v) => updateDed({ sec80CCH_agnipath: v })}
              />
            </div>
          </div>
        </div>

        {/* 2. Section 80C, 80CCC, 80CCD(1) & 80CCD(1B) */}
        {showAllSchedules && (
          <>
            <div className="rounded-[4px] border border-[#e5e7eb] p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#e5e7eb] pb-2.5">
                <h2 className="text-[15.5px] font-bold text-[#111827]">
                  Section 80C, 80CCC, 80CCD(1) &amp; 80CCD(1B) — Investments &amp; Pension
                </h2>
                <span className="text-xs font-semibold text-[#4b5563]">
                  80CCE Combined Ceiling: ₹1,50,000
                </span>
              </div>

              <div className="divide-y divide-[#e5e7eb] text-[13px] text-[#111827]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    80C — Life Insurance (LIC), EPF, PPF, ELSS, NSC, Tuition Fees, Home Loan
                    Principal
                  </span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80C}
                    onChangeValue={(v) => updateDed({ sec80C: v })}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>80CCC / 80CCD(1) — Annuity Plan / Employee Self Contribution to NPS</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80CCC_80CCD1}
                    onChangeValue={(v) => updateDed({ sec80CCC_80CCD1: v })}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    80CCD(1B) — Additional Voluntary Employee Contribution to NPS (Max ₹50,000)
                  </span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80CCD1B}
                    onChangeValue={(v) => updateDed({ sec80CCD1B: v })}
                  />
                </div>
              </div>
            </div>

            {/* 3. Schedule 80D — Health Insurance & Preventive Checkup */}
            <div className="rounded-[4px] border border-[#e5e7eb] p-5 space-y-4">
              <h2 className="border-b border-[#e5e7eb] pb-2.5 text-[15.5px] font-bold text-[#111827]">
                Schedule 80D — Deduction in respect of Health Insurance Premia
              </h2>

              <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2 rounded border border-[#e5e7eb] bg-[#f8fafc] p-3 font-medium">
                  <input
                    type="checkbox"
                    disabled={isNewRegime}
                    checked={ded.sec80D_selfSenior}
                    onChange={(e) => updateDed({ sec80D_selfSenior: e.target.checked })}
                    className="h-4 w-4 accent-[#1d4ed8]"
                  />
                  <span>
                    Whether Self / Spouse is a Senior Citizen (60+ yrs)? (Limit ₹50,000 vs ₹25,000)
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded border border-[#e5e7eb] bg-[#f8fafc] p-3 font-medium">
                  <input
                    type="checkbox"
                    disabled={isNewRegime}
                    checked={ded.sec80D_parentsSenior}
                    onChange={(e) => updateDed({ sec80D_parentsSenior: e.target.checked })}
                    className="h-4 w-4 accent-[#1d4ed8]"
                  />
                  <span>
                    Whether any Parent is a Senior Citizen (60+ yrs)? (Limit ₹50,000 vs ₹25,000)
                  </span>
                </label>
              </div>

              <div className="divide-y divide-[#e5e7eb] text-[13px] text-[#111827]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>a. Health Insurance Premium for Self, Spouse &amp; Dependent Children</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80D_selfHealthIns}
                    onChangeValue={(v) => updateDed({ sec80D_selfHealthIns: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>b. Preventive Health Check-up (Overall cap ₹5,000 within limit)</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80D_preventiveCheckup}
                    onChangeValue={(v) => updateDed({ sec80D_preventiveCheckup: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>c. Health Insurance / Sr. Citizen Medical Expenditure for Parents</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80D_parentsHealthIns}
                    onChangeValue={(v) => updateDed({ sec80D_parentsHealthIns: v })}
                  />
                </div>
              </div>
            </div>

            {/* 4. Schedule 80G (Donations) & Other Chapter VI-A Sections */}
            <div className="rounded-[4px] border border-[#e5e7eb] p-5 space-y-4">
              <h2 className="border-b border-[#e5e7eb] pb-2.5 text-[15.5px] font-bold text-[#111827]">
                Schedule 80G (Donations) &amp; Other Chapter VI-A Deductions (80E, 80TTA, 80TTB,
                80U)
              </h2>

              <div className="grid grid-cols-1 gap-3 rounded bg-[#f8fafc] p-4 text-xs sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-medium text-[#111827]">
                    80G Donee Name (e.g. CMDRF Kerala)
                  </label>
                  <input
                    type="text"
                    disabled={isNewRegime}
                    value={ded.sec80G_doneeName}
                    onChange={(e) => updateDed({ sec80G_doneeName: e.target.value })}
                    placeholder="CMDRF Kerala (Demo)"
                    className="h-[38px] w-full rounded border border-[#9ca3af] bg-white px-2.5 text-xs disabled:bg-[#ebebeb]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#111827]">
                    Donee PAN (Demo)
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    disabled={isNewRegime}
                    value={ded.sec80G_doneePan}
                    onChange={(e) =>
                      updateDed({
                        sec80G_doneePan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                      })
                    }
                    placeholder="TEST08080G"
                    className="h-[38px] w-full rounded border border-[#9ca3af] bg-white px-2.5 font-mono text-xs disabled:bg-[#ebebeb]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#111827]">Qualifying %</label>
                  <select
                    disabled={isNewRegime}
                    value={ded.sec80G_qualifyingRate}
                    onChange={(e) =>
                      updateDed({ sec80G_qualifyingRate: Number(e.target.value) as 100 | 50 })
                    }
                    className="h-[38px] w-full rounded border border-[#9ca3af] bg-white px-2.5 text-xs disabled:bg-[#ebebeb]"
                  >
                    <option value={100}>100% Without Limit</option>
                    <option value={50}>50% Deduction</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#111827]">Donation Paid</label>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80G_donationAmount}
                    onChangeValue={(v) => updateDed({ sec80G_donationAmount: v })}
                  />
                </div>
              </div>

              <div className="divide-y divide-[#e5e7eb] text-[13px] text-[#111827]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>80E — Interest on Loan taken for Higher Education</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80E}
                    onChangeValue={(v) => updateDed({ sec80E: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>80EE / 80EEA / 80EEB — Affordable Housing / EV Loan Interest</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80EEA_80EEB}
                    onChangeValue={(v) => updateDed({ sec80EEA_80EEB: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>80TTA — Interest on Savings Bank Account (Max ₹10,000)</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80TTA}
                    onChangeValue={(v) => updateDed({ sec80TTA: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>80TTB — Interest on Deposits for Senior Citizens (Max ₹50,000)</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80TTB}
                    onChangeValue={(v) => updateDed({ sec80TTB: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>80DD / 80U — Deduction for Person with Disability (₹75,000 / ₹1,25,000)</span>
                  <RupeeBox
                    disabled={isNewRegime}
                    value={ded.sec80DD_80U}
                    onChangeValue={(v) => updateDed({ sec80DD_80U: v })}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Total Deductions Summary Banner */}
        <div className="flex items-center justify-between rounded-[4px] bg-[#1f3a8a] px-6 py-4 text-white">
          <span className="text-[15px] font-bold">
            Total Eligible Chapter VI-A Deductions ({isNewRegime ? 'New Regime' : 'Old Regime'})
          </span>
          <span className="text-[18px] font-bold">
            {formatIndianRupee(summary.eligibleDeductions)}
          </span>
        </div>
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
          onClick={onConfirm}
          className="inline-flex h-[40px] items-center justify-center rounded-[4px] bg-[#213f8f] px-7 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
        >
          Confirm
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 4: TAX PAID (TDS1, TDS2, TDS3, TCS, ADVANCE / SELF-ASSESSMENT TAX)
// =============================================================================
export function ItrTaxPaidSection({
  state,
  onChange,
  onBackToSummary,
  onConfirm,
}: SectionEditorCommonProps) {
  const { toast } = useToast();
  const [openKey, setOpenKey] = useState<string>('tds1');
  const summary = computeItr1Summary(state);
  const tp = state.taxPaid;

  const toggle = (k: string) => setOpenKey((prev) => (prev === k ? '' : k));

  const handleSimulateChallan280 = () => {
    if (summary.netTaxPayable <= 0) return;
    const newChallan: AdvanceSelfTaxChallanEntry = {
      id: nextTaxRowId('challan'),
      bsrCode: '6010042',
      dateOfDeposit: new Date().toLocaleDateString('en-GB'),
      challanSerialNo: '10429',
      taxPaid: summary.netTaxPayable,
    };
    onChange((prev) => ({
      ...prev,
      taxPaid: {
        ...prev.taxPaid,
        advanceSelfTaxRows: [...prev.taxPaid.advanceSelfTaxRows, newChallan],
      },
    }));
    setOpenKey('challan');
    toast({
      title: 'Demo e-Pay Tax Challan 280 Recorded',
      description: `Added Self-Assessment Tax payment of ${formatIndianRupee(newChallan.taxPaid)} (BSR 6010042 — Federal Bank, Kochi).`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#111827]">Tax Paid</h1>
          <p className="mt-1 text-xs text-[#374151]">
            Please verify details of taxes paid by you (Form 26AS / AIS) in the financial year and
            proceed further
          </p>
        </div>

        {summary.netTaxPayable > 0 && (
          <button
            type="button"
            onClick={handleSimulateChallan280}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-emerald-700 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>e-Pay Tax (Demo Challan 280: {formatIndianRupee(summary.netTaxPayable)})</span>
          </button>
        )}
      </div>

      <div className="space-y-4 rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs">
        {/* 1. TDS1 — Salary (Form 16) */}
        <div className="rounded-[4px] border border-[#e5e7eb]">
          <button
            type="button"
            onClick={() => toggle('tds1')}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-gray-50/70"
          >
            <div className="flex items-center gap-3">
              {openKey === 'tds1' ? (
                <ChevronDown className="h-4 w-4 text-[#374151]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#374151]" />
              )}
              <div>
                <div className="text-[14.5px] font-bold text-[#111827]">
                  Details of Tax Deducted at Source (TDS) on Salary Income
                </div>
                <div className="text-xs text-[#6b7280]">
                  [As per Form 16 issued by Employer(s)] — Schedule TDS1
                </div>
              </div>
            </div>
            <span className="font-bold text-[#111827]">{formatIndianRupee(summary.tds1Total)}</span>
          </button>

          {openKey === 'tds1' && (
            <div className="border-t border-[#e5e7eb] p-5 space-y-4">
              {tp.tds1Rows.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-[4px] bg-[#ebf3fe] p-4 text-xs sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium text-[#111827]">
                      {idx + 1}. TAN of Employer *
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={row.tan}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds1Rows: prev.taxPaid.tds1Rows.map((r, i) =>
                              i === idx ? { ...r, tan: val } : r,
                            ),
                          },
                        }));
                      }}
                      placeholder="CHNK01234F"
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2.5 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block font-medium text-[#111827]">
                      Name of Employer *
                    </label>
                    <input
                      type="text"
                      value={row.employerName}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds1Rows: prev.taxPaid.tds1Rows.map((r, i) =>
                              i === idx ? { ...r, employerName: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-[#111827]">
                      Income under Salary
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.incomeChargeable || ''}
                      onChange={(e) => {
                        const val = parseNonNeg(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds1Rows: prev.taxPaid.tds1Rows.map((r, i) =>
                              i === idx ? { ...r, incomeChargeable: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2.5 text-right text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-[#111827]">Tax Deducted *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.taxDeducted || ''}
                      onChange={(e) => {
                        const val = parseNonNeg(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds1Rows: prev.taxPaid.tds1Rows.map((r, i) =>
                              i === idx ? { ...r, taxDeducted: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2.5 text-right text-xs font-semibold"
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds1Rows: prev.taxPaid.tds1Rows.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      aria-label="Delete TDS1 Row"
                      className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#991b1b] bg-white text-[#991b1b] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  const fresh: Tds1SalaryEntry = {
                    id: nextTaxRowId('tds1'),
                    tan: 'CHNK00112A',
                    employerName: '',
                    incomeChargeable: 0,
                    taxDeducted: 0,
                  };
                  onChange((prev) => ({
                    ...prev,
                    taxPaid: { ...prev.taxPaid, tds1Rows: [...prev.taxPaid.tds1Rows, fresh] },
                  }));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another</span>
              </button>
            </div>
          )}
        </div>

        {/* 2. TDS2 — Other than Salary (Form 16A) */}
        <div className="rounded-[4px] border border-[#e5e7eb]">
          <button
            type="button"
            onClick={() => toggle('tds2')}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-gray-50/70"
          >
            <div className="flex items-center gap-3">
              {openKey === 'tds2' ? (
                <ChevronDown className="h-4 w-4 text-[#374151]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#374151]" />
              )}
              <div>
                <div className="text-[14.5px] font-bold text-[#111827]">
                  Details of Tax Deducted at Source (TDS) on Income Other than Salary
                </div>
                <div className="text-xs text-[#6b7280]">
                  [As per Form 16A issued by Deductor(s) — e.g. 194A, 194J, 194C] — Schedule TDS2
                </div>
              </div>
            </div>
            <span className="font-bold text-[#111827]">{formatIndianRupee(summary.tds2Total)}</span>
          </button>

          {openKey === 'tds2' && (
            <div className="border-t border-[#e5e7eb] p-5 space-y-4">
              {tp.tds2Rows.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-[4px] bg-[#ebf3fe] p-4 text-xs sm:grid-cols-12"
                >
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-[#111827]">TAN *</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={row.tan}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds2Rows: prev.taxPaid.tds2Rows.map((r, i) =>
                              i === idx ? { ...r, tan: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block font-medium text-[#111827]">Deductor Name *</label>
                    <input
                      type="text"
                      value={row.deductorName}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds2Rows: prev.taxPaid.tds2Rows.map((r, i) =>
                              i === idx ? { ...r, deductorName: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-[#111827]">Section</label>
                    <select
                      value={row.section}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds2Rows: prev.taxPaid.tds2Rows.map((r, i) =>
                              i === idx ? { ...r, section: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 text-xs"
                    >
                      <option value="194A">194A (Interest)</option>
                      <option value="194J">194J (Professional)</option>
                      <option value="194C">194C (Contract)</option>
                      <option value="194I">194I (Rent)</option>
                      <option value="194">194 (Dividend)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium text-[#111827]">TDS Claimed *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.tdsClaimed || ''}
                      onChange={(e) => {
                        const val = parseNonNeg(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds2Rows: prev.taxPaid.tds2Rows.map((r, i) =>
                              i === idx ? { ...r, taxDeducted: val, tdsClaimed: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2.5 text-right text-xs font-semibold"
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds2Rows: prev.taxPaid.tds2Rows.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      aria-label="Delete TDS2 Row"
                      className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#991b1b] bg-white text-[#991b1b] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  const fresh: Tds2OtherEntry = {
                    id: nextTaxRowId('tds2'),
                    tan: 'CHNF00987E',
                    deductorName: '',
                    section: '194A',
                    grossAmount: 0,
                    taxDeducted: 0,
                    tdsClaimed: 0,
                  };
                  onChange((prev) => ({
                    ...prev,
                    taxPaid: { ...prev.taxPaid, tds2Rows: [...prev.taxPaid.tds2Rows, fresh] },
                  }));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another</span>
              </button>
            </div>
          )}
        </div>

        {/* 3. TDS3 — Form 16C / 16B (Rent u/s 194-IB / Sale of Property u/s 194-IA) */}
        <div className="rounded-[4px] border border-[#e5e7eb]">
          <button
            type="button"
            onClick={() => toggle('tds3')}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-gray-50/70"
          >
            <div className="flex items-center gap-3">
              {openKey === 'tds3' ? (
                <ChevronDown className="h-4 w-4 text-[#374151]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#374151]" />
              )}
              <div>
                <div className="text-[14.5px] font-bold text-[#111827]">
                  Details of Tax Deducted at Source (TDS) [As per Form 16C / 16B furnished by
                  Payer(s)]
                </div>
                <div className="text-xs text-[#6b7280]">
                  PAN-based TDS on Rent (194-IB) / Immovable Property Sale (194-IA) — Schedule TDS3
                </div>
              </div>
            </div>
            <span className="font-bold text-[#111827]">{formatIndianRupee(summary.tds3Total)}</span>
          </button>

          {openKey === 'tds3' && (
            <div className="border-t border-[#e5e7eb] p-5 space-y-4">
              {tp.tds3Rows.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-[4px] bg-[#ebf3fe] p-4 text-xs sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium text-[#111827]">
                      PAN of Tenant / Buyer *
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={row.panOfTenantOrBuyer}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds3Rows: prev.taxPaid.tds3Rows.map((r, i) =>
                              i === idx ? { ...r, panOfTenantOrBuyer: val } : r,
                            ),
                          },
                        }));
                      }}
                      placeholder="PRACT0099T"
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block font-medium text-[#111827]">Name of Payer *</label>
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds3Rows: prev.taxPaid.tds3Rows.map((r, i) =>
                              i === idx ? { ...r, name: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block font-medium text-[#111827]">TDS Claimed *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.tdsClaimed || ''}
                      onChange={(e) => {
                        const val = parseNonNeg(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds3Rows: prev.taxPaid.tds3Rows.map((r, i) =>
                              i === idx ? { ...r, tdsClaimed: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2.5 text-right text-xs font-semibold"
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tds3Rows: prev.taxPaid.tds3Rows.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      aria-label="Delete TDS3 Row"
                      className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#991b1b] bg-white text-[#991b1b] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  const fresh: Tds3TenantBuyerEntry = {
                    id: nextTaxRowId('tds3'),
                    panOfTenantOrBuyer: 'PRACT0099T',
                    name: '',
                    section: '194-IB',
                    grossAmount: 0,
                    tdsClaimed: 0,
                  };
                  onChange((prev) => ({
                    ...prev,
                    taxPaid: { ...prev.taxPaid, tds3Rows: [...prev.taxPaid.tds3Rows, fresh] },
                  }));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another</span>
              </button>
            </div>
          )}
        </div>

        {/* 4. TCS — Tax Collected at Source (Form 27D) */}
        <div className="rounded-[4px] border border-[#e5e7eb]">
          <button
            type="button"
            onClick={() => toggle('tcs')}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-gray-50/70"
          >
            <div className="flex items-center gap-3">
              {openKey === 'tcs' ? (
                <ChevronDown className="h-4 w-4 text-[#374151]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#374151]" />
              )}
              <div>
                <div className="text-[14.5px] font-bold text-[#111827]">
                  Details of Tax Collected at Source (TCS)
                </div>
                <div className="text-xs text-[#6b7280]">
                  [As per Form 27D issued by Collector(s) — e.g. Motor Vehicle / LRS] — Schedule TCS
                </div>
              </div>
            </div>
            <span className="font-bold text-[#111827]">{formatIndianRupee(summary.tcsTotal)}</span>
          </button>

          {openKey === 'tcs' && (
            <div className="border-t border-[#e5e7eb] p-5 space-y-4">
              {tp.tcsRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-[4px] bg-[#ebf3fe] p-4 text-xs sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium text-[#111827]">
                      TAN of Collector *
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={row.tan}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tcsRows: prev.taxPaid.tcsRows.map((r, i) =>
                              i === idx ? { ...r, tan: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="mb-1 block font-medium text-[#111827]">
                      Name of Collector *
                    </label>
                    <input
                      type="text"
                      value={row.collectorName}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tcsRows: prev.taxPaid.tcsRows.map((r, i) =>
                              i === idx ? { ...r, collectorName: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium text-[#111827]">TCS Claimed *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.tcsClaimed || ''}
                      onChange={(e) => {
                        const val = parseNonNeg(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tcsRows: prev.taxPaid.tcsRows.map((r, i) =>
                              i === idx ? { ...r, taxCollected: val, tcsClaimed: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2.5 text-right text-xs font-semibold"
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            tcsRows: prev.taxPaid.tcsRows.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      aria-label="Delete TCS Row"
                      className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#991b1b] bg-white text-[#991b1b] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  const fresh: TcsEntry = {
                    id: nextTaxRowId('tcs'),
                    tan: 'CHNM00554K',
                    collectorName: '',
                    taxCollected: 0,
                    tcsClaimed: 0,
                  };
                  onChange((prev) => ({
                    ...prev,
                    taxPaid: { ...prev.taxPaid, tcsRows: [...prev.taxPaid.tcsRows, fresh] },
                  }));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another</span>
              </button>
            </div>
          )}
        </div>

        {/* 5. Advance Tax & Self-Assessment Tax Payments (Schedule IT) */}
        <div className="rounded-[4px] border border-[#e5e7eb]">
          <button
            type="button"
            onClick={() => toggle('challan')}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-gray-50/70"
          >
            <div className="flex items-center gap-3">
              {openKey === 'challan' ? (
                <ChevronDown className="h-4 w-4 text-[#374151]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#374151]" />
              )}
              <div>
                <div className="text-[14.5px] font-bold text-[#111827]">
                  Details of Advance Tax and Self-Assessment Tax Payments
                </div>
                <div className="text-xs text-[#6b7280]">
                  Challan 280 BSR Code, Date of Deposit &amp; Challan Serial Number — Schedule IT
                </div>
              </div>
            </div>
            <span className="font-bold text-[#111827]">
              {formatIndianRupee(summary.advanceSelfTaxTotal)}
            </span>
          </button>

          {openKey === 'challan' && (
            <div className="border-t border-[#e5e7eb] p-5 space-y-4">
              {tp.advanceSelfTaxRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-[4px] bg-[#ebf3fe] p-4 text-xs sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium text-[#111827]">
                      BSR Code (7 digits) *
                    </label>
                    <input
                      type="text"
                      maxLength={7}
                      value={row.bsrCode}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 7);
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            advanceSelfTaxRows: prev.taxPaid.advanceSelfTaxRows.map((r, i) =>
                              i === idx ? { ...r, bsrCode: val } : r,
                            ),
                          },
                        }));
                      }}
                      placeholder="6010042"
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium text-[#111827]">
                      Date of Deposit (DD/MM/YYYY) *
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={row.dateOfDeposit}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            advanceSelfTaxRows: prev.taxPaid.advanceSelfTaxRows.map((r, i) =>
                              i === idx ? { ...r, dateOfDeposit: val } : r,
                            ),
                          },
                        }));
                      }}
                      placeholder="15/03/2026"
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-[#111827]">
                      Challan Serial No. *
                    </label>
                    <input
                      type="text"
                      maxLength={5}
                      value={row.challanSerialNo}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 5);
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            advanceSelfTaxRows: prev.taxPaid.advanceSelfTaxRows.map((r, i) =>
                              i === idx ? { ...r, challanSerialNo: val } : r,
                            ),
                          },
                        }));
                      }}
                      placeholder="04821"
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium text-[#111827]">Tax Paid (₹) *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.taxPaid || ''}
                      onChange={(e) => {
                        const val = parseNonNeg(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            advanceSelfTaxRows: prev.taxPaid.advanceSelfTaxRows.map((r, i) =>
                              i === idx ? { ...r, taxPaid: val } : r,
                            ),
                          },
                        }));
                      }}
                      className="h-9 w-full rounded border border-[#9ca3af] bg-white px-2.5 text-right text-xs font-semibold"
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          taxPaid: {
                            ...prev.taxPaid,
                            advanceSelfTaxRows: prev.taxPaid.advanceSelfTaxRows.filter(
                              (_, i) => i !== idx,
                            ),
                          },
                        }))
                      }
                      aria-label="Delete Challan Row"
                      className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#991b1b] bg-white text-[#991b1b] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  const fresh: AdvanceSelfTaxChallanEntry = {
                    id: nextTaxRowId('challan'),
                    bsrCode: '6010042',
                    dateOfDeposit: '15/03/2026',
                    challanSerialNo: '10045',
                    taxPaid: 0,
                  };
                  onChange((prev) => ({
                    ...prev,
                    taxPaid: {
                      ...prev.taxPaid,
                      advanceSelfTaxRows: [...prev.taxPaid.advanceSelfTaxRows, fresh],
                    },
                  }));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another</span>
              </button>
            </div>
          )}
        </div>

        {/* Total Taxes Paid Banner */}
        <div className="flex items-center justify-between rounded-[4px] bg-[#1f3a8a] px-6 py-4 text-white">
          <span className="text-[15px] font-bold">
            Total Taxes Paid (TDS1 + TDS2 + TDS3 + TCS + Advance / Self-Assessment Tax)
          </span>
          <span className="text-[18px] font-bold">
            {formatIndianRupee(summary.totalTaxesPaid)}
          </span>
        </div>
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
          onClick={onConfirm}
          className="inline-flex h-[40px] items-center justify-center rounded-[4px] bg-[#213f8f] px-7 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
        >
          Confirm
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 5: TOTAL TAX LIABILITY (COMPUTATION OF INCOME, SLABS, 87A, 234A/B/C/F)
// =============================================================================
export function ItrTaxLiabilitySection({
  state,
  onChange,
  onBackToSummary,
  onConfirm,
}: SectionEditorCommonProps) {
  const [slabTableOpen, setSlabTableOpen] = useState(true);
  const summary = computeItr1Summary(state);
  const tl = state.taxLiability;
  const isOldRegime = state.personalInfo.optOutNewRegime;

  const updateTl = (patch: Partial<typeof tl>) => {
    onChange((prev) => ({
      ...prev,
      taxLiability: { ...prev.taxLiability, ...patch },
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-bold text-[#111827]">
          Computation of Income &amp; Total Tax Liability (
          {isOldRegime ? 'Old Tax Regime' : 'Default New Tax Regime u/s 115BAC'})
        </h1>
        <p className="mt-1 text-xs text-[#374151]">
          Please verify your slab-wise tax computation, Rebate u/s 87A, Relief u/s 89, Interest
          &amp; Fee u/s 234A/B/C/F, and proceed further
        </p>
      </div>

      <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs space-y-5">
        {/* Part D1: Computation of Total Income */}
        <div className="divide-y divide-[#e5e7eb] text-[13px] text-[#111827]">
          <div className="flex items-center justify-between py-3">
            <span>1. Gross Total Income</span>
            <span className="font-semibold">{formatIndianRupee(summary.grossTotalIncome)}</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span>2. Less: Total Deductions under Chapter VI-A</span>
            <span className="font-semibold">{formatIndianRupee(summary.eligibleDeductions)}</span>
          </div>
          <div className="flex items-center justify-between rounded bg-[#ebf3fe] px-4 py-3.5 text-[14px] font-bold text-[#111827]">
            <span>3. Total Taxable Income (Rounded off u/s 288A) (1 - 2)</span>
            <span>{formatIndianRupee(summary.totalTaxableIncome)}</span>
          </div>
        </div>

        {/* Slab-wise Tax Breakup Table */}
        <div className="rounded-[4px] border border-[#e5e7eb]">
          <button
            type="button"
            onClick={() => setSlabTableOpen((p) => !p)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-bold text-[#1e3a8a] hover:bg-gray-50"
          >
            <span className="inline-flex items-center gap-2">
              {slabTableOpen ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
              <span>4. Tax Payable on Total Income — Slab-by-Slab Calculation</span>
            </span>
            <span>{formatIndianRupee(summary.taxOnIncome)}</span>
          </button>

          {slabTableOpen && (
            <div className="border-t border-[#e5e7eb] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8fafc] text-[#374151]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Income Slab</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Tax Rate</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Amount in Slab</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Tax Computed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {summary.slabBreakup.map((row) => (
                    <tr key={row.slabLabel}>
                      <td className="px-4 py-2">{row.slabLabel}</td>
                      <td className="px-4 py-2 text-right">{row.ratePercent}%</td>
                      <td className="px-4 py-2 text-right">
                        {formatIndianRupee(row.taxableInSlab)}
                      </td>
                      <td className="px-4 py-2 text-right font-medium">
                        {formatIndianRupee(row.taxAmount)}
                      </td>
                    </tr>
                  ))}
                  {summary.taxOnSpecialRateCG > 0 && (
                    <tr className="bg-indigo-50/50 font-medium text-indigo-950">
                      <td className="px-4 py-2">
                        Special Rate Capital Gains (Sec 111A @ 20% / Sec 112A &amp; 112 @ 12.5%)
                      </td>
                      <td className="px-4 py-2 text-right">Special</td>
                      <td className="px-4 py-2 text-right">
                        {formatIndianRupee(
                          summary.stcg111AEquityGain +
                            summary.ltcg112ATaxableAbove125k +
                            summary.ltcg112PropertyNet,
                        )}
                      </td>
                      <td className="px-4 py-2 text-right font-semibold">
                        {formatIndianRupee(summary.taxOnSpecialRateCG)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Rebate 87A, Surcharge, Cess, Relief 89 & Interest 234A/B/C/F */}
        <div className="divide-y divide-[#e5e7eb] text-[13px] text-[#111827]">
          <div className="flex items-center justify-between py-3">
            <span>5. Less: Rebate u/s 87A</span>
            <span className="font-semibold text-emerald-700">
              {formatIndianRupee(summary.rebate87A)}
            </span>
          </div>

          <div className="flex items-center justify-between py-3">
            <span>6. Tax Payable after Rebate (4 - 5)</span>
            <span className="font-semibold">{formatIndianRupee(summary.taxAfterRebate)}</span>
          </div>

          {summary.surcharge > 0 && (
            <div className="flex items-center justify-between py-3">
              <span>7a. Surcharge (Total Income &gt; ₹50,00,000)</span>
              <span className="font-semibold">{formatIndianRupee(summary.surcharge)}</span>
            </div>
          )}

          <div className="flex items-center justify-between py-3">
            <span>7. Health and Education Cess @ 4%</span>
            <span className="font-semibold">
              {formatIndianRupee(summary.healthAndEducationCess)}
            </span>
          </div>

          <div className="flex items-center justify-between py-3 font-bold">
            <span>8. Total Tax and Cess</span>
            <span>{formatIndianRupee(summary.grossTaxAndCess)}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>9. Less: Relief u/s 89(1) (Ensure Form 10E is filed if claiming salary arrears)</span>
            <RupeeBox value={tl.relief89} onChangeValue={(v) => updateTl({ relief89: v })} />
          </div>

          <div className="py-3.5 space-y-3">
            <div className="font-bold text-[#111827]">10. Add: Interest and Fee Payable</div>
            <div className="grid grid-cols-1 gap-3 pl-3 text-xs sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2">
                <span>i. Interest u/s 234A (Delay in filing)</span>
                <RupeeBox
                  value={tl.interest234A}
                  onChangeValue={(v) => updateTl({ interest234A: v })}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>ii. Interest u/s 234B (Advance tax default)</span>
                <RupeeBox
                  value={tl.interest234B}
                  onChangeValue={(v) => updateTl({ interest234B: v })}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>iii. Interest u/s 234C (Instalment deferment)</span>
                <RupeeBox
                  value={tl.interest234C}
                  onChangeValue={(v) => updateTl({ interest234C: v })}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>iv. Late Filing Fee u/s 234F</span>
                <RupeeBox
                  value={Math.max(summary.autoLateFee234F, tl.lateFee234F)}
                  onChangeValue={(v) => updateTl({ lateFee234F: v })}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-[4px] bg-[#1f3a8a] px-5 py-4 text-[15px] font-bold text-white">
            <span>11. Gross Tax, Fee and Interest Liability (8 - 9 + 10)</span>
            <span className="text-[17px]">{formatIndianRupee(summary.totalTaxLiability)}</span>
          </div>

          <div className="flex items-center justify-between py-3">
            <span>12. Total Taxes Paid (TDS + TCS + Advance / Self-Assessment Tax)</span>
            <span className="font-semibold">{formatIndianRupee(summary.totalTaxesPaid)}</span>
          </div>

          {summary.refundDue > 0 ? (
            <div className="flex items-center justify-between rounded bg-emerald-50 px-4 py-3.5 text-[15px] font-bold text-emerald-800">
              <span>13. Refund Due to Taxpayer (12 - 11)</span>
              <span>{formatIndianRupee(summary.refundDue)}</span>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded bg-amber-50 px-4 py-3.5 text-[15px] font-bold text-amber-900">
              <span>13. Net Amount Payable by Taxpayer (11 - 12)</span>
              <span>{formatIndianRupee(summary.netTaxPayable)}</span>
            </div>
          )}
        </div>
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
          onClick={onConfirm}
          className="inline-flex h-[40px] items-center justify-center rounded-[4px] bg-[#213f8f] px-7 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
        >
          Confirm
        </button>
      </div>
    </div>
  );
}
