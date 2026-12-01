'use client';

import { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { INDIA_STATES_AND_DISTRICTS } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';
import {
  computeItr1Summary,
  computeSingleHouseProperty,
  createEmptyHouseProperty,
  formatIndianRupee,
  NEW_REGIME_EXEMPT_ALLOWANCES,
  OLD_REGIME_EXTRA_EXEMPT_ALLOWANCES,
  type ExemptAllowanceItem,
  type HousePropertyCoOwner,
  type HousePropertyItem,
  type HousePropertyTenant,
  type HousePropertyUsageType,
  type ItrFormType,
  type ItrPortalSessionState,
} from './itr-types';
import {
  Itr3BusinessScheduleCard,
  Itr4PresumptiveScheduleCard,
  ItrCapitalGainsScheduleCard,
  ItrExemptIncomeCard,
  ItrOtherSourcesScheduleCard,
} from './itr-advanced-schedules';

let itemSeqCounter = 100;
function nextItemId(prefix: string): string {
  itemSeqCounter += 1;
  return `${prefix}-${itemSeqCounter}`;
}

function parseNonNegativeInt(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

/** Official e-Filing 2.0 Rupee-prefixed box (`[ ₹ | input ]`) */
function RupeeInputBox({
  value,
  onChangeValue,
  readOnly = false,
  disabled = false,
  id,
  ariaLabel,
  hasError = false,
}: {
  value: number;
  onChangeValue?: (val: number) => void;
  readOnly?: boolean;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  hasError?: boolean;
}) {
  const isLocked = readOnly || disabled;
  const displayValue = isLocked ? String(Math.round(value)) : value > 0 ? String(Math.round(value)) : '';

  return (
    <div
      className={`inline-flex h-[38px] w-full max-w-[235px] overflow-hidden rounded-[4px] border ${
        hasError
          ? 'border-[#dc2626]'
          : 'border-[#9ca3af] focus-within:border-[#1d4ed8] focus-within:ring-1 focus-within:ring-[#1d4ed8]'
      }`}
    >
      <span className="flex w-[34px] shrink-0 items-center justify-center border-r border-[#9ca3af] bg-[#ebebeb] text-xs font-semibold text-[#374151]">
        ₹
      </span>
      <input
        id={id}
        aria-label={ariaLabel}
        type="text"
        inputMode="numeric"
        readOnly={readOnly}
        disabled={disabled}
        value={displayValue}
        onChange={(e) => {
          if (!isLocked && onChangeValue) {
            onChangeValue(parseNonNegativeInt(e.target.value));
          }
        }}
        className={`h-full w-full px-3 text-right text-sm text-[#111827] focus:outline-none ${
          isLocked ? 'cursor-not-allowed bg-[#ebebeb] text-[#374151]' : 'bg-white'
        }`}
      />
    </div>
  );
}

interface Itr1GrossTotalIncomeSectionProps {
  state: ItrPortalSessionState;
  onChange: (updater: (prev: ItrPortalSessionState) => ItrPortalSessionState) => void;
  onBackToSummary: () => void;
  onConfirm: () => void;
}

type GtiSubView =
  | { mode: 'overview' }
  | { mode: 'edit-salary' }
  | { mode: 'edit-hp'; editIndex: number | null };

interface SalaryDraftState {
  salarySec17_1: number;
  perquisitesSec17_2: number;
  profitInLieuSec17_3: number;
  exemptAllowancesList: ExemptAllowanceItem[];
  entertainmentAllowance16ii: number;
  professionalTax16iii: number;
}

export function Itr1GrossTotalIncomeSection({
  state,
  onChange,
  onBackToSummary,
  onConfirm,
}: Itr1GrossTotalIncomeSectionProps) {
  const { toast } = useToast();
  const [subView, setSubView] = useState<GtiSubView>({ mode: 'overview' });
  const [hpAccordionOpen, setHpAccordionOpen] = useState(false);

  // Sub-editor drafts so Cancel discards unsaved edits cleanly
  const [salaryDraft, setSalaryDraft] = useState<SalaryDraftState>(() => ({
    salarySec17_1: state.income.salarySec17_1,
    perquisitesSec17_2: state.income.perquisitesSec17_2,
    profitInLieuSec17_3: state.income.profitInLieuSec17_3,
    exemptAllowancesList: state.income.exemptAllowancesList,
    entertainmentAllowance16ii: state.income.entertainmentAllowance16ii,
    professionalTax16iii: state.income.professionalTax16iii,
  }));
  const [salaryErrors, setSalaryErrors] = useState<string>('');

  const [hpDraft, setHpDraft] = useState<HousePropertyItem>(() =>
    createEmptyHouseProperty('Kerala'),
  );
  const [hpErrors, setHpErrors] = useState<Record<string, string>>({});

  const summary = computeItr1Summary(state);
  const isOldRegime = state.personalInfo.optOutNewRegime;
  const inc = state.income;

  const openSalaryEditor = () => {
    setSalaryDraft({
      salarySec17_1: inc.salarySec17_1,
      perquisitesSec17_2: inc.perquisitesSec17_2,
      profitInLieuSec17_3: inc.profitInLieuSec17_3,
      exemptAllowancesList: inc.exemptAllowancesList.map((item) => ({ ...item })),
      entertainmentAllowance16ii: inc.entertainmentAllowance16ii,
      professionalTax16iii: inc.professionalTax16iii,
    });
    setSalaryErrors('');
    setSubView({ mode: 'edit-salary' });
  };

  const handleDeleteSalary = () => {
    onChange((prev) => ({
      ...prev,
      income: {
        ...prev.income,
        salarySec17_1: 0,
        perquisitesSec17_2: 0,
        profitInLieuSec17_3: 0,
        exemptAllowancesList: [],
        entertainmentAllowance16ii: 0,
        professionalTax16iii: 0,
      },
    }));
    toast({
      title: 'B1. Income From Salary Reset',
      description: 'Salary figures cleared to ₹0. Click Edit anytime to enter Form-16 breakup.',
    });
  };

  const openAddHouseProperty = () => {
    const activeForm: ItrFormType = state.selectedForm || 'ITR - 1';
    if (activeForm === 'ITR - 1' && inc.houseProperties.length >= 2) {
      toast({
        title: 'Maximum 2 House Properties in ITR-1',
        description:
          'ITR-1 allows up to two house properties. For more than two properties, switch to ITR-2.',
        variant: 'destructive',
      });
      return;
    }
    if (activeForm === 'ITR - 4' && inc.houseProperties.length >= 1) {
      toast({
        title: 'Maximum 1 House Property in ITR-4 (Sugam)',
        description:
          'ITR-4 allows only one house property. For multiple house properties with business income, use ITR-3.',
        variant: 'destructive',
      });
      return;
    }
    const fresh = createEmptyHouseProperty('Kerala');
    fresh.id = nextItemId('hp');
    setHpDraft(fresh);
    setHpErrors({});
    setSubView({ mode: 'edit-hp', editIndex: null });
  };

  const openEditHouseProperty = (idx: number) => {
    const target = inc.houseProperties[idx];
    if (!target) return;
    setHpDraft({
      ...target,
      coOwners: target.coOwners.map((c) => ({ ...c })),
      tenants: target.tenants.map((t) => ({ ...t })),
    });
    setHpErrors({});
    setSubView({ mode: 'edit-hp', editIndex: idx });
  };

  const handleDeleteHouseProperty = (idx: number) => {
    onChange((prev) => ({
      ...prev,
      income: {
        ...prev.income,
        houseProperties: prev.income.houseProperties.filter((_, i) => i !== idx),
      },
    }));
    toast({
      title: 'House Property Removed',
      description: 'House property breakup entry deleted.',
    });
  };

  // ===========================================================================
  // SUB-VIEW 1: EDIT B1. INCOME FROM SALARY (Matches Screenshots 2 - 7)
  // ===========================================================================
  if (subView.mode === 'edit-salary') {
    const grossSalaryI =
      Math.max(0, salaryDraft.salarySec17_1) +
      Math.max(0, salaryDraft.perquisitesSec17_2) +
      Math.max(0, salaryDraft.profitInLieuSec17_3);

    const rawExemptII = salaryDraft.exemptAllowancesList.reduce(
      (sum, item) => sum + Math.max(0, item.amount),
      0,
    );
    const totalExemptII = Math.min(grossSalaryI, rawExemptII);
    const netSalaryIII = Math.max(0, grossSalaryI - totalExemptII);

    const maxStdDeduction = isOldRegime ? 50000 : 75000;
    const stdDeductionIVa = netSalaryIII > 0 ? Math.min(netSalaryIII, maxStdDeduction) : 0;
    const entertainmentIVb = isOldRegime
      ? Math.min(5000, Math.max(0, salaryDraft.entertainmentAllowance16ii))
      : 0;
    const profTaxIVc = isOldRegime
      ? Math.min(5000, Math.max(0, salaryDraft.professionalTax16iii))
      : 0;
    const totalDeductionsIV = Math.min(
      netSalaryIII,
      stdDeductionIVa + entertainmentIVb + profTaxIVc,
    );
    const chargeableSalariesV = Math.max(0, netSalaryIII - totalDeductionsIV);

    const allowanceOptions: string[] = isOldRegime
      ? [...NEW_REGIME_EXEMPT_ALLOWANCES, ...OLD_REGIME_EXTRA_EXEMPT_ALLOWANCES]
      : [...NEW_REGIME_EXEMPT_ALLOWANCES];

    const handleSaveSalary = () => {
      for (let idx = 0; idx < salaryDraft.exemptAllowancesList.length; idx++) {
        const row = salaryDraft.exemptAllowancesList[idx];
        if (!row.nature) {
          setSalaryErrors(`Please select Nature of Exempt Allowance for row ${idx + 1}.`);
          return;
        }
        if (row.amount <= 0) {
          setSalaryErrors(`Please enter a valid Amount for Exempt Allowance row ${idx + 1}.`);
          return;
        }
      }
      if (rawExemptII > grossSalaryI) {
        setSalaryErrors(
          'Total Exempt Allowances u/s 10 cannot exceed Gross Salary u/s 17(1)/17(2)/17(3).',
        );
        return;
      }

      onChange((prev) => ({
        ...prev,
        income: {
          ...prev.income,
          salarySec17_1: salaryDraft.salarySec17_1,
          perquisitesSec17_2: salaryDraft.perquisitesSec17_2,
          profitInLieuSec17_3: salaryDraft.profitInLieuSec17_3,
          exemptAllowancesList: salaryDraft.exemptAllowancesList,
          entertainmentAllowance16ii: isOldRegime ? salaryDraft.entertainmentAllowance16ii : 0,
          professionalTax16iii: isOldRegime ? salaryDraft.professionalTax16iii : 0,
        },
      }));
      setSubView({ mode: 'overview' });
      toast({
        title: 'B1. Income From Salary Saved',
        description: `Income chargeable under Salaries updated to ${formatIndianRupee(chargeableSalariesV)}.`,
      });
    };

    return (
      <div className="space-y-5">
        {/* Top Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-[22px] font-bold text-[#111827]">B1. Income From Salary</h1>
          <div className="text-right text-xs">
            <div className="text-[#4b5563]">
              <span className="text-[#dc2626]">*</span> Indicates mandatory fields
            </div>
            <div className="mt-1 flex items-center justify-end gap-3 font-semibold text-[#1e40af]">
              <button type="button" className="hover:underline">
                Expand All
              </button>
              <button type="button" className="hover:underline">
                Collapse All
              </button>
            </div>
          </div>
        </div>

        {/* Main White Salary Breakup Card */}
        <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs space-y-5">
          <div className="inline-block rounded-[4px] bg-[#eff6ff] px-4 py-2.5 text-xs font-medium text-[#111827]">
            We have pre-filled this value from Form-16/ AIS (Annual Information Statement) wherever
            applicable
          </div>

          {/* i. Gross Salary + ia, ib, ic */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-[#111827]">
                i. Gross Salary (ia + ib + ic)
              </span>
              <RupeeInputBox value={grossSalaryI} readOnly ariaLabel="Gross Salary Total" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="sal-17-1" className="text-[13px] text-[#111827]">
                a. Salary as per section 17(1)
              </label>
              <RupeeInputBox
                id="sal-17-1"
                value={salaryDraft.salarySec17_1}
                onChangeValue={(val) =>
                  setSalaryDraft((prev) => ({ ...prev, salarySec17_1: val }))
                }
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="sal-17-2" className="text-[13px] text-[#111827]">
                b. Value of perquisites as per section 17(2)
              </label>
              <RupeeInputBox
                id="sal-17-2"
                value={salaryDraft.perquisitesSec17_2}
                onChangeValue={(val) =>
                  setSalaryDraft((prev) => ({ ...prev, perquisitesSec17_2: val }))
                }
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="sal-17-3" className="text-[13px] text-[#111827]">
                c. Profit in lieu of salary as per section 17(3)
              </label>
              <RupeeInputBox
                id="sal-17-3"
                value={salaryDraft.profitInLieuSec17_3}
                onChangeValue={(val) =>
                  setSalaryDraft((prev) => ({ ...prev, profitInLieuSec17_3: val }))
                }
              />
            </div>
          </div>

          <hr className="border-[#e5e7eb]" />

          {/* ii. Less : Allowances to the extent exempt u/s 10 */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="max-w-xl text-[13px] text-[#111827]">
                ii. Less : Allowances to the extent exempt u/s 10(Ensure that it is included in
                salary income u/s 17(1)/17(2)/17(3))
              </span>
              <RupeeInputBox value={totalExemptII} readOnly ariaLabel="Total Exempt Allowances" />
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[13px] font-bold text-[#111827]">Exempt Allowances</h3>
                {!isOldRegime && (
                  <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#1e3a8a]">
                    Showing Section 10 exemptions permitted under New Tax Regime
                  </span>
                )}
              </div>

              {salaryDraft.exemptAllowancesList.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-[4px] bg-[#ebf3fe] p-5 space-y-4"
                >
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div className="flex items-start gap-2.5">
                      <span className="pt-0.5 text-xs font-semibold text-[#111827]">
                        {idx + 1}.
                      </span>
                      <div className="w-full">
                        <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                          Nature of Exempt Allowance <span className="text-[#dc2626]">*</span>
                        </label>
                        <select
                          value={item.nature}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSalaryErrors('');
                            setSalaryDraft((prev) => ({
                              ...prev,
                              exemptAllowancesList: prev.exemptAllowancesList.map((r, rIdx) =>
                                rIdx === idx ? { ...r, nature: val } : r,
                              ),
                            }));
                          }}
                          className="h-[38px] w-full max-w-[320px] rounded-[4px] border border-[#9ca3af] bg-white px-2.5 text-xs text-[#111827] focus:border-[#1d4ed8] focus:outline-none"
                        >
                          <option value="">Select</option>
                          {allowanceOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                        Amount <span className="text-[#dc2626]">*</span>
                      </label>
                      <RupeeInputBox
                        value={item.amount}
                        onChangeValue={(val) => {
                          setSalaryErrors('');
                          setSalaryDraft((prev) => ({
                            ...prev,
                            exemptAllowancesList: prev.exemptAllowancesList.map((r, rIdx) =>
                              rIdx === idx ? { ...r, amount: val } : r,
                            ),
                          }));
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setSalaryDraft((prev) => ({
                          ...prev,
                          exemptAllowancesList: prev.exemptAllowancesList.filter(
                            (_, rIdx) => rIdx !== idx,
                          ),
                        }))
                      }
                      className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#991b1b] bg-white px-3.5 text-xs font-semibold text-[#991b1b] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}

              {salaryErrors && <p className="text-xs font-medium text-red-600">{salaryErrors}</p>}

              <div className="pt-2">
                <p className="text-xs text-[#111827]">Do you want to add more breakup values ?</p>
                <button
                  type="button"
                  onClick={() => {
                    setSalaryErrors('');
                    setSalaryDraft((prev) => ({
                      ...prev,
                      exemptAllowancesList: [
                        ...prev.exemptAllowancesList,
                        { id: nextItemId('ex'), nature: '', amount: 0 },
                      ],
                    }));
                  }}
                  className="mt-2 inline-flex h-[36px] items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Another</span>
                </button>
              </div>
            </div>
          </div>

          <hr className="border-[#e5e7eb]" />

          {/* iii. Net Salary (i - ii) */}
          <div className="flex items-center justify-between rounded-[4px] bg-[#ebf3fe] px-5 py-4 text-[13.5px] font-medium text-[#111827]">
            <span>iii. Net Salary (i - ii)</span>
            <span className="font-semibold">{formatIndianRupee(netSalaryIII)}</span>
          </div>

          <hr className="border-[#e5e7eb]" />

          {/* iv. Deductions u/s 16 (iva + ivb + ivc) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-[#111827]">
                iv. Deductions u/s 16 (iva + ivb + ivc)
              </span>
              <RupeeInputBox value={totalDeductionsIV} readOnly ariaLabel="Deductions u/s 16" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] text-[#111827]">
                a. Standard Deduction u/s 16(ia)
              </span>
              <RupeeInputBox value={stdDeductionIVa} readOnly ariaLabel="Standard Deduction" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="sal-16-ii" className="text-[13px] text-[#111827]">
                b. Entertainment allowance u/s 16(ii)
              </label>
              <RupeeInputBox
                id="sal-16-ii"
                disabled={!isOldRegime}
                value={isOldRegime ? salaryDraft.entertainmentAllowance16ii : 0}
                onChangeValue={(val) =>
                  setSalaryDraft((prev) => ({ ...prev, entertainmentAllowance16ii: val }))
                }
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="sal-16-iii" className="text-[13px] text-[#111827]">
                c. Professional tax u/s 16(iii)
              </label>
              <RupeeInputBox
                id="sal-16-iii"
                disabled={!isOldRegime}
                value={isOldRegime ? salaryDraft.professionalTax16iii : 0}
                onChangeValue={(val) =>
                  setSalaryDraft((prev) => ({ ...prev, professionalTax16iii: val }))
                }
              />
            </div>
          </div>

          {/* v. Income chargeable under the Head 'Salaries' (iii - iv) */}
          <div className="flex items-center justify-between rounded-[4px] bg-[#ebf3fe] px-5 py-4 text-[13.5px] font-medium text-[#111827]">
            <span>v. Income chargeable under the Head &lsquo;Salaries&rsquo; (iii - iv)</span>
            <span className="font-semibold">{formatIndianRupee(chargeableSalariesV)}</span>
          </div>
        </div>

        {/* Bottom Cancel / Save Actions */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => setSubView({ mode: 'overview' })}
            className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveSalary}
            className="inline-flex h-[40px] items-center justify-center rounded-[4px] bg-[#213f8f] px-7 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
          >
            Save
          </button>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // SUB-VIEW 2: DETAILS OF INCOME FROM HOUSE PROPERTY (Matches Screenshots 10-14)
  // ===========================================================================
  if (subView.mode === 'edit-hp') {
    const hpIndexLabel = subView.editIndex !== null ? subView.editIndex + 1 : inc.houseProperties.length + 1;
    const hpCalc = computeSingleHouseProperty(hpDraft, isOldRegime);
    const isIndia = hpDraft.country === '91-INDIA';
    const isLetOutOrDeemed =
      hpDraft.propertyType === 'Let Out' || hpDraft.propertyType === 'Deemed Let Out';
    const isSelfOccupied = hpDraft.propertyType === 'Self Occupied';

    const handleSaveHouseProperty = () => {
      const nextErrs: Record<string, string> = {};
      if (!hpDraft.address.trim()) {
        nextErrs.address = 'Please enter Address of the property.';
      }
      if (!hpDraft.townCity.trim()) {
        nextErrs.townCity = 'Please enter Town/ City.';
      }
      if (!hpDraft.state) {
        nextErrs.state = 'Please select State.';
      }
      if (!hpDraft.ownerOfProperty) {
        nextErrs.ownerOfProperty = 'Please select Owner of the Property.';
      }
      if (!hpDraft.propertyType) {
        nextErrs.propertyType = 'Please select Type of House property.';
      }
      if (isLetOutOrDeemed && hpDraft.grossRentReceived <= 0) {
        nextErrs.grossRentReceived =
          'Please enter Gross rent received / receivable / lettable value during the year.';
      }

      setHpErrors(nextErrs);
      if (Object.keys(nextErrs).length > 0) {
        toast({
          title: 'Mandatory Fields Pending',
          description:
            nextErrs.propertyType ??
            nextErrs.address ??
            nextErrs.townCity ??
            nextErrs.ownerOfProperty ??
            nextErrs.grossRentReceived ??
            'Please fill all required fields marked with *.',
          variant: 'destructive',
        });
        return;
      }

      onChange((prev) => {
        const currentList = [...prev.income.houseProperties];
        if (subView.editIndex !== null) {
          currentList[subView.editIndex] = hpDraft;
        } else {
          currentList.push(hpDraft);
        }
        return {
          ...prev,
          income: {
            ...prev.income,
            houseProperties: currentList,
          },
        };
      });

      setHpAccordionOpen(true);
      setSubView({ mode: 'overview' });
      toast({
        title: subView.editIndex !== null ? 'House Property Updated' : 'House Property Added',
        description: `Income from house property ${hpIndexLabel}: ${formatIndianRupee(hpCalc.line1kNetIncome)}.`,
      });
    };

    return (
      <div className="space-y-5">
        {/* Top Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-[22px] font-bold text-[#111827]">
            Details of Income from House Property
          </h1>
          <div className="text-right text-xs">
            <div className="text-[#4b5563]">
              <span className="text-[#dc2626]">*</span> Indicates mandatory fields
            </div>
            <div className="mt-1 flex items-center justify-end gap-3 font-semibold text-[#1e40af]">
              <button type="button" className="hover:underline">
                Expand All
              </button>
              <button type="button" className="hover:underline">
                Collapse All
              </button>
            </div>
          </div>
        </div>

        {/* Main White Form Card */}
        <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs space-y-6">
          {/* Address of property (Screenshot 10) */}
          <div>
            <h2 className="text-[13.5px] font-bold text-[#111827]">Address of property</h2>

            <div className="mt-4 grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                  Address <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  value={hpDraft.address}
                  onChange={(e) => {
                    setHpDraft((prev) => ({ ...prev, address: e.target.value }));
                    setHpErrors((prev) => ({ ...prev, address: '' }));
                  }}
                  placeholder="e.g., Door No. 12/450, Kakkanad"
                  className={`h-[40px] w-full max-w-[330px] rounded-[4px] border px-3 text-sm ${
                    hpErrors.address ? 'border-[#dc2626]' : 'border-[#9ca3af]'
                  }`}
                />
                {hpErrors.address && (
                  <p className="mt-1 text-xs text-red-600">{hpErrors.address}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                  Town/ City <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  value={hpDraft.townCity}
                  onChange={(e) => {
                    setHpDraft((prev) => ({ ...prev, townCity: e.target.value }));
                    setHpErrors((prev) => ({ ...prev, townCity: '' }));
                  }}
                  placeholder="e.g., Kochi"
                  className={`h-[40px] w-full max-w-[330px] rounded-[4px] border px-3 text-sm ${
                    hpErrors.townCity ? 'border-[#dc2626]' : 'border-[#9ca3af]'
                  }`}
                />
                {hpErrors.townCity && (
                  <p className="mt-1 text-xs text-red-600">{hpErrors.townCity}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                  State <span className="text-[#dc2626]">*</span>
                </label>
                <select
                  value={hpDraft.state}
                  onChange={(e) => {
                    setHpDraft((prev) => ({ ...prev, state: e.target.value }));
                    setHpErrors((prev) => ({ ...prev, state: '' }));
                  }}
                  className={`h-[40px] w-full max-w-[235px] rounded-[4px] border bg-white px-3 text-sm ${
                    hpErrors.state ? 'border-[#dc2626]' : 'border-[#9ca3af]'
                  }`}
                >
                  <option value="">Select</option>
                  {INDIA_STATES_AND_DISTRICTS.map((st) => (
                    <option key={st.name} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </select>
                {hpErrors.state && <p className="mt-1 text-xs text-red-600">{hpErrors.state}</p>}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                  Country <span className="text-[#dc2626]">*</span>
                </label>
                <select
                  value={hpDraft.country}
                  onChange={(e) =>
                    setHpDraft((prev) => ({
                      ...prev,
                      country: e.target.value,
                      zipCode: e.target.value === '91-INDIA' ? '' : prev.zipCode,
                    }))
                  }
                  className="h-[40px] w-full max-w-[235px] rounded-[4px] border border-[#9ca3af] bg-white px-3 text-sm"
                >
                  <option value="91-INDIA">91-INDIA</option>
                  <option value="971-UNITED ARAB EMIRATES">971-UNITED ARAB EMIRATES</option>
                  <option value="44-UNITED KINGDOM">44-UNITED KINGDOM</option>
                  <option value="1-UNITED STATES">1-UNITED STATES</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">PIN Code</label>
                <input
                  type="text"
                  maxLength={6}
                  disabled={!isIndia}
                  value={hpDraft.pinCode}
                  onChange={(e) =>
                    setHpDraft((prev) => ({
                      ...prev,
                      pinCode: e.target.value.replace(/\D/g, '').slice(0, 6),
                    }))
                  }
                  placeholder="682030"
                  className="h-[40px] w-full max-w-[330px] rounded-[4px] border border-[#9ca3af] px-3 text-sm disabled:bg-[#ebebeb]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">ZIP Code</label>
                <input
                  type="text"
                  disabled={isIndia}
                  value={hpDraft.zipCode}
                  onChange={(e) => setHpDraft((prev) => ({ ...prev, zipCode: e.target.value }))}
                  className="h-[40px] w-full max-w-[330px] rounded-[4px] border border-[#9ca3af] px-3 text-sm disabled:bg-[#ebebeb]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                  Owner of the Property <span className="text-[#dc2626]">*</span>
                </label>
                <select
                  value={hpDraft.ownerOfProperty}
                  onChange={(e) => {
                    setHpDraft((prev) => ({
                      ...prev,
                      ownerOfProperty: e.target.value as HousePropertyItem['ownerOfProperty'],
                    }));
                    setHpErrors((prev) => ({ ...prev, ownerOfProperty: '' }));
                  }}
                  className={`h-[40px] w-full max-w-[235px] rounded-[4px] border bg-white px-3 text-sm ${
                    hpErrors.ownerOfProperty ? 'border-[#dc2626]' : 'border-[#9ca3af]'
                  }`}
                >
                  <option value="">Select</option>
                  <option value="Self">Self</option>
                  <option value="Minor">Minor</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Others">Others</option>
                </select>
                {hpErrors.ownerOfProperty && (
                  <p className="mt-1 text-xs text-red-600">{hpErrors.ownerOfProperty}</p>
                )}
              </div>
            </div>
          </div>

          {/* Co-ownership details (Screenshot 11) */}
          <div className="space-y-5 pt-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                Is the property co-owned (if &ldquo;YES&rdquo; please enter following details){' '}
                <span className="text-[#dc2626]">*</span>
              </label>
              <select
                value={hpDraft.isCoOwned}
                onChange={(e) => {
                  const val = e.target.value as 'No' | 'Yes';
                  setHpDraft((prev) => ({
                    ...prev,
                    isCoOwned: val,
                    ownSharePercent: val === 'No' ? 100 : prev.ownSharePercent,
                    coOwners: val === 'No' ? [] : prev.coOwners,
                  }));
                }}
                className="h-[40px] w-full max-w-[235px] rounded-[4px] border border-[#9ca3af] bg-white px-3 text-sm"
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                Your percentage of share in the Property(%)
              </label>
              <input
                type="text"
                inputMode="numeric"
                disabled={hpDraft.isCoOwned === 'No'}
                value={hpDraft.isCoOwned === 'No' ? 100 : hpDraft.ownSharePercent}
                onChange={(e) =>
                  setHpDraft((prev) => ({
                    ...prev,
                    ownSharePercent: Math.min(100, parseNonNegativeInt(e.target.value)),
                  }))
                }
                className="h-[40px] w-full max-w-[330px] rounded-[4px] border border-[#9ca3af] px-3 text-sm disabled:bg-[#ebebeb] disabled:text-[#4b5563]"
              />
            </div>

            <div className="space-y-3">
              <h3 className="text-[13px] font-bold text-[#111827]">Co-Owners Details</h3>

              {hpDraft.coOwners.map((co, cIdx) => (
                <div key={co.id} className="rounded-[4px] bg-[#ebf3fe] p-4 space-y-3">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#111827]">
                        {cIdx + 1}. Name of Co-Owner *
                      </label>
                      <input
                        type="text"
                        value={co.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHpDraft((prev) => ({
                            ...prev,
                            coOwners: prev.coOwners.map((item, i) =>
                              i === cIdx ? { ...item, name: val } : item,
                            ),
                          }));
                        }}
                        className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#111827]">
                        PAN / Aadhaar of Co-Owner (Demo)
                      </label>
                      <input
                        type="text"
                        maxLength={12}
                        value={co.panOrAadhaar}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          setHpDraft((prev) => ({
                            ...prev,
                            coOwners: prev.coOwners.map((item, i) =>
                              i === cIdx ? { ...item, panOrAadhaar: val } : item,
                            ),
                          }));
                        }}
                        placeholder="PRACT1234C"
                        className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#111827]">
                        Percentage Share (%) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={co.sharePercent || ''}
                        onChange={(e) => {
                          const val = Math.min(100, parseNonNegativeInt(e.target.value));
                          setHpDraft((prev) => ({
                            ...prev,
                            coOwners: prev.coOwners.map((item, i) =>
                              i === cIdx ? { ...item, sharePercent: val } : item,
                            ),
                          }));
                        }}
                        className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setHpDraft((prev) => ({
                          ...prev,
                          coOwners: prev.coOwners.filter((_, i) => i !== cIdx),
                        }))
                      }
                      className="inline-flex h-8 items-center gap-1 rounded border border-[#991b1b] bg-white px-3 text-xs font-semibold text-[#991b1b] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}

              <div className="pl-2">
                <p className="text-xs text-[#111827]">Do you want to add more breakup values ?</p>
                <button
                  type="button"
                  disabled={hpDraft.isCoOwned === 'No'}
                  onClick={() => {
                    const newCo: HousePropertyCoOwner = {
                      id: nextItemId('co'),
                      name: '',
                      panOrAadhaar: '',
                      sharePercent: 50,
                    };
                    setHpDraft((prev) => ({
                      ...prev,
                      coOwners: [...prev.coOwners, newCo],
                    }));
                  }}
                  className="mt-2 inline-flex h-[36px] items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Another</span>
                </button>
              </div>
            </div>
          </div>

          {/* Type of House property * (Screenshots 11 - 14) */}
          <div className="space-y-5 pt-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                Type of House property <span className="text-[#dc2626]">*</span>
              </label>
              <select
                value={hpDraft.propertyType}
                onChange={(e) => {
                  const nextType = e.target.value as HousePropertyUsageType;
                  setHpErrors((prev) => ({ ...prev, propertyType: '' }));
                  setHpDraft((prev) => ({
                    ...prev,
                    propertyType: nextType,
                    tenants:
                      nextType === 'Let Out' && prev.tenants.length === 0
                        ? [
                            {
                              id: nextItemId('ten'),
                              name: '',
                              pan: '',
                              aadhaar: '',
                              panOrTanForTds: '',
                            },
                          ]
                        : nextType !== 'Let Out'
                          ? []
                          : prev.tenants,
                  }));
                }}
                className={`h-[40px] w-full max-w-[235px] rounded-[4px] border bg-white px-3 text-sm ${
                  hpErrors.propertyType ? 'border-[#dc2626]' : 'border-[#9ca3af]'
                }`}
              >
                <option value="">Select</option>
                <option value="Self Occupied">Self Occupied</option>
                <option value="Let Out">Let Out</option>
                <option value="Deemed Let Out">Deemed Let Out</option>
              </select>
              {hpErrors.propertyType && (
                <p className="mt-1 text-xs text-red-600">{hpErrors.propertyType}</p>
              )}
            </div>

            {/* Tenant Details (Shown when Let Out, Screenshot 13) */}
            {hpDraft.propertyType === 'Let Out' && (
              <div className="space-y-3 pt-1">
                <h3 className="text-[13px] font-bold text-[#111827]">Tenant Details</h3>

                {hpDraft.tenants.map((ten, tIdx) => (
                  <div key={ten.id} className="rounded-[4px] bg-[#ebf3fe] p-5 space-y-4">
                    <div className="text-xs font-semibold text-[#111827]">{tIdx + 1}.</div>
                    <div className="grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                          Name(s) of Tenant (if let out)
                        </label>
                        <input
                          type="text"
                          value={ten.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setHpDraft((prev) => ({
                              ...prev,
                              tenants: prev.tenants.map((item, i) =>
                                i === tIdx ? { ...item, name: val } : item,
                              ),
                            }));
                          }}
                          className="h-[38px] w-full max-w-[300px] rounded-[4px] border border-[#9ca3af] bg-white px-3 text-sm"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                          PAN of Tenant(s) (if available)
                        </label>
                        <input
                          type="text"
                          maxLength={10}
                          value={ten.pan}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                            setHpDraft((prev) => ({
                              ...prev,
                              tenants: prev.tenants.map((item, i) =>
                                i === tIdx ? { ...item, pan: val } : item,
                              ),
                            }));
                          }}
                          className="h-[38px] w-full max-w-[300px] rounded-[4px] border border-[#9ca3af] bg-white px-3 font-mono text-sm"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                          Aadhaar No. of Tenant(s) (if available)
                        </label>
                        <input
                          type="text"
                          maxLength={12}
                          value={ten.aadhaar}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 12);
                            setHpDraft((prev) => ({
                              ...prev,
                              tenants: prev.tenants.map((item, i) =>
                                i === tIdx ? { ...item, aadhaar: val } : item,
                              ),
                            }));
                          }}
                          className="h-[38px] w-full max-w-[300px] rounded-[4px] border border-[#9ca3af] bg-white px-3 font-mono text-sm"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                          PAN/TAN of Tenant(s) (if TDS credit is claimed)
                        </label>
                        <input
                          type="text"
                          maxLength={10}
                          value={ten.panOrTanForTds}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                            setHpDraft((prev) => ({
                              ...prev,
                              tenants: prev.tenants.map((item, i) =>
                                i === tIdx ? { ...item, panOrTanForTds: val } : item,
                              ),
                            }));
                          }}
                          className="h-[38px] w-full max-w-[300px] rounded-[4px] border border-[#9ca3af] bg-white px-3 font-mono text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setHpDraft((prev) => ({
                            ...prev,
                            tenants: prev.tenants.filter((_, i) => i !== tIdx),
                          }))
                        }
                        className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#991b1b] bg-white px-3.5 text-xs font-semibold text-[#991b1b] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ))}

                <div>
                  <p className="text-xs text-[#111827]">
                    Do you want to add more breakup values ?
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const nextTenant: HousePropertyTenant = {
                        id: nextItemId('ten'),
                        name: '',
                        pan: '',
                        aadhaar: '',
                        panOrTanForTds: '',
                      };
                      setHpDraft((prev) => ({
                        ...prev,
                        tenants: [...prev.tenants, nextTenant],
                      }));
                    }}
                    className="mt-2 inline-flex h-[36px] items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Another</span>
                  </button>
                </div>
              </div>
            )}

            {/* Computation Lines for Self Occupied (Screenshot 12) vs Let Out / Deemed Let Out (Screenshot 14) */}
            {(isSelfOccupied || isLetOutOrDeemed) && (
              <div className="divide-y divide-[#e5e7eb] pt-2 text-[13px] text-[#111827]">
                {isLetOutOrDeemed && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <span>
                        a. Gross rent received/ receivable/ lettable value during the year{' '}
                        <span className="text-[#dc2626]">*</span>
                      </span>
                      <RupeeInputBox
                        value={hpDraft.grossRentReceived}
                        hasError={Boolean(hpErrors.grossRentReceived)}
                        onChangeValue={(val) => {
                          setHpErrors((prev) => ({ ...prev, grossRentReceived: '' }));
                          setHpDraft((prev) => ({ ...prev, grossRentReceived: val }));
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <span>b. The amount of rent which cannot be realized</span>
                      <RupeeInputBox
                        value={hpDraft.unrealizedRent}
                        onChangeValue={(val) =>
                          setHpDraft((prev) => ({ ...prev, unrealizedRent: val }))
                        }
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <span>c. Tax paid to local authorities</span>
                      <RupeeInputBox
                        value={hpDraft.localTaxesPaid}
                        onChangeValue={(val) =>
                          setHpDraft((prev) => ({ ...prev, localTaxesPaid: val }))
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between py-4">
                      <span>d. Total (1b + 1c)</span>
                      <span className="font-medium">
                        {hpCalc.line1dTotalDeductionsFromRent.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-4">
                      <span>
                        e. Annual Value (1a - 1d) (nil, if self -occupied etc. as per section
                        23(2)of the Act)
                      </span>
                      <span className="font-medium">
                        {hpCalc.line1eAnnualValue.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-4">
                      <span>
                        f. Annual value of the property owned (own percentage share x 1e)
                      </span>
                      <span className="font-medium">
                        {hpCalc.line1fOwnedAnnualValue.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-4">
                      <span>g. 30% of Annual Value (30% *1f)</span>
                      <span className="font-medium">
                        {hpCalc.line1gStandard30Percent.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span>h. Interest payable on borrowed capital</span>
                    <span
                      title={
                        isSelfOccupied && !isOldRegime
                          ? 'Under Default New Tax Regime (Sec 115BAC), interest deduction u/s 24(b) on Self-Occupied property is ₹0. Opt out to Old Regime in Personal Information to claim up to ₹2,00,000.'
                          : 'Deduction u/s 24(b) for interest on housing loan.'
                      }
                      className="inline-flex h-[17px] w-[17px] items-center justify-center rounded-full border border-[#374151] font-serif text-[10px]"
                    >
                      i
                    </span>
                  </span>
                  <RupeeInputBox
                    disabled={isSelfOccupied && !isOldRegime}
                    value={
                      isSelfOccupied && !isOldRegime ? 0 : hpDraft.interestOnBorrowedCapital
                    }
                    onChangeValue={(val) =>
                      setHpDraft((prev) => ({ ...prev, interestOnBorrowedCapital: val }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between py-4">
                  <span>i. Total (1g+1h)</span>
                  <span className="font-medium">
                    {formatIndianRupee(hpCalc.line1iTotalDeductions)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <span>j. Arrears/Unrealized rent received during the year less 30%</span>
                  <RupeeInputBox
                    value={hpDraft.arrearsUnrealizedRentLess30}
                    onChangeValue={(val) =>
                      setHpDraft((prev) => ({ ...prev, arrearsUnrealizedRentLess30: val }))
                    }
                  />
                </div>
              </div>
            )}

            {(isSelfOccupied || isLetOutOrDeemed) && (
              <div className="flex items-center justify-between rounded-[4px] bg-[#ebf3fe] px-5 py-4 text-[14px] font-medium text-[#111827]">
                <span className="inline-flex items-center gap-1.5">
                  <span>
                    k. Income from house property {hpIndexLabel} (1f &ndash; 1i + 1j)
                  </span>
                  <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#374151] font-serif text-[10.5px]">
                    i
                  </span>
                </span>
                <span className="font-semibold">{formatIndianRupee(hpCalc.line1kNetIncome)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Cancel / Add Buttons */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => setSubView({ mode: 'overview' })}
            className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveHouseProperty}
            className="inline-flex h-[40px] items-center justify-center rounded-[4px] bg-[#213f8f] px-7 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
          >
            {subView.editIndex !== null ? 'Save' : 'Add'}
          </button>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // OVERVIEW MODE: GROSS TOTAL INCOME (Matches Screenshots 1, 8, 9)
  // ===========================================================================
  return (
    <div className="space-y-6">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#111827]">Gross Total Income</h1>
          <p className="mt-1 text-xs text-[#374151]">
            Please verify your income sources as collected from various sources and proceed
          </p>
        </div>
        <div className="text-right text-xs">
          <div className="text-[#4b5563]">
            <span className="text-[#dc2626]">*</span> Indicates mandatory fields
          </div>
          <div className="mt-1 flex items-center justify-end gap-3 font-semibold text-[#1e40af]">
            <button
              type="button"
              onClick={() => setHpAccordionOpen(true)}
              className="hover:underline"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={() => setHpAccordionOpen(false)}
              className="hover:underline"
            >
              Collapse All
            </button>
          </div>
        </div>
      </div>

      {/* Main White Container holding B1, B2, B3 */}
      <div className="space-y-6 rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs">
        {/* ----------------------------------------------------------------- */}
        {/* CARD B1: INCOME FROM SALARY (Exact Screenshot 1)                  */}
        {/* ----------------------------------------------------------------- */}
        <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold text-[#111827]">B1. Income From Salary</h2>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={openSalaryEditor}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-3.5 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={handleDeleteSalary}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#7f1d1d] bg-white px-3.5 text-xs font-semibold text-[#991b1b] hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-[4px] bg-[#eff6ff] px-4 py-2.5 text-xs font-medium text-[#111827]">
            We have pre-filled this value from Form-16/ AIS (Annual Information Statement) wherever
            applicable
          </div>

          <div className="mt-2 divide-y divide-[#e5e7eb] text-[12.5px] text-[#111827]">
            <div className="flex items-center justify-between py-3.5">
              <span>i. Gross Salary (ia + ib + ic)</span>
              <span className="font-medium">{formatIndianRupee(summary.grossSalaryTotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="max-w-xl leading-relaxed">
                ii. Less : Allowances to the extent exempt u/s 10(Ensure that it is included in
                salary income u/s 17(1)/17(2)/17(3))
              </span>
              <span className="shrink-0 font-medium">
                {formatIndianRupee(summary.totalExemptAllowances)}
              </span>
            </div>
            <div className="flex items-center justify-between py-3.5">
              <span>iii. Net Salary (i - ii)</span>
              <span className="font-medium">
                {formatIndianRupee(summary.netSalaryBeforeSec16)}
              </span>
            </div>
            <div className="flex items-center justify-between py-3.5">
              <span>iv. Deductions u/s 16 (iva + ivb + ivc)</span>
              <span className="font-medium">
                {formatIndianRupee(summary.totalDeductionsSec16)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3.5 pb-1">
              <span>v. Income chargeable under the Head &lsquo;Salaries&rsquo; (iii - iv)</span>
              <span className="font-semibold">{formatIndianRupee(summary.netSalaryIncome)}</span>
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------------- */}
        {/* CARD B2: INCOME FROM HOUSE PROPERTY (Exact Screenshots 8 & 9)     */}
        {/* ----------------------------------------------------------------- */}
        <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 space-y-4">
          <h2 className="border-b border-[#e5e7eb] pb-3 text-[17px] font-bold text-[#111827]">
            B2. Income from House Property
          </h2>

          {/* Peach Advisory Banner */}
          <div className="max-w-2xl rounded-[4px] border border-[#f2d6c5] bg-[#fdf5f0] px-4 py-3 text-xs leading-relaxed text-[#7c3a1d]">
            We have pre-filled this value from Form-16/ AIS (Annual Information Statement) wherever
            applicable. You are required to provide the breakup in order to consider this amount.
          </div>

          {/* Collapsible > Details of Income from House Property */}
          <div className="rounded-[4px] border border-[#e5e7eb] bg-white">
            <button
              type="button"
              onClick={() => setHpAccordionOpen((prev) => !prev)}
              className={`flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-gray-50/70 ${
                hpAccordionOpen ? 'rounded-t-[4px] border border-[#111827]' : ''
              }`}
            >
              {hpAccordionOpen ? (
                <ChevronDown className="h-4 w-4 text-[#374151]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#374151]" />
              )}
              <span className="text-[15px] font-bold text-[#111827]">
                Details of Income from House Property
              </span>
              {inc.houseProperties.length > 0 && (
                <span className="ml-auto rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#1e3a8a]">
                  {inc.houseProperties.length} Property Added
                </span>
              )}
            </button>

            {hpAccordionOpen && (
              <div className="px-5 py-5 space-y-4">
                {inc.houseProperties.map((hp, idx) => {
                  const calc = computeSingleHouseProperty(hp, isOldRegime);
                  return (
                    <div
                      key={hp.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-[#cbd5e1] bg-[#f8fafc] p-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#111827]">
                          <span>
                            Property {idx + 1}: {hp.address}, {hp.townCity}, {hp.state}
                          </span>
                          <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-[#1e3a8a]">
                            {hp.propertyType || 'Pending Type'}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-[#4b5563]">
                          Owner: {hp.ownerOfProperty || 'Self'} ({hp.ownSharePercent}% share) • Net
                          Income (1k):{' '}
                          <span className="font-semibold text-[#111827]">
                            {formatIndianRupee(calc.line1kNetIncome)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditHouseProperty(idx)}
                          className="inline-flex h-[32px] items-center gap-1 rounded-[4px] border border-[#1e40af] bg-white px-3 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHouseProperty(idx)}
                          className="inline-flex h-[32px] items-center gap-1 rounded-[4px] border border-[#991b1b] bg-white px-3 text-xs font-semibold text-[#991b1b] hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div>
                  <p className="text-xs text-[#111827]">
                    Do you want to add more breakup values ?
                  </p>
                  <button
                    type="button"
                    onClick={openAddHouseProperty}
                    className="mt-2 inline-flex h-[36px] items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-4 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Another</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Light-Blue B2 Summary Box */}
          <div className="flex items-start justify-between gap-4 rounded-[4px] bg-[#ebf3fe] px-5 py-4 text-[#111827]">
            <div className="max-w-xl space-y-1 text-[13.5px] leading-relaxed">
              <div>
                B2. Income chargeable under the head &lsquo;House Property&rsquo; ( &Sigma;1k ) (If
                loss, put the figure in negative)
              </div>
              <div>
                Note:-Maximum loss from house property that can be set-off is INR 2,00,000. To
                avail the benefit of carry forward and set of loss, please use ITR -2.{' '}
                <span className="ml-1 inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#374151] font-serif text-[10.5px]">
                  i
                </span>
              </div>
            </div>
            <span className="shrink-0 text-[14.5px] font-semibold">
              {formatIndianRupee(summary.housePropertyIncome)}
            </span>
          </div>

          {/* Statutory Footnote */}
          <div className="text-[11px] leading-relaxed text-[#111827]">
            <div>
              Note: Furnishing of PAN/ Aadhaar No. of tenant is mandatory, if tax is deducted under
              section 194-IB.
            </div>
            <div>
              Furnishing of TAN of tenant is mandatory, if tax is deducted under section 194-I.
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------------- */}
        {/* FORM-SPECIFIC BUSINESS SCHEDULES (ITR-4 Presumptive / ITR-3 Books)*/}
        {/* ----------------------------------------------------------------- */}
        {state.selectedForm === 'ITR - 4' && (
          <Itr4PresumptiveScheduleCard state={state} onChange={onChange} />
        )}
        {state.selectedForm === 'ITR - 3' && (
          <Itr3BusinessScheduleCard state={state} onChange={onChange} />
        )}

        {/* ----------------------------------------------------------------- */}
        {/* CAPITAL GAINS (Sec 112A in ITR-1/4; Full Schedule CG in ITR-2/3)  */}
        {/* ----------------------------------------------------------------- */}
        <ItrCapitalGainsScheduleCard state={state} onChange={onChange} />

        {/* ----------------------------------------------------------------- */}
        {/* CARD B3: INCOME FROM OTHER SOURCES (Full Official Breakup)        */}
        {/* ----------------------------------------------------------------- */}
        <ItrOtherSourcesScheduleCard state={state} onChange={onChange} />

        {/* ----------------------------------------------------------------- */}
        {/* EXEMPT INCOME (FOR REPORTING PURPOSE ONLY)                        */}
        {/* ----------------------------------------------------------------- */}
        <ItrExemptIncomeCard state={state} onChange={onChange} />

        {/* ----------------------------------------------------------------- */}
        {/* TOTAL GROSS TOTAL INCOME BANNER                                   */}
        {/* ----------------------------------------------------------------- */}
        <div className="flex items-center justify-between rounded-[4px] bg-[#1f3a8a] px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-bold">Gross Total Income</span>
            <Info className="h-4 w-4 text-white/80" />
          </div>
          <span className="text-[18px] font-bold">
            {formatIndianRupee(summary.grossTotalIncome)}
          </span>
        </div>
      </div>

      {/* Bottom Back / Confirm Buttons */}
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
