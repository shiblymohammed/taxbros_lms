'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, Info, Pencil } from 'lucide-react';
import {
  computeDividendTotal,
  computeItr1Summary,
  computeItr3RegularBusinessNet,
  computeItr4PresumptiveNet,
  formatIndianRupee,
  type ItrFormType,
  type ItrPortalSessionState,
} from './itr-types';

function parseNonNeg(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

function RupeeField({
  value,
  onChangeValue,
  readOnly = false,
  disabled = false,
  ariaLabel,
}: {
  value: number;
  onChangeValue?: (val: number) => void;
  readOnly?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const locked = readOnly || disabled;
  const shown = locked ? String(Math.round(value)) : value > 0 ? String(Math.round(value)) : '';
  return (
    <div className="inline-flex h-[38px] w-full max-w-[235px] overflow-hidden rounded-[4px] border border-[#9ca3af] focus-within:border-[#1d4ed8] focus-within:ring-1 focus-within:ring-[#1d4ed8]">
      <span className="flex w-[34px] shrink-0 items-center justify-center border-r border-[#9ca3af] bg-[#ebebeb] text-xs font-semibold text-[#374151]">
        ₹
      </span>
      <input
        aria-label={ariaLabel}
        type="text"
        inputMode="numeric"
        readOnly={readOnly}
        disabled={disabled}
        value={shown}
        onChange={(e) => {
          if (!locked && onChangeValue) {
            onChangeValue(parseNonNeg(e.target.value));
          }
        }}
        className={`h-full w-full px-3 text-right text-sm text-[#111827] focus:outline-none ${
          locked ? 'cursor-not-allowed bg-[#ebebeb] text-[#374151]' : 'bg-white'
        }`}
      />
    </div>
  );
}

interface ScheduleProps {
  state: ItrPortalSessionState;
  onChange: (updater: (prev: ItrPortalSessionState) => ItrPortalSessionState) => void;
  expandedDefault?: boolean;
}

/**
 * ITR-4 (Sugam): Schedule BP — Presumptive Business & Profession u/s 44AD, 44ADA, 44AE + Financial Particulars
 */
export function Itr4PresumptiveScheduleCard({ state, onChange }: ScheduleProps) {
  const p4 = state.income.presumptiveItr4;
  const minDigital = Math.round(Math.max(0, p4.turnoverDigital44AD) * 0.06);
  const minCash = Math.round(Math.max(0, p4.turnoverCash44AD) * 0.08);
  const min44ADA = Math.round(Math.max(0, p4.grossReceipts44ADA) * 0.5);
  const netBp = computeItr4PresumptiveNet(p4);

  return (
    <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
        <div>
          <h2 className="text-[17px] font-bold text-[#111827]">
            Schedule BP — Income from Business or Profession (ITR-4 Presumptive)
          </h2>
          <p className="mt-0.5 text-xs text-[#4b5563]">
            Presumptive taxation under Section 44AD (Business), Section 44ADA (Profession), and
            Section 44AE (Goods Carriages)
          </p>
        </div>
        <span className="rounded bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#1e3a8a]">
          ITR-4 Sugam Schedule
        </span>
      </div>

      {/* 1. Section 44AD */}
      <div className="rounded-[4px] border border-[#dbeafe] bg-[#f8faff] p-4 space-y-4">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-[#111827]">
          <input
            type="checkbox"
            checked={p4.enable44AD}
            onChange={(e) => {
              const checked = e.target.checked;
              onChange((prev) => ({
                ...prev,
                income: {
                  ...prev.income,
                  presumptiveItr4: { ...prev.income.presumptiveItr4, enable44AD: checked },
                },
              }));
            }}
            className="h-4 w-4 accent-[#1d4ed8]"
          />
          <span>Section 44AD — Presumptive Income from Eligible Business</span>
        </label>

        {p4.enable44AD && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#111827]">
                  Name of Business *
                </label>
                <input
                  type="text"
                  value={p4.businessName44AD}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        presumptiveItr4: {
                          ...prev.income.presumptiveItr4,
                          businessName44AD: e.target.value,
                        },
                      },
                    }))
                  }
                  className="h-[38px] w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#111827]">
                  Business Code *
                </label>
                <select
                  value={p4.businessCode44AD}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        presumptiveItr4: {
                          ...prev.income.presumptiveItr4,
                          businessCode44AD: e.target.value,
                        },
                      },
                    }))
                  }
                  className="h-[38px] w-full rounded border border-[#9ca3af] bg-white px-3 text-xs"
                >
                  <option value="09028 - Retail trade of spices & groceries">
                    09028 - Retail trade of spices &amp; groceries
                  </option>
                  <option value="09001 - Wholesale trade">09001 - Wholesale trade</option>
                  <option value="01001 - Manufacturing / Small Scale">
                    01001 - Manufacturing / Small Scale
                  </option>
                  <option value="13010 - Restaurant / Cloud Kitchen / Catering">
                    13010 - Restaurant / Cloud Kitchen / Catering
                  </option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-[#e5e7eb] rounded border border-[#e5e7eb] bg-white px-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  E1a. Gross Turnover / Receipts via A/c Payee Cheque / Bank / UPI (Digital)
                </span>
                <RupeeField
                  value={p4.turnoverDigital44AD}
                  onChangeValue={(val) =>
                    onChange((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        presumptiveItr4: {
                          ...prev.income.presumptiveItr4,
                          turnoverDigital44AD: val,
                          presumptiveIncomeDigital44AD: Math.max(
                            Math.round(val * 0.06),
                            prev.income.presumptiveItr4.presumptiveIncomeDigital44AD,
                          ),
                        },
                      },
                    }))
                  }
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  E2a. Presumptive Income @ minimum 6% of Digital Turnover (Min:{' '}
                  {formatIndianRupee(minDigital)})
                </span>
                <RupeeField
                  value={Math.max(minDigital, p4.presumptiveIncomeDigital44AD)}
                  onChangeValue={(val) =>
                    onChange((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        presumptiveItr4: {
                          ...prev.income.presumptiveItr4,
                          presumptiveIncomeDigital44AD: val,
                        },
                      },
                    }))
                  }
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>E1b. Gross Turnover / Receipts by Cash or Any Other Mode</span>
                <RupeeField
                  value={p4.turnoverCash44AD}
                  onChangeValue={(val) =>
                    onChange((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        presumptiveItr4: {
                          ...prev.income.presumptiveItr4,
                          turnoverCash44AD: val,
                          presumptiveIncomeCash44AD: Math.max(
                            Math.round(val * 0.08),
                            prev.income.presumptiveItr4.presumptiveIncomeCash44AD,
                          ),
                        },
                      },
                    }))
                  }
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  E2b. Presumptive Income @ minimum 8% of Cash Turnover (Min:{' '}
                  {formatIndianRupee(minCash)})
                </span>
                <RupeeField
                  value={Math.max(minCash, p4.presumptiveIncomeCash44AD)}
                  onChangeValue={(val) =>
                    onChange((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        presumptiveItr4: {
                          ...prev.income.presumptiveItr4,
                          presumptiveIncomeCash44AD: val,
                        },
                      },
                    }))
                  }
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Section 44ADA */}
      <div className="rounded-[4px] border border-[#dbeafe] bg-[#f8faff] p-4 space-y-4">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-[#111827]">
          <input
            type="checkbox"
            checked={p4.enable44ADA}
            onChange={(e) => {
              const checked = e.target.checked;
              onChange((prev) => ({
                ...prev,
                income: {
                  ...prev.income,
                  presumptiveItr4: { ...prev.income.presumptiveItr4, enable44ADA: checked },
                },
              }));
            }}
            className="h-4 w-4 accent-[#1d4ed8]"
          />
          <span>
            Section 44ADA — Presumptive Income from Specified Profession (Min 50% of Gross
            Receipts)
          </span>
        </label>

        {p4.enable44ADA && (
          <div className="divide-y divide-[#e5e7eb] rounded border border-[#e5e7eb] bg-white px-4 text-xs">
            <div className="grid grid-cols-1 gap-4 py-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-[#111827]">
                  Name of Profession *
                </label>
                <input
                  type="text"
                  value={p4.professionName44ADA}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        presumptiveItr4: {
                          ...prev.income.presumptiveItr4,
                          professionName44ADA: e.target.value,
                        },
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#111827]">Profession Code *</label>
                <select
                  value={p4.professionCode44ADA}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        presumptiveItr4: {
                          ...prev.income.presumptiveItr4,
                          professionCode44ADA: e.target.value,
                        },
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-xs"
                >
                  <option value="16019 - Software & IT consultancy">
                    16019 - Software &amp; IT consultancy
                  </option>
                  <option value="14002 - Accounting & Tax Consultancy">
                    14002 - Accounting &amp; Tax Consultancy
                  </option>
                  <option value="16001 - Legal Profession">16001 - Legal Profession</option>
                  <option value="16002 - Medical Profession">16002 - Medical Profession</option>
                  <option value="16003 - Engineering / Architectural">
                    16003 - Engineering / Architectural
                  </option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>Gross Professional Receipts</span>
              <RupeeField
                value={p4.grossReceipts44ADA}
                onChangeValue={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    income: {
                      ...prev.income,
                      presumptiveItr4: {
                        ...prev.income.presumptiveItr4,
                        grossReceipts44ADA: val,
                        presumptiveIncome44ADA: Math.max(
                          Math.round(val * 0.5),
                          prev.income.presumptiveItr4.presumptiveIncome44ADA,
                        ),
                      },
                    },
                  }))
                }
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>
                Presumptive Income u/s 44ADA @ minimum 50% (Min: {formatIndianRupee(min44ADA)})
              </span>
              <RupeeField
                value={Math.max(min44ADA, p4.presumptiveIncome44ADA)}
                onChangeValue={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    income: {
                      ...prev.income,
                      presumptiveItr4: {
                        ...prev.income.presumptiveItr4,
                        presumptiveIncome44ADA: val,
                      },
                    },
                  }))
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. Section 44AE (Goods Carriages) */}
      <div className="rounded-[4px] border border-[#e5e7eb] bg-[#fafafa] p-4 space-y-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#111827]">
          <input
            type="checkbox"
            checked={p4.enable44AE}
            onChange={(e) => {
              const checked = e.target.checked;
              onChange((prev) => ({
                ...prev,
                income: {
                  ...prev.income,
                  presumptiveItr4: { ...prev.income.presumptiveItr4, enable44AE: checked },
                },
              }));
            }}
            className="h-4 w-4 accent-[#1d4ed8]"
          />
          <span>Section 44AE — Presumptive Income from Goods Carriages (up to 10 vehicles)</span>
        </label>

        {p4.enable44AE && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <span>Total Presumptive Income from Goods Carriages u/s 44AE</span>
            <RupeeField
              value={p4.presumptiveIncome44AE}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: {
                    ...prev.income,
                    presumptiveItr4: { ...prev.income.presumptiveItr4, presumptiveIncome44AE: val },
                  },
                }))
              }
            />
          </div>
        )}
      </div>

      {/* 4. Financial Particulars of the Business (Mandatory in ITR-4) */}
      <div className="rounded-[4px] border border-[#e5e7eb] p-4 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[#374151]">
          Financial Particulars of the Business as on 31st March (Mandatory in ITR-4)
        </h3>
        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-medium text-[#111827]">
              E15. Sundry Debtors (Amount Receivable) *
            </label>
            <RupeeField
              value={p4.sundryDebtors}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: {
                    ...prev.income,
                    presumptiveItr4: { ...prev.income.presumptiveItr4, sundryDebtors: val },
                  },
                }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#111827]">
              E14. Sundry Creditors (Amount Payable) *
            </label>
            <RupeeField
              value={p4.sundryCreditors}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: {
                    ...prev.income,
                    presumptiveItr4: { ...prev.income.presumptiveItr4, sundryCreditors: val },
                  },
                }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#111827]">
              E16. Inventories / Closing Stock-in-Trade *
            </label>
            <RupeeField
              value={p4.stockInTrade}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: {
                    ...prev.income,
                    presumptiveItr4: { ...prev.income.presumptiveItr4, stockInTrade: val },
                  },
                }))
              }
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#111827]">
              E17. Cash-in-Hand Balance *
            </label>
            <RupeeField
              value={p4.cashBalance}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: {
                    ...prev.income,
                    presumptiveItr4: { ...prev.income.presumptiveItr4, cashBalance: val },
                  },
                }))
              }
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-[4px] bg-[#ebf3fe] px-5 py-4 text-[13.5px] font-semibold text-[#111827]">
        <span>Income chargeable under the Head &lsquo;Business or Profession&rsquo; (44AD + 44ADA + 44AE)</span>
        <span>{formatIndianRupee(netBp)}</span>
      </div>
    </div>
  );
}

/**
 * ITR-3: Part A-BS (Balance Sheet), Part A-P&L (Trading & P&L) & Schedule BP (Regular Books / F&O)
 */
export function Itr3BusinessScheduleCard({ state, onChange }: ScheduleProps) {
  const b3 = state.income.regularBusinessItr3;
  const calc = computeItr3RegularBusinessNet(b3);

  const updateB3 = (patch: Partial<typeof b3>) => {
    onChange((prev) => ({
      ...prev,
      income: {
        ...prev.income,
        regularBusinessItr3: { ...prev.income.regularBusinessItr3, ...patch },
      },
    }));
  };

  return (
    <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
        <div>
          <h2 className="text-[17px] font-bold text-[#111827]">
            Part A-BS, Part A-P&amp;L &amp; Schedule BP — Business or Profession (ITR-3)
          </h2>
          <p className="mt-0.5 text-xs text-[#4b5563]">
            Regular Books of Account, Trading &amp; Profit and Loss Account, Depreciation u/s 32,
            and F&amp;O / Speculative Income
          </p>
        </div>
        <span className="rounded bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-900">
          ITR-3 Schedule BP
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-[#111827]">
            Trade Name of Proprietorship / Profession *
          </label>
          <input
            type="text"
            value={b3.businessTradeName}
            onChange={(e) => updateB3({ businessTradeName: e.target.value })}
            className="h-[38px] w-full rounded border border-[#9ca3af] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[#111827]">
            Nature of Business Code *
          </label>
          <input
            type="text"
            value={b3.businessNatureCode}
            onChange={(e) => updateB3({ businessNatureCode: e.target.value })}
            className="h-[38px] w-full rounded border border-[#9ca3af] px-3 text-sm"
          />
        </div>
      </div>

      {/* Trading & P&L */}
      <div className="rounded-[4px] border border-[#e5e7eb] p-4 space-y-2 text-xs">
        <h3 className="pb-1 text-xs font-bold uppercase tracking-wide text-[#1e3a8a]">
          Part A — Trading &amp; Profit and Loss Account
        </h3>
        <div className="divide-y divide-[#e5e7eb]">
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>1. Revenue from Operations / Gross Sales / Receipts</span>
            <RupeeField
              value={b3.salesGrossReceipts}
              onChangeValue={(v) => updateB3({ salesGrossReceipts: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>2. Closing Stock of Inventories</span>
            <RupeeField
              value={b3.closingStock}
              onChangeValue={(v) => updateB3({ closingStock: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>3. Less: Opening Stock</span>
            <RupeeField
              value={b3.openingStock}
              onChangeValue={(v) => updateB3({ openingStock: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>4. Less: Purchases during the year</span>
            <RupeeField value={b3.purchases} onChangeValue={(v) => updateB3({ purchases: v })} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>5. Less: Direct Wages / Freight / Direct Expenses</span>
            <RupeeField
              value={b3.directExpenses}
              onChangeValue={(v) => updateB3({ directExpenses: v })}
            />
          </div>
          <div className="flex items-center justify-between bg-[#f8fafc] px-2 py-2.5 font-bold text-[#111827]">
            <span>Gross Profit Transferred to P&amp;L (1 + 2 - 3 - 4 - 5)</span>
            <span>{formatIndianRupee(calc.grossProfit)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>6. Add: Other Business / Commission Receipts</span>
            <RupeeField
              value={b3.otherBusinessReceipts}
              onChangeValue={(v) => updateB3({ otherBusinessReceipts: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>7. Less: Indirect Expenses (Salaries, Rent, Electricity, Admin)</span>
            <RupeeField
              value={b3.indirectExpensesSalariesRent}
              onChangeValue={(v) => updateB3({ indirectExpensesSalariesRent: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>8. Less: Depreciation allowable u/s 32 (Schedule DEP)</span>
            <RupeeField
              value={b3.depreciationSec32}
              onChangeValue={(v) => updateB3({ depreciationSec32: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>9. Less: Interest on Business Borrowings / OD</span>
            <RupeeField
              value={b3.interestOnBusinessLoan}
              onChangeValue={(v) => updateB3({ interestOnBusinessLoan: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>10. Add: Statutory Disallowances u/s 43B / 40(a)(ia) / 37</span>
            <RupeeField
              value={b3.disallowancesSec43B_40a}
              onChangeValue={(v) => updateB3({ disallowancesSec43B_40a: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>11. F&amp;O Derivative Profit (Non-Speculative Business Income)</span>
            <RupeeField
              value={b3.fnoNonSpeculativeIncome}
              onChangeValue={(v) => updateB3({ fnoNonSpeculativeIncome: v })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>12. Intraday Equity Profit u/s 43(5) (Speculative Business Income)</span>
            <RupeeField
              value={b3.intradaySpeculativeIncome}
              onChangeValue={(v) => updateB3({ intradaySpeculativeIncome: v })}
            />
          </div>
        </div>
      </div>

      {/* Balance Sheet Summary */}
      <div className="rounded-[4px] border border-[#e5e7eb] p-4 space-y-3 text-xs">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[#1e3a8a]">
          Part A-BS — Balance Sheet Summary as on 31st March
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-medium text-[#111827]">
              Proprietor&apos;s Capital Account
            </label>
            <RupeeField
              value={b3.proprietorCapital}
              onChangeValue={(v) => updateB3({ proprietorCapital: v })}
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#111827]">
              Secured &amp; Unsecured Loans
            </label>
            <RupeeField
              value={b3.securedUnsecuredLoans}
              onChangeValue={(v) => updateB3({ securedUnsecuredLoans: v })}
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#111827]">
              Fixed Assets (Net Block)
            </label>
            <RupeeField
              value={b3.fixedAssetsNet}
              onChangeValue={(v) => updateB3({ fixedAssetsNet: v })}
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#111827]">
              Current Assets, Inventories, Cash &amp; Bank
            </label>
            <RupeeField
              value={b3.currentAssetsLoansAdvances}
              onChangeValue={(v) => updateB3({ currentAssetsLoansAdvances: v })}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-[4px] bg-[#ebf3fe] px-5 py-4 text-[13.5px] font-semibold text-[#111827]">
        <span>Schedule BP — Income chargeable under &lsquo;Profits and Gains of Business or Profession&rsquo;</span>
        <span>{formatIndianRupee(calc.netChargeableBusinessIncome)}</span>
      </div>
    </div>
  );
}

/**
 * Capital Gains Card:
 * - In ITR-1 & ITR-4: Section 112A Long-Term Capital Gains reporting (up to ₹1,25,000 exempt)
 * - In ITR-2 & ITR-3: Full Schedule CG (STCG 111A @ 20%, Other STCG, LTCG 112A @ 12.5%, LTCG 112 Property @ 12.5% + Sec 54) + Schedule FA/AL
 */
export function ItrCapitalGainsScheduleCard({ state, onChange }: ScheduleProps) {
  const form: ItrFormType = state.selectedForm || 'ITR - 1';
  const isFullCg = form === 'ITR - 2' || form === 'ITR - 3';
  const [open, setOpen] = useState(isFullCg);

  const cg = state.income.capitalGains;
  const summary = computeItr1Summary(state);

  const updateCg = (patch: Partial<typeof cg>) => {
    onChange((prev) => ({
      ...prev,
      income: {
        ...prev.income,
        capitalGains: { ...prev.income.capitalGains, ...patch },
      },
    }));
  };

  return (
    <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
        <div>
          <h2 className="text-[17px] font-bold text-[#111827]">
            {isFullCg
              ? 'Schedule CG — Income from Capital Gains'
              : 'Income from Capital Gains u/s 112A (Exempt up to ₹1.25 Lakh)'}
          </h2>
          <p className="mt-0.5 text-xs text-[#4b5563]">
            {isFullCg
              ? 'Short-Term (Sec 111A @ 20% / Slab) and Long-Term Capital Gains (Sec 112A & Sec 112 @ 12.5%)'
              : 'Report listed equity shares / equity mutual fund LTCG with STT up to ₹1,25,000 in ITR-1 / ITR-4'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-3.5 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>{open ? 'Collapse' : 'Add / Edit'}</span>
        </button>
      </div>

      {open && (
        <div className="space-y-4 divide-y divide-[#e5e7eb] text-xs text-[#111827]">
          {/* Section 112A (Available in all 4 forms!) */}
          <div className="space-y-3 pt-1">
            <div className="font-bold text-[#1e3a8a]">
              Long-Term Capital Gains u/s 112A (Listed Equity Shares / Equity Mutual Funds — STT
              Paid)
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>Total Sale Consideration u/s 112A</span>
              <RupeeField
                value={cg.ltcg112ASaleConsideration}
                onChangeValue={(v) => updateCg({ ltcg112ASaleConsideration: v })}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>Less: Total Cost of Acquisition</span>
              <RupeeField
                value={cg.ltcg112ACostOfAcquisition}
                onChangeValue={(v) => updateCg({ ltcg112ACostOfAcquisition: v })}
              />
            </div>
            <div className="flex items-center justify-between rounded bg-[#f8fafc] px-3 py-2 font-semibold">
              <span>Net LTCG u/s 112A (Exempt up to ₹1,25,000)</span>
              <span>{formatIndianRupee(summary.ltcg112ANet)}</span>
            </div>
            {!isFullCg && summary.ltcg112ANet > 125000 && (
              <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                LTCG u/s 112A exceeds ₹1,25,000. Please switch to ITR - 2 or ITR - 3 to compute
                12.5% tax on excess gain.
              </p>
            )}
          </div>

          {/* Full Schedule CG rows for ITR-2 & ITR-3 */}
          {isFullCg && (
            <>
              <div className="space-y-3 pt-4">
                <div className="font-bold text-[#1e3a8a]">
                  Short-Term Capital Gains (STCG)
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>a. STCG on Listed Equity / Equity MF u/s 111A (Taxed @ 20%)</span>
                  <RupeeField
                    value={cg.stcg111AEquityGain}
                    onChangeValue={(v) => updateCg({ stcg111AEquityGain: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>b. STCG on Other Assets (Debt MF / Gold / Short-term Property — Slab)</span>
                  <RupeeField
                    value={cg.stcgOtherAssetsGain}
                    onChangeValue={(v) => updateCg({ stcgOtherAssetsGain: v })}
                  />
                </div>
              </div>

              <div className="space-y-3 pt-4">
                <div className="font-bold text-[#1e3a8a]">
                  Long-Term Capital Gains on Land / Building / Other Assets u/s 112 (Taxed @ 12.5%)
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>a. Full Value of Consideration (Sale Price)</span>
                  <RupeeField
                    value={cg.ltcg112PropertySale}
                    onChangeValue={(v) => updateCg({ ltcg112PropertySale: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>b. Less: Cost of Acquisition &amp; Improvement</span>
                  <RupeeField
                    value={cg.ltcg112PropertyCost}
                    onChangeValue={(v) => updateCg({ ltcg112PropertyCost: v })}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>c. Less: Capital Gains Exemption u/s 54 / 54EC / 54F</span>
                  <RupeeField
                    value={cg.ltcg112Exemption54}
                    onChangeValue={(v) => updateCg({ ltcg112Exemption54: v })}
                  />
                </div>
              </div>

              {/* Schedule FA & Schedule AL (ITR-2 / ITR-3) */}
              <div className="space-y-3 pt-4">
                <div className="font-bold text-[#1e3a8a]">
                  Schedule FA (Foreign Assets) &amp; Schedule AL (Assets &amp; Liabilities if Total
                  Income &gt; ₹50L)
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>Do you hold any Foreign Bank Account / Foreign Equity (Schedule FA)?</span>
                  <select
                    value={cg.hasForeignAssetsFA}
                    onChange={(e) =>
                      updateCg({ hasForeignAssetsFA: e.target.value as 'No' | 'Yes' })
                    }
                    className="h-9 rounded border border-[#9ca3af] bg-white px-3 text-xs"
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
                {cg.hasForeignAssetsFA === 'Yes' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={cg.foreignAssetCountry}
                      onChange={(e) => updateCg({ foreignAssetCountry: e.target.value })}
                      placeholder="Country Name & Institution (Demo)"
                      className="h-9 rounded border border-[#9ca3af] px-3 text-xs"
                    />
                    <RupeeField
                      value={cg.foreignAssetValueInr}
                      onChangeValue={(v) => updateCg({ foreignAssetValueInr: v })}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <div className="flex items-center justify-between rounded-[4px] bg-[#ebf3fe] px-5 py-4 text-[13.5px] font-medium text-[#111827]">
        <span>
          {isFullCg
            ? 'Taxable Capital Gains included in Gross Total Income (Schedule CG)'
            : 'Exempt LTCG u/s 112A (up to ₹1,25,000)'}
        </span>
        <span className="font-semibold">
          {formatIndianRupee(
            isFullCg ? summary.totalCapitalGainsIncome : Math.min(125000, summary.ltcg112ANet),
          )}
        </span>
      </div>
    </div>
  );
}

/**
 * B3 / Schedule OS: Official Income from Other Sources with Savings, Deposits, IT Refund Interest,
 * Family Pension (auto Sec 57(iia)), PF Taxable Interest, and Quarterly Dividend Breakup
 */
export function ItrOtherSourcesScheduleCard({
  state,
  onChange,
  expandedDefault = true,
}: ScheduleProps) {
  const [open, setOpen] = useState(expandedDefault);
  const [dividendOpen, setDividendOpen] = useState(false);

  const inc = state.income;
  const summary = computeItr1Summary(state);
  const isOldRegime = state.personalInfo.optOutNewRegime;
  const divTotal = computeDividendTotal(inc.dividendQuarterly);

  return (
    <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
        <h2 className="text-[17px] font-bold text-[#111827]">B3. Income from Other Sources</h2>
        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#1e40af] bg-white px-3.5 text-xs font-semibold text-[#1e40af] hover:bg-blue-50"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>{open ? 'Collapse' : 'Edit'}</span>
        </button>
      </div>

      <div className="rounded-[4px] bg-[#eff6ff] px-4 py-2.5 text-xs font-medium text-[#111827]">
        We have pre-filled interest &amp; dividend values from AIS (Annual Information Statement) /
        Form 26AS wherever applicable. Please verify and update if required.
      </div>

      {open && (
        <div className="divide-y divide-[#e5e7eb] text-[13px] text-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <span>a. Interest from Savings Bank Account</span>
            <RupeeField
              value={inc.savingsBankInterest}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: { ...prev.income, savingsBankInterest: val },
                }))
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <span>b. Interest from Deposit (Bank / Post Office / Co-operative Society)</span>
            <RupeeField
              value={inc.fdDepositInterest}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: { ...prev.income, fdDepositInterest: val },
                }))
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <span>c. Interest from Income-Tax Refund u/s 244A</span>
            <RupeeField
              value={inc.incomeTaxRefundInterest}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: { ...prev.income, incomeTaxRefundInterest: val },
                }))
              }
            />
          </div>

          <div className="py-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>d. Family Pension Received (Gross)</span>
              <RupeeField
                value={inc.familyPensionGross}
                onChangeValue={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    income: { ...prev.income, familyPensionGross: val },
                  }))
                }
              />
            </div>
            {inc.familyPensionGross > 0 && (
              <div className="flex items-center justify-between rounded bg-[#f8fafc] px-3 py-2 text-xs text-[#374151]">
                <span>
                  Less: Deduction u/s 57(iia) (1/3rd of Family Pension, max{' '}
                  {isOldRegime ? '₹15,000' : '₹25,000'})
                </span>
                <span className="font-semibold text-emerald-700">
                  -{formatIndianRupee(summary.familyPensionDeduction57iia)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <span className="max-w-xl">
              e. Interest accrued on contributions to Provident Fund to the extent taxable u/s
              10(11) / 10(12)
            </span>
            <RupeeField
              value={inc.pfTaxableInterest10_11}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: { ...prev.income, pfTaxableInterest10_11: val },
                }))
              }
            />
          </div>

          {/* Quarterly Dividend Breakup (Official e-Filing 2.0 requirement for Sec 234C) */}
          <div className="py-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setDividendOpen((p) => !p)}
                className="inline-flex items-center gap-1.5 text-left font-medium text-[#1e40af] hover:underline"
              >
                {dividendOpen ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
                <span>f. Dividend Income (Click for Mandatory Quarterly Breakup)</span>
              </button>
              <RupeeField value={divTotal} readOnly ariaLabel="Total Dividend Income" />
            </div>

            {dividendOpen && (
              <div className="grid grid-cols-1 gap-3 rounded-[4px] bg-[#ebf3fe] p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    { key: 'q1UptoJun15', label: 'i. Up to 15-Jun' },
                    { key: 'q2Jun16ToSep15', label: 'ii. 16-Jun to 15-Sep' },
                    { key: 'q3Sep16ToDec15', label: 'iii. 16-Sep to 15-Dec' },
                    { key: 'q4Dec16ToMar15', label: 'iv. 16-Dec to 15-Mar' },
                    { key: 'q5Mar16ToMar31', label: 'v. 16-Mar to 31-Mar' },
                  ] as const
                ).map((q) => (
                  <div key={q.key}>
                    <label className="mb-1 block font-medium text-[#111827]">{q.label}</label>
                    <RupeeField
                      value={inc.dividendQuarterly[q.key]}
                      onChangeValue={(val) =>
                        onChange((prev) => ({
                          ...prev,
                          income: {
                            ...prev.income,
                            dividendQuarterly: {
                              ...prev.income.dividendQuarterly,
                              [q.key]: val,
                            },
                          },
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <span>g. Any Other Taxable Income (Tuition / Freelance / Honorarium)</span>
            <RupeeField
              value={inc.otherIncome}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: { ...prev.income, otherIncome: val },
                }))
              }
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-between rounded-[4px] bg-[#ebf3fe] px-5 py-4 text-[13.5px] font-medium text-[#111827]">
        <span>B3. Income chargeable under the Head &lsquo;Other Sources&rsquo;</span>
        <span className="font-semibold">{formatIndianRupee(summary.otherSourcesIncome)}</span>
      </div>
    </div>
  );
}

/**
 * Exempt Income Card (For Reporting Purpose Only — e.g. Agricultural Income, Sec 10(10D))
 */
export function ItrExemptIncomeCard({ state, onChange }: ScheduleProps) {
  const [open, setOpen] = useState(false);
  const inc = state.income;
  const summary = computeItr1Summary(state);
  const form = state.selectedForm || 'ITR - 1';

  return (
    <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 space-y-3">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex w-full items-center justify-between text-left"
      >
        <div className="flex items-center gap-2.5">
          {open ? (
            <ChevronDown className="h-4 w-4 text-[#374151]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[#374151]" />
          )}
          <div>
            <h2 className="text-[16px] font-bold text-[#111827]">
              Exempt Income (For Reporting Purpose Only)
            </h2>
            <p className="text-xs text-[#6b7280]">
              Agricultural income, Sec 10(10D) maturity proceeds, PPF interest, etc.
            </p>
          </div>
        </div>
        <span className="text-sm font-semibold text-[#1e3a8a]">
          {formatIndianRupee(summary.exemptIncomeTotal)}
        </span>
      </button>

      {open && (
        <div className="divide-y divide-[#e5e7eb] border-t border-[#e5e7eb] pt-3 text-xs text-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <div className="font-medium">
                1. Net Agricultural Income{' '}
                {(form === 'ITR - 1' || form === 'ITR - 4') && '(Up to ₹5,000 allowed)'}
              </div>
              {(form === 'ITR - 1' || form === 'ITR - 4') && inc.agriculturalIncomeExempt > 5000 && (
                <div className="mt-0.5 text-[11px] font-semibold text-red-600">
                  Exceeds ₹5,000 limit for {form}; please switch to ITR - 2 or ITR - 3.
                </div>
              )}
            </div>
            <RupeeField
              value={inc.agriculturalIncomeExempt}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: { ...prev.income, agriculturalIncomeExempt: val },
                }))
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>2. Sec 10(10D) / PPF / Any Other Exempt Income</span>
            <RupeeField
              value={inc.otherExemptIncome10_10D}
              onChangeValue={(val) =>
                onChange((prev) => ({
                  ...prev,
                  income: { ...prev.income, otherExemptIncome10_10D: val },
                }))
              }
            />
          </div>

          <div className="flex items-center justify-between py-3 text-[#4b5563]">
            <span className="inline-flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-[#1e40af]" />
              <span>Exempt LTCG u/s 112A (Auto-populated up to ₹1,25,000)</span>
            </span>
            <span className="font-semibold">
              {formatIndianRupee(Math.min(125000, summary.ltcg112ANet))}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
