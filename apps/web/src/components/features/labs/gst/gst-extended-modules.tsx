'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  Printer,
  QrCode,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { INDIA_STATES_AND_DISTRICTS, getGstCodeForState } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';
import {
  computeInvoiceTaxSplit,
  formatGstRupee,
  type GstEinvoiceRecord,
  type GstEwayBillRecord,
  type GstFullPortalState,
  type GstServiceApplicationRecord,
} from './gst-portal-types';
import { validateGstin } from './gst-validation';

let extCounter = 900;
function nextExtId(prefix: string): string {
  extCounter += 1;
  return `${prefix}-${extCounter}`;
}

function parseNum(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

function generate12DigitEwb(): string {
  return `3210${String(Math.floor(10000000 + Math.random() * 90000000))}`;
}

function generate64CharIrn(): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 64; i++) {
    out += hex[Math.floor(Math.random() * 16)];
  }
  return out;
}

function generateServiceArn(): string {
  return `AA320426${String(Math.floor(1000000 + Math.random() * 9000000))}`;
}

// =============================================================================
// 1. E-WAY BILL GENERATOR (FORM GST EWB-01)
// =============================================================================
export function GstEwayBillView({
  portal,
  onChangePortal,
}: {
  portal: GstFullPortalState;
  onChangePortal: (updater: (prev: GstFullPortalState) => GstFullPortalState) => void;
}) {
  const { toast } = useToast();
  const [supplyType, setSupplyType] = useState<'Outward' | 'Inward'>('Outward');
  const [docNo, setDocNo] = useState('');
  const [recipientGstin, setRecipientGstin] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [toState, setToState] = useState('Kerala');
  const [hsnCode, setHsnCode] = useState('');
  const [taxRate, setTaxRate] = useState<5 | 12 | 18 | 28>(18);
  const [taxableValue, setTaxableValue] = useState(0);
  const [transportMode, setTransportMode] = useState<'Road' | 'Rail' | 'Air' | 'Ship'>('Road');
  const [distanceKm, setDistanceKm] = useState(120);
  const [vehicleNo, setVehicleNo] = useState('');
  const [latestEwb, setLatestEwb] = useState<GstEwayBillRecord | null>(null);

  const toCode = getGstCodeForState(toState);
  const split = computeInvoiceTaxSplit(taxableValue, taxRate, portal.profile.stateCode, toCode);
  const totalValue = taxableValue + split.igst + split.cgst + split.sgst;
  const validityDays = Math.max(1, Math.ceil(Math.max(1, distanceKm) / 200));

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docNo.trim() || !recipientName.trim() || !hsnCode.trim() || taxableValue <= 0) {
      toast({
        title: 'Mandatory Fields Pending',
        description: 'Enter Document No., Recipient Name, HSN Code, and Taxable Value > 0.',
        variant: 'destructive',
      });
      return;
    }
    if (transportMode === 'Road' && !vehicleNo.trim()) {
      toast({
        title: 'Vehicle Number Required (Part B)',
        description: 'Enter Vehicle Registration Number (e.g., KL07CT4821) for Road transport.',
        variant: 'destructive',
      });
      return;
    }

    const recipientGstinError = recipientGstin.trim() ? validateGstin(recipientGstin) : null;
    if (recipientGstinError) {
      toast({
        title: 'Invalid Bill To GSTIN',
        description: `${recipientGstinError} Leave it blank for an unregistered person (URP).`,
        variant: 'destructive',
      });
      return;
    }

    const now = new Date();
    const validTill = new Date(now.getTime() + validityDays * 86400000);
    const record: GstEwayBillRecord = {
      id: nextExtId('ewb'),
      ewbNo: generate12DigitEwb(),
      generatedDate: now.toLocaleDateString('en-GB'),
      validUntil: validTill.toLocaleDateString('en-GB'),
      docNo: docNo.trim().toUpperCase(),
      supplyType,
      recipientGstin: recipientGstin.trim().toUpperCase() || 'URP',
      recipientName: recipientName.trim(),
      toState,
      hsnCode: hsnCode.trim(),
      taxableValue,
      totalInvoiceValue: totalValue,
      transportMode,
      distanceKm,
      vehicleNo: vehicleNo.trim().toUpperCase(),
    };

    onChangePortal((prev) => ({
      ...prev,
      ewayBills: [record, ...(prev.ewayBills ?? [])],
    }));

    setLatestEwb(record);
    // Clear all form fields cleanly after generation
    setDocNo('');
    setRecipientGstin('');
    setRecipientName('');
    setHsnCode('');
    setTaxableValue(0);
    setVehicleNo('');

    toast({
      title: 'E-Way Bill Generated (EWB-01)',
      description: `EWB No. ${record.ewbNo} valid until ${record.validUntil} (${validityDays} day(s)).`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[4px] border border-[#cbd5e1] bg-white p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
          <div>
            <h1 className="text-lg font-bold text-[#1b3c73]">
              Generate New E-Way Bill (Form GST EWB-01)
            </h1>
            <p className="text-xs text-[#4b5563]">
              Mandatory for movement of goods exceeding ₹50,000 • Validity: 1 day per 200 km
            </p>
          </div>
          <span className="rounded bg-amber-100 px-2.5 py-1 text-[10.5px] font-bold uppercase text-amber-900">
            E-Way Bill Practice
          </span>
        </div>

        {latestEwb && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <div className="font-bold">
                  E-Way Bill Generated — EWB No.{' '}
                  <span className="font-mono text-sm">{latestEwb.ewbNo}</span>
                </div>
                <div className="mt-0.5">
                  Doc: {latestEwb.docNo} • Value: {formatGstRupee(latestEwb.totalInvoiceValue)} •
                  Vehicle: {latestEwb.vehicleNo || latestEwb.transportMode} • Valid Until:{' '}
                  <strong>{latestEwb.validUntil}</strong>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-8 items-center gap-1 rounded border border-emerald-700 bg-white px-3 font-semibold text-emerald-900"
            >
              <Printer className="h-3.5 w-3.5" />
              Print EWB Slip
            </button>
          </div>
        )}

        <form onSubmit={handleGenerate} className="space-y-4 text-xs">
          {/* Part A: Document & Recipient Details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-bold text-[#111827]">Supply Type *</label>
              <select
                value={supplyType}
                onChange={(e) => setSupplyType(e.target.value as 'Outward' | 'Inward')}
                className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3"
              >
                <option value="Outward">Outward (Supply)</option>
                <option value="Inward">Inward (Purchase / Import)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#111827]">Document / Invoice No. *</label>
              <input
                type="text"
                value={docNo}
                onChange={(e) => setDocNo(e.target.value)}
                placeholder="e.g. MST/25-26/0201"
                className="h-9 w-full rounded border border-[#9ca3af] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#111827]">
                Bill To GSTIN (leave blank for URP)
              </label>
              <input
                type="text"
                maxLength={15}
                value={recipientGstin}
                onChange={(e) => setRecipientGstin(e.target.value.toUpperCase())}
                placeholder="32DEMO08812K1ZS"
                className="h-9 w-full rounded border border-[#9ca3af] px-3 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#111827]">Recipient Name *</label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. COCHIN PACKAGING INDUSTRIES"
                className="h-9 w-full rounded border border-[#9ca3af] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#111827]">Destination State *</label>
              <select
                value={toState}
                onChange={(e) => setToState(e.target.value)}
                className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3"
              >
                {INDIA_STATES_AND_DISTRICTS.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.gstCode}-{s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#111827]">HSN Code *</label>
              <input
                type="text"
                maxLength={8}
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 0904 or 8471"
                className="h-9 w-full rounded border border-[#9ca3af] px-3 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#111827]">Taxable Value (₹) *</label>
              <input
                type="text"
                inputMode="numeric"
                value={taxableValue || ''}
                onChange={(e) => setTaxableValue(parseNum(e.target.value))}
                placeholder="e.g. 75000"
                className="h-9 w-full rounded border border-[#9ca3af] px-3 text-right"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#111827]">GST Rate *</label>
              <select
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value) as 5 | 12 | 18 | 28)}
                className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3"
              >
                <option value={0}>0% (Nil / Exempt)</option>
                <option value={3}>3% (Gold / Precious Metals)</option>
                <option value={5}>5%</option>
                <option value={12}>12%</option>
                <option value={18}>18%</option>
                <option value={28}>28%</option>
              </select>
            </div>
            <div className="flex flex-col justify-center rounded bg-[#eef4ff] px-3 py-2">
              <span className="text-[11px] text-[#4b5563]">Total Consignment Value</span>
              <strong className="text-sm text-[#1b3c73]">{formatGstRupee(totalValue)}</strong>
            </div>
          </div>

          {/* Part B: Transport Details */}
          <div className="border-t border-[#e5e7eb] pt-4">
            <div className="mb-3 font-bold text-[#1b3c73]">Part B — Transportation Details</div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-bold text-[#111827]">Transport Mode *</label>
                <select
                  value={transportMode}
                  onChange={(e) =>
                    setTransportMode(e.target.value as 'Road' | 'Rail' | 'Air' | 'Ship')
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3"
                >
                  <option value="Road">Road</option>
                  <option value="Rail">Rail</option>
                  <option value="Air">Air</option>
                  <option value="Ship">Ship</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#111827]">
                  Approx. Distance (km) * (Validity: {validityDays} day)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={distanceKm || ''}
                  onChange={(e) => setDistanceKm(parseNum(e.target.value))}
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 text-right"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#111827]">
                  Vehicle No. {transportMode === 'Road' ? '*' : '(Optional)'}
                </label>
                <input
                  type="text"
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                  placeholder="KL07CT4821"
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded bg-[#1b3c73] px-6 font-bold uppercase tracking-wide text-white hover:bg-[#132c57]"
            >
              <Truck className="h-4 w-4" />
              Generate E-Way Bill
            </button>
          </div>
        </form>
      </div>

      {/* Generated E-Way Bills History */}
      {(portal.ewayBills ?? []).length > 0 && (
        <div className="rounded-[4px] border border-[#cbd5e1] bg-white p-5 shadow-2xs">
          <h2 className="mb-3 text-sm font-bold text-[#1b3c73]">Generated E-Way Bills (Session)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f1f5f9] text-[#374151]">
                <tr>
                  <th className="px-3 py-2 font-semibold">EWB No.</th>
                  <th className="px-3 py-2 font-semibold">Doc No.</th>
                  <th className="px-3 py-2 font-semibold">Recipient &amp; State</th>
                  <th className="px-3 py-2 font-semibold">Vehicle</th>
                  <th className="px-3 py-2 text-right font-semibold">Value</th>
                  <th className="px-3 py-2 font-semibold">Valid Until</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {(portal.ewayBills ?? []).map((ewb) => (
                  <tr key={ewb.id}>
                    <td className="px-3 py-2 font-mono font-bold text-[#1b3c73]">{ewb.ewbNo}</td>
                    <td className="px-3 py-2">{ewb.docNo}</td>
                    <td className="px-3 py-2">
                      {ewb.recipientName} ({ewb.toState})
                    </td>
                    <td className="px-3 py-2 font-mono">{ewb.vehicleNo || ewb.transportMode}</td>
                    <td className="px-3 py-2 text-right font-bold">
                      {formatGstRupee(ewb.totalInvoiceValue)}
                    </td>
                    <td className="px-3 py-2 font-semibold text-emerald-700">{ewb.validUntil}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// 2. E-INVOICE (IRP — IRN & SIGNED QR CODE PRACTICE GENERATOR)
// =============================================================================
export function GstEinvoiceView({
  portal,
  onChangePortal,
}: {
  portal: GstFullPortalState;
  onChangePortal: (updater: (prev: GstFullPortalState) => GstFullPortalState) => void;
}) {
  const { toast } = useToast();
  const [invoiceNo, setInvoiceNo] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [taxableValue, setTaxableValue] = useState(0);
  const [gstRate, setGstRate] = useState<5 | 12 | 18 | 28>(18);
  const [latestIrn, setLatestIrn] = useState<GstEinvoiceRecord | null>(null);

  const totalTax = Math.round((taxableValue * gstRate) / 100);
  const invoiceTotal = taxableValue + totalTax;

  const handleGenerateIrn = (e: React.FormEvent) => {
    e.preventDefault();
    const buyerGstinError = validateGstin(buyerGstin);
    if (buyerGstinError) {
      toast({
        title: 'Invalid Buyer GSTIN',
        description: buyerGstinError,
        variant: 'destructive',
      });
      return;
    }
    if (!invoiceNo.trim() || taxableValue <= 0) {
      toast({
        title: 'Invalid B2B e-Invoice Data',
        description: 'Enter Invoice No., valid 15-character Buyer GSTIN, and Taxable Value > 0.',
        variant: 'destructive',
      });
      return;
    }

    const record: GstEinvoiceRecord = {
      id: nextExtId('irn'),
      irn: generate64CharIrn(),
      ackNo: `1126${String(Math.floor(10000000000 + Math.random() * 90000000000))}`,
      ackDate: new Date().toLocaleDateString('en-GB'),
      invoiceNo: invoiceNo.trim().toUpperCase(),
      buyerGstin: buyerGstin.trim().toUpperCase(),
      buyerName: buyerName.trim() || 'REGISTERED BUYER (DEMO)',
      taxableValue,
      totalTax,
      invoiceTotal,
    };

    onChangePortal((prev) => ({
      ...prev,
      einvoices: [record, ...(prev.einvoices ?? [])],
    }));

    setLatestIrn(record);
    // Clear fields after IRN generation
    setInvoiceNo('');
    setBuyerGstin('');
    setBuyerName('');
    setTaxableValue(0);

    toast({
      title: 'e-Invoice IRN Generated (IRP Simulation)',
      description: `Ack No. ${record.ackNo} generated. Data auto-syncs to GSTR-1 in real IRP.`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[4px] border border-[#cbd5e1] bg-white p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
          <div>
            <h1 className="text-lg font-bold text-[#1b3c73]">
              e-Invoice System (IRP — Generate IRN &amp; Signed QR)
            </h1>
            <p className="text-xs text-[#4b5563]">
              Practice generating a 64-character Invoice Reference Number (IRN) for B2B supplies
            </p>
          </div>
          <span className="rounded bg-blue-50 px-2.5 py-1 text-[10.5px] font-bold uppercase text-[#1b3c73]">
            IRP Training Mode
          </span>
        </div>

        {latestIrn && (
          <div className="rounded border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <QrCode className="h-5 w-5 text-emerald-700" />
              <span>
                IRN Generated — Ack No. <span className="font-mono">{latestIrn.ackNo}</span>
              </span>
            </div>
            <div className="break-all rounded bg-white p-2 font-mono text-[11px] text-[#1b3c73]">
              IRN: {latestIrn.irn}
            </div>
            <div>
              Invoice: <strong>{latestIrn.invoiceNo}</strong> • Buyer:{' '}
              <span className="font-mono">{latestIrn.buyerGstin}</span> • Total:{' '}
              <strong>{formatGstRupee(latestIrn.invoiceTotal)}</strong>
            </div>
          </div>
        )}

        <form onSubmit={handleGenerateIrn} className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-bold text-[#111827]">Invoice Number *</label>
            <input
              type="text"
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
              placeholder="e.g. MST/25-26/0250"
              className="h-9 w-full rounded border border-[#9ca3af] px-3"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold text-[#111827]">Buyer GSTIN (15 chars) *</label>
            <input
              type="text"
              maxLength={15}
              value={buyerGstin}
              onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
              placeholder="32DEMO08812K1ZS"
              className="h-9 w-full rounded border border-[#9ca3af] px-3 font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold text-[#111827]">Buyer Legal Name</label>
            <input
              type="text"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="COCHIN PACKAGING INDUSTRIES"
              className="h-9 w-full rounded border border-[#9ca3af] px-3"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold text-[#111827]">Taxable Value (₹) *</label>
            <input
              type="text"
              inputMode="numeric"
              value={taxableValue || ''}
              onChange={(e) => setTaxableValue(parseNum(e.target.value))}
              placeholder="150000"
              className="h-9 w-full rounded border border-[#9ca3af] px-3 text-right"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold text-[#111827]">GST Rate *</label>
            <select
              value={gstRate}
              onChange={(e) => setGstRate(Number(e.target.value) as 5 | 12 | 18 | 28)}
              className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3"
            >
              <option value={5}>5%</option>
              <option value={12}>12%</option>
              <option value={18}>18%</option>
              <option value={28}>28%</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded bg-[#1b3c73] px-4 font-bold uppercase text-white hover:bg-[#132c57]"
            >
              <QrCode className="h-4 w-4" />
              Generate IRN ({formatGstRupee(invoiceTotal)})
            </button>
          </div>
        </form>
      </div>

      {(portal.einvoices ?? []).length > 0 && (
        <div className="rounded-[4px] border border-[#cbd5e1] bg-white p-5 shadow-2xs">
          <h2 className="mb-3 text-sm font-bold text-[#1b3c73]">Generated e-Invoices (Session)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f1f5f9] text-[#374151]">
                <tr>
                  <th className="px-3 py-2 font-semibold">Ack No.</th>
                  <th className="px-3 py-2 font-semibold">Invoice No.</th>
                  <th className="px-3 py-2 font-semibold">Buyer GSTIN</th>
                  <th className="px-3 py-2 text-right font-semibold">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {(portal.einvoices ?? []).map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-3 py-2 font-mono font-bold text-[#1b3c73]">{inv.ackNo}</td>
                    <td className="px-3 py-2">{inv.invoiceNo}</td>
                    <td className="px-3 py-2 font-mono">{inv.buyerGstin}</td>
                    <td className="px-3 py-2 text-right font-bold">
                      {formatGstRupee(inv.invoiceTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// 3. REGISTRATION SERVICES: AMENDMENT (REG-14), LUT (RFD-11) & CANCELLATION (REG-16)
// =============================================================================
export function GstRegServicesView({
  portal,
  onChangePortal,
}: {
  portal: GstFullPortalState;
  onChangePortal: (updater: (prev: GstFullPortalState) => GstFullPortalState) => void;
}) {
  const { toast } = useToast();
  const [serviceTab, setServiceTab] = useState<'reg14' | 'rfd11' | 'reg16'>('reg14');

  // REG-14 Amendment fields
  const [newTradeName, setNewTradeName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [amendReason, setAmendReason] = useState('');

  // RFD-11 LUT fields
  const [lutFy, setLutFy] = useState('2026-27');
  const [witness1, setWitness1] = useState('');
  const [witness2, setWitness2] = useState('');

  // REG-16 Cancellation fields
  const [cancelReason, setCancelReason] = useState('Discontinuance of Business / Closure');
  const [cancelDate, setCancelDate] = useState('');

  const [evcOtp, setEvcOtp] = useState('');

  const handleSubmitService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(evcOtp.trim())) {
      toast({
        title: 'Demo EVC OTP Required',
        description: 'Enter any 6-digit OTP (e.g., 123456) to verify & submit.',
        variant: 'destructive',
      });
      return;
    }

    const arn = generateServiceArn();
    const today = new Date().toLocaleDateString('en-GB');
    let app: GstServiceApplicationRecord;

    if (serviceTab === 'reg14') {
      if (!newTradeName.trim() && !newAddress.trim()) {
        toast({
          title: 'Enter Field to Amend',
          description: 'Enter an updated Trade Name or Principal Place Address.',
          variant: 'destructive',
        });
        return;
      }
      app = {
        id: nextExtId('srv'),
        arn,
        formType: 'GST REG-14 (Amendment)',
        submittedDate: today,
        summary: `Amended ${newTradeName ? `Trade Name to "${newTradeName.trim()}"` : ''}${newTradeName && newAddress ? ' & ' : ''}${newAddress ? 'Principal Place Address' : ''}`,
        status: 'Approved (Demo)',
      };
      onChangePortal((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          tradeName: newTradeName.trim() || prev.profile.tradeName,
          address: newAddress.trim() || prev.profile.address,
        },
        serviceApplications: [app, ...(prev.serviceApplications ?? [])],
      }));
      setNewTradeName('');
      setNewAddress('');
      setAmendReason('');
    } else if (serviceTab === 'rfd11') {
      if (!witness1.trim() || !witness2.trim()) {
        toast({
          title: 'Two Witnesses Required',
          description: 'Enter names of both independent witnesses for Form GST RFD-11.',
          variant: 'destructive',
        });
        return;
      }
      app = {
        id: nextExtId('srv'),
        arn,
        formType: 'GST RFD-11 (LUT for Export)',
        submittedDate: today,
        summary: `Letter of Undertaking furnished for FY ${lutFy} (Witnesses: ${witness1.trim()}, ${witness2.trim()})`,
        status: 'Approved (Demo)',
      };
      onChangePortal((prev) => ({
        ...prev,
        serviceApplications: [app, ...(prev.serviceApplications ?? [])],
      }));
      setWitness1('');
      setWitness2('');
    } else {
      if (!cancelDate.trim()) {
        toast({
          title: 'Effective Date Required',
          description: 'Enter Effective Date of Cancellation (DD/MM/YYYY).',
          variant: 'destructive',
        });
        return;
      }
      app = {
        id: nextExtId('srv'),
        arn,
        formType: 'GST REG-16 (Cancellation)',
        submittedDate: today,
        summary: `Reason: ${cancelReason} • Effective Date: ${cancelDate.trim()}`,
        status: 'Submitted & Verified',
      };
      onChangePortal((prev) => ({
        ...prev,
        serviceApplications: [app, ...(prev.serviceApplications ?? [])],
      }));
      setCancelDate('');
    }

    setEvcOtp('');
    toast({
      title: `${app.formType} Submitted!`,
      description: `ARN ${arn} generated and added to Track Application Status.`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'reg14' as const, label: 'Amendment of Registration (REG-14)' },
          { key: 'rfd11' as const, label: 'Furnish LUT for Exports (RFD-11)' },
          { key: 'reg16' as const, label: 'Cancellation of Registration (REG-16)' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setServiceTab(t.key)}
            className={`rounded px-4 py-2 text-xs font-bold ${
              serviceTab === t.key
                ? 'bg-[#1b3c73] text-white'
                : 'border border-[#cbd5e1] bg-white text-[#374151] hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmitService}
        className="rounded-[4px] border border-[#cbd5e1] bg-white p-6 shadow-2xs space-y-4 text-xs"
      >
        {serviceTab === 'reg14' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#1b3c73]">
              Form GST REG-14 — Application for Amendment of Registration
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold">New Trade Name (Core Field)</label>
                <input
                  type="text"
                  value={newTradeName}
                  onChange={(e) => setNewTradeName(e.target.value)}
                  placeholder={`Current: ${portal.profile.tradeName}`}
                  className="h-9 w-full rounded border border-[#9ca3af] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold">Reason for Amendment</label>
                <input
                  type="text"
                  value={amendReason}
                  onChange={(e) => setAmendReason(e.target.value)}
                  placeholder="e.g. Expansion / Rebranding"
                  className="h-9 w-full rounded border border-[#9ca3af] px-3"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-bold">
                  Updated Principal Place of Business Address (Kerala)
                </label>
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder={`Current: ${portal.profile.address}`}
                  className="h-9 w-full rounded border border-[#9ca3af] px-3"
                />
              </div>
            </div>
          </div>
        )}

        {serviceTab === 'rfd11' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#1b3c73]">
              Form GST RFD-11 — Furnish Letter of Undertaking (LUT) for Export without IGST
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-bold">LUT Applied for Financial Year *</label>
                <select
                  value={lutFy}
                  onChange={(e) => setLutFy(e.target.value)}
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3"
                >
                  <option value="2026-27">2026-27</option>
                  <option value="2025-26">2025-26</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold">Independent Witness 1 Name *</label>
                <input
                  type="text"
                  value={witness1}
                  onChange={(e) => setWitness1(e.target.value)}
                  placeholder="e.g. SURESH BABU, KOCHI"
                  className="h-9 w-full rounded border border-[#9ca3af] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold">Independent Witness 2 Name *</label>
                <input
                  type="text"
                  value={witness2}
                  onChange={(e) => setWitness2(e.target.value)}
                  placeholder="e.g. LAKSHMI MENON, KOCHI"
                  className="h-9 w-full rounded border border-[#9ca3af] px-3"
                />
              </div>
            </div>
          </div>
        )}

        {serviceTab === 'reg16' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#1b3c73]">
              Form GST REG-16 — Application for Cancellation of Registration
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold">Reason for Cancellation *</label>
                <select
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3"
                >
                  <option value="Discontinuance of Business / Closure">
                    Discontinuance of Business / Closure
                  </option>
                  <option value="Transfer / Merger / Amalgamation of Business">
                    Transfer / Merger / Amalgamation of Business
                  </option>
                  <option value="Change in Constitution leading to change in PAN">
                    Change in Constitution leading to change in PAN
                  </option>
                  <option value="Ceased to be liable to pay tax (Below Threshold)">
                    Ceased to be liable to pay tax (Below Threshold)
                  </option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold">
                  Effective Date of Cancellation (DD/MM/YYYY) *
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={cancelDate}
                  onChange={(e) => setCancelDate(e.target.value)}
                  placeholder="31/03/2026"
                  className="h-9 w-full rounded border border-[#9ca3af] px-3"
                />
              </div>
            </div>
          </div>
        )}

        {/* EVC Verification Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e7eb] pt-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <input
              type="text"
              maxLength={6}
              inputMode="numeric"
              value={evcOtp}
              onChange={(e) => setEvcOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit Demo EVC OTP (123456)"
              className="h-9 w-56 rounded border border-emerald-500 px-3 font-mono text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-1.5 rounded bg-[#1b3c73] px-6 font-bold uppercase text-white hover:bg-[#132c57]"
          >
            <FileCheck2 className="h-4 w-4" />
            Submit with EVC
          </button>
        </div>
      </form>

      {(portal.serviceApplications ?? []).length > 0 && (
        <div className="rounded-[4px] border border-[#cbd5e1] bg-white p-5 shadow-2xs">
          <h3 className="mb-3 text-sm font-bold text-[#1b3c73]">Submitted Service Applications</h3>
          <div className="space-y-2 text-xs">
            {(portal.serviceApplications ?? []).map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#e5e7eb] bg-[#f8fafc] p-3"
              >
                <div>
                  <span className="font-mono font-bold text-[#1b3c73]">{app.arn}</span> •{' '}
                  <strong>{app.formType}</strong> — {app.summary}
                </div>
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
                  {app.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
