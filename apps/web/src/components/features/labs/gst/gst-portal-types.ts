export interface GstTaxHeads {
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
}

export interface GstTaxpayerProfile {
  gstin: string;
  legalName: string;
  tradeName: string;
  pan: string;
  stateName: string;
  stateCode: string;
  district: string;
  constitution: string;
  registrationDate: string;
  taxpayerType: 'Regular' | 'Composition';
  filingFrequency: 'Monthly' | 'Quarterly (QRMP)';
  address: string;
  username: string;
  authorizedSignatory: string;
}

export interface Gstr1B2bInvoice {
  id: string;
  receiverGstin: string;
  receiverName: string;
  invoiceNo: string;
  invoiceDate: string;
  placeOfSupplyState: string;
  placeOfSupplyCode: string;
  taxRate: 5 | 12 | 18 | 28;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
}

export interface Gstr1B2cSummaryRow {
  id: string;
  placeOfSupplyState: string;
  placeOfSupplyCode: string;
  taxRate: 5 | 12 | 18 | 28;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
}

export interface Gstr1HsnRow {
  id: string;
  hsnCode: string;
  description: string;
  uqc: string;
  totalQuantity: number;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
}

export interface Gstr2bInwardInvoice {
  id: string;
  supplierGstin: string;
  supplierName: string;
  invoiceNo: string;
  invoiceDate: string;
  taxRate: number;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
  itcEligible: 'Yes' | 'No';
}

export interface GstPeriodReturnState {
  financialYear: string;
  periodLabel: string; // e.g. 'March 2026'
  gstr1Status: 'Not Filed' | 'Filed';
  gstr1Arn?: string;
  gstr1FiledDate?: string;
  gstr3bStatus: 'Not Filed' | 'Filed';
  gstr3bArn?: string;
  gstr3bFiledDate?: string;
  gstr1B2b: Gstr1B2bInvoice[];
  gstr1B2c: Gstr1B2cSummaryRow[];
  gstr1Hsn: Gstr1HsnRow[];
  gstr1DocsIssued: {
    fromSerial: string;
    toSerial: string;
    totalNumber: number;
    cancelled: number;
  };
  gstr2bInvoices: Gstr2bInwardInvoice[];
  gstr3bIsNil: boolean;
  gstr3bRcmTaxable: number;
  gstr3bRcmTax: GstTaxHeads;
  gstr3bItcReversed: GstTaxHeads;
  gstr3bLateFeeCgst: number;
  gstr3bLateFeeSgst: number;
  gstr3bInterest: GstTaxHeads;
}

export interface GstLedgerTransaction {
  id: string;
  date: string;
  refNo: string;
  description: string;
  type: 'Credit' | 'Debit';
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
}

export interface GstChallanRecord {
  id: string;
  cpin: string;
  cin: string;
  createdDate: string;
  paidDate?: string;
  /** Saved: draft kept with SAVE. Pending: generated (CPIN issued), not yet paid. */
  status: 'Paid' | 'Pending' | 'Saved';
  paymentMode: 'E-Payment (Net Banking / UPI)' | 'Over the Counter (OTC)' | 'NEFT / RTGS';
  bankName: string;
  tax: GstTaxHeads;
  interest: GstTaxHeads;
  fee: GstTaxHeads;
  totalAmount: number;
  /** Fields added with the full challan flow; older saved sessions may lack them. */
  penalty?: GstTaxHeads;
  other?: GstTaxHeads;
  reason?: string;
  generatedAt?: string;
  expiryDate?: string;
  ePaymentMode?: 'Net Banking' | 'UPI' | 'Credit / Debit Card';
  brn?: string;
}

export interface GstEwayBillRecord {
  id: string;
  ewbNo: string;
  generatedDate: string;
  validUntil: string;
  docNo: string;
  supplyType: 'Outward' | 'Inward';
  recipientGstin: string;
  recipientName: string;
  toState: string;
  hsnCode: string;
  taxableValue: number;
  totalInvoiceValue: number;
  transportMode: 'Road' | 'Rail' | 'Air' | 'Ship';
  distanceKm: number;
  vehicleNo: string;
}

export interface GstEinvoiceRecord {
  id: string;
  irn: string;
  ackNo: string;
  ackDate: string;
  invoiceNo: string;
  buyerGstin: string;
  buyerName: string;
  taxableValue: number;
  totalTax: number;
  invoiceTotal: number;
}

export interface GstServiceApplicationRecord {
  id: string;
  arn: string;
  formType:
    | 'GST REG-14 (Amendment)'
    | 'GST RFD-11 (LUT for Export)'
    | 'GST REG-16 (Cancellation)';
  submittedDate: string;
  summary: string;
  status: 'Submitted & Verified' | 'Approved (Demo)';
}

export interface GstFullPortalState {
  loggedIn: boolean;
  profile: GstTaxpayerProfile;
  cashLedger: GstTaxHeads;
  creditLedger: GstTaxHeads;
  cashTransactions: GstLedgerTransaction[];
  creditTransactions: GstLedgerTransaction[];
  challans: GstChallanRecord[];
  ewayBills: GstEwayBillRecord[];
  einvoices: GstEinvoiceRecord[];
  serviceApplications: GstServiceApplicationRecord[];
  activeReturnPeriod: GstPeriodReturnState;
  filedReturnHistory: Array<{
    period: string;
    returnType: 'GSTR-1' | 'GSTR-3B';
    arn: string;
    filedDate: string;
    status: 'Filed';
  }>;
}

export const DEMO_KERALA_TAXPAYER: GstTaxpayerProfile = {
  gstin: '32PRACT1698N1ZL',
  legalName: 'ARJUN NAIR',
  tradeName: 'MALABAR SPICE & TECH TRADERS',
  pan: 'PRACT1698N',
  stateName: 'Kerala',
  stateCode: '32',
  district: 'Ernakulam',
  constitution: 'Proprietorship',
  registrationDate: '01/04/2023',
  taxpayerType: 'Regular',
  filingFrequency: 'Monthly',
  address: 'Door No. 14/320, Panampilly Nagar, Kochi, Ernakulam, Kerala - 682036',
  username: 'arjun_kerala_demo',
  authorizedSignatory: 'ARJUN NAIR',
};

export const DEMO_SEARCHABLE_TAXPAYERS: Array<
  GstTaxpayerProfile & {
    status: 'Active' | 'Cancelled';
    hsnList: string[];
  }
> = [
  {
    ...DEMO_KERALA_TAXPAYER,
    status: 'Active',
    hsnList: ['0904 - Pepper & Malabar Spices', '8471 - Computer Hardware', '998314 - IT Consulting'],
  },
  {
    gstin: '32DEMO08812K1ZS',
    legalName: 'COCHIN PACKAGING INDUSTRIES PVT LTD',
    tradeName: 'COCHIN PACKAGING INDUSTRIES (DEMO)',
    pan: 'DEMO08812K',
    stateName: 'Kerala',
    stateCode: '32',
    district: 'Ernakulam',
    constitution: 'Private Limited Company',
    registrationDate: '12/07/2020',
    taxpayerType: 'Regular',
    filingFrequency: 'Monthly',
    address: 'Plot 24, KINFRA Hi-Tech Park, Kalamassery, Ernakulam, Kerala - 683503',
    username: 'cochin_pack_demo',
    authorizedSignatory: 'MEERA MENON',
    status: 'Active',
    hsnList: ['4819 - Corrugated Cartons & Boxes', '3923 - Packaging Containers'],
  },
  {
    gstin: '29TEST05544B1Z3',
    legalName: 'BENGALURU CLOUD COMPONENTS PVT LTD',
    tradeName: 'BENGALURU CLOUD COMPONENTS (DEMO)',
    pan: 'TEST05544B',
    stateName: 'Karnataka',
    stateCode: '29',
    district: 'Bengaluru Urban',
    constitution: 'Private Limited Company',
    registrationDate: '01/07/2017',
    taxpayerType: 'Regular',
    filingFrequency: 'Monthly',
    address: '45, Electronic City Phase 1, Bengaluru, Karnataka - 560100',
    username: 'blr_cloud_demo',
    authorizedSignatory: 'KARTHIK RAO',
    status: 'Active',
    hsnList: ['8471 - Servers & Networking Devices', '8517 - Routers & Modems'],
  },
];

export function computeInvoiceTaxSplit(
  taxableValue: number,
  taxRate: number,
  supplierStateCode: string,
  placeOfSupplyCode: string,
): { igst: number; cgst: number; sgst: number } {
  const cleanTaxable = Math.max(0, taxableValue);
  const totalTax = Math.round((cleanTaxable * taxRate) / 100);
  if (supplierStateCode === placeOfSupplyCode) {
    const half = Math.round(totalTax / 2);
    return { igst: 0, cgst: half, sgst: totalTax - half };
  }
  return { igst: totalTax, cgst: 0, sgst: 0 };
}

export function computeGstr1Totals(ret: GstPeriodReturnState): {
  b2bTaxable: number;
  b2cTaxable: number;
  totalTaxable: number;
  outwardTax: GstTaxHeads;
} {
  let b2bTaxable = 0;
  let b2cTaxable = 0;
  const outwardTax: GstTaxHeads = { igst: 0, cgst: 0, sgst: 0, cess: 0 };

  for (const inv of ret.gstr1B2b) {
    b2bTaxable += Math.max(0, inv.taxableValue);
    outwardTax.igst += Math.max(0, inv.igst);
    outwardTax.cgst += Math.max(0, inv.cgst);
    outwardTax.sgst += Math.max(0, inv.sgst);
    outwardTax.cess += Math.max(0, inv.cess);
  }

  for (const row of ret.gstr1B2c) {
    b2cTaxable += Math.max(0, row.taxableValue);
    outwardTax.igst += Math.max(0, row.igst);
    outwardTax.cgst += Math.max(0, row.cgst);
    outwardTax.sgst += Math.max(0, row.sgst);
  }

  return {
    b2bTaxable,
    b2cTaxable,
    totalTaxable: b2bTaxable + b2cTaxable,
    outwardTax,
  };
}

export function computeGstr2bEligibleItc(ret: GstPeriodReturnState): GstTaxHeads {
  const itc: GstTaxHeads = { igst: 0, cgst: 0, sgst: 0, cess: 0 };
  for (const inv of ret.gstr2bInvoices) {
    if (inv.itcEligible === 'Yes') {
      itc.igst += Math.max(0, inv.igst);
      itc.cgst += Math.max(0, inv.cgst);
      itc.sgst += Math.max(0, inv.sgst);
      itc.cess += Math.max(0, inv.cess);
    }
  }
  return itc;
}

export interface Gstr3bSetOffResult {
  totalLiability: GstTaxHeads;
  netEligibleItcForPeriod: GstTaxHeads;
  availableItcTotal: GstTaxHeads;
  paidThroughItc: GstTaxHeads;
  itcUtilizedFromIgst: { igst: number; cgst: number; sgst: number };
  itcUtilizedFromCgst: { igst: number; cgst: number };
  itcUtilizedFromSgst: { igst: number; sgst: number };
  taxPayableInCash: GstTaxHeads;
  cashAvailable: GstTaxHeads;
  additionalCashRequired: GstTaxHeads;
  totalAdditionalCashRequired: number;
  closingCreditBalance: GstTaxHeads;
  closingCashBalance: GstTaxHeads;
}

/**
 * Exact Section 49A / Rule 88A GST ITC Utilization Engine:
 * 1. IGST Credit must be exhausted FIRST: against IGST liability, then CGST, then SGST.
 * 2. CGST Credit is utilized against CGST liability, then remaining IGST liability (NEVER SGST).
 * 3. SGST Credit is utilized against SGST liability, then remaining IGST liability (NEVER CGST).
 * 4. Reverse Charge (RCM), Interest, and Late Fee MUST be paid strictly in Cash (not via ITC).
 */
export function computeGstr3bSetOff(
  ret: GstPeriodReturnState,
  openingCash: GstTaxHeads,
  openingCredit: GstTaxHeads,
): Gstr3bSetOffResult {
  const zeroHeads = (): GstTaxHeads => ({ igst: 0, cgst: 0, sgst: 0, cess: 0 });
  if (ret.gstr3bIsNil) {
    return {
      totalLiability: zeroHeads(),
      netEligibleItcForPeriod: zeroHeads(),
      availableItcTotal: { ...openingCredit },
      paidThroughItc: zeroHeads(),
      itcUtilizedFromIgst: { igst: 0, cgst: 0, sgst: 0 },
      itcUtilizedFromCgst: { igst: 0, cgst: 0 },
      itcUtilizedFromSgst: { igst: 0, sgst: 0 },
      taxPayableInCash: zeroHeads(),
      cashAvailable: { ...openingCash },
      additionalCashRequired: zeroHeads(),
      totalAdditionalCashRequired: 0,
      closingCreditBalance: { ...openingCredit },
      closingCashBalance: { ...openingCash },
    };
  }

  const gstr1 = computeGstr1Totals(ret);
  const gstr2bItc = computeGstr2bEligibleItc(ret);

  const netEligibleItcForPeriod: GstTaxHeads = {
    igst: Math.max(0, gstr2bItc.igst - Math.max(0, ret.gstr3bItcReversed.igst)),
    cgst: Math.max(0, gstr2bItc.cgst - Math.max(0, ret.gstr3bItcReversed.cgst)),
    sgst: Math.max(0, gstr2bItc.sgst - Math.max(0, ret.gstr3bItcReversed.sgst)),
    cess: Math.max(0, gstr2bItc.cess - Math.max(0, ret.gstr3bItcReversed.cess)),
  };

  const availableItcTotal: GstTaxHeads = {
    igst: openingCredit.igst + netEligibleItcForPeriod.igst,
    cgst: openingCredit.cgst + netEligibleItcForPeriod.cgst,
    sgst: openingCredit.sgst + netEligibleItcForPeriod.sgst,
    cess: openingCredit.cess + netEligibleItcForPeriod.cess,
  };

  // Outward tax (eligible for ITC offset)
  let remIgstLiab = gstr1.outwardTax.igst;
  let remCgstLiab = gstr1.outwardTax.cgst;
  let remSgstLiab = gstr1.outwardTax.sgst;
  let remCessLiab = gstr1.outwardTax.cess;

  let remIgstCr = availableItcTotal.igst;
  let remCgstCr = availableItcTotal.cgst;
  let remSgstCr = availableItcTotal.sgst;
  let remCessCr = availableItcTotal.cess;

  // Step 1: Exhaust IGST Credit first (IGST -> CGST -> SGST)
  const igstToIgst = Math.min(remIgstCr, remIgstLiab);
  remIgstCr -= igstToIgst;
  remIgstLiab -= igstToIgst;

  const igstToCgst = Math.min(remIgstCr, remCgstLiab);
  remIgstCr -= igstToCgst;
  remCgstLiab -= igstToCgst;

  const igstToSgst = Math.min(remIgstCr, remSgstLiab);
  remIgstCr -= igstToSgst;
  remSgstLiab -= igstToSgst;

  // Step 2: CGST Credit -> CGST, then IGST
  const cgstToCgst = Math.min(remCgstCr, remCgstLiab);
  remCgstCr -= cgstToCgst;
  remCgstLiab -= cgstToCgst;

  const cgstToIgst = Math.min(remCgstCr, remIgstLiab);
  remCgstCr -= cgstToIgst;
  remIgstLiab -= cgstToIgst;

  // Step 3: SGST Credit -> SGST, then IGST
  const sgstToSgst = Math.min(remSgstCr, remSgstLiab);
  remSgstCr -= sgstToSgst;
  remSgstLiab -= sgstToSgst;

  const sgstToIgst = Math.min(remSgstCr, remIgstLiab);
  remSgstCr -= sgstToIgst;
  remIgstLiab -= sgstToIgst;

  // Step 4: Cess Credit -> Cess
  const cessToCess = Math.min(remCessCr, remCessLiab);
  remCessCr -= cessToCess;
  remCessLiab -= cessToCess;

  const paidThroughItc: GstTaxHeads = {
    igst: igstToIgst + cgstToIgst + sgstToIgst,
    cgst: igstToCgst + cgstToCgst,
    sgst: igstToSgst + sgstToSgst,
    cess: cessToCess,
  };

  // Cash-only liabilities: remaining outward tax + RCM + Interest + Late Fee
  const taxPayableInCash: GstTaxHeads = {
    igst: remIgstLiab + Math.max(0, ret.gstr3bRcmTax.igst) + Math.max(0, ret.gstr3bInterest.igst),
    cgst:
      remCgstLiab +
      Math.max(0, ret.gstr3bRcmTax.cgst) +
      Math.max(0, ret.gstr3bInterest.cgst) +
      Math.max(0, ret.gstr3bLateFeeCgst),
    sgst:
      remSgstLiab +
      Math.max(0, ret.gstr3bRcmTax.sgst) +
      Math.max(0, ret.gstr3bInterest.sgst) +
      Math.max(0, ret.gstr3bLateFeeSgst),
    cess: remCessLiab + Math.max(0, ret.gstr3bRcmTax.cess) + Math.max(0, ret.gstr3bInterest.cess),
  };

  const totalLiability: GstTaxHeads = {
    igst: paidThroughItc.igst + taxPayableInCash.igst,
    cgst: paidThroughItc.cgst + taxPayableInCash.cgst,
    sgst: paidThroughItc.sgst + taxPayableInCash.sgst,
    cess: paidThroughItc.cess + taxPayableInCash.cess,
  };

  const additionalCashRequired: GstTaxHeads = {
    igst: Math.max(0, taxPayableInCash.igst - openingCash.igst),
    cgst: Math.max(0, taxPayableInCash.cgst - openingCash.cgst),
    sgst: Math.max(0, taxPayableInCash.sgst - openingCash.sgst),
    cess: Math.max(0, taxPayableInCash.cess - openingCash.cess),
  };

  const totalAdditionalCashRequired =
    additionalCashRequired.igst +
    additionalCashRequired.cgst +
    additionalCashRequired.sgst +
    additionalCashRequired.cess;

  const closingCashBalance: GstTaxHeads = {
    igst: Math.max(0, openingCash.igst - taxPayableInCash.igst),
    cgst: Math.max(0, openingCash.cgst - taxPayableInCash.cgst),
    sgst: Math.max(0, openingCash.sgst - taxPayableInCash.sgst),
    cess: Math.max(0, openingCash.cess - taxPayableInCash.cess),
  };

  return {
    totalLiability,
    netEligibleItcForPeriod,
    availableItcTotal,
    paidThroughItc,
    itcUtilizedFromIgst: { igst: igstToIgst, cgst: igstToCgst, sgst: igstToSgst },
    itcUtilizedFromCgst: { igst: cgstToIgst, cgst: cgstToCgst },
    itcUtilizedFromSgst: { igst: sgstToIgst, sgst: sgstToSgst },
    taxPayableInCash,
    cashAvailable: { ...openingCash },
    additionalCashRequired,
    totalAdditionalCashRequired,
    closingCreditBalance: {
      igst: remIgstCr,
      cgst: remCgstCr,
      sgst: remSgstCr,
      cess: remCessCr,
    },
    closingCashBalance,
  };
}

export const DEFAULT_GST_FULL_PORTAL_STATE: GstFullPortalState = {
  loggedIn: false,
  profile: DEMO_KERALA_TAXPAYER,
  cashLedger: { igst: 2500, cgst: 4200, sgst: 4200, cess: 0 },
  creditLedger: { igst: 6400, cgst: 3100, sgst: 3100, cess: 0 },
  cashTransactions: [
    {
      id: 'cash-tx-1',
      date: '18/02/2026',
      refNo: 'CPIN260232004819',
      description: 'PMT-06 Challan Deposit via Federal Bank Net Banking (Kochi)',
      type: 'Credit',
      igst: 2500,
      cgst: 4200,
      sgst: 4200,
      cess: 0,
    },
  ],
  creditTransactions: [
    {
      id: 'cr-tx-1',
      date: '20/02/2026',
      refNo: 'AA3202260081421',
      description: 'Opening ITC Carried Forward from Previous Month GSTR-3B',
      type: 'Credit',
      igst: 6400,
      cgst: 3100,
      sgst: 3100,
      cess: 0,
    },
  ],
  challans: [
    {
      id: 'ch-hist-1',
      cpin: '26023200481920',
      cin: '26023200481920FDRL',
      createdDate: '18/02/2026',
      paidDate: '18/02/2026',
      status: 'Paid',
      paymentMode: 'E-Payment (Net Banking / UPI)',
      bankName: 'Federal Bank (Demo)',
      tax: { igst: 2500, cgst: 4200, sgst: 4200, cess: 0 },
      interest: { igst: 0, cgst: 0, sgst: 0, cess: 0 },
      fee: { igst: 0, cgst: 0, sgst: 0, cess: 0 },
      totalAmount: 10900,
    },
  ],
  ewayBills: [
    {
      id: 'ewb-demo-1',
      ewbNo: '321008456912',
      generatedDate: '12/11/2026',
      validUntil: '14/11/2026',
      docNo: 'MST/26-27/0142',
      supplyType: 'Outward',
      recipientGstin: '32DEMO08812K1Z2',
      recipientName: 'COCHIN PACKAGING INDUSTRIES PVT LTD',
      toState: 'Kerala',
      hsnCode: '8471',
      taxableValue: 180000,
      totalInvoiceValue: 212400,
      transportMode: 'Road',
      distanceKm: 28,
      vehicleNo: 'KL07CX4421',
    },
    {
      id: 'ewb-demo-2',
      ewbNo: '321008471305',
      generatedDate: '21/11/2026',
      validUntil: '25/11/2026',
      docNo: 'MST/26-27/0148',
      supplyType: 'Outward',
      recipientGstin: '29TEST05544B1Z9',
      recipientName: 'BENGALURU CLOUD COMPONENTS PVT LTD',
      toState: 'Karnataka',
      hsnCode: '8471',
      taxableValue: 120000,
      totalInvoiceValue: 141600,
      transportMode: 'Road',
      distanceKm: 545,
      vehicleNo: 'KL07DM8890',
    },
  ],
  einvoices: [
    {
      id: 'einv-demo-1',
      irn: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      ackNo: '112614908723415',
      ackDate: '12/11/2026 11:24 AM',
      invoiceNo: 'MST/26-27/0142',
      buyerGstin: '32DEMO08812K1Z2',
      buyerName: 'COCHIN PACKAGING INDUSTRIES PVT LTD',
      taxableValue: 180000,
      totalTax: 32400,
      invoiceTotal: 212400,
    },
    {
      id: 'einv-demo-2',
      irn: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
      ackNo: '112615229104582',
      ackDate: '21/11/2026 03:18 PM',
      invoiceNo: 'MST/26-27/0148',
      buyerGstin: '29TEST05544B1Z9',
      buyerName: 'BENGALURU CLOUD COMPONENTS PVT LTD',
      taxableValue: 120000,
      totalTax: 21600,
      invoiceTotal: 141600,
    },
  ],
  serviceApplications: [
    {
      id: 'svc-demo-1',
      arn: 'AD3204260019284',
      formType: 'GST RFD-11 (LUT for Export)',
      summary: 'Letter of Undertaking for FY 2026-27 (Zero-Rated Exports)',
      submittedDate: '02/04/2026',
      status: 'Approved (Demo)',
    },
    {
      id: 'svc-demo-2',
      arn: 'AA3208260054119',
      formType: 'GST REG-14 (Amendment)',
      summary: 'Update Additional Place of Business — Kalamassery Warehouse',
      submittedDate: '18/08/2026',
      status: 'Approved (Demo)',
    },
  ],
  activeReturnPeriod: {
    financialYear: '2026-27',
    periodLabel: 'November 2026',
    gstr1Status: 'Not Filed',
    gstr3bStatus: 'Not Filed',
    gstr1B2b: [
      {
        id: 'b2b-1',
        receiverGstin: '32DEMO08812K1ZS',
        receiverName: 'COCHIN PACKAGING INDUSTRIES PVT LTD',
        invoiceNo: 'MST/25-26/0142',
        invoiceDate: '12/03/2026',
        placeOfSupplyState: 'Kerala',
        placeOfSupplyCode: '32',
        taxRate: 18,
        taxableValue: 180000,
        igst: 0,
        cgst: 16200,
        sgst: 16200,
        cess: 0,
      },
      {
        id: 'b2b-2',
        receiverGstin: '29TEST05544B1Z3',
        receiverName: 'BENGALURU CLOUD COMPONENTS PVT LTD',
        invoiceNo: 'MST/25-26/0148',
        invoiceDate: '21/03/2026',
        placeOfSupplyState: 'Karnataka',
        placeOfSupplyCode: '29',
        taxRate: 18,
        taxableValue: 120000,
        igst: 21600,
        cgst: 0,
        sgst: 0,
        cess: 0,
      },
    ],
    gstr1B2c: [
      {
        id: 'b2c-1',
        placeOfSupplyState: 'Kerala',
        placeOfSupplyCode: '32',
        taxRate: 5,
        taxableValue: 95000,
        igst: 0,
        cgst: 2375,
        sgst: 2375,
      },
    ],
    gstr1Hsn: [
      {
        id: 'hsn-1',
        hsnCode: '8471',
        description: 'Computer Hardware & Networking Units',
        uqc: 'NOS - NUMBERS',
        totalQuantity: 15,
        taxableValue: 300000,
        igst: 21600,
        cgst: 16200,
        sgst: 16200,
      },
      {
        id: 'hsn-2',
        hsnCode: '0904',
        description: 'Malabar Black Pepper & Spices',
        uqc: 'KGS - KILOGRAMS',
        totalQuantity: 190,
        taxableValue: 95000,
        igst: 0,
        cgst: 2375,
        sgst: 2375,
      },
    ],
    gstr1DocsIssued: {
      fromSerial: 'MST/25-26/0141',
      toSerial: 'MST/25-26/0160',
      totalNumber: 20,
      cancelled: 1,
    },
    gstr2bInvoices: [
      {
        id: '2b-1',
        supplierGstin: '32DEMO08812K1ZS',
        supplierName: 'COCHIN PACKAGING INDUSTRIES PVT LTD',
        invoiceNo: 'CPI/25-26/0884',
        invoiceDate: '08/03/2026',
        taxRate: 18,
        taxableValue: 85000,
        igst: 0,
        cgst: 7650,
        sgst: 7650,
        cess: 0,
        itcEligible: 'Yes',
      },
      {
        id: '2b-2',
        supplierGstin: '29TEST05544B1Z3',
        supplierName: 'BENGALURU CLOUD COMPONENTS PVT LTD',
        invoiceNo: 'BCC/25-26/1102',
        invoiceDate: '15/03/2026',
        taxRate: 18,
        taxableValue: 110000,
        igst: 19800,
        cgst: 0,
        sgst: 0,
        cess: 0,
        itcEligible: 'Yes',
      },
    ],
    gstr3bIsNil: false,
    gstr3bRcmTaxable: 0,
    gstr3bRcmTax: { igst: 0, cgst: 0, sgst: 0, cess: 0 },
    gstr3bItcReversed: { igst: 0, cgst: 0, sgst: 0, cess: 0 },
    gstr3bLateFeeCgst: 0,
    gstr3bLateFeeSgst: 0,
    gstr3bInterest: { igst: 0, cgst: 0, sgst: 0, cess: 0 },
  },
  filedReturnHistory: [
    {
      period: 'October 2026',
      returnType: 'GSTR-3B',
      arn: 'AA3210260092145',
      filedDate: '19/11/2026',
      status: 'Filed',
    },
    {
      period: 'October 2026',
      returnType: 'GSTR-1',
      arn: 'AA3210260048210',
      filedDate: '10/11/2026',
      status: 'Filed',
    },
    {
      period: 'September 2026',
      returnType: 'GSTR-3B',
      arn: 'AA3209260088412',
      filedDate: '18/10/2026',
      status: 'Filed',
    },
    {
      period: 'September 2026',
      returnType: 'GSTR-1',
      arn: 'AA3209260041905',
      filedDate: '11/10/2026',
      status: 'Filed',
    },
    {
      period: 'August 2026',
      returnType: 'GSTR-3B',
      arn: 'AA3208260081421',
      filedDate: '20/09/2026',
      status: 'Filed',
    },
    {
      period: 'August 2026',
      returnType: 'GSTR-1',
      arn: 'AA3208260044910',
      filedDate: '11/09/2026',
      status: 'Filed',
    },
    {
      period: 'July 2026',
      returnType: 'GSTR-3B',
      arn: 'AA3207260072901',
      filedDate: '19/08/2026',
      status: 'Filed',
    },
    {
      period: 'July 2026',
      returnType: 'GSTR-1',
      arn: 'AA3207260031822',
      filedDate: '10/08/2026',
      status: 'Filed',
    },
  ],
};

export function formatGstRupee(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function sumTaxHeads(h: GstTaxHeads): number {
  return Math.max(0, h.igst) + Math.max(0, h.cgst) + Math.max(0, h.sgst) + Math.max(0, h.cess);
}
