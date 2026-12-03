'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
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
// =============================================================================
export function GstReturnsDashboardView({
  portal,
  onChangePortal,
  onNavigate,
}: {
  portal: GstFullPortalState;
  onChangePortal: (updater: (prev: GstFullPortalState) => GstFullPortalState) => void;
  onNavigate: (target: GstPortalModuleTarget) => void;
}) {
  const ret = portal.activeReturnPeriod;
  const g1 = computeGstr1Totals(ret);
  const g2b = computeGstr2bEligibleItc(ret);

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      {/* Exact gst.gov.in File Returns Search Strip */}
      <div className="border border-[#d6d6d6] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#2c4e86] px-4 py-2.5 text-white">
          <h1 className="text-[14px] font-semibold">File Returns</h1>
          <span className="text-[11px]">
            <span className="mr-1 inline-block h-[6px] w-[6px] rounded-full bg-[#ff6666]" />
            indicates mandatory fields
          </span>
        </div>

        <div className="grid grid-cols-1 items-end gap-4 p-4 text-[12px] sm:grid-cols-4">
          <div>
            <label className="mb-1 block font-semibold">
              Financial Year
              <RedDot />
            </label>
            <select
              value={ret.financialYear}
              onChange={(e) =>
                onChangePortal((prev) => ({
                  ...prev,
                  activeReturnPeriod: { ...prev.activeReturnPeriod, financialYear: e.target.value },
                }))
              }
              className="h-[34px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
            >
              <option value="2025-26">2025-26</option>
              <option value="2026-27">2026-27</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Quarter
              <RedDot />
            </label>
            <select
              defaultValue="Quarter 4 (Jan - Mar)"
              className="h-[34px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
            >
              <option>Quarter 4 (Jan - Mar)</option>
              <option>Quarter 3 (Oct - Dec)</option>
              <option>Quarter 2 (Jul - Sep)</option>
              <option>Quarter 1 (Apr - Jun)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Period
              <RedDot />
            </label>
            <select
              value={ret.periodLabel}
              onChange={(e) =>
                onChangePortal((prev) => ({
                  ...prev,
                  activeReturnPeriod: { ...prev.activeReturnPeriod, periodLabel: e.target.value },
                }))
              }
              className="h-[34px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
            >
              <option value="March 2026">March 2026</option>
              <option value="April 2026">April 2026</option>
              <option value="May 2026">May 2026</option>
            </select>
          </div>
          <div>
            <button
              type="button"
              className="h-[34px] w-full rounded-[2px] bg-[#14315d] px-4 text-[12px] font-semibold uppercase tracking-wide text-white hover:bg-[#0e2447]"
            >
              SEARCH
            </button>
          </div>
        </div>
      </div>

      {/* Exact gst.gov.in 3-Column Return Tiles */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* GSTR-1 Tile */}
        <div className="flex flex-col justify-between border border-[#c5d0de] bg-white">
          <div className="bg-[#1f4478] px-4 py-3 text-center text-white">
            <div className="text-[11.5px] leading-snug text-white/90">
              Details of outward supplies of goods or services
            </div>
            <div className="mt-1 text-[16px] font-bold">GSTR-1</div>
          </div>
          <div className="space-y-2 p-4 text-[12px]">
            <div className="flex justify-between border-b border-[#eeeeee] pb-1.5">
              <span className="text-[#555555]">Due Date</span>
              <span className="font-semibold">11/04/2026</span>
            </div>
            <div className="flex justify-between border-b border-[#eeeeee] pb-1.5">
              <span className="text-[#555555]">Status</span>
              <span
                className={`font-semibold ${
                  ret.gstr1Status === 'Filed' ? 'text-[#1b7a3d]' : 'text-[#b45309]'
                }`}
              >
                {ret.gstr1Status}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#555555]">Outward Taxable</span>
              <span className="font-semibold">{formatGstRupee(g1.totalTaxable)}</span>
            </div>
            {ret.gstr1Arn && (
              <div className="border border-[#d6e9c6] bg-[#dff0d8] px-2 py-1 text-center font-mono text-[11px] text-[#3c763d]">
                ARN: {ret.gstr1Arn}
              </div>
            )}
          </div>
          <div className="border-t border-[#e5e5e5] bg-[#f7f9fc] p-3">
            <button
              type="button"
              onClick={() => onNavigate('gstr-1')}
              className="h-[34px] w-full rounded-[2px] bg-[#14315d] text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
            >
              {ret.gstr1Status === 'Filed' ? 'VIEW' : 'PREPARE ONLINE'}
            </button>
          </div>
        </div>

        {/* GSTR-2B Tile */}
        <div className="flex flex-col justify-between border border-[#c5d0de] bg-white">
          <div className="bg-[#1f4478] px-4 py-3 text-center text-white">
            <div className="text-[11.5px] leading-snug text-white/90">
              Auto-drafted ITC Statement
            </div>
            <div className="mt-1 text-[16px] font-bold">GSTR-2B</div>
          </div>
          <div className="space-y-2 p-4 text-[12px]">
            <div className="flex justify-between border-b border-[#eeeeee] pb-1.5">
              <span className="text-[#555555]">Status</span>
              <span className="font-semibold text-[#1b7a3d]">Generated</span>
            </div>
            <div className="flex justify-between border-b border-[#eeeeee] pb-1.5">
              <span className="text-[#555555]">Supplier Invoices</span>
              <span className="font-semibold">{ret.gstr2bInvoices.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#555555]">Total Eligible ITC</span>
              <span className="font-semibold text-[#14315d]">
                {formatGstRupee(sumTaxHeads(g2b))}
              </span>
            </div>
          </div>
          <div className="border-t border-[#e5e5e5] bg-[#f7f9fc] p-3">
            <button
              type="button"
              onClick={() => onNavigate('gstr-2b')}
              className="h-[34px] w-full rounded-[2px] bg-[#14315d] text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
            >
              VIEW
            </button>
          </div>
        </div>

        {/* GSTR-3B Tile */}
        <div className="flex flex-col justify-between border border-[#c5d0de] bg-white">
          <div className="bg-[#1f4478] px-4 py-3 text-center text-white">
            <div className="text-[11.5px] leading-snug text-white/90">Monthly Return</div>
            <div className="mt-1 text-[16px] font-bold">GSTR-3B</div>
          </div>
          <div className="space-y-2 p-4 text-[12px]">
            <div className="flex justify-between border-b border-[#eeeeee] pb-1.5">
              <span className="text-[#555555]">Due Date</span>
              <span className="font-semibold">20/04/2026</span>
            </div>
            <div className="flex justify-between border-b border-[#eeeeee] pb-1.5">
              <span className="text-[#555555]">Status</span>
              <span
                className={`font-semibold ${
                  ret.gstr3bStatus === 'Filed' ? 'text-[#1b7a3d]' : 'text-[#b45309]'
                }`}
              >
                {ret.gstr3bStatus}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#555555]">Outward Tax</span>
              <span className="font-semibold text-[#991b1b]">
                {formatGstRupee(sumTaxHeads(g1.outwardTax))}
              </span>
            </div>
            {ret.gstr3bArn && (
              <div className="border border-[#d6e9c6] bg-[#dff0d8] px-2 py-1 text-center font-mono text-[11px] text-[#3c763d]">
                ARN: {ret.gstr3bArn}
              </div>
            )}
          </div>
          <div className="border-t border-[#e5e5e5] bg-[#f7f9fc] p-3">
            <button
              type="button"
              onClick={() => onNavigate('gstr-3b')}
              className="h-[34px] w-full rounded-[2px] bg-[#14315d] text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
            >
              {ret.gstr3bStatus === 'Filed' ? 'VIEW' : 'PREPARE ONLINE'}
            </button>
          </div>
        </div>
      </div>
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
  const [tab, setTab] = useState<'b2b' | 'b2c' | 'hsn' | 'docs'>('b2b');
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
    if (!b2bDraft.receiverGstin.trim() || !b2bDraft.invoiceNo.trim() || b2bDraft.taxableValue <= 0) {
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

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      {/* Official GSTR-1 Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#2c4e86] px-4 py-2.5 text-white">
        <div className="font-semibold">
          GSTR-1 - Details of outward supplies of goods or services ({ret.periodLabel})
        </div>
        <div className="text-[12px]">
          Status: <strong>{ret.gstr1Status}</strong>
          {ret.gstr1Arn && <span className="ml-2 font-mono">| ARN: {ret.gstr1Arn}</span>}
        </div>
      </div>

      {/* Real gst.gov.in Square Tile Grid for GSTR-1 Tables */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { key: 'b2b' as const, title: '4A, 4B, 6B, 6C - B2B, SEZ, DE Invoices', count: ret.gstr1B2b.length },
          { key: 'b2c' as const, title: '7 - B2C (Others)', count: ret.gstr1B2c.length },
          { key: 'hsn' as const, title: '12 - HSN-wise Summary of Outward Supplies', count: ret.gstr1Hsn.length },
          {
            key: 'docs' as const,
            title: '13 - Documents Issued',
            count: ret.gstr1DocsIssued.totalNumber - ret.gstr1DocsIssued.cancelled,
          },
        ].map((tile) => {
          const active = tab === tile.key;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => setTab(tile.key)}
              className={`border text-left transition ${
                active ? 'border-[#14315d] ring-1 ring-[#14315d]' : 'border-[#c5d0de] hover:border-[#2c4e86]'
              } bg-white`}
            >
              <div
                className={`min-h-[44px] px-3 py-2 text-[11.5px] font-semibold leading-snug text-white ${
                  active ? 'bg-[#14315d]' : 'bg-[#2c4e86]'
                }`}
              >
                {tile.title}
              </div>
              <div className="py-4 text-center">
                <div className="text-[24px] font-bold text-[#14315d]">{tile.count}</div>
                <div className="text-[11px] text-[#666666]">Records</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Totals Strip */}
      <div className="grid grid-cols-2 gap-2 border border-[#d6d6d6] bg-[#edf4fc] px-4 py-2.5 text-[12px] sm:grid-cols-4">
        <div>Total Taxable: <strong>{formatGstRupee(totals.totalTaxable)}</strong></div>
        <div>IGST: <strong>{formatGstRupee(totals.outwardTax.igst)}</strong></div>
        <div>CGST: <strong>{formatGstRupee(totals.outwardTax.cgst)}</strong></div>
        <div>SGST: <strong>{formatGstRupee(totals.outwardTax.sgst)}</strong></div>
      </div>

      {/* Active Table Content */}
      <div className="border border-[#d6d6d6] bg-white p-4 space-y-4">
        {tab === 'b2b' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
                <thead>
                  <tr className="bg-[#f2f4f8]">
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
                  className="h-[34px] rounded-[2px] bg-[#14315d] px-4 font-semibold uppercase text-white hover:bg-[#0e2447]"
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
                className="h-[34px] rounded-[2px] bg-[#14315d] px-5 font-semibold uppercase text-white hover:bg-[#0e2447]"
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

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#2c4e86] px-4 py-2.5 text-white">
        <div className="font-semibold">GSTR-3B — Monthly Return ({ret.periodLabel})</div>
        <div className="text-[12px]">
          Status: <strong>{ret.gstr3bStatus}</strong>
          {ret.gstr3bArn && <span className="ml-2 font-mono">| ARN: {ret.gstr3bArn}</span>}
        </div>
      </div>

      {/* Real gst.gov.in Table 3.1 & Table 4 Tiles */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="border border-[#c5d0de] bg-white">
          <div className="bg-[#1f4478] px-3.5 py-2 text-[12px] font-semibold text-white">
            3.1 Tax on outward and reverse charge inward supplies
          </div>
          <div className="space-y-2 p-3.5 text-[12px]">
            <div className="flex justify-between border-b border-[#eeeeee] pb-1.5">
              <span>(a) Outward taxable supplies (Auto-populated from GSTR-1)</span>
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
              <div className="flex items-center justify-between border-t border-[#eeeeee] pt-2">
                <span>(d) Inward supplies liable to Reverse Charge (IGST)</span>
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
                  className="h-[30px] w-28 rounded-[2px] border border-[#cccccc] px-2 text-right"
                />
              </div>
            )}
          </div>
        </div>

        <div className="border border-[#c5d0de] bg-white">
          <div className="bg-[#1f4478] px-3.5 py-2 text-[12px] font-semibold text-white">
            4. Eligible ITC (Auto-populated from GSTR-2B)
          </div>
          <div className="space-y-2 p-3.5 text-[12px]">
            <div className="flex justify-between border-b border-[#eeeeee] pb-1.5">
              <span>(A)(5) All Other ITC (Current Period)</span>
              <strong>{formatGstRupee(sumTaxHeads(setoff.netEligibleItcForPeriod))}</strong>
            </div>
            <div className="flex justify-between text-[#555555]">
              <span>Total Available ITC (incl. Opening Credit)</span>
              <span>
                IGST {formatGstRupee(setoff.availableItcTotal.igst)} | CGST{' '}
                {formatGstRupee(setoff.availableItcTotal.cgst)} | SGST{' '}
                {formatGstRupee(setoff.availableItcTotal.sgst)}
              </span>
            </div>
            {!isFiled && (
              <div className="flex items-center justify-between border-t border-[#eeeeee] pt-2">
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
                  className="h-[30px] w-28 rounded-[2px] border border-[#cccccc] px-2 text-right"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Table 6.1 Payment of Tax Matrix */}
      <div className="border border-[#d6d6d6] bg-white">
        <div className="bg-[#2c4e86] px-4 py-2 text-[13px] font-semibold text-white">
          6.1 Payment of Tax (Section 49A / Rule 88A ITC &amp; Cash Offset)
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
              className="h-[34px] rounded-[2px] border border-[#999999] bg-white px-5 text-[12px] font-semibold uppercase text-[#333333]"
            >
              BACK
            </button>
            {!isFiled && setoff.totalAdditionalCashRequired === 0 && !showEvc && (
              <button
                type="button"
                onClick={() => setShowEvc(true)}
                className="h-[34px] rounded-[2px] bg-[#14315d] px-5 text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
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
