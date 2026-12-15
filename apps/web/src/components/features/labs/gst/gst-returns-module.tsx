'use client';

import { useState } from 'react';
import { CheckCircle2, ChevronUp, HelpCircle, Lock, RefreshCw, Trash2 } from 'lucide-react';
import { INDIA_STATES_AND_DISTRICTS, getGstCodeForState } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';
import {
  computeGstr1Totals,
  computeGstr2bEligibleItc,
  computeGstr3bSetOff,
  computeInvoiceTaxSplit,
  formatGstRupee,
  sumTaxHeads,
  type GstFullPortalState,
  type GstTaxHeads,
  type Gstr1B2bInvoice,
  type Gstr1B2cSummaryRow,
} from './gst-portal-types';
import type { GstPortalModuleTarget } from './gst-dashboard-ledgers';
import { validateGstin } from './gst-validation';

let gstRowCounter = 300;
function nextRowId(prefix: string): string {
  gstRowCounter += 1;
  return `${prefix}-${gstRowCounter}`;
}

function generateDemoArn(): string {
  return `AA320326${String(Math.floor(1000000 + Math.random() * 9000000))}`;
}

function parseNum(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

function RedDot() {
  return (
    <span
      aria-hidden="true"
      className="ml-1 inline-block h-[6px] w-[6px] -translate-y-[2px] rounded-full bg-[#e50000]"
    />
  );
}

// =============================================================================
// 1. REAL GST.GOV.IN FILE RETURNS DASHBOARD (`returns-dashboard`)
//    Matches return.gst.gov.in/returns/auth/dashboard + Sec. 39(10) Sequential Lock
// =============================================================================
const QUARTER_MONTHS: Record<string, string[]> = {
  'Quarter 1 (Apr - Jun)': ['April', 'May', 'June'],
  'Quarter 2 (Jul - Sep)': ['July', 'August', 'September'],
  'Quarter 3 (Oct - Dec)': ['October', 'November', 'December'],
  'Quarter 4 (Jan - Mar)': ['January', 'February', 'March'],
};

function inferQuarterFromPeriod(periodLabel: string): string {
  const m = periodLabel.trim().split(/\s+/)[0] || '';
  for (const [q, months] of Object.entries(QUARTER_MONTHS)) {
    if (months.some((mo) => mo.toLowerCase() === m.toLowerCase())) return q;
  }
  return 'Quarter 3 (Oct - Dec)';
}

function monthToPeriodLabel(month: string, fy: string): string {
  const [startYearStr] = fy.split('-');
  const startYear = Number.parseInt(startYearStr || '2026', 10);
  const nextYear = startYear + 1;
  const isJanMar = ['January', 'February', 'March'].includes(month);
  return `${month} ${isJanMar ? nextYear : startYear}`;
}

export function GstReturnsDashboardView({
  portal,
  onChangePortal,
  onNavigate,
}: {
  portal: GstFullPortalState;
  onChangePortal: (updater: (prev: GstFullPortalState) => GstFullPortalState) => void;
  onNavigate: (target: GstPortalModuleTarget) => void;
}) {
  const { toast } = useToast();
  const ret = portal.activeReturnPeriod;
  const g1 = computeGstr1Totals(ret);
  const g2b = computeGstr2bEligibleItc(ret);

  const [selectedFy, setSelectedFy] = useState(ret.financialYear);
  const [selectedQuarter, setSelectedQuarter] = useState(() =>
    inferQuarterFromPeriod(ret.periodLabel)
  );
  const [selectedMonth, setSelectedMonth] = useState(
    () => ret.periodLabel.trim().split(/\s+/)[0] || 'November'
  );
  const [hasSearched, setHasSearched] = useState(true);

  const monthsForQuarter = QUARTER_MONTHS[selectedQuarter] || QUARTER_MONTHS['Quarter 3 (Oct - Dec)'];
  const gstr1Filed = ret.gstr1Status === 'Filed';

  const handleQuarterChange = (nextQ: string) => {
    setSelectedQuarter(nextQ);
    const months = QUARTER_MONTHS[nextQ] || ['October'];
    setSelectedMonth(months[months.length - 1]);
  };

  const handleSearch = () => {
    const nextLabel = monthToPeriodLabel(selectedMonth, selectedFy);
    onChangePortal((prev) => ({
      ...prev,
      activeReturnPeriod: {
        ...prev.activeReturnPeriod,
        financialYear: selectedFy,
        periodLabel: nextLabel,
      },
    }));
    setHasSearched(true);
    toast({
      title: `Returns Loaded for ${nextLabel}`,
      description: `FY ${selectedFy} · ${selectedQuarter}`,
    });
  };

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      {/* Official return.gst.gov.in/returns/auth/dashboard File Returns Card */}
      <div className="rounded-[2px] border border-[#e0e0e0] bg-white px-6 py-5 shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
        <h1 className="text-[19px] font-normal text-[#444444]">File Returns</h1>

        {/* Exact thin beige strip + right-aligned mandatory note from Photo 1 */}
        <div className="mt-2.5 flex h-[28px] items-center justify-end bg-[#f4f1dc] px-3 text-[11px] text-[#7a7452]">
          <span>Nil return &amp; sequential filing enabled</span>
        </div>
        <div className="mt-1.5 text-right text-[11.5px] text-[#555555]">
          <span className="mr-1 inline-block h-[6px] w-[6px] rounded-full bg-[#e50000]" />
          Indicates Mandatory Fields
        </div>

        <div className="mt-4 grid grid-cols-1 items-end gap-5 pb-3 text-[12.5px] sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label htmlFor="gst-ret-fy" className="mb-1.5 block font-medium text-[#333333]">
              Financial Year
              <RedDot />
            </label>
            <select
              id="gst-ret-fy"
              value={selectedFy}
              onChange={(e) => setSelectedFy(e.target.value)}
              className="h-[36px] w-full rounded-[2px] border border-[#cccccc] bg-white px-3 text-[13px] text-[#333333] focus:border-[#66afe9] focus:outline-none"
            >
              <option value="2026-27">2026-27</option>
              <option value="2025-26">2025-26</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="gst-ret-qtr" className="mb-1.5 block font-medium text-[#333333]">
              Quarter
              <RedDot />
            </label>
            <select
              id="gst-ret-qtr"
              value={selectedQuarter}
              onChange={(e) => handleQuarterChange(e.target.value)}
              className="h-[36px] w-full rounded-[2px] border border-[#cccccc] bg-white px-3 text-[13px] text-[#333333] focus:border-[#66afe9] focus:outline-none"
            >
              {Object.keys(QUARTER_MONTHS).map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="gst-ret-period" className="mb-1.5 block font-medium text-[#333333]">
              Period
              <RedDot />
            </label>
            <select
              id="gst-ret-period"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-[36px] w-full rounded-[2px] border border-[#cccccc] bg-white px-3 text-[13px] text-[#333333] focus:border-[#66afe9] focus:outline-none"
            >
              {monthsForQuarter.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={handleSearch}
              className="h-[36px] w-full rounded-[2px] bg-[#144a86] px-4 text-[12.5px] font-semibold uppercase tracking-wide text-white hover:bg-[#0e3663]"
            >
              SEARCH
            </button>
          </div>
        </div>
      </div>

      {/* Exact gst.gov.in 3-Column Elevated Return Cards */}
      {hasSearched && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* GSTR-1 Card */}
          <div className="flex flex-col justify-between overflow-hidden rounded-[4px] border border-[#d6dde6] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
            <div className="flex min-h-[76px] flex-col items-center justify-center bg-[#174587] px-4 py-3 text-center text-white">
              <div className="text-[12px] leading-snug text-white/95">
                Details of outward supplies of goods or services
              </div>
              <div className="mt-1 text-[17px] font-bold tracking-wide">GSTR-1</div>
            </div>
            <div className="space-y-2.5 p-4 text-[12.5px]">
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Return Period</span>
                <span className="font-semibold text-[#222222]">{ret.periodLabel}</span>
              </div>
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Due Date</span>
                <span className="font-semibold text-[#222222]">11/12/2026</span>
              </div>
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Status</span>
                <span
                  className={`font-semibold ${
                    gstr1Filed ? 'text-[#1b7a3d]' : 'text-[#b45309]'
                  }`}
                >
                  {gstr1Filed ? 'Filed' : 'Ready to File'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#555555]">Outward Taxable</span>
                <span className="font-semibold text-[#174587]">{formatGstRupee(g1.totalTaxable)}</span>
              </div>
              {ret.gstr1Arn && (
                <div className="rounded-[2px] border border-[#c3e6cb] bg-[#dff0d8] px-2.5 py-1.5 text-center font-mono text-[11px] text-[#2f6f31]">
                  ARN: {ret.gstr1Arn}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[#eaeaea] bg-[#f8fafc] p-3">
              <button
                type="button"
                onClick={() => onNavigate('gstr-1')}
                className="h-[34px] rounded-[2px] bg-[#174587] px-2 text-[11.5px] font-semibold uppercase text-white hover:bg-[#103468]"
              >
                {gstr1Filed ? 'VIEW' : 'PREPARE ONLINE'}
              </button>
              <button
                type="button"
                onClick={() =>
                  toast({
                    title: 'Offline Utility (Demo)',
                    description: 'Use PREPARE ONLINE to practice GSTR-1 tables directly in the portal.',
                  })
                }
                className="h-[34px] rounded-[2px] border border-[#174587] bg-white px-2 text-[11.5px] font-semibold uppercase text-[#174587] hover:bg-[#eef4fb]"
              >
                PREPARE OFFLINE
              </button>
            </div>
          </div>

          {/* GSTR-2B Card */}
          <div className="flex flex-col justify-between overflow-hidden rounded-[4px] border border-[#d6dde6] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
            <div className="flex min-h-[76px] flex-col items-center justify-center bg-[#174587] px-4 py-3 text-center text-white">
              <div className="text-[12px] leading-snug text-white/95">
                Auto-drafted ITC Statement
              </div>
              <div className="mt-1 text-[17px] font-bold tracking-wide">GSTR-2B</div>
            </div>
            <div className="space-y-2.5 p-4 text-[12.5px]">
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Return Period</span>
                <span className="font-semibold text-[#222222]">{ret.periodLabel}</span>
              </div>
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Status</span>
                <span className="font-semibold text-[#1b7a3d]">Generated</span>
              </div>
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Supplier Invoices</span>
                <span className="font-semibold text-[#222222]">{ret.gstr2bInvoices.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#555555]">Total Eligible ITC</span>
                <span className="font-semibold text-[#174587]">
                  {formatGstRupee(sumTaxHeads(g2b))}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[#eaeaea] bg-[#f8fafc] p-3">
              <button
                type="button"
                onClick={() => onNavigate('gstr-2b')}
                className="h-[34px] rounded-[2px] bg-[#174587] px-2 text-[11.5px] font-semibold uppercase text-white hover:bg-[#103468]"
              >
                VIEW
              </button>
              <button
                type="button"
                onClick={() => onNavigate('gstr-2b')}
                className="h-[34px] rounded-[2px] border border-[#174587] bg-white px-2 text-[11.5px] font-semibold uppercase text-[#174587] hover:bg-[#eef4fb]"
              >
                DOWNLOAD
              </button>
            </div>
          </div>

          {/* GSTR-3B Card (Sequential Filing Lock: Enabled only after GSTR-1 is Filed) */}
          <div
            className={`flex flex-col justify-between overflow-hidden rounded-[4px] border bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)] ${
              gstr1Filed ? 'border-[#d6dde6]' : 'border-[#e2c693]'
            }`}
          >
            <div
              className={`flex min-h-[76px] flex-col items-center justify-center px-4 py-3 text-center text-white ${
                gstr1Filed ? 'bg-[#174587]' : 'bg-[#4f6482]'
              }`}
            >
              <div className="text-[12px] leading-snug text-white/95">Monthly Return</div>
              <div className="mt-1 flex items-center justify-center gap-1.5 text-[17px] font-bold tracking-wide">
                {!gstr1Filed && <Lock className="h-4 w-4 text-amber-300" />}
                <span>GSTR-3B</span>
              </div>
            </div>
            <div className="space-y-2.5 p-4 text-[12.5px]">
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Return Period</span>
                <span className="font-semibold text-[#222222]">{ret.periodLabel}</span>
              </div>
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Due Date</span>
                <span className="font-semibold text-[#222222]">20/12/2026</span>
              </div>
              <div className="flex justify-between border-b border-[#efefef] pb-2">
                <span className="text-[#555555]">Status</span>
                <span
                  className={`font-semibold ${
                    ret.gstr3bStatus === 'Filed'
                      ? 'text-[#1b7a3d]'
                      : gstr1Filed
                        ? 'text-[#b45309]'
                        : 'text-[#8a5300]'
                  }`}
                >
                  {ret.gstr3bStatus === 'Filed'
                    ? 'Filed'
                    : gstr1Filed
                      ? 'Ready to File'
                      : 'Locked (File GSTR-1 First)'}
                </span>
              </div>
              {gstr1Filed ? (
                <div className="flex justify-between">
                  <span className="text-[#555555]">Auto-populated Tax</span>
                  <span className="font-semibold text-[#991b1b]">
                    {formatGstRupee(sumTaxHeads(g1.outwardTax))}
                  </span>
                </div>
              ) : (
                <div className="rounded-[2px] border border-[#f0d399] bg-[#fff8e6] px-2.5 py-2 text-[11.5px] leading-snug text-[#7c4a03]">
                  Please file <strong>GSTR-1</strong> for {ret.periodLabel} first. GSTR-3B outward
                  liability auto-populates and unlocks immediately after GSTR-1 is filed.
                </div>
              )}
              {ret.gstr3bArn && (
                <div className="rounded-[2px] border border-[#c3e6cb] bg-[#dff0d8] px-2.5 py-1.5 text-center font-mono text-[11px] text-[#2f6f31]">
                  ARN: {ret.gstr3bArn}
                </div>
              )}
            </div>
            <div className="border-t border-[#eaeaea] bg-[#f8fafc] p-3">
              {gstr1Filed ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('gstr-3b')}
                    className="h-[34px] rounded-[2px] bg-[#174587] px-2 text-[11.5px] font-semibold uppercase text-white hover:bg-[#103468]"
                  >
                    {ret.gstr3bStatus === 'Filed' ? 'VIEW' : 'PREPARE ONLINE'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toast({
                        title: 'Offline Utility (Demo)',
                        description: 'Use PREPARE ONLINE to complete GSTR-3B set-off & filing.',
                      })
                    }
                    className="h-[34px] rounded-[2px] border border-[#174587] bg-white px-2 text-[11.5px] font-semibold uppercase text-[#174587] hover:bg-[#eef4fb]"
                  >
                    PREPARE OFFLINE
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  title="File GSTR-1 for this period first to unlock GSTR-3B"
                  className="inline-flex h-[34px] w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-[2px] bg-[#94a3b8] text-[11.5px] font-semibold uppercase text-white"
                >
                  <Lock className="h-3.5 w-3.5" />
                  FILE GSTR-1 FIRST
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// 2. REAL GST.GOV.IN GSTR-1 TILE GRID & RECORD TABLES (`gstr-1`)
// =============================================================================
export function GstGstr1EditorView({
  portal,
  onChangePortal,
  onBackToReturns,
}: {
  portal: GstFullPortalState;
  onChangePortal: (updater: (prev: GstFullPortalState) => GstFullPortalState) => void;
  onBackToReturns: () => void;
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState<'b2b' | 'b2c' | 'hsn' | 'docs' | 'other' | null>(null);
  const [otherTileTitle, setOtherTileTitle] = useState('');
  const [recordsOpen, setRecordsOpen] = useState(true);
  const [nilGstr1, setNilGstr1] = useState(false);
  const [filingStep, setFilingStep] = useState<'edit' | 'evc'>('edit');
  const [evcOtp, setEvcOtp] = useState('');

  const [b2bDraft, setB2bDraft] = useState({
    receiverGstin: '',
    receiverName: '',
    invoiceNo: '',
    invoiceDate: '25/03/2026',
    placeOfSupplyState: 'Kerala',
    taxRate: 18 as 5 | 12 | 18 | 28,
    taxableValue: 0,
  });

  const [b2cDraft, setB2cDraft] = useState({
    placeOfSupplyState: 'Kerala',
    taxRate: 12 as 5 | 12 | 18 | 28,
    taxableValue: 0,
  });

  const ret = portal.activeReturnPeriod;
  const totals = computeGstr1Totals(ret);
  const isFiled = ret.gstr1Status === 'Filed';

  const handleAddB2b = () => {
    const receiverGstinError = validateGstin(b2bDraft.receiverGstin);
    if (receiverGstinError) {
      toast({
        title: 'Invalid Receiver GSTIN',
        description: `${receiverGstinError} Tip: use a GSTIN from Search Taxpayer.`,
        variant: 'destructive',
      });
      return;
    }
    if (!b2bDraft.invoiceNo.trim() || b2bDraft.taxableValue <= 0) {
      toast({
        title: 'Incomplete Invoice',
        description: 'Enter Receiver GSTIN, Invoice Number, and Taxable Value > 0.',
        variant: 'destructive',
      });
      return;
    }
    const posCode = getGstCodeForState(b2bDraft.placeOfSupplyState);
    const split = computeInvoiceTaxSplit(
      b2bDraft.taxableValue,
      b2bDraft.taxRate,
      portal.profile.stateCode,
      posCode,
    );
    const entry: Gstr1B2bInvoice = {
      id: nextRowId('b2b'),
      receiverGstin: b2bDraft.receiverGstin.toUpperCase(),
      receiverName: b2bDraft.receiverName || 'REGISTERED BUYER (DEMO)',
      invoiceNo: b2bDraft.invoiceNo,
      invoiceDate: b2bDraft.invoiceDate,
      placeOfSupplyState: b2bDraft.placeOfSupplyState,
      placeOfSupplyCode: posCode,
      taxRate: b2bDraft.taxRate,
      taxableValue: b2bDraft.taxableValue,
      igst: split.igst,
      cgst: split.cgst,
      sgst: split.sgst,
      cess: 0,
    };
    onChangePortal((prev) => ({
      ...prev,
      activeReturnPeriod: {
        ...prev.activeReturnPeriod,
        gstr1B2b: [...prev.activeReturnPeriod.gstr1B2b, entry],
      },
    }));
    setB2bDraft((prev) => ({
      ...prev,
      receiverGstin: '',
      receiverName: '',
      invoiceNo: '',
      taxableValue: 0,
    }));
    toast({
      title: 'B2B Invoice Added to Table 4A',
      description: `${entry.invoiceNo} saved successfully.`,
    });
  };

  const handleAddB2c = () => {
    if (b2cDraft.taxableValue <= 0) return;
    const posCode = getGstCodeForState(b2cDraft.placeOfSupplyState);
    const split = computeInvoiceTaxSplit(
      b2cDraft.taxableValue,
      b2cDraft.taxRate,
      portal.profile.stateCode,
      posCode,
    );
    const row: Gstr1B2cSummaryRow = {
      id: nextRowId('b2c'),
      placeOfSupplyState: b2cDraft.placeOfSupplyState,
      placeOfSupplyCode: posCode,
      taxRate: b2cDraft.taxRate,
      taxableValue: b2cDraft.taxableValue,
      igst: split.igst,
      cgst: split.cgst,
      sgst: split.sgst,
    };
    onChangePortal((prev) => ({
      ...prev,
      activeReturnPeriod: {
        ...prev.activeReturnPeriod,
        gstr1B2c: [...prev.activeReturnPeriod.gstr1B2c, row],
      },
    }));
    setB2cDraft((prev) => ({ ...prev, taxableValue: 0 }));
  };

  const handleFileGstr1WithEvc = () => {
    if (!/^\d{6}$/.test(evcOtp.trim())) {
      toast({
        title: 'Invalid Demo EVC OTP',
        description: 'Enter any 6-digit OTP (e.g., 123456) to file GSTR-1.',
        variant: 'destructive',
      });
      return;
    }
    const arn = generateDemoArn();
    const today = new Date().toLocaleDateString('en-GB');
    onChangePortal((prev) => ({
      ...prev,
      activeReturnPeriod: {
        ...prev.activeReturnPeriod,
        gstr1Status: 'Filed',
        gstr1Arn: arn,
        gstr1FiledDate: today,
      },
      filedReturnHistory: [
        {
          period: prev.activeReturnPeriod.periodLabel,
          returnType: 'GSTR-1',
          arn,
          filedDate: today,
          status: 'Filed',
        },
        ...prev.filedReturnHistory,
      ],
    }));
    setEvcOtp('');
    setFilingStep('edit');
    toast({
      title: 'GSTR-1 Filed Successfully (Demo)',
      description: `ARN ${arn} generated.`,
    });
  };

  const periodMonth = ret.periodLabel.trim().split(/\s+/)[0] || ret.periodLabel;
  const gstr1Tiles: Array<{
    id: string;
    title: string;
    count: number;
    target: 'b2b' | 'b2c' | 'hsn' | 'docs' | 'other';
  }> = [
    {
      id: '4a',
      title: '4A, 4B, 6B, 6C - B2B, SEZ, DE Invoices',
      count: nilGstr1 ? 0 : ret.gstr1B2b.length,
      target: 'b2b',
    },
    { id: '5', title: '5 - B2C (Large) Invoices', count: 0, target: 'other' },
    { id: '6a', title: '6A - Exports Invoices', count: 0, target: 'other' },
    {
      id: '7',
      title: '7 - B2C (Others)',
      count: nilGstr1 ? 0 : ret.gstr1B2c.length,
      target: 'b2c',
    },
    { id: '8a', title: '8A, 8B, 8C, 8D - Nil Rated Supplies', count: 0, target: 'other' },
    { id: '9b-reg', title: '9B - Credit / Debit Notes (Registered)', count: 0, target: 'other' },
    { id: '9b-unreg', title: '9B - Credit / Debit Notes (Unregistered)', count: 0, target: 'other' },
    {
      id: '11a',
      title: '11A(1), 11A(2) - Tax Liability (Advances Received)',
      count: 0,
      target: 'other',
    },
    { id: '11b', title: '11B(1), 11B(2) - Adjustment of Advances', count: 0, target: 'other' },
    {
      id: '12',
      title: '12 - HSN-wise summary of outward supplies',
      count: nilGstr1 ? 0 : ret.gstr1Hsn.length,
      target: 'hsn',
    },
    {
      id: '13',
      title: '13 - Documents Issued',
      count: nilGstr1 ? 0 : Math.max(1, ret.gstr1DocsIssued.totalNumber - ret.gstr1DocsIssued.cancelled),
      target: 'docs',
    },
    { id: '14', title: '14 - Supplies made through ECO', count: 0, target: 'other' },
    { id: '15', title: '15 - Supplies U/s 9(5)', count: 0, target: 'other' },
  ];

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      {/* Official return.gst.gov.in/returns/auth/gstr1 Teal Header Banner */}
      <div className="border border-[#dcdcdc] bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#00B39E] px-4 py-2.5 text-white">
          <div className="text-[15px] font-semibold">
            GSTR-1 - Details of outward supplies of goods or services
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() =>
                toast({
                  title: 'e-Invoice Advisory',
                  description:
                    'e-Invoices generated on IRP are auto-populated into Table 4A (B2B) in real GSTN.',
                })
              }
              className="rounded-[2px] bg-[#143a73] px-2.5 py-1 font-semibold uppercase tracking-wide text-white hover:bg-[#0e2a54]"
            >
              E-INVOICE ADVISORY
            </button>
            <button
              type="button"
              onClick={() =>
                toast({
                  title: 'GSTR-1 Filing Help',
                  description:
                    'Review B2B (4A), B2C (7), HSN (12) and Documents Issued (13), then click PROCEED TO FILE & enter any 6-digit demo EVC OTP.',
                })
              }
              className="inline-flex items-center gap-1 rounded-[2px] bg-[#143a73] px-2.5 py-1 font-semibold uppercase tracking-wide text-white hover:bg-[#0e2a54]"
            >
              <span>HELP</span>
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                toast({
                  title: 'GSTR-1 Summary Refreshed',
                  description: `Updated record counts for ${ret.periodLabel}.`,
                })
              }
              title="Refresh GSTR-1 Summary"
              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#143a73] text-white hover:bg-[#0e2a54]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Official 2-Row Metadata Strip */}
        <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 border-b border-[#e5e5e5] bg-[#f7f9fb] px-4 py-3 text-[12px] text-[#333333] sm:grid-cols-2 lg:grid-cols-4">
          <div>
            GSTIN - <strong className="font-mono text-[#111111]">{portal.profile.gstin}</strong>
          </div>
          <div>
            Legal Name - <strong className="text-[#111111]">{portal.profile.legalName}</strong>
          </div>
          <div>
            Trade Name -{' '}
            <strong className="text-[#111111]">
              {portal.profile.tradeName || portal.profile.legalName}
            </strong>
          </div>
          <div className="text-left text-[11.5px] text-[#555555] lg:text-right">
            <span className="mr-1 inline-block h-[6px] w-[6px] rounded-full bg-[#e50000]" />
            Indicates Mandatory Fields
          </div>
          <div>
            FY - <strong className="text-[#111111]">{ret.financialYear}</strong>
          </div>
          <div>
            Tax Period - <strong className="text-[#111111]">{periodMonth}</strong>
          </div>
          <div>
            Status -{' '}
            <strong className={isFiled ? 'text-[#1b7a3d]' : 'text-[#144a86]'}>
              {isFiled ? 'Filed' : 'Ready to File'}
            </strong>
            {ret.gstr1Arn && <span className="ml-1.5 font-mono text-[11px]">({ret.gstr1Arn})</span>}
          </div>
          <div className="lg:text-right">
            Due Date - <strong className="text-[#111111]">11/12/2026</strong>
          </div>
        </div>
      </div>

      {/* File Nil GSTR-1 Checkbox Bar */}
      <div className="flex items-center gap-2 border border-[#e0e0e0] bg-[#f4f5f7] px-4 py-2 text-[12.5px] text-[#444444]">
        <input
          id="gst-nil-gstr1"
          type="checkbox"
          checked={nilGstr1}
          disabled={isFiled}
          onChange={(e) => setNilGstr1(e.target.checked)}
          className="h-4 w-4 accent-[#144a86]"
        />
        <label htmlFor="gst-nil-gstr1" className="cursor-pointer select-none">
          File Nil GSTR-1
        </label>
      </div>

      {/* Collapsible Dark-Blue ADD RECORD DETAILS Bar + 13 Official Tiles */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setRecordsOpen((prev) => !prev)}
          className="flex w-full items-center justify-between bg-[#144a86] px-4 py-2.5 text-[13px] font-semibold uppercase tracking-wide text-white"
        >
          <span>ADD RECORD DETAILS</span>
          <ChevronUp
            className={`h-4 w-4 transition-transform ${recordsOpen ? '' : 'rotate-180'}`}
          />
        </button>

        {recordsOpen && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {gstr1Tiles.map((tile) => {
              const active =
                (tile.target !== 'other' && tab === tile.target) ||
                (tile.target === 'other' && tab === 'other' && otherTileTitle === tile.title);
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => {
                    setTab(tile.target);
                    if (tile.target === 'other') setOtherTileTitle(tile.title);
                  }}
                  className={`overflow-hidden rounded-[4px] border bg-white text-center shadow-[0_2px_6px_rgba(0,0,0,0.08)] transition ${
                    active
                      ? 'border-[#00B39E] ring-2 ring-[#00B39E]/45'
                      : 'border-[#d6dde6] hover:border-[#174587] hover:shadow-[0_4px_10px_rgba(0,0,0,0.12)]'
                  }`}
                >
                  <div className="flex min-h-[54px] items-center justify-center bg-[#174587] px-3 py-2.5 text-[12.5px] font-semibold leading-snug text-white">
                    {tile.title}
                  </div>
                  <div className="flex items-center justify-center gap-2 py-5">
                    <CheckCircle2 className="h-5 w-5 text-[#5cb85c]" />
                    <span className="text-[18px] font-bold text-[#222222]">{tile.count}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Official Collapsed AMEND RECORD DETAILS Strip */}
        <div className="flex w-full items-center justify-between bg-[#174587] px-4 py-2.5 text-[13px] font-semibold uppercase tracking-wide text-white/95">
          <span>AMEND RECORD DETAILS</span>
          <ChevronUp className="h-4 w-4 rotate-180 opacity-80" />
        </div>
      </div>

      {/* Totals Strip */}
      <div className="grid grid-cols-2 gap-2 border border-[#d6d6d6] bg-[#edf4fc] px-4 py-2.5 text-[12px] sm:grid-cols-4">
        <div>
          Total Taxable: <strong>{formatGstRupee(nilGstr1 ? 0 : totals.totalTaxable)}</strong>
        </div>
        <div>
          IGST: <strong>{formatGstRupee(nilGstr1 ? 0 : totals.outwardTax.igst)}</strong>
        </div>
        <div>
          CGST: <strong>{formatGstRupee(nilGstr1 ? 0 : totals.outwardTax.cgst)}</strong>
        </div>
        <div>
          SGST: <strong>{formatGstRupee(nilGstr1 ? 0 : totals.outwardTax.sgst)}</strong>
        </div>
      </div>

      {/* Active Table Content (Expands cleanly when a tile is clicked, keeping initial view exact match to Photo 4) */}
      {tab !== null && (
      <div className="space-y-4 border border-[#d6d6d6] bg-white p-4">
        <div className="flex items-center justify-between border-b border-[#eaeaea] pb-2">
          <span className="text-[13px] font-semibold text-[#174587]">
            {tab === 'b2b'
              ? '4A, 4B, 6B, 6C - B2B, SEZ, DE Invoices'
              : tab === 'b2c'
                ? '7 - B2C (Others)'
                : tab === 'hsn'
                  ? '12 - HSN-wise summary of outward supplies'
                  : tab === 'docs'
                    ? '13 - Documents Issued'
                    : otherTileTitle}
          </span>
          <button
            type="button"
            onClick={() => setTab(null)}
            className="text-[12px] font-medium text-[#1f6fb2] hover:underline"
          >
            Back to GSTR-1 Tiles
          </button>
        </div>
        {tab === 'other' && (
          <div className="rounded-[2px] border border-[#dce6f2] bg-[#f8fbff] p-4 text-[12.5px] text-[#333333]">
            <div className="font-semibold text-[#144a86]">{otherTileTitle}</div>
            <p className="mt-1 text-[#555555]">
              0 records present in this table for <strong>{ret.periodLabel}</strong>. No outward
              entries are required under this head for the current practice scenario. Select{' '}
              <strong>4A (B2B)</strong>, <strong>7 (B2C Others)</strong>,{' '}
              <strong>12 (HSN Summary)</strong>, or <strong>13 (Documents Issued)</strong> to view
              or edit records.
            </p>
          </div>
        )}
        {tab === 'b2b' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
                <thead>
                  <tr className="bg-[#F5F5F5]">
                    <th className="border border-[#d6d6d6] px-2.5 py-2 text-left">Receiver GSTIN</th>
                    <th className="border border-[#d6d6d6] px-2.5 py-2 text-left">Invoice No. &amp; Date</th>
                    <th className="border border-[#d6d6d6] px-2.5 py-2 text-left">POS</th>
                    <th className="border border-[#d6d6d6] px-2.5 py-2 text-right">Rate</th>
                    <th className="border border-[#d6d6d6] px-2.5 py-2 text-right">Taxable (₹)</th>
                    <th className="border border-[#d6d6d6] px-2.5 py-2 text-right">IGST (₹)</th>
                    <th className="border border-[#d6d6d6] px-2.5 py-2 text-right">CGST (₹)</th>
                    <th className="border border-[#d6d6d6] px-2.5 py-2 text-right">SGST (₹)</th>
                    {!isFiled && <th className="border border-[#d6d6d6] px-2 py-2">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {ret.gstr1B2b.map((inv) => (
                    <tr key={inv.id}>
                      <td className="border border-[#d6d6d6] px-2.5 py-1.5">
                        <div className="font-mono font-semibold text-[#1f5d9c]">{inv.receiverGstin}</div>
                        <div className="text-[11px] text-[#666666]">{inv.receiverName}</div>
                      </td>
                      <td className="border border-[#d6d6d6] px-2.5 py-1.5">
                        {inv.invoiceNo} ({inv.invoiceDate})
                      </td>
                      <td className="border border-[#d6d6d6] px-2.5 py-1.5">
                        {inv.placeOfSupplyCode}-{inv.placeOfSupplyState}
                      </td>
                      <td className="border border-[#d6d6d6] px-2.5 py-1.5 text-right">{inv.taxRate}%</td>
                      <td className="border border-[#d6d6d6] px-2.5 py-1.5 text-right font-semibold">
                        {formatGstRupee(inv.taxableValue)}
                      </td>
                      <td className="border border-[#d6d6d6] px-2.5 py-1.5 text-right">
                        {formatGstRupee(inv.igst)}
                      </td>
                      <td className="border border-[#d6d6d6] px-2.5 py-1.5 text-right">
                        {formatGstRupee(inv.cgst)}
                      </td>
                      <td className="border border-[#d6d6d6] px-2.5 py-1.5 text-right">
                        {formatGstRupee(inv.sgst)}
                      </td>
                      {!isFiled && (
                        <td className="border border-[#d6d6d6] px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              onChangePortal((prev) => ({
                                ...prev,
                                activeReturnPeriod: {
                                  ...prev.activeReturnPeriod,
                                  gstr1B2b: prev.activeReturnPeriod.gstr1B2b.filter(
                                    (r) => r.id !== inv.id,
                                  ),
                                },
                              }))
                            }
                            aria-label="Delete B2B Invoice"
                            className="inline-flex border border-[#cc0000] p-1 text-[#cc0000] hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!isFiled && (
              <div className="border border-[#d6d6d6] bg-[#f7f9fc] p-3.5 space-y-2.5 text-[12px]">
                <div className="font-semibold text-[#14315d]">ADD RECORD — Table 4A (B2B Invoice)</div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  <input
                    type="text"
                    maxLength={15}
                    value={b2bDraft.receiverGstin}
                    onChange={(e) =>
                      setB2bDraft((p) => ({ ...p, receiverGstin: e.target.value.toUpperCase() }))
                    }
                    placeholder="Receiver GSTIN"
                    className="h-[34px] rounded-[2px] border border-[#cccccc] bg-white px-2.5 font-mono"
                  />
                  <input
                    type="text"
                    value={b2bDraft.invoiceNo}
                    onChange={(e) => setB2bDraft((p) => ({ ...p, invoiceNo: e.target.value }))}
                    placeholder="Invoice No."
                    className="h-[34px] rounded-[2px] border border-[#cccccc] bg-white px-2.5"
                  />
                  <select
                    value={b2bDraft.placeOfSupplyState}
                    onChange={(e) =>
                      setB2bDraft((p) => ({ ...p, placeOfSupplyState: e.target.value }))
                    }
                    className="h-[34px] rounded-[2px] border border-[#cccccc] bg-white px-2"
                  >
                    {INDIA_STATES_AND_DISTRICTS.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.gstCode}-{s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={b2bDraft.taxRate}
                    onChange={(e) =>
                      setB2bDraft((p) => ({
                        ...p,
                        taxRate: Number(e.target.value) as 5 | 12 | 18 | 28,
                      }))
                    }
                    className="h-[34px] rounded-[2px] border border-[#cccccc] bg-white px-2"
                  >
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                    <option value={28}>28%</option>
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={b2bDraft.taxableValue || ''}
                    onChange={(e) =>
                      setB2bDraft((p) => ({ ...p, taxableValue: parseNum(e.target.value) }))
                    }
                    placeholder="Taxable Value"
                    className="h-[34px] rounded-[2px] border border-[#cccccc] bg-white px-2.5 text-right"
                  />
                  <button
                    type="button"
                    onClick={handleAddB2b}
                    className="h-[34px] rounded-[2px] bg-[#14315d] px-3 font-semibold uppercase text-white hover:bg-[#0e2447]"
                  >
                    SAVE
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'b2c' && (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
                <thead>
                  <tr className="bg-[#f2f4f8]">
                    <th className="border border-[#d6d6d6] px-3 py-2 text-left">POS</th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right">Rate</th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right">Taxable Value (₹)</th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right">IGST (₹)</th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right">CGST (₹)</th>
                    <th className="border border-[#d6d6d6] px-3 py-2 text-right">SGST (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {ret.gstr1B2c.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-[#d6d6d6] px-3 py-1.5">
                        {r.placeOfSupplyCode}-{r.placeOfSupplyState}
                      </td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">{r.taxRate}%</td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5 text-right font-semibold">
                        {formatGstRupee(r.taxableValue)}
                      </td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                        {formatGstRupee(r.igst)}
                      </td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                        {formatGstRupee(r.cgst)}
                      </td>
                      <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                        {formatGstRupee(r.sgst)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!isFiled && (
              <div className="flex flex-wrap items-center gap-2.5 border border-[#d6d6d6] bg-[#f7f9fc] p-3.5 text-[12px]">
                <select
                  value={b2cDraft.placeOfSupplyState}
                  onChange={(e) =>
                    setB2cDraft((p) => ({ ...p, placeOfSupplyState: e.target.value }))
                  }
                  className="h-[34px] rounded-[2px] border border-[#cccccc] bg-white px-2.5"
                >
                  {INDIA_STATES_AND_DISTRICTS.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.gstCode}-{s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={b2cDraft.taxRate}
                  onChange={(e) =>
                    setB2cDraft((p) => ({
                      ...p,
                      taxRate: Number(e.target.value) as 5 | 12 | 18 | 28,
                    }))
                  }
                  className="h-[34px] rounded-[2px] border border-[#cccccc] bg-white px-2.5"
                >
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                  <option value={28}>28%</option>
                </select>
                <input
                  type="text"
                  inputMode="numeric"
                  value={b2cDraft.taxableValue || ''}
                  onChange={(e) =>
                    setB2cDraft((p) => ({ ...p, taxableValue: parseNum(e.target.value) }))
                  }
                  placeholder="Taxable Value"
                  className="h-[34px] w-40 rounded-[2px] border border-[#cccccc] bg-white px-2.5 text-right"
                />
                <button
                  type="button"
                  onClick={handleAddB2c}
                  className="h-[34px] rounded-none border border-[#264373] bg-[#2C4E86] px-5 uppercase text-white hover:bg-[#204070]"
                >
                  SAVE
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'hsn' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
              <thead>
                <tr className="bg-[#f2f4f8]">
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">HSN</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Description</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">UQC</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Qty</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Taxable Value</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">IGST</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">CGST</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">SGST</th>
                </tr>
              </thead>
              <tbody>
                {ret.gstr1Hsn.map((h) => (
                  <tr key={h.id}>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 font-mono font-semibold">
                      {h.hsnCode}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">{h.description}</td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">{h.uqc}</td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {h.totalQuantity}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right font-semibold">
                      {formatGstRupee(h.taxableValue)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(h.igst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(h.cgst)}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                      {formatGstRupee(h.sgst)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'docs' && (
          <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
            <thead>
              <tr className="bg-[#f2f4f8]">
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Nature of Document</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Sr. No. From</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Sr. No. To</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-right">Total</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-right">Cancelled</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-right">Net Issued</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-[#d6d6d6] px-3 py-2">Invoices for outward supply</td>
                <td className="border border-[#d6d6d6] px-3 py-2 font-mono">
                  {ret.gstr1DocsIssued.fromSerial}
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2 font-mono">
                  {ret.gstr1DocsIssued.toSerial}
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                  {ret.gstr1DocsIssued.totalNumber}
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                  {ret.gstr1DocsIssued.cancelled}
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                  {ret.gstr1DocsIssued.totalNumber - ret.gstr1DocsIssued.cancelled}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
      )}

      {/* EVC Verification & Official GSTR-1 Bottom Action Bar */}
      <div className="space-y-3 border border-[#d6d6d6] bg-white p-4">
        {/* EVC Verification Strip */}
        {!isFiled && filingStep === 'evc' && (
          <div className="border border-[#d6e9c6] bg-[#f4fbf1] p-4 space-y-2.5 text-[12px]">
            <div className="font-semibold text-[#2b542c]">
              FILE WITH EVC — Authorized Signatory: {portal.profile.authorizedSignatory}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                maxLength={6}
                inputMode="numeric"
                value={evcOtp}
                onChange={(e) => setEvcOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit EVC OTP (123456)"
                className="h-[34px] w-56 rounded-[2px] border border-[#88b988] bg-white px-3 font-mono"
              />
              <button
                type="button"
                onClick={handleFileGstr1WithEvc}
                className="h-[34px] rounded-none border border-[#264373] bg-[#2C4E86] px-5 uppercase text-white hover:bg-[#204070]"
              >
                VALIDATE OTP &amp; FILE
              </button>
              <button
                type="button"
                onClick={() => setFilingStep('edit')}
                className="h-[34px] rounded-[2px] border border-[#999999] bg-white px-4 font-semibold uppercase text-[#333333]"
              >
                CANCEL
              </button>
            </div>
          </div>
        )}

        {/* Bottom Back | Proceed to File Bar */}
        <div className="flex items-center justify-between border-t border-[#e5e5e5] pt-3">
          <button
            type="button"
            onClick={onBackToReturns}
            className="h-[34px] rounded-[2px] border border-[#999999] bg-white px-5 text-[12px] font-semibold uppercase text-[#333333] hover:bg-[#f5f5f5]"
          >
            BACK
          </button>
          {!isFiled && filingStep === 'edit' && (
            <button
              type="button"
              onClick={() => setFilingStep('evc')}
              className="h-[34px] rounded-[2px] bg-[#14315d] px-5 text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
            >
              PROCEED TO FILE (EVC)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 3. REAL GST.GOV.IN GSTR-2B VIEWER (`gstr-2b`)
// =============================================================================
export function GstGstr2bViewerView({
  portal,
  onBackToReturns,
  onGoToGstr3b,
}: {
  portal: GstFullPortalState;
  onBackToReturns: () => void;
  onGoToGstr3b: () => void;
}) {
  const ret = portal.activeReturnPeriod;
  const eligible = computeGstr2bEligibleItc(ret);

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      <div className="bg-[#2c4e86] px-4 py-2.5 text-[14px] font-semibold text-white">
        GSTR-2B — Auto-drafted ITC Statement ({ret.periodLabel})
      </div>

      <div className="border border-[#d6d6d6] bg-white p-4 space-y-4">
        <div className="grid grid-cols-2 gap-2 border border-[#d6d6d6] bg-[#edf4fc] p-3 text-[12px] sm:grid-cols-4">
          <div>Total Eligible ITC: <strong>{formatGstRupee(sumTaxHeads(eligible))}</strong></div>
          <div>IGST: <strong>{formatGstRupee(eligible.igst)}</strong></div>
          <div>CGST: <strong>{formatGstRupee(eligible.cgst)}</strong></div>
          <div>SGST: <strong>{formatGstRupee(eligible.sgst)}</strong></div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
            <thead>
              <tr className="bg-[#f2f4f8]">
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Supplier GSTIN &amp; Name</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Invoice No. &amp; Date</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-right">Taxable Value (₹)</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-right">IGST (₹)</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-right">CGST (₹)</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-right">SGST (₹)</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-center">ITC Availability</th>
              </tr>
            </thead>
            <tbody>
              {ret.gstr2bInvoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="border border-[#d6d6d6] px-3 py-1.5">
                    <div className="font-mono font-semibold text-[#1f5d9c]">{inv.supplierGstin}</div>
                    <div className="text-[11px] text-[#666666]">{inv.supplierName}</div>
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5">
                    {inv.invoiceNo} ({inv.invoiceDate})
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                    {formatGstRupee(inv.taxableValue)}
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                    {formatGstRupee(inv.igst)}
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                    {formatGstRupee(inv.cgst)}
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                    {formatGstRupee(inv.sgst)}
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-center font-semibold text-[#1b7a3d]">
                    {inv.itcEligible}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-[#e5e5e5] pt-3">
          <button
            type="button"
            onClick={onBackToReturns}
            className="h-[34px] rounded-[2px] border border-[#999999] bg-white px-5 text-[12px] font-semibold uppercase text-[#333333]"
          >
            BACK
          </button>
          <button
            type="button"
            onClick={onGoToGstr3b}
            className="h-[34px] rounded-[2px] bg-[#14315d] px-5 text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
          >
            PROCEED TO GSTR-3B
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 4. REAL GST.GOV.IN GSTR-3B & TABLE 6.1 PAYMENT OF TAX (`gstr-3b`)
// =============================================================================
export function GstGstr3bEditorView({
  portal,
  onChangePortal,
  onBackToReturns,
  onCreateChallanForShortfall,
}: {
  portal: GstFullPortalState;
  onChangePortal: (updater: (prev: GstFullPortalState) => GstFullPortalState) => void;
  onBackToReturns: () => void;
  onCreateChallanForShortfall: (shortfall: GstTaxHeads) => void;
}) {
  const { toast } = useToast();
  const [showEvc, setShowEvc] = useState(false);
  const [evcOtp, setEvcOtp] = useState('');

  const ret = portal.activeReturnPeriod;
  const g1 = computeGstr1Totals(ret);
  const setoff = computeGstr3bSetOff(ret, portal.cashLedger, portal.creditLedger);
  const isFiled = ret.gstr3bStatus === 'Filed';

  const handleOffsetAndFileGstr3b = () => {
    if (setoff.totalAdditionalCashRequired > 0) {
      toast({
        title: 'Insufficient Cash Ledger Balance',
        description: `Create Challan for ${formatGstRupee(setoff.totalAdditionalCashRequired)} first.`,
        variant: 'destructive',
      });
      return;
    }
    if (!/^\d{6}$/.test(evcOtp.trim())) {
      toast({
        title: 'Invalid EVC OTP',
        description: 'Enter any 6 digits (e.g. 123456) to file GSTR-3B.',
        variant: 'destructive',
      });
      return;
    }

    const arn = generateDemoArn();
    const today = new Date().toLocaleDateString('en-GB');

    onChangePortal((prev) => {
      const liveSetoff = computeGstr3bSetOff(
        prev.activeReturnPeriod,
        prev.cashLedger,
        prev.creditLedger,
      );
      return {
        ...prev,
        cashLedger: liveSetoff.closingCashBalance,
        creditLedger: liveSetoff.closingCreditBalance,
        cashTransactions:
          sumTaxHeads(liveSetoff.taxPayableInCash) > 0
            ? [
                {
                  id: nextRowId('cash-dr'),
                  date: today,
                  refNo: arn,
                  description: `GSTR-3B (${prev.activeReturnPeriod.periodLabel}) Cash Tax Payment Offset`,
                  type: 'Debit',
                  ...liveSetoff.taxPayableInCash,
                },
                ...prev.cashTransactions,
              ]
            : prev.cashTransactions,
        creditTransactions: [
          {
            id: nextRowId('cr-dr'),
            date: today,
            refNo: arn,
            description: `GSTR-3B (${prev.activeReturnPeriod.periodLabel}) ITC Utilized u/s 49A`,
            type: 'Debit',
            ...liveSetoff.paidThroughItc,
          },
          {
            id: nextRowId('cr-cr'),
            date: today,
            refNo: arn,
            description: `GSTR-3B (${prev.activeReturnPeriod.periodLabel}) Eligible ITC Claimed (Table 4)`,
            type: 'Credit',
            ...liveSetoff.netEligibleItcForPeriod,
          },
          ...prev.creditTransactions,
        ],
        activeReturnPeriod: {
          ...prev.activeReturnPeriod,
          gstr3bStatus: 'Filed',
          gstr3bArn: arn,
          gstr3bFiledDate: today,
        },
        filedReturnHistory: [
          {
            period: prev.activeReturnPeriod.periodLabel,
            returnType: 'GSTR-3B',
            arn,
            filedDate: today,
            status: 'Filed',
          },
          ...prev.filedReturnHistory,
        ],
      };
    });

    setEvcOtp('');
    setShowEvc(false);
    toast({
      title: 'GSTR-3B Filed & Tax Offset Successfully',
      description: `ARN ${arn} generated.`,
    });
  };

  if (ret.gstr1Status !== 'Filed') {
    return (
      <div className="space-y-4 text-[13px] text-[#222222]">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#00B39E] px-4 py-2.5 text-white">
          <div className="font-semibold">GSTR-3B — Monthly Return ({ret.periodLabel})</div>
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold">
            <Lock className="h-3.5 w-3.5" />
            Locked until GSTR-1 is Filed
          </div>
        </div>

        <div className="border border-[#f0d399] bg-[#fff8e6] p-5 text-[#7c4a03]">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309]" />
            <div className="space-y-2">
              <h2 className="text-[15px] font-bold text-[#7c4a03]">
                Sequential Filing Rule (Section 39(10) of CGST Act)
              </h2>
              <p className="text-[13px] leading-relaxed">
                You cannot prepare or file <strong>GSTR-3B</strong> for{' '}
                <strong>{ret.periodLabel}</strong> until <strong>GSTR-1</strong> for the same tax
                period has been filed. Once you file GSTR-1, your Table 3.1 outward tax liability
                will auto-populate here and GSTR-3B will unlock automatically.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onBackToReturns}
                  className="h-[36px] rounded-[2px] bg-[#144a86] px-5 text-[12px] font-semibold uppercase tracking-wide text-white hover:bg-[#0e3663]"
                >
                  Back to File Returns (File GSTR-1 First)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#00B39E] px-4 py-2.5 text-white">
        <div className="font-semibold">GSTR-3B — Monthly Return ({ret.periodLabel})</div>
        <div className="text-[12px]">
          Status: <strong>{ret.gstr3bStatus}</strong>
          {ret.gstr3bArn && <span className="ml-2 font-mono">| ARN: {ret.gstr3bArn}</span>}
        </div>
        <div>FY - {ret.financialYear}</div>
        <div>Return Period - {ret.periodLabel}</div>
        <div>Due Date - 20/04/2026</div>
        {ret.gstr3bArn && <div className="sm:col-span-3">ARN - {ret.gstr3bArn}</div>}
      </div>

      {/* Official gst.gov.in GSTR-3B 6-Tile Card Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 3.1 */}
        <div className="overflow-hidden rounded-[4px] border border-[#d6dde6] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
          <div className="flex min-h-[52px] items-center bg-[#174587] px-3.5 py-2 text-[12px] font-semibold leading-snug text-white">
            3.1 Tax on outward and reverse charge inward supplies
          </div>
          <div className="space-y-2 p-3.5 text-[12px]">
            <div className="flex justify-between border-b border-[#efefef] pb-1.5">
              <span>(a) Outward taxable supplies</span>
              <strong>{formatGstRupee(g1.totalTaxable)}</strong>
            </div>
            <div className="flex justify-between text-[#555555]">
              <span>IGST / CGST / SGST</span>
              <span>
                {formatGstRupee(g1.outwardTax.igst)} / {formatGstRupee(g1.outwardTax.cgst)} /{' '}
                {formatGstRupee(g1.outwardTax.sgst)}
              </span>
            </div>
            {!isFiled && (
              <div className="flex items-center justify-between border-t border-[#efefef] pt-2">
                <span>(d) RCM Inward (IGST)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={ret.gstr3bRcmTax.igst || ''}
                  onChange={(e) =>
                    onChangePortal((prev) => ({
                      ...prev,
                      activeReturnPeriod: {
                        ...prev.activeReturnPeriod,
                        gstr3bRcmTax: {
                          ...prev.activeReturnPeriod.gstr3bRcmTax,
                          igst: parseNum(e.target.value),
                        },
                      },
                    }))
                  }
                  placeholder="0"
                  className="h-[28px] w-24 rounded-[2px] border border-[#cccccc] px-2 text-right"
                />
              </div>
            )}
          </div>
        </div>

        {/* Card 3.1.1 */}
        <div className="overflow-hidden rounded-[4px] border border-[#d6dde6] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
          <div className="flex min-h-[52px] items-center bg-[#174587] px-3.5 py-2 text-[12px] font-semibold leading-snug text-white">
            3.1.1 Details of supplies notified u/s 9(5) of CGST Act
          </div>
          <div className="space-y-2 p-3.5 text-[12px]">
            <div className="flex justify-between border-b border-[#efefef] pb-1.5">
              <span>Taxable Value</span>
              <strong>₹0</strong>
            </div>
            <div className="flex justify-between text-[#555555]">
              <span>IGST / CGST / SGST</span>
              <span>₹0 / ₹0 / ₹0</span>
            </div>
          </div>
        </div>

        {/* Card 3.2 */}
        <div className="overflow-hidden rounded-[4px] border border-[#d6dde6] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
          <div className="flex min-h-[52px] items-center bg-[#174587] px-3.5 py-2 text-[12px] font-semibold leading-snug text-white">
            3.2 Inter-state supplies
          </div>
          <div className="space-y-2 p-3.5 text-[12px]">
            <div className="flex justify-between border-b border-[#efefef] pb-1.5">
              <span>Inter-state Outward IGST</span>
              <strong>{formatGstRupee(g1.outwardTax.igst)}</strong>
            </div>
            <div className="flex justify-between text-[#555555]">
              <span>Auto-populated from GSTR-1</span>
              <span className="font-medium text-[#1b7a3d]">Synced</span>
            </div>
          </div>
        </div>

        {/* Card 4 */}
        <div className="overflow-hidden rounded-[4px] border border-[#d6dde6] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
          <div className="flex min-h-[52px] items-center bg-[#174587] px-3.5 py-2 text-[12px] font-semibold leading-snug text-white">
            4. Eligible ITC (Auto-populated from GSTR-2B)
          </div>
          <div className="space-y-2 p-3.5 text-[12px]">
            <div className="flex justify-between border-b border-[#efefef] pb-1.5">
              <span>(A)(5) All Other ITC</span>
              <strong>{formatGstRupee(sumTaxHeads(setoff.netEligibleItcForPeriod))}</strong>
            </div>
            <div className="flex justify-between text-[#555555]">
              <span>IGST / CGST / SGST</span>
              <span>
                {formatGstRupee(setoff.availableItcTotal.igst)} /{' '}
                {formatGstRupee(setoff.availableItcTotal.cgst)} /{' '}
                {formatGstRupee(setoff.availableItcTotal.sgst)}
              </span>
            </div>
            {!isFiled && (
              <div className="flex items-center justify-between border-t border-[#efefef] pt-2">
                <span>(B) ITC Reversed (IGST)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={ret.gstr3bItcReversed.igst || ''}
                  onChange={(e) =>
                    onChangePortal((prev) => ({
                      ...prev,
                      activeReturnPeriod: {
                        ...prev.activeReturnPeriod,
                        gstr3bItcReversed: {
                          ...prev.activeReturnPeriod.gstr3bItcReversed,
                          igst: parseNum(e.target.value),
                        },
                      },
                    }))
                  }
                  placeholder="0"
                  className="h-[28px] w-24 rounded-[2px] border border-[#cccccc] px-2 text-right"
                />
              </div>
            )}
          </div>
        </div>

        {/* Card 5 */}
        <div className="overflow-hidden rounded-[4px] border border-[#d6dde6] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
          <div className="flex min-h-[52px] items-center bg-[#174587] px-3.5 py-2 text-[12px] font-semibold leading-snug text-white">
            5. Exempt, nil and Non GST inward supplies
          </div>
          <div className="space-y-2 p-3.5 text-[12px]">
            <div className="flex justify-between border-b border-[#efefef] pb-1.5">
              <span>Inter-state Supplies</span>
              <strong>₹0</strong>
            </div>
            <div className="flex justify-between text-[#555555]">
              <span>Intra-state Supplies</span>
              <span>₹0</span>
            </div>
          </div>
        </div>

        {/* Card 5.1 */}
        <div className="overflow-hidden rounded-[4px] border border-[#d6dde6] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
          <div className="flex min-h-[52px] items-center bg-[#174587] px-3.5 py-2 text-[12px] font-semibold leading-snug text-white">
            5.1 Interest &amp; Late fee for previous tax period
          </div>
          <div className="space-y-2 p-3.5 text-[12px]">
            <div className="flex justify-between border-b border-[#efefef] pb-1.5">
              <span>System Computed Late Fee</span>
              <strong>
                {formatGstRupee(ret.gstr3bLateFeeCgst + ret.gstr3bLateFeeSgst)}
              </strong>
            </div>
            <div className="flex justify-between text-[#555555]">
              <span>Interest</span>
              <span>{formatGstRupee(sumTaxHeads(ret.gstr3bInterest))}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Table 6.1 Payment of Tax Matrix */}
      <div className="border border-[#DDDDDD] bg-white">
        <div className="bg-[#173B6C] px-4 py-2.5 text-[14px] font-bold text-white">
          6.1 Payment of Tax
        </div>
        <div className="space-y-4 p-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
              <thead>
                <tr className="bg-[#f2f4f8]">
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Description</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Tax Payable (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Paid through ITC (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Tax Paid in Cash (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Cash Ledger Bal. (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Additional Cash Req. (₹)</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    { key: 'igst', label: 'Integrated Tax (IGST)' },
                    { key: 'cgst', label: 'Central Tax (CGST)' },
                    { key: 'sgst', label: 'State/UT Tax (SGST)' },
                    { key: 'cess', label: 'Cess' },
                  ] as const
                ).map((row) => (
                  <tr key={row.key}>
                    <td className="border border-[#d6d6d6] px-3 py-2 font-medium">{row.label}</td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right">
                      {formatGstRupee(setoff.totalLiability[row.key])}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right text-[#14315d]">
                      {formatGstRupee(setoff.paidThroughItc[row.key])}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                      {formatGstRupee(setoff.taxPayableInCash[row.key])}
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right text-[#1b7a3d]">
                      {formatGstRupee(setoff.cashAvailable[row.key])}
                    </td>
                    <td
                      className={`border border-[#d6d6d6] px-3 py-2 text-right font-semibold ${
                        setoff.additionalCashRequired[row.key] > 0 ? 'text-[#cc0000]' : 'text-[#1b7a3d]'
                      }`}
                    >
                      {formatGstRupee(setoff.additionalCashRequired[row.key])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!isFiled && setoff.totalAdditionalCashRequired > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#faebcc] bg-[#fcf8e3] px-4 py-3 text-[12px] text-[#8a6d3b]">
              <span>
                Insufficient Cash Balance. Additional cash required:{' '}
                <strong>{formatGstRupee(setoff.totalAdditionalCashRequired)}</strong>.
              </span>
              <button
                type="button"
                onClick={() => onCreateChallanForShortfall(setoff.additionalCashRequired)}
                className="h-[34px] rounded-[2px] bg-[#14315d] px-4 font-semibold uppercase text-white hover:bg-[#0e2447]"
              >
                CREATE CHALLAN
              </button>
            </div>
          )}

          {!isFiled && setoff.totalAdditionalCashRequired === 0 && showEvc && (
            <div className="border border-[#d6e9c6] bg-[#f4fbf1] p-4 space-y-2.5 text-[12px]">
              <div className="font-semibold text-[#2b542c]">
                MAKE PAYMENT / POST CREDIT TO LEDGER &amp; FILE WITH EVC
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  value={evcOtp}
                  onChange={(e) => setEvcOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit EVC OTP (123456)"
                  className="h-[34px] w-56 rounded-[2px] border border-[#88b988] bg-white px-3 font-mono"
                />
                <button
                  type="button"
                  onClick={handleOffsetAndFileGstr3b}
                  className="h-[34px] rounded-[2px] bg-[#14315d] px-5 font-semibold uppercase text-white hover:bg-[#0e2447]"
                >
                  OFFSET &amp; FILE GSTR-3B
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#e5e5e5] pt-3">
            <button
              type="button"
              onClick={onBackToReturns}
              className="h-[34px] rounded-none border border-[#CCCCCC] bg-white px-5 text-[13px] uppercase text-[#333333] hover:bg-[#E6E6E6]"
            >
              BACK
            </button>
            {!isFiled && setoff.totalAdditionalCashRequired === 0 && !showEvc && (
              <button
                type="button"
                onClick={() => setShowEvc(true)}
                className="h-[34px] rounded-none border border-[#264373] bg-[#2C4E86] px-5 text-[13px] uppercase text-white hover:bg-[#204070]"
              >
                MAKE PAYMENT / POST CREDIT TO LEDGER
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
