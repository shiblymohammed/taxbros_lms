'use client';

import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import {
  DEMO_SEARCHABLE_TAXPAYERS,
  formatGstRupee,
  sumTaxHeads,
  type GstChallanRecord,
  type GstFullPortalState,
  type GstTaxHeads,
} from './gst-portal-types';
import type { GstPortalModuleTarget } from './gst-dashboard-ledgers';

function parseNum(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

function generateDemoCpin(): string {
  return `260432${String(Math.floor(10000000 + Math.random() * 90000000))}`;
}

let challanSeq = 700;
function nextChallanId(): string {
  challanSeq += 1;
  return `ch-${challanSeq}`;
}

// =============================================================================
// 1. REAL GST.GOV.IN CREATE CHALLAN (FORM GST PMT-06) (`create-challan`)
// =============================================================================
export function GstCreateChallanView({
  portal,
  prefillTax,
  onClearPrefill,
  onChangePortal,
  onNavigate,
}: {
  portal: GstFullPortalState;
  prefillTax: GstTaxHeads | null;
  onClearPrefill: () => void;
  onChangePortal: (updater: (prev: GstFullPortalState) => GstFullPortalState) => void;
  onNavigate: (target: GstPortalModuleTarget) => void;
}) {
  const { toast } = useToast();
  const [tax, setTax] = useState<GstTaxHeads>(
    prefillTax ?? { igst: 0, cgst: 0, sgst: 0, cess: 0 },
  );
  const [interest, setInterest] = useState<GstTaxHeads>({ igst: 0, cgst: 0, sgst: 0, cess: 0 });
  const [fee, setFee] = useState<GstTaxHeads>({ igst: 0, cgst: 0, sgst: 0, cess: 0 });
  const [paymentMode, setPaymentMode] = useState<GstChallanRecord['paymentMode']>(
    'E-Payment (Net Banking / UPI)',
  );
  const [bankName, setBankName] = useState('Federal Bank (Demo — Kochi)');
  const [generatedCpin, setGeneratedCpin] = useState('');
  const [lastPaidChallan, setLastPaidChallan] = useState<GstChallanRecord | null>(null);

  const rowTotal = (head: keyof GstTaxHeads) => tax[head] + interest[head] + fee[head];
  const grandTotal = sumTaxHeads(tax) + sumTaxHeads(interest) + sumTaxHeads(fee);

  const handleGenerateCpin = () => {
    if (grandTotal <= 0) {
      toast({
        title: 'Enter Challan Amount',
        description: 'Enter at least one non-zero Tax, Interest, or Fee amount.',
        variant: 'destructive',
      });
      return;
    }
    const cpin = generateDemoCpin();
    setGeneratedCpin(cpin);
    toast({
      title: 'CPIN Generated (PMT-06)',
      description: `CPIN ${cpin} generated for ${formatGstRupee(grandTotal)}.`,
    });
  };

  const handleCompleteDemoPayment = () => {
    const cpin = generatedCpin || generateDemoCpin();
    const cin = `${cpin}FDRL`;
    const today = new Date().toLocaleDateString('en-GB');
    const netCredit: GstTaxHeads = {
      igst: rowTotal('igst'),
      cgst: rowTotal('cgst'),
      sgst: rowTotal('sgst'),
      cess: rowTotal('cess'),
    };
    const record: GstChallanRecord = {
      id: nextChallanId(),
      cpin,
      cin,
      createdDate: today,
      paidDate: today,
      status: 'Paid',
      paymentMode,
      bankName,
      tax: { ...tax },
      interest: { ...interest },
      fee: { ...fee },
      totalAmount: grandTotal,
    };

    onChangePortal((prev) => ({
      ...prev,
      cashLedger: {
        igst: prev.cashLedger.igst + netCredit.igst,
        cgst: prev.cashLedger.cgst + netCredit.cgst,
        sgst: prev.cashLedger.sgst + netCredit.sgst,
        cess: prev.cashLedger.cess + netCredit.cess,
      },
      cashTransactions: [
        {
          id: `cash-${record.id}`,
          date: today,
          refNo: `CPIN${cpin}`,
          description: `PMT-06 Challan Deposit via ${bankName}`,
          type: 'Credit',
          ...netCredit,
        },
        ...prev.cashTransactions,
      ],
      challans: [record, ...prev.challans],
    }));

    setLastPaidChallan(record);
    setTax({ igst: 0, cgst: 0, sgst: 0, cess: 0 });
    setInterest({ igst: 0, cgst: 0, sgst: 0, cess: 0 });
    setFee({ igst: 0, cgst: 0, sgst: 0, cess: 0 });
    setGeneratedCpin('');
    onClearPrefill();
    toast({
      title: 'Payment Successful — Cash Ledger Credited',
      description: `CIN ${cin} generated. ${formatGstRupee(grandTotal)} credited.`,
    });
  };

  return (
    <div className="space-y-4 text-[13px] text-[#222222]">
      <div className="border border-[#d6d6d6] bg-white">
        <div className="bg-[#2c4e86] px-4 py-2.5 text-[14px] font-semibold text-white">
          Create Challan (Form GST PMT-06) — GSTIN: {portal.profile.gstin}
        </div>

        <div className="space-y-4 p-4">
          {lastPaidChallan && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#d6e9c6] bg-[#dff0d8] px-4 py-3 text-[12px] text-[#3c763d]">
              <div>
                <strong>Payment Successful!</strong> CPIN: <span className="font-mono">{lastPaidChallan.cpin}</span> | CIN:{' '}
                <span className="font-mono">{lastPaidChallan.cin}</span> | Amount:{' '}
                <strong>{formatGstRupee(lastPaidChallan.totalAmount)}</strong>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-[30px] rounded-[2px] border border-[#3c763d] bg-white px-3 text-[11px] font-semibold uppercase text-[#3c763d]"
                >
                  PRINT RECEIPT
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('gstr-3b')}
                  className="h-[30px] rounded-[2px] bg-[#14315d] px-3 text-[11px] font-semibold uppercase text-white"
                >
                  GO TO GSTR-3B
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
              <thead>
                <tr className="bg-[#f2f4f8]">
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Tax Head</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Tax (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Interest (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">Fee (₹)</th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    { key: 'cgst', label: 'CGST (0005)' },
                    { key: 'igst', label: 'IGST (0008)' },
                    { key: 'cess', label: 'CESS (0009)' },
                    { key: 'sgst', label: 'Kerala SGST (0006)' },
                  ] as const
                ).map((row) => (
                  <tr key={row.key}>
                    <td className="border border-[#d6d6d6] px-3 py-2 font-semibold">{row.label}</td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={tax[row.key] || ''}
                        onChange={(e) =>
                          setTax((p) => ({ ...p, [row.key]: parseNum(e.target.value) }))
                        }
                        placeholder="0"
                        className="h-[30px] w-28 rounded-[2px] border border-[#cccccc] px-2 text-right"
                      />
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={interest[row.key] || ''}
                        onChange={(e) =>
                          setInterest((p) => ({ ...p, [row.key]: parseNum(e.target.value) }))
                        }
                        placeholder="0"
                        className="h-[30px] w-28 rounded-[2px] border border-[#cccccc] px-2 text-right"
                      />
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={fee[row.key] || ''}
                        onChange={(e) =>
                          setFee((p) => ({ ...p, [row.key]: parseNum(e.target.value) }))
                        }
                        placeholder="0"
                        className="h-[30px] w-28 rounded-[2px] border border-[#cccccc] px-2 text-right"
                      />
                    </td>
                    <td className="border border-[#d6d6d6] px-3 py-2 text-right font-semibold">
                      {formatGstRupee(rowTotal(row.key))}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#edf4fc] font-bold">
                  <td colSpan={4} className="border border-[#d6d6d6] px-3 py-2">
                    Total Challan Amount
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-2 text-right text-[#14315d]">
                    {formatGstRupee(grandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-4 text-[12px] sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Payment Modes</label>
              <select
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as GstChallanRecord['paymentMode'])
                }
                className="h-[34px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
              >
                <option value="E-Payment (Net Banking / UPI)">E-Payment (Net Banking / UPI)</option>
                <option value="Over the Counter (OTC)">Over the Counter (OTC)</option>
                <option value="NEFT / RTGS">NEFT / RTGS</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Preferred Bank</label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="h-[34px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
              >
                <option value="Federal Bank (Demo — Kochi)">Federal Bank (Demo — Kochi)</option>
                <option value="State Bank of India (Demo)">State Bank of India (Demo)</option>
                <option value="South Indian Bank (Demo)">South Indian Bank (Demo)</option>
                <option value="HDFC Bank (Demo)">HDFC Bank (Demo)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#e5e5e5] pt-3">
            {!generatedCpin ? (
              <button
                type="button"
                onClick={handleGenerateCpin}
                className="h-[36px] rounded-[2px] bg-[#14315d] px-5 text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
              >
                GENERATE CHALLAN
              </button>
            ) : (
              <>
                <span className="border border-[#bce8f1] bg-[#d9edf7] px-3 py-1.5 font-mono text-[12px] font-semibold text-[#31708f]">
                  CPIN: {generatedCpin}
                </span>
                <button
                  type="button"
                  onClick={handleCompleteDemoPayment}
                  className="h-[36px] rounded-[2px] bg-[#1b7a3d] px-5 text-[12px] font-semibold uppercase text-white hover:bg-[#145e2e]"
                >
                  MAKE PAYMENT ({formatGstRupee(grandTotal)})
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Challan History */}
      <div className="border border-[#d6d6d6] bg-white">
        <div className="bg-[#2c4e86] px-4 py-2 text-[13px] font-semibold text-white">
          Challan History
        </div>
        <div className="overflow-x-auto p-3">
          <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
            <thead>
              <tr className="bg-[#f2f4f8]">
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">CPIN</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">CIN</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Date</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Bank</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-right">Amount (₹)</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {portal.challans.map((ch) => (
                <tr key={ch.id}>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 font-mono text-[#1f5d9c]">
                    {ch.cpin}
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 font-mono">{ch.cin}</td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5">
                    {ch.paidDate ?? ch.createdDate}
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5">{ch.bankName}</td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right font-semibold">
                    {formatGstRupee(ch.totalAmount)}
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 font-semibold text-[#1b7a3d]">
                    {ch.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 2. REAL GST.GOV.IN TRACK APPLICATION STATUS (`track-status`)
// =============================================================================
export function GstTrackApplicationView({
  portal,
  registrationArns,
}: {
  portal: GstFullPortalState;
  registrationArns: Array<{ arn: string; formType: string; date: string; status: string }>;
}) {
  const allArns = [
    ...registrationArns,
    ...portal.filedReturnHistory.map((r) => ({
      arn: r.arn,
      formType: `${r.returnType} (${r.period})`,
      date: r.filedDate,
      status: 'Filed & Processed',
    })),
  ];

  const [arnInput, setArnInput] = useState(allArns[0]?.arn ?? 'AA3202260081421');
  const [searchedArn, setSearchedArn] = useState(allArns[0]?.arn ?? 'AA3202260081421');
  const match = allArns.find((item) => item.arn.toUpperCase() === searchedArn.trim().toUpperCase());

  return (
    <div className="border border-[#d6d6d6] bg-white text-[13px] text-[#222222]">
      <div className="bg-[#2c4e86] px-4 py-2.5 text-[14px] font-semibold text-white">
        Track Application Status
      </div>

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            maxLength={15}
            value={arnInput}
            onChange={(e) => setArnInput(e.target.value.toUpperCase())}
            placeholder="Enter ARN (15 characters)"
            className="h-[36px] w-full max-w-sm rounded-[2px] border border-[#cccccc] px-3 font-mono text-[13px]"
          />
          <button
            type="button"
            onClick={() => setSearchedArn(arnInput)}
            className="h-[36px] rounded-[2px] bg-[#14315d] px-5 text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
          >
            SEARCH
          </button>
        </div>

        {allArns.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
            <span className="text-[#555555]">Session ARNs:</span>
            {allArns.slice(0, 4).map((a) => (
              <button
                key={`${a.arn}-${a.formType}`}
                type="button"
                onClick={() => {
                  setArnInput(a.arn);
                  setSearchedArn(a.arn);
                }}
                className="border border-[#cccccc] bg-[#f7f9fc] px-2 py-0.5 font-mono text-[#1f5d9c] hover:underline"
              >
                {a.arn}
              </button>
            ))}
          </div>
        )}

        {match ? (
          <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
            <thead>
              <tr className="bg-[#f2f4f8]">
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">ARN</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Form No. / Description</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Submission Date</th>
                <th className="border border-[#d6d6d6] px-3 py-2 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-[#d6d6d6] px-3 py-2 font-mono font-semibold text-[#1f5d9c]">
                  {match.arn}
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2">{match.formType}</td>
                <td className="border border-[#d6d6d6] px-3 py-2">{match.date}</td>
                <td className="border border-[#d6d6d6] px-3 py-2 font-semibold text-[#1b7a3d]">
                  {match.status}
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
          <div className="border border-[#faebcc] bg-[#fcf8e3] px-4 py-3 text-[12px] text-[#8a6d3b]">
            No records found for ARN <span className="font-mono font-semibold">{searchedArn}</span>.
          </div>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// 3. REAL GST.GOV.IN SEARCH TAXPAYER BY GSTIN/UIN (`search-taxpayer`)
// =============================================================================
export function GstSearchTaxpayerView({ portal }: { portal: GstFullPortalState }) {
  const [gstinInput, setGstinInput] = useState(portal.profile.gstin);
  const [searchedGstin, setSearchedGstin] = useState(portal.profile.gstin);

  const found = DEMO_SEARCHABLE_TAXPAYERS.find(
    (t) => t.gstin.toUpperCase() === searchedGstin.trim().toUpperCase(),
  );

  return (
    <div className="border border-[#d6d6d6] bg-white text-[13px] text-[#222222]">
      <div className="bg-[#2c4e86] px-4 py-2.5 text-[14px] font-semibold text-white">
        Search Taxpayer — Search by GSTIN / UIN
      </div>

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            maxLength={15}
            value={gstinInput}
            onChange={(e) => setGstinInput(e.target.value.toUpperCase())}
            placeholder="Enter GSTIN / UIN (15 characters)"
            className="h-[36px] w-full max-w-sm rounded-[2px] border border-[#cccccc] px-3 font-mono text-[13px]"
          />
          <button
            type="button"
            onClick={() => setSearchedGstin(gstinInput)}
            className="h-[36px] rounded-[2px] bg-[#14315d] px-5 text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
          >
            SEARCH
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
          <span className="text-[#555555]">Demo GSTINs:</span>
          {DEMO_SEARCHABLE_TAXPAYERS.map((t) => (
            <button
              key={t.gstin}
              type="button"
              onClick={() => {
                setGstinInput(t.gstin);
                setSearchedGstin(t.gstin);
              }}
              className="border border-[#cccccc] bg-[#f7f9fc] px-2 py-0.5 font-mono text-[#1f5d9c] hover:underline"
            >
              {t.gstin} ({t.stateName})
            </button>
          ))}
        </div>

        {found ? (
          <table className="w-full border-collapse border border-[#d6d6d6] text-[12px]">
            <tbody>
              <tr>
                <td className="w-1/4 border border-[#d6d6d6] bg-[#f2f4f8] px-3 py-2 font-semibold">
                  Legal Name of Business
                </td>
                <td className="w-1/4 border border-[#d6d6d6] px-3 py-2">{found.legalName}</td>
                <td className="w-1/4 border border-[#d6d6d6] bg-[#f2f4f8] px-3 py-2 font-semibold">
                  Trade Name
                </td>
                <td className="w-1/4 border border-[#d6d6d6] px-3 py-2">{found.tradeName}</td>
              </tr>
              <tr>
                <td className="border border-[#d6d6d6] bg-[#f2f4f8] px-3 py-2 font-semibold">
                  Effective Date of Registration
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2">{found.registrationDate}</td>
                <td className="border border-[#d6d6d6] bg-[#f2f4f8] px-3 py-2 font-semibold">
                  GSTIN / UIN Status
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2 font-semibold text-[#1b7a3d]">
                  {found.status}
                </td>
              </tr>
              <tr>
                <td className="border border-[#d6d6d6] bg-[#f2f4f8] px-3 py-2 font-semibold">
                  Constitution of Business
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2">{found.constitution}</td>
                <td className="border border-[#d6d6d6] bg-[#f2f4f8] px-3 py-2 font-semibold">
                  State Jurisdiction
                </td>
                <td className="border border-[#d6d6d6] px-3 py-2">
                  {found.district}, {found.stateName} ({found.stateCode})
                </td>
              </tr>
              <tr>
                <td className="border border-[#d6d6d6] bg-[#f2f4f8] px-3 py-2 font-semibold">
                  Principal Place of Business
                </td>
                <td colSpan={3} className="border border-[#d6d6d6] px-3 py-2">
                  {found.address}
                </td>
              </tr>
              <tr>
                <td className="border border-[#d6d6d6] bg-[#f2f4f8] px-3 py-2 font-semibold">
                  Dealing in Goods / Services
                </td>
                <td colSpan={3} className="border border-[#d6d6d6] px-3 py-2">
                  {found.hsnList.join(' | ')}
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
          <div className="border border-[#faebcc] bg-[#fcf8e3] px-4 py-3 text-[12px] text-[#8a6d3b]">
            No taxpayer details found for GSTIN <span className="font-mono font-semibold">{searchedGstin}</span>.
          </div>
        )}
      </div>
    </div>
  );
}
