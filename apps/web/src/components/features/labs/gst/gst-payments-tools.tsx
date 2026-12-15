'use client';

import { Fragment, useMemo, useState } from 'react';
import { Check, CreditCard, Globe2, Landmark, Smartphone, Wallet } from 'lucide-react';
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
import { rupeesInWords, validateGstin } from './gst-validation';
import {
  GstAlert,
  GstButton,
  GstDetailGrid,
  GstMandatoryNote,
  GstPageHeading,
  GstRadioOption,
  GstRedDot,
  GstSectionTitle,
  gstInputClass,
  gstInputErrorClass,
  gstTableClass,
  gstTdClass,
  gstThClass,
} from './gst-portal-ui';

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

const ZERO_HEADS: GstTaxHeads = { igst: 0, cgst: 0, sgst: 0, cess: 0 };
/** Over-the-counter challans may not exceed this amount per tax period (as on the real portal). */
const OTC_LIMIT = 10000;
const DEMO_OTP = '123456';

type DepositColumn = 'tax' | 'interest' | 'penalty' | 'fee' | 'other';
const DEPOSIT_COLUMNS: { key: DepositColumn; label: string }[] = [
  { key: 'tax', label: 'Tax ( ₹)' },
  { key: 'interest', label: 'Interest ( ₹)' },
  { key: 'penalty', label: 'Penalty ( ₹)' },
  { key: 'fee', label: 'Fees ( ₹)' },
  { key: 'other', label: 'Other ( ₹)' },
];

type ModeKey = 'E-Payment' | 'Over The Counter' | 'NEFT/RTGS';
const MODE_TO_RECORD: Record<ModeKey, GstChallanRecord['paymentMode']> = {
  'E-Payment': 'E-Payment (Net Banking / UPI)',
  'Over The Counter': 'Over the Counter (OTC)',
  'NEFT/RTGS': 'NEFT / RTGS',
};
const RECORD_TO_MODE: Record<GstChallanRecord['paymentMode'], ModeKey> = {
  'E-Payment (Net Banking / UPI)': 'E-Payment',
  'Over the Counter (OTC)': 'Over The Counter',
  'NEFT / RTGS': 'NEFT/RTGS',
};

const PRACTICE_BANKS = [
  'Practice Bank A (Demo)',
  'Practice Bank B (Demo)',
  'Practice Co-operative Bank (Demo)',
  'Practice Payments Bank (Demo)',
];

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '').slice(0, 11);
  return cleaned ? Number(cleaned) : 0;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function formatDate(d: Date) {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function formatDateTime(d: Date) {
  return `${formatDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** CPIN: 14 digits = YY + MM + state code + 8-digit running number. */
function generateCpin(stateCode: string): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  return `${yy}${pad(now.getMonth() + 1)}${stateCode}${String(
    Math.floor(10000000 + Math.random() * 90000000),
  )}`;
}

/** CIN: CPIN followed by a 4-letter bank code. */
function generateCin(cpin: string): string {
  return `${cpin}PRAC`;
}

function generateBrn(): string {
  return `PRB${String(Math.floor(1000000000 + Math.random() * 9000000000))}`;
}

let challanSeq = 700;
function nextChallanId(): string {
  challanSeq += 1;
  return `ch-${Date.now()}-${challanSeq}`;
}

function headsOf(record: GstChallanRecord, column: DepositColumn): GstTaxHeads {
  if (column === 'penalty') return record.penalty ?? ZERO_HEADS;
  if (column === 'other') return record.other ?? ZERO_HEADS;
  return record[column];
}

function maskedEmail(username: string) {
  return `${username.slice(0, 2).toUpperCase()}XXXXXXX@XXXXXX.IN`;
}

function taxpayerDetails(portal: GstFullPortalState) {
  const p = portal.profile;
  return [
    { label: 'GSTIN/Other Id', value: <span className="font-mono">{p.gstin}</span> },
    { label: 'Email Address', value: maskedEmail(p.username) },
    { label: 'Mobile Number', value: '9XXXXX0001' },
    { label: 'Name', value: p.legalName },
    { label: 'Address', value: p.address },
  ];
}

/** Read-only "Details of Deposit" table, as on the generated challan and the receipt. */
function DepositSummaryTable({
  record,
  stateName,
}: {
  record: GstChallanRecord;
  stateName: string;
}) {
  const rows: { key: keyof GstTaxHeads; label: string }[] = [
    { key: 'cgst', label: 'CGST(0005)' },
    { key: 'igst', label: 'IGST(0008)' },
    { key: 'cess', label: 'CESS(0009)' },
    { key: 'sgst', label: `${stateName} SGST(0006)` },
  ];
  return (
    <div className="overflow-x-auto">
      <table className={gstTableClass}>
        <thead>
          <tr>
            <th className={gstThClass} />
            {DEPOSIT_COLUMNS.map((c) => (
              <th key={c.key} className={gstThClass}>
                {c.label}
              </th>
            ))}
            <th className={gstThClass}>Total ( ₹)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const total = DEPOSIT_COLUMNS.reduce(
              (sum, c) => sum + headsOf(record, c.key)[row.key],
              0,
            );
            return (
              <tr key={row.key}>
                <td className={`${gstTdClass} font-bold`}>{row.label}</td>
                {DEPOSIT_COLUMNS.map((c) => (
                  <td key={c.key} className={`${gstTdClass} text-right`}>
                    {headsOf(record, c.key)[row.key].toLocaleString('en-IN')}
                  </td>
                ))}
                <td className={`${gstTdClass} text-right`}>{total.toLocaleString('en-IN')}</td>
              </tr>
            );
          })}
          <tr>
            <td className={`${gstTdClass} font-bold`}>Total Challan Amount:</td>
            <td colSpan={6} className={`${gstTdClass} font-bold`}>
              ₹ {record.totalAmount.toLocaleString('en-IN')} /-
            </td>
          </tr>
          <tr>
            <td className={`${gstTdClass} font-bold`}>Total Challan Amount (In Words):</td>
            <td colSpan={6} className={`${gstTdClass} font-bold`}>
              {rupeesInWords(record.totalAmount)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// =============================================================================
// 1. CREATE CHALLAN (FORM GST PMT-06): Reason → Create → Generated → Bank → Receipt
// =============================================================================

type ChallanStep = 'reason' | 'create' | 'generated' | 'bank' | 'receipt';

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
  const isQuarterly = portal.profile.filingFrequency !== 'Monthly';
  const stateName = portal.profile.stateName;

  const [step, setStep] = useState<ChallanStep>(prefillTax ? 'create' : 'reason');
  const [reason, setReason] = useState<'quarterly' | 'other'>('other');
  const [reasonText, setReasonText] = useState(
    prefillTax ? 'GSTR-3B liability (shortfall in cash)' : 'Any other payment',
  );
  const [deposit, setDeposit] = useState<Record<DepositColumn, GstTaxHeads>>({
    tax: prefillTax ?? ZERO_HEADS,
    interest: ZERO_HEADS,
    penalty: ZERO_HEADS,
    fee: ZERO_HEADS,
    other: ZERO_HEADS,
  });
  const [mode, setMode] = useState<ModeKey | null>(null);
  const [remitBank, setRemitBank] = useState(PRACTICE_BANKS[0]);
  const [challan, setChallan] = useState<GstChallanRecord | null>(null);
  const [ePayMode, setEPayMode] = useState<GstChallanRecord['ePaymentMode'] | null>(null);
  const [payBank, setPayBank] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');

  const heads: { key: keyof GstTaxHeads; label: string }[] = [
    { key: 'cgst', label: 'CGST(0005)' },
    { key: 'igst', label: 'IGST(0008)' },
    { key: 'cess', label: 'CESS(0009)' },
    { key: 'sgst', label: `${stateName} SGST(0006)` },
  ];

  const rowTotal = (head: keyof GstTaxHeads) =>
    DEPOSIT_COLUMNS.reduce((sum, c) => sum + deposit[c.key][head], 0);
  const grandTotal = DEPOSIT_COLUMNS.reduce((sum, c) => sum + sumTaxHeads(deposit[c.key]), 0);
  const otcBlocked = mode === 'Over The Counter' && grandTotal > OTC_LIMIT;
  const canGenerate = grandTotal > 0 && mode !== null && !otcBlocked;

  const buildRecord = (status: GstChallanRecord['status']): GstChallanRecord => {
    const now = new Date();
    const expiry = new Date(now.getTime() + 15 * 86400000);
    const cpin = generateCpin(portal.profile.stateCode);
    return {
      id: nextChallanId(),
      cpin,
      cin: '',
      createdDate: formatDate(now),
      generatedAt: formatDateTime(now),
      expiryDate: formatDate(expiry),
      status,
      paymentMode: MODE_TO_RECORD[mode ?? 'E-Payment'],
      bankName: mode === 'E-Payment' ? '' : remitBank,
      reason: reasonText,
      tax: { ...deposit.tax },
      interest: { ...deposit.interest },
      penalty: { ...deposit.penalty },
      fee: { ...deposit.fee },
      other: { ...deposit.other },
      totalAmount: grandTotal,
    };
  };

  const resetForm = () => {
    setDeposit({
      tax: ZERO_HEADS,
      interest: ZERO_HEADS,
      penalty: ZERO_HEADS,
      fee: ZERO_HEADS,
      other: ZERO_HEADS,
    });
    setMode(null);
    setEPayMode(null);
    setPayBank('');
    setAgreed(false);
    setOtp('');
    setOtpError('');
    onClearPrefill();
  };

  const handleSave = () => {
    if (grandTotal <= 0) {
      toast({ title: 'Enter challan amount', variant: 'destructive' });
      return;
    }
    const record = { ...buildRecord('Saved'), cpin: '' };
    onChangePortal((prev) => ({ ...prev, challans: [record, ...prev.challans] }));
    toast({
      title: 'Challan saved',
      description: 'You can find it under Services > Payments > Challan History.',
    });
  };

  const handleGenerate = () => {
    if (!canGenerate) return;
    const record = buildRecord('Pending');
    onChangePortal((prev) => ({ ...prev, challans: [record, ...prev.challans] }));
    setChallan(record);
    setStep('generated');
    window.scrollTo({ top: 0 });
  };

  const handleMakePayment = () => {
    if (!challan || !ePayMode || !payBank || !agreed) return;
    setOtp('');
    setOtpError('');
    setStep('bank');
    window.scrollTo({ top: 0 });
  };

  const completePayment = (record: GstChallanRecord, bank: string) => {
    const today = formatDate(new Date());
    const paid: GstChallanRecord = {
      ...record,
      status: 'Paid',
      cin: generateCin(record.cpin),
      brn: generateBrn(),
      paidDate: today,
      bankName: bank,
      ePaymentMode: record.paymentMode === 'E-Payment (Net Banking / UPI)' ? ePayMode ?? undefined : undefined,
    };
    const credit: GstTaxHeads = {
      igst: DEPOSIT_COLUMNS.reduce((s, c) => s + headsOf(record, c.key).igst, 0),
      cgst: DEPOSIT_COLUMNS.reduce((s, c) => s + headsOf(record, c.key).cgst, 0),
      sgst: DEPOSIT_COLUMNS.reduce((s, c) => s + headsOf(record, c.key).sgst, 0),
      cess: DEPOSIT_COLUMNS.reduce((s, c) => s + headsOf(record, c.key).cess, 0),
    };
    onChangePortal((prev) => ({
      ...prev,
      cashLedger: {
        igst: prev.cashLedger.igst + credit.igst,
        cgst: prev.cashLedger.cgst + credit.cgst,
        sgst: prev.cashLedger.sgst + credit.sgst,
        cess: prev.cashLedger.cess + credit.cess,
      },
      cashTransactions: [
        {
          id: `cash-${record.id}`,
          date: today,
          refNo: `CPIN${record.cpin}`,
          description: `PMT-06 Challan Deposit (CIN ${paid.cin})`,
          type: 'Credit',
          ...credit,
        },
        ...prev.cashTransactions,
      ],
      challans: prev.challans.map((c) => (c.id === record.id ? paid : c)),
    }));
    setChallan(paid);
    setStep('receipt');
    window.scrollTo({ top: 0 });
  };

  const handleBankPay = () => {
    if (!challan) return;
    if (otp.trim() !== DEMO_OTP) {
      setOtpError(`Enter the practice OTP ${DEMO_OTP} to authorise the payment.`);
      return;
    }
    completePayment(challan, payBank);
  };

  // ---- Step: Reason for Challan --------------------------------------------
  if (step === 'reason') {
    return (
      <div className="mx-auto max-w-[760px] pb-6 text-[14px] text-[#212121]">
        <GstPageHeading right={<GstMandatoryNote />}>Reason For Challan</GstPageHeading>
        <p className="mb-2">
          Reason
          <GstRedDot />
        </p>
        <div className="flex flex-col gap-2">
          <GstRadioOption
            name="challan-reason"
            checked={reason === 'quarterly'}
            onChange={() => setReason('quarterly')}
            disabled={!isQuarterly}
            label="Monthly payment for quarterly return"
          />
          <GstRadioOption
            name="challan-reason"
            checked={reason === 'other'}
            onChange={() => setReason('other')}
            label="Any other payment"
          />
        </div>
        {!isQuarterly && (
          <p className="mt-3 text-[13px] text-[#616161]">
            <span className="font-bold">Note:</span> Your filing preference is Monthly, so you
            cannot generate a challan with the reason &ldquo;Monthly payment for quarterly
            return&rdquo;.
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-between gap-3">
          <GstButton variant="default" onClick={() => onNavigate('challan-history')}>
            Challan History
          </GstButton>
          <GstButton
            onClick={() => {
              setReasonText(
                reason === 'quarterly' ? 'Monthly payment for quarterly return' : 'Any other payment',
              );
              setStep('create');
            }}
          >
            Proceed
          </GstButton>
        </div>
      </div>
    );
  }

  // ---- Step: Create Challan ------------------------------------------------
  if (step === 'create') {
    return (
      <div className="pb-6 text-[14px] text-[#212121]">
        <GstSectionTitle>Details of Taxpayer</GstSectionTitle>
        <GstDetailGrid items={taxpayerDetails(portal)} />

        <GstSectionTitle action={{ label: 'Edit Reason', onClick: () => setStep('reason') }}>
          Reason For Challan
        </GstSectionTitle>
        <GstDetailGrid items={[{ label: 'Reason', value: reasonText }]} columns={2} />

        <GstSectionTitle>Details of Deposit</GstSectionTitle>
        <div className="mt-3 overflow-x-auto">
          <table className={gstTableClass}>
            <thead>
              <tr>
                <th className={gstThClass} />
                {DEPOSIT_COLUMNS.map((c) => (
                  <th key={c.key} className={gstThClass}>
                    {c.label}
                  </th>
                ))}
                <th className={gstThClass}>Total ( ₹)</th>
              </tr>
            </thead>
            <tbody>
              {heads.map((row) => (
                <tr key={row.key}>
                  <td className={`${gstTdClass} w-[110px] font-bold`}>{row.label}</td>
                  {DEPOSIT_COLUMNS.map((c) => (
                    <td key={c.key} className={gstTdClass}>
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`${row.label} ${c.label}`}
                        value={deposit[c.key][row.key] || ''}
                        onChange={(e) => {
                          const value = parseAmount(e.target.value);
                          setDeposit((prev) => ({
                            ...prev,
                            [c.key]: { ...prev[c.key], [row.key]: value },
                          }));
                        }}
                        className={`${gstInputClass} min-w-[80px] text-right`}
                      />
                    </td>
                  ))}
                  <td className={gstTdClass}>
                    <input
                      type="text"
                      readOnly
                      tabIndex={-1}
                      aria-label={`${row.label} total`}
                      value={rowTotal(row.key).toLocaleString('en-IN')}
                      className={`${gstInputClass} min-w-[90px] bg-[#EEEEEE] text-right`}
                    />
                  </td>
                </tr>
              ))}
              <tr>
                <td className={`${gstTdClass} font-bold`}>Total Challan Amount:</td>
                <td colSpan={6} className={`${gstTdClass} font-bold`}>
                  ₹ {grandTotal.toLocaleString('en-IN')} /-
                </td>
              </tr>
              <tr>
                <td className={`${gstTdClass} font-bold`}>Total Challan Amount (In Words):</td>
                <td colSpan={6} className={`${gstTdClass} font-bold`}>
                  {rupeesInWords(grandTotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-6">
          <p className="mb-2 text-[16px] text-[#0B1E59]">
            Payment Modes
            <GstRedDot />
          </p>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <ul className="w-full max-w-[220px] border border-[#CCCCCC] bg-[#F5F5F5] text-[14px]">
              {(
                [
                  { key: 'E-Payment', icon: CreditCard },
                  { key: 'Over The Counter', icon: Wallet },
                  { key: 'NEFT/RTGS', icon: Globe2 },
                ] as const
              ).map((item) => (
                <li key={item.key} className="border-b border-[#DDDDDD] last:border-b-0">
                  <button
                    type="button"
                    aria-pressed={mode === item.key}
                    onClick={() => setMode(item.key)}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left ${
                      mode === item.key ? 'bg-white' : 'hover:bg-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <item.icon className="h-3.5 w-3.5" />
                      {item.key}
                    </span>
                    {mode === item.key && <Check className="h-4 w-4" />}
                  </button>
                </li>
              ))}
            </ul>

            {mode && mode !== 'E-Payment' && !otcBlocked && (
              <div className="w-full max-w-[360px]">
                <label htmlFor="challan-remit-bank" className="mb-[5px] inline-block">
                  {mode === 'Over The Counter' ? 'Name of Bank' : 'Remitting Bank'}
                  <GstRedDot />
                </label>
                <select
                  id="challan-remit-bank"
                  value={remitBank}
                  onChange={(e) => setRemitBank(e.target.value)}
                  className={gstInputClass}
                >
                  {PRACTICE_BANKS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {otcBlocked && (
            <p className="mt-2 max-w-[260px] border border-[#E50000] p-1.5 text-[12px] text-[#E50000]">
              This payment mode is not available for Challans exceeding Rs. 10,000/-. Please make
              payment using other payment modes.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <GstButton onClick={() => setStep('reason')}>Edit Reason</GstButton>
          <GstButton variant="default" onClick={handleSave} disabled={grandTotal <= 0}>
            Save
          </GstButton>
          <GstButton onClick={handleGenerate} disabled={!canGenerate}>
            Generate Challan
          </GstButton>
        </div>
      </div>
    );
  }

  if (!challan) return null;

  const isEPayment = challan.paymentMode === 'E-Payment (Net Banking / UPI)';

  // ---- Step: Practice bank page -------------------------------------------
  if (step === 'bank') {
    return (
      <div className="mx-auto max-w-[620px] pb-8 text-[14px] text-[#212121]">
        <div className="border border-[#CCCCCC] bg-white">
          <div className="flex items-center justify-between bg-[#3A3A3A] px-4 py-3 text-white">
            <span className="inline-flex items-center gap-2 font-bold">
              <Landmark className="h-5 w-5" />
              {payBank}
            </span>
            <span className="rounded-[3px] bg-[#f5c26b] px-2 py-0.5 text-[11px] font-bold uppercase text-[#3A3A3A]">
              Practice bank page
            </span>
          </div>
          <div className="space-y-4 p-5">
            <GstAlert tone="warning">
              This is a pretend bank page for training. No money moves and no real bank is
              contacted.
            </GstAlert>
            <GstDetailGrid
              columns={2}
              items={[
                { label: 'Merchant', value: 'GST Practice Portal' },
                { label: 'Payment Mode', value: ePayMode },
                { label: 'CPIN', value: <span className="font-mono">{challan.cpin}</span> },
                { label: 'Amount', value: formatGstRupee(challan.totalAmount) },
              ]}
            />
            <div>
              <label htmlFor="bank-otp" className="mb-[5px] inline-block">
                Enter OTP sent to your registered mobile
                <GstRedDot />
              </label>
              <input
                id="bank-otp"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, ''));
                  setOtpError('');
                }}
                placeholder={`Practice OTP: ${DEMO_OTP}`}
                className={`${gstInputClass} max-w-[220px] font-mono ${otpError ? gstInputErrorClass : ''}`}
              />
              {otpError && <p className="mt-1 text-[12px] text-[#A94442]">{otpError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <GstButton
                variant="default"
                onClick={() => {
                  setStep('generated');
                  toast({
                    title: 'Payment cancelled',
                    description: 'The challan is still valid until its expiry date.',
                  });
                }}
              >
                Cancel
              </GstButton>
              <GstButton onClick={handleBankPay}>Pay {formatGstRupee(challan.totalAmount)}</GstButton>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---- Step: Generated challan / Payment receipt ---------------------------
  const isReceipt = step === 'receipt';

  return (
    <div className="pb-6 text-[14px] text-[#212121]">
      {isReceipt ? (
        <GstAlert tone="success">
          <strong>Payment successful.</strong> Your Electronic Cash Ledger has been credited.
        </GstAlert>
      ) : (
        <GstAlert tone="success">
          <strong>Challan successfully generated.</strong>
        </GstAlert>
      )}

      <GstSectionTitle>{isReceipt ? 'Payment Receipt' : 'GST Challan'}</GstSectionTitle>
      <GstDetailGrid
        items={[
          { label: 'CPIN', value: <span className="font-mono">{challan.cpin}</span> },
          { label: 'Challan Generation Date', value: challan.generatedAt ?? challan.createdDate },
          ...(isReceipt
            ? [
                { label: 'CIN', value: <span className="font-mono">{challan.cin}</span> },
                { label: 'Bank Reference Number (BRN)', value: <span className="font-mono">{challan.brn}</span> },
                { label: 'Payment Date', value: challan.paidDate ?? '' },
                { label: 'Bank Name', value: challan.bankName },
                {
                  label: 'Mode of Payment',
                  value: challan.ePaymentMode
                    ? `E-Payment (${challan.ePaymentMode})`
                    : RECORD_TO_MODE[challan.paymentMode],
                },
              ]
            : [
                { label: 'Challan Expiry Date', value: challan.expiryDate ?? '' },
                { label: 'Mode of Payment :-', value: RECORD_TO_MODE[challan.paymentMode] },
              ]),
        ]}
      />

      <GstSectionTitle>Details Of Taxpayer</GstSectionTitle>
      <GstDetailGrid items={taxpayerDetails(portal)} />

      <GstSectionTitle>Reason For Challan</GstSectionTitle>
      <GstDetailGrid items={[{ label: 'Reason', value: challan.reason ?? 'Any other payment' }]} columns={2} />

      <GstSectionTitle>Details of Deposit</GstSectionTitle>
      <div className="mt-3">
        <DepositSummaryTable record={challan} stateName={stateName} />
      </div>

      {!isReceipt && isEPayment && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-[220px_1fr]">
          <div>
            <p className="mb-2 text-[14px]">
              Select Mode of E-Payment
              <GstRedDot />
            </p>
            <ul className="border border-[#CCCCCC] bg-[#F5F5F5]">
              {(
                [
                  { key: 'Net Banking', icon: Landmark },
                  { key: 'UPI', icon: Smartphone },
                  { key: 'Credit / Debit Card', icon: CreditCard },
                ] as const
              ).map((item) => (
                <li key={item.key} className="border-b border-[#DDDDDD] last:border-b-0">
                  <button
                    type="button"
                    aria-pressed={ePayMode === item.key}
                    onClick={() => {
                      setEPayMode(item.key);
                      setPayBank('');
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left ${
                      ePayMode === item.key ? 'bg-white' : 'hover:bg-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <item.icon className="h-3.5 w-3.5" />
                      {item.key}
                    </span>
                    {ePayMode === item.key && <Check className="h-4 w-4" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {ePayMode && (
            <div className="space-y-3">
              <div>
                <label htmlFor="epay-bank" className="mb-[5px] inline-block">
                  {ePayMode === 'Net Banking'
                    ? 'Select Bank'
                    : ePayMode === 'UPI'
                      ? 'Select UPI Payment Gateway'
                      : 'Select Payment Gateway'}
                  <GstRedDot />
                </label>
                <select
                  id="epay-bank"
                  value={payBank}
                  onChange={(e) => setPayBank(e.target.value)}
                  className={`${gstInputClass} max-w-[360px]`}
                >
                  <option value="">Select</option>
                  {PRACTICE_BANKS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-start gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4"
                />
                I agree to the Terms and Conditions of the bank / payment gateway (practice).
              </label>
            </div>
          )}
        </div>
      )}

      {!isReceipt && !isEPayment && (
        <div className="mt-6">
          <GstAlert tone="info">
            {challan.paymentMode === 'Over the Counter (OTC)'
              ? `Print this challan and pay it at ${challan.bankName} by cash, cheque or demand draft before ${challan.expiryDate}.`
              : `Print this challan and give the mandate form to ${challan.bankName} to remit by NEFT/RTGS before ${challan.expiryDate}.`}{' '}
            For practice, use the button below to pretend the bank has received the payment.
          </GstAlert>
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <GstButton variant="default" onClick={() => window.print()}>
          Download
        </GstButton>
        {!isReceipt && isEPayment && (
          <GstButton onClick={handleMakePayment} disabled={!ePayMode || !payBank || !agreed}>
            Make Payment
          </GstButton>
        )}
        {!isReceipt && !isEPayment && (
          <GstButton onClick={() => completePayment(challan, challan.bankName)}>
            Simulate Bank Remittance
          </GstButton>
        )}
        {isReceipt && (
          <>
            <GstButton variant="default" onClick={() => onNavigate('ledgers')}>
              View Cash Ledger
            </GstButton>
            <GstButton
              onClick={() => {
                resetForm();
                setChallan(null);
                setStep('reason');
              }}
            >
              Create New Challan
            </GstButton>
          </>
        )}
      </div>

      <div className="mt-5 space-y-1 text-[13px] text-[#212121]">
        <p>
          <span className="font-bold">ⓘ</span> Challan generated will automatically expire after
          15 days from the date of generation if no payment is made against it.
        </p>
        <p>
          <span className="font-bold">ⓘ</span> If an amount is deducted from your bank account
          but not reflected in the Electronic Cash Ledger, you may raise a grievance (GST PMT-07).
        </p>
      </div>
    </div>
  );
}

// =============================================================================
// 2. CHALLAN HISTORY (`challan-history`)
// =============================================================================
export function GstChallanHistoryView({
  portal,
  onNavigate,
}: {
  portal: GstFullPortalState;
  onNavigate: (target: GstPortalModuleTarget) => void;
}) {
  const [by, setBy] = useState<'cpin' | 'all'>('all');
  const [cpinInput, setCpinInput] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [opened, setOpened] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      portal.challans.filter((c) =>
        by === 'cpin' && query ? c.cpin === query : true,
      ),
    [portal.challans, by, query],
  );

  const statusLabel = (c: GstChallanRecord) => {
    if (c.status === 'Paid') return 'PAID';
    if (c.status === 'Saved') return 'SAVED';
    return 'NOT PAID';
  };

  return (
    <div className="pb-6 text-[14px] text-[#212121]">
      <GstPageHeading right={<GstMandatoryNote />}>Challan History</GstPageHeading>
      <div className="flex flex-wrap gap-6">
        <GstRadioOption name="challan-search" checked={by === 'all'} onChange={() => setBy('all')} label="All challans" />
        <GstRadioOption name="challan-search" checked={by === 'cpin'} onChange={() => setBy('cpin')} label="Search By CPIN" />
      </div>
      {by === 'cpin' && (
        <div className="mt-3 flex max-w-[520px] flex-wrap items-start gap-2">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="history-cpin" className="mb-[5px] inline-block">
              CPIN
              <GstRedDot />
            </label>
            <input
              id="history-cpin"
              inputMode="numeric"
              maxLength={14}
              value={cpinInput}
              onChange={(e) => {
                setCpinInput(e.target.value.replace(/\D/g, ''));
                setError('');
              }}
              placeholder="Enter CPIN"
              className={`${gstInputClass} font-mono ${error ? gstInputErrorClass : ''}`}
            />
            {error && <p className="mt-1 text-[12px] text-[#A94442]">{error}</p>}
          </div>
          <GstButton
            className="mt-[25px]"
            onClick={() => {
              if (cpinInput.length !== 14) {
                setError('CPIN must be of 14 digits.');
                return;
              }
              setQuery(cpinInput);
            }}
          >
            Search
          </GstButton>
        </div>
      )}

      <div className="mt-5 overflow-x-auto">
        <table className={gstTableClass}>
          <thead>
            <tr>
              <th className={gstThClass}>CPIN</th>
              <th className={gstThClass}>Created On</th>
              <th className={gstThClass}>Amount (₹)</th>
              <th className={gstThClass}>Mode</th>
              <th className={gstThClass}>Challan Status</th>
              <th className={gstThClass}>Deposit Date</th>
              <th className={gstThClass}>CIN</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className={`${gstTdClass} text-center text-[#616161]`}>
                  No records found.
                </td>
              </tr>
            ) : (
              rows.map((c) => (
                <Fragment key={c.id}>
                  <tr>
                    <td className={`${gstTdClass} font-mono`}>
                      {c.cpin ? (
                        <button
                          type="button"
                          onClick={() => setOpened(opened === c.id ? null : c.id)}
                          className="text-[#337AB7] hover:underline"
                        >
                          {c.cpin}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={gstTdClass}>{c.createdDate}</td>
                    <td className={`${gstTdClass} text-right`}>{c.totalAmount.toLocaleString('en-IN')}</td>
                    <td className={gstTdClass}>{RECORD_TO_MODE[c.paymentMode]}</td>
                    <td
                      className={`${gstTdClass} font-bold ${
                        c.status === 'Paid' ? 'text-[#3C763D]' : 'text-[#A94442]'
                      }`}
                    >
                      {statusLabel(c)}
                    </td>
                    <td className={gstTdClass}>{c.paidDate ?? '—'}</td>
                    <td className={`${gstTdClass} font-mono`}>{c.cin || '—'}</td>
                  </tr>
                  {opened === c.id && (
                    <tr>
                      <td colSpan={7} className={`${gstTdClass} bg-[#FAFAFA]`}>
                        <DepositSummaryTable record={c} stateName={portal.profile.stateName} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex justify-end">
        <GstButton onClick={() => onNavigate('create-challan')}>Create Challan</GstButton>
      </div>
    </div>
  );
}

// =============================================================================
// 3. TRACK APPLICATION STATUS (`track-status`)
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
      status: 'Filed',
    })),
  ];

  const [by, setBy] = useState<'arn' | 'srn'>('arn');
  const [arnInput, setArnInput] = useState('');
  const [error, setError] = useState('');
  const [searched, setSearched] = useState<string | null>(null);
  const match = searched
    ? allArns.find((item) => item.arn.toUpperCase() === searched.toUpperCase())
    : undefined;

  const handleSearch = () => {
    const value = arnInput.trim().toUpperCase();
    if (!value) {
      setError(by === 'arn' ? 'ARN is mandatory.' : 'SRN/FRN is mandatory.');
      return;
    }
    if (by === 'arn' && !/^[A-Z]{2}[0-9]{2}[0-9]{4}[0-9A-Z]{7}$/.test(value)) {
      setError('Enter a valid ARN (15 characters, e.g. AA3203260012345).');
      return;
    }
    setError('');
    setSearched(value);
  };

  return (
    <div className="pb-6 text-[14px] text-[#212121]">
      <GstPageHeading right={<GstMandatoryNote />}>Track Application Status</GstPageHeading>
      <div className="flex gap-6">
        <GstRadioOption name="track-by" checked={by === 'arn'} onChange={() => setBy('arn')} label="ARN" />
        <GstRadioOption name="track-by" checked={by === 'srn'} onChange={() => setBy('srn')} label="SRN/FRN" />
      </div>

      <div className="mt-4 max-w-[540px]">
        <label htmlFor="track-arn" className="mb-[5px] inline-block">
          {by === 'arn' ? 'ARN' : 'SRN/FRN'}
          <GstRedDot />
        </label>
        <input
          id="track-arn"
          maxLength={15}
          value={arnInput}
          onChange={(e) => {
            setArnInput(e.target.value.toUpperCase());
            setError('');
          }}
          placeholder={by === 'arn' ? 'Enter ARN' : 'Enter SRN/FRN'}
          className={`${gstInputClass} font-mono ${error ? gstInputErrorClass : ''}`}
        />
        {error && <p className="mt-1 text-[12px] text-[#A94442]">{error}</p>}
      </div>
      <GstButton className="mt-4" onClick={handleSearch}>
        Search
      </GstButton>

      {allArns.length > 0 && (
        <p className="mt-4 text-[12px] text-[#616161]">
          Practice ARNs from this session:{' '}
          {allArns.slice(0, 4).map((a, i) => (
            <Fragment key={`${a.arn}-${a.formType}`}>
              {i > 0 && ', '}
              <button
                type="button"
                onClick={() => {
                  setBy('arn');
                  setArnInput(a.arn);
                  setError('');
                  setSearched(a.arn);
                }}
                className="font-mono text-[#337AB7] hover:underline"
              >
                {a.arn}
              </button>
            </Fragment>
          ))}
        </p>
      )}

      {searched && (
        <div className="mt-6">
          {match ? (
            <table className={gstTableClass}>
              <thead>
                <tr>
                  <th className={gstThClass}>ARN</th>
                  <th className={gstThClass}>Form No.</th>
                  <th className={gstThClass}>Form Description</th>
                  <th className={gstThClass}>Submission Date</th>
                  <th className={gstThClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className={`${gstTdClass} font-mono`}>{match.arn}</td>
                  <td className={gstTdClass}>{match.formType.split(' (')[0]}</td>
                  <td className={gstTdClass}>{match.formType}</td>
                  <td className={gstTdClass}>{match.date}</td>
                  <td className={`${gstTdClass} font-bold`}>{match.status}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <GstAlert tone="danger">
              No record found for the {by === 'arn' ? 'ARN' : 'SRN/FRN'}{' '}
              <span className="font-mono">{searched}</span>.
            </GstAlert>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// 4. SEARCH TAXPAYER BY GSTIN/UIN (`search-taxpayer`)
// =============================================================================
export function GstSearchTaxpayerView({ portal: _portal }: { portal: GstFullPortalState }) {
  const [gstinInput, setGstinInput] = useState('');
  const [error, setError] = useState('');
  const [searched, setSearched] = useState<string | null>(null);

  const found = searched
    ? DEMO_SEARCHABLE_TAXPAYERS.find((t) => t.gstin === searched)
    : undefined;

  const handleSearch = () => {
    const value = gstinInput.trim().toUpperCase();
    const problem = validateGstin(value);
    if (problem) {
      setError(problem);
      setSearched(null);
      return;
    }
    setError('');
    setSearched(value);
  };

  return (
    <div className="pb-6 text-[14px] text-[#212121]">
      <GstPageHeading right={<GstMandatoryNote />}>Search Taxpayer</GstPageHeading>
      <div className="max-w-[540px]">
        <label htmlFor="search-gstin" className="mb-[10px] inline-block">
          GSTIN/UIN of the Taxpayer
          <GstRedDot />
        </label>
        <input
          id="search-gstin"
          maxLength={15}
          value={gstinInput}
          onChange={(e) => {
            setGstinInput(e.target.value.toUpperCase());
            setError('');
          }}
          placeholder="Enter GSTIN/UIN of the Taxpayer"
          className={`${gstInputClass} font-mono ${error ? gstInputErrorClass : ''}`}
        />
        {error && <p className="mt-1 text-[12px] text-[#A94442]">{error}</p>}
      </div>
      <GstButton className="mt-6" onClick={handleSearch}>
        Search
      </GstButton>

      <p className="mt-4 text-[12px] text-[#616161]">
        Practice GSTINs:{' '}
        {DEMO_SEARCHABLE_TAXPAYERS.map((t, i) => (
          <Fragment key={t.gstin}>
            {i > 0 && ', '}
            <button
              type="button"
              onClick={() => {
                setGstinInput(t.gstin);
                setError('');
                setSearched(t.gstin);
              }}
              className="font-mono text-[#337AB7] hover:underline"
            >
              {t.gstin}
            </button>
          </Fragment>
        ))}
      </p>

      {searched && !found && (
        <div className="mt-6">
          <GstAlert tone="danger">
            No records found for the GSTIN/UIN <span className="font-mono">{searched}</span>.
          </GstAlert>
        </div>
      )}

      {found && (
        <div className="mt-8">
          <h2 className="mb-3 text-[18px] font-medium text-[#0B1E59]">
            Search Result based on GSTIN/UIN : <span className="font-mono">{found.gstin}</span>
          </h2>
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
            {[
              { label: 'Legal Name of Business', value: found.legalName },
              { label: 'Trade Name', value: found.tradeName },
              { label: 'Effective Date of registration', value: found.registrationDate },
              { label: 'Constitution of Business', value: found.constitution },
              { label: 'GSTIN / UIN Status', value: found.status },
              { label: 'Taxpayer Type', value: found.taxpayerType },
              {
                label: 'Administrative Office',
                value: `State - ${found.stateName}, District - ${found.district}`,
              },
              { label: 'Other Office', value: 'Centre - Practice Commissionerate' },
              { label: 'Principal Place of Business', value: found.address },
            ].map((item) => (
              <div key={item.label}>
                <p>
                  <strong>{item.label}</strong>
                </p>
                <p className="mt-1">{item.value}</p>
              </div>
            ))}
          </div>

          <h3 className="mt-6 text-[16px] font-medium text-[#0B1E59]">
            Nature of Business Activities
          </h3>
          <ol className="mt-2 list-decimal pl-6">
            <li>Wholesale Business</li>
            <li>Retail Business</li>
          </ol>

          <h3 className="mt-6 text-[18px] font-medium text-[#0B1E59]">
            Dealing In Goods and Services
          </h3>
          <table className={`${gstTableClass} mt-2`}>
            <thead>
              <tr>
                <th className={gstThClass}>Goods</th>
                <th className={gstThClass}>Services</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const goods = found.hsnList.filter((h) => !h.startsWith('99'));
                const services = found.hsnList.filter((h) => h.startsWith('99'));
                const count = Math.max(goods.length, services.length, 1);
                return Array.from({ length: count }, (_, i) => (
                  <tr key={i}>
                    <td className={gstTdClass}>{goods[i] ?? (i === 0 ? 'NA' : '')}</td>
                    <td className={gstTdClass}>{services[i] ?? (i === 0 ? 'NA' : '')}</td>
                  </tr>
                ));
              })()}
            </tbody>
          </table>
          <p className="mt-2 text-[13px]">
            <strong>HSN:</strong> Harmonized System of Nomenclature of Goods and Services
          </p>
        </div>
      )}
    </div>
  );
}
