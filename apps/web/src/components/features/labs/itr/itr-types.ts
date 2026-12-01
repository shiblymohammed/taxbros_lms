export type ItrFormType = 'ITR - 1' | 'ITR - 2' | 'ITR - 3' | 'ITR - 4';

export const ITR_FORM_OPTIONS: ItrFormType[] = ['ITR - 1', 'ITR - 2', 'ITR - 3', 'ITR - 4'];

export type ItrPortalView =
  | 'select-status'
  | 'select-form'
  | 'itr-intro'
  | 'filing-reason'
  | 'return-summary'
  | 'itr-section'
  | 'preview-return'
  | 'validation-screen'
  | 'verify-return'
  | 'itr-submitted';

export type ItrSummarySectionKey =
  | 'personal-info'
  | 'gross-total-income'
  | 'total-deductions'
  | 'tax-paid'
  | 'tax-liability';

export type FilingReasonOption = '' | 'BASIC_EXEMPTION' | 'SEVENTH_PROVISO' | 'OTHERS';

export interface SeventhProvisoConditions {
  currentAccountDepositOver1Cr: boolean;
  foreignTravelOver2Lakh: boolean;
  electricityOver1Lakh: boolean;
  otherClauseIvConditions: boolean;
}

export interface SecondaryAddressState {
  flatDoorBlock: string;
  premisesBuildingVillage: string;
  roadStreetPostOffice: string;
  areaLocality: string;
  townCityDistrict: string;
  state: string;
  country: string;
  pinCode: string;
  zipCode: string;
  noZipCode: boolean;
}

export type NatureOfEmploymentOption =
  | ''
  | 'Central Govt.'
  | 'State Govt.'
  | 'Public Sector Undertaking'
  | 'Pensioners - CG'
  | 'Pensioners - SG'
  | 'Pensioners - PSU'
  | 'Pensioners - Others'
  | 'Others'
  | 'Not Applicable (e.g. Family Pension etc.)';

export type NormalFilingSectionCode = '139(1)' | '139(4)' | '139(5)' | '119(2)(b)' | '139(8A)';
export type NoticeFilingSectionCode = '139(9)' | '142(1)' | '148' | '153C';
export type ResidentialStatusCode = 'ROR' | 'RNOR' | 'NR';

export interface ItrBankAccountEntry {
  id: string;
  bankName: string;
  accountNo: string;
  ifsc: string;
  accountType: 'Savings' | 'Current';
  validated: boolean;
  nominateForRefund: boolean;
}

export interface Itr1PersonalInfoState {
  firstName: string;
  middleName: string;
  lastName: string;
  fatherName: string;
  pan: string;
  dateOfBirth: string;
  aadhaarMasked: string;
  residentialStatus: ResidentialStatusCode;
  mobile: string;
  secondaryMobile: string;
  email: string;
  addressFlatDoor: string;
  addressPremises: string;
  addressArea: string;
  city: string;
  district: string;
  state: string;
  pinCode: string;
  secondaryAddressSame: '' | 'Yes' | 'No';
  secondaryAddress: SecondaryAddressState;
  natureOfEmployment: NatureOfEmploymentOption;
  filingModeType: 'NORMAL' | 'NOTICE';
  normalFilingSection: NormalFilingSectionCode;
  noticeFilingSection: NoticeFilingSectionCode;
  optOutNewRegime: boolean; // false = "No" (Default New Tax Regime); true = "Yes" (Old Tax Regime)
  form10IEAAckNo: string; // Required when opting out in ITR-3 / ITR-4
  maintainBooks44AA: 'Yes' | 'No';
  liableForAudit44AB: 'No' | 'Yes';
  isRepresentativeAssessee: boolean;
  representativeName: string;
  representativePan: string;
  bankAccounts: ItrBankAccountEntry[];
  confirmed: boolean;
}

export interface ExemptAllowanceItem {
  id: string;
  nature: string;
  amount: number;
}

export interface HousePropertyCoOwner {
  id: string;
  name: string;
  panOrAadhaar: string;
  sharePercent: number;
}

export interface HousePropertyTenant {
  id: string;
  name: string;
  pan: string;
  aadhaar: string;
  panOrTanForTds: string;
}

export type HousePropertyUsageType = '' | 'Self Occupied' | 'Let Out' | 'Deemed Let Out';

export interface HousePropertyItem {
  id: string;
  address: string;
  townCity: string;
  state: string;
  country: string;
  pinCode: string;
  zipCode: string;
  ownerOfProperty: '' | 'Self' | 'Minor' | 'Spouse' | 'Others';
  isCoOwned: 'No' | 'Yes';
  ownSharePercent: number;
  coOwners: HousePropertyCoOwner[];
  propertyType: HousePropertyUsageType;
  tenants: HousePropertyTenant[];
  grossRentReceived: number; // 1a
  unrealizedRent: number; // 1b
  localTaxesPaid: number; // 1c
  interestOnBorrowedCapital: number; // 1h
  arrearsUnrealizedRentLess30: number; // 1j
}

export interface ComputedHousePropertyBreakdown {
  line1dTotalDeductionsFromRent: number;
  line1eAnnualValue: number;
  line1fOwnedAnnualValue: number;
  line1gStandard30Percent: number;
  line1iTotalDeductions: number;
  line1kNetIncome: number;
}

export function computeSingleHouseProperty(
  hp: HousePropertyItem,
  isOldRegime: boolean,
): ComputedHousePropertyBreakdown {
  if (hp.propertyType === 'Self Occupied') {
    const allowedInterest = isOldRegime
      ? Math.min(200000, Math.max(0, hp.interestOnBorrowedCapital))
      : 0;
    const arrears = Math.max(0, hp.arrearsUnrealizedRentLess30);
    return {
      line1dTotalDeductionsFromRent: 0,
      line1eAnnualValue: 0,
      line1fOwnedAnnualValue: 0,
      line1gStandard30Percent: 0,
      line1iTotalDeductions: allowedInterest,
      line1kNetIncome: -allowedInterest + arrears,
    };
  }

  if (hp.propertyType === 'Let Out' || hp.propertyType === 'Deemed Let Out') {
    const share = Math.min(100, Math.max(0, hp.isCoOwned === 'Yes' ? hp.ownSharePercent : 100));
    const a = Math.max(0, hp.grossRentReceived);
    const b = Math.max(0, hp.unrealizedRent);
    const c = Math.max(0, hp.localTaxesPaid);
    const d = b + c;
    const e = Math.max(0, a - d);
    const f = Math.round((e * share) / 100);
    const g = Math.round(f * 0.3);
    const h = Math.max(0, hp.interestOnBorrowedCapital);
    const i = g + h;
    const j = Math.max(0, hp.arrearsUnrealizedRentLess30);
    const k = f - i + j;
    return {
      line1dTotalDeductionsFromRent: d,
      line1eAnnualValue: e,
      line1fOwnedAnnualValue: f,
      line1gStandard30Percent: g,
      line1iTotalDeductions: i,
      line1kNetIncome: k,
    };
  }

  return {
    line1dTotalDeductionsFromRent: 0,
    line1eAnnualValue: 0,
    line1fOwnedAnnualValue: 0,
    line1gStandard30Percent: 0,
    line1iTotalDeductions: 0,
    line1kNetIncome: 0,
  };
}

export const NEW_REGIME_EXEMPT_ALLOWANCES = [
  'Sec 10(7)-Allowances or perquisites paid or allowed as such outside India by the Government to a citizen of India for rendering service outside India',
  'Sec 10(10)-Death cum retirement gratuity received',
  'Sec 10(10A)-Commuted value of pension received',
  'Sec 10(10AA)-Earned leave encashment on Retirement',
  'Sec 10(10B)-First proviso - Compensation limit notified by CG in the Official Gazette',
  'Sec 10(10B)-Second proviso - Compensation under scheme approved by CG',
  'Sec 10(10C)-Amount received on voluntary retirement or termination of service',
  'Sec 10(10CC)-Tax paid by employer on non-monetary perquisite',
  'Sec 10(14)(i)-Allowances referred in sub-clauses (a) to (c) of sub-rule (1) in Rule 2BB',
  'Sec 10(14)(ii)-Transport allowance granted to an employee with disability',
] as const;

export const OLD_REGIME_EXTRA_EXEMPT_ALLOWANCES = [
  'Sec 10(5)-Leave travel concession/assistance (LTA)',
  'Sec 10(13A)-Allowance to meet expenditure incurred on house rent (HRA)',
  'Sec 10(14)(i)-Prescribed special allowances actually incurred for official duties',
  'Sec 10(14)(ii)-Children education / hostel expenditure allowance',
  'Any Other Exempt Allowance u/s 10',
] as const;

export interface DividendQuarterlyBreakup {
  q1UptoJun15: number;
  q2Jun16ToSep15: number;
  q3Sep16ToDec15: number;
  q4Dec16ToMar15: number;
  q5Mar16ToMar31: number;
}

export interface CapitalGainsScheduleState {
  // LTCG u/s 112A (Equity / Equity MF with STT; allowed up to ₹1.25L in ITR-1/4, unlimited in ITR-2/3)
  ltcg112ASaleConsideration: number;
  ltcg112ACostOfAcquisition: number;
  // ITR-2 & ITR-3 full Schedule CG fields
  stcg111AEquityGain: number; // Taxed @ 20%
  stcgOtherAssetsGain: number; // Taxed @ normal slab
  ltcg112PropertySale: number;
  ltcg112PropertyCost: number;
  ltcg112Exemption54: number; // Exemption u/s 54 / 54EC / 54F
  // ITR-2 / ITR-3 Foreign Assets & Schedule AL
  hasForeignAssetsFA: 'No' | 'Yes';
  foreignAssetCountry: string;
  foreignAssetValueInr: number;
  scheduleALImmovableAssets: number;
  scheduleALMovableAssets: number;
  scheduleALLiabilities: number;
}

export interface PresumptiveBusinessItr4State {
  enable44AD: boolean;
  businessName44AD: string;
  businessCode44AD: string;
  turnoverDigital44AD: number; // Min 6%
  presumptiveIncomeDigital44AD: number;
  turnoverCash44AD: number; // Min 8%
  presumptiveIncomeCash44AD: number;

  enable44ADA: boolean;
  professionName44ADA: string;
  professionCode44ADA: string;
  grossReceipts44ADA: number; // Min 50%
  presumptiveIncome44ADA: number;

  enable44AE: boolean;
  vehiclesCount44AE: number;
  presumptiveIncome44AE: number;

  // Mandatory Financial Particulars of Business (E1 - E4)
  sundryDebtors: number;
  sundryCreditors: number;
  stockInTrade: number;
  cashBalance: number;
  gstinOptional: string;
}

export interface RegularBusinessItr3State {
  businessTradeName: string;
  businessNatureCode: string;
  // Trading & P&L Account
  openingStock: number;
  purchases: number;
  directExpenses: number;
  salesGrossReceipts: number;
  closingStock: number;
  otherBusinessReceipts: number;
  indirectExpensesSalariesRent: number;
  depreciationSec32: number;
  interestOnBusinessLoan: number;
  disallowancesSec43B_40a: number;
  fnoNonSpeculativeIncome: number;
  intradaySpeculativeIncome: number;
  // Balance Sheet Summary
  proprietorCapital: number;
  securedUnsecuredLoans: number;
  fixedAssetsNet: number;
  currentAssetsLoansAdvances: number;
  currentLiabilitiesProvisions: number;
}

export interface Itr1IncomeState {
  salarySec17_1: number; // ia
  perquisitesSec17_2: number; // ib
  profitInLieuSec17_3: number; // ic
  exemptAllowancesList: ExemptAllowanceItem[]; // ii
  entertainmentAllowance16ii: number; // ivb
  professionalTax16iii: number; // ivc
  houseProperties: HousePropertyItem[]; // B2 / Schedule HP
  // B3 / Schedule OS (Income from Other Sources)
  savingsBankInterest: number;
  fdDepositInterest: number;
  incomeTaxRefundInterest: number;
  familyPensionGross: number;
  pfTaxableInterest10_11: number;
  dividendQuarterly: DividendQuarterlyBreakup;
  otherIncome: number;
  // Exempt Income (Reporting Purpose)
  agriculturalIncomeExempt: number;
  otherExemptIncome10_10D: number;
  // Schedule CG, ITR-4 Presumptive, ITR-3 Regular Business
  capitalGains: CapitalGainsScheduleState;
  presumptiveItr4: PresumptiveBusinessItr4State;
  regularBusinessItr3: RegularBusinessItr3State;
  confirmed: boolean;
}

export interface Itr1DeductionsState {
  sec80C: number;
  sec80CCC_80CCD1: number;
  sec80CCD1B: number;
  sec80CCD2: number; // Employer NPS — allowed in both New & Old Regimes
  sec80CCH_agnipath: number; // Allowed in both New & Old Regimes
  sec80D_selfSenior: boolean;
  sec80D_selfHealthIns: number;
  sec80D_parentsSenior: boolean;
  sec80D_parentsHealthIns: number;
  sec80D_preventiveCheckup: number;
  sec80DD_80U: number;
  sec80E: number;
  sec80EEA_80EEB: number;
  sec80G_doneeName: string;
  sec80G_doneePan: string;
  sec80G_donationAmount: number;
  sec80G_qualifyingRate: 100 | 50;
  sec80TTA: number;
  sec80TTB: number;
  otherViaDeductions: number;
  confirmed: boolean;
}

export interface Tds1SalaryEntry {
  id: string;
  tan: string;
  employerName: string;
  incomeChargeable: number;
  taxDeducted: number;
}

export interface Tds2OtherEntry {
  id: string;
  tan: string;
  deductorName: string;
  section: string;
  grossAmount: number;
  taxDeducted: number;
  tdsClaimed: number;
}

export interface Tds3TenantBuyerEntry {
  id: string;
  panOfTenantOrBuyer: string;
  name: string;
  section: '194-IB' | '194-IA' | '194M';
  grossAmount: number;
  tdsClaimed: number;
}

export interface TcsEntry {
  id: string;
  tan: string;
  collectorName: string;
  taxCollected: number;
  tcsClaimed: number;
}

export interface AdvanceSelfTaxChallanEntry {
  id: string;
  bsrCode: string;
  dateOfDeposit: string;
  challanSerialNo: string;
  taxPaid: number;
}

export interface Itr1TaxPaidState {
  tds1Rows: Tds1SalaryEntry[];
  tds2Rows: Tds2OtherEntry[];
  tds3Rows: Tds3TenantBuyerEntry[];
  tcsRows: TcsEntry[];
  advanceSelfTaxRows: AdvanceSelfTaxChallanEntry[];
  confirmed: boolean;
}

export interface Itr1TaxLiabilityState {
  relief89: number;
  interest234A: number;
  interest234B: number;
  interest234C: number;
  lateFee234F: number;
  confirmed: boolean;
}

export type ItrVerificationMethod =
  | 'EVC_AADHAAR_OTP'
  | 'EVC_BANK_ACCOUNT'
  | 'E_VERIFY_LATER'
  | 'ITR_V_BY_POST';

export interface ItrPortalSessionState {
  assessmentYear: string;
  filingMode: 'Online' | 'Offline';
  taxpayerStatus: 'Individual' | 'HUF' | 'Others';
  selectedForm: '' | ItrFormType;
  filingReason: FilingReasonOption;
  seventhProviso: SeventhProvisoConditions;
  seenRegimeNotice: boolean;
  seenPrefillNotice: boolean;
  personalInfo: Itr1PersonalInfoState;
  income: Itr1IncomeState;
  deductions: Itr1DeductionsState;
  taxPaid: Itr1TaxPaidState;
  taxLiability: Itr1TaxLiabilityState;
  declarationAccepted: boolean;
  verificationPlace: string;
  verificationMethod: ItrVerificationMethod;
  submittedAckNumber: string;
  submittedDate: string;
}

export const ITR_FORM_DESCRIPTIONS: Record<
  ItrFormType,
  {
    fullTitle: string;
    paragraphs: string[];
    documentsChecklist: string[];
    faqItems: string[];
  }
> = {
  'ITR - 1': {
    fullTitle: 'ITR 1 - Sahaj (Income Tax Return 1)',
    paragraphs: [
      '[For individuals being a RESIDENT (OTHER THAN NOT ORDINARILY RESIDENT) having total income up to Rs.50 lakh, having Income from Salaries, two house properties, other sources (Interest etc.), long-term capital gains under section 112A upto Rs. 1.25 lakh, and agricultural income up to Rs.5 thousand]',
      '[Not for an individual who is either Director in a company or has invested in unlisted equity shares or in cases where TDS has been deducted u/s 194N or if income-tax is deferred on ESOP or has assets (including financial interest in any entity) located outside India](Refer rules for eligibility)',
    ],
    documentsChecklist: [
      'Form 16 (Part A & Part B) issued by Employer',
      'Form 26AS, Annual Information Statement (AIS) & TIS',
      'Bank / Post Office Savings & FD Interest Certificates',
      'Housing Loan Interest Certificate & Chapter VI-A Proofs (if opting for Old Regime)',
    ],
    faqItems: [
      'Who is eligible to file ITR-1 (Sahaj)? Resident Individuals with Total Income up to ₹50 Lakh.',
      'New Tax Regime u/s 115BAC is the default regime; you may opt out in Personal Information before filing u/s 139(1).',
    ],
  },
  'ITR - 2': {
    fullTitle: 'ITR 2 - (Income Tax Return 2)',
    paragraphs: [
      '[For Individuals and HUFs not having income from profits and gains of business or profession (having Capital Gains from Equity/Mutual Funds/Property, more than two house properties, NRIs/RNORs, foreign income/assets, agricultural income > Rs. 5,000, or total income exceeding Rs. 50 lakh)]',
    ],
    documentsChecklist: [
      'Broker / Mutual Fund Capital Gains Statement (STCG u/s 111A & LTCG u/s 112A / 112)',
      'Sale & Purchase Deeds for Immovable Property transfers & Sec 54 investment proofs',
      'Form 16, Form 26AS, AIS/TIS & Foreign Asset statements (Schedule FA, if Resident)',
      'Schedule AL Asset & Liability details (if Total Income exceeds ₹50 Lakh)',
    ],
    faqItems: [
      'STCG u/s 111A on STT-paid equity is taxed at 20%, and LTCG u/s 112A exceeding ₹1.25 Lakh is taxed at 12.5%.',
      'ITR-2 allows carry-forward of House Property loss above ₹2,00,000 and Capital Losses.',
    ],
  },
  'ITR - 3': {
    fullTitle: 'ITR 3 - (Income Tax Return 3)',
    paragraphs: [
      '[For individuals and HUFs having income from profits and gains of business or profession (including regular proprietorship business/profession maintaining books of account, Tax Audit u/s 44AB, partnership firm remuneration/interest, F&O and intraday trading)]',
    ],
    documentsChecklist: [
      'Audited / Unaudited Balance Sheet (Part A-BS) and Trading & P&L Account (Part A-P&L)',
      'GST Returns reconciliation (GSTR-1 / GSTR-3B) & Depreciation Schedule u/s 32',
      'Form 3CB-3CD Tax Audit Report (if liable u/s 44AB) & Form 10-IEA (if opting for Old Regime)',
      'Form 26AS, AIS/TIS, Broker F&O / Intraday P&L Statement & TDS Certificates',
    ],
    faqItems: [
      'Business/Profession taxpayers opting out of New Tax Regime must furnish Form 10-IEA before due date u/s 139(1).',
      'F&O trading is non-speculative business income, whereas Intraday Equity is speculative income u/s 43(5).',
    ],
  },
  'ITR - 4': {
    fullTitle: 'ITR 4 - Sugam (Presumptive Income Tax Return)',
    paragraphs: [
      '[For Individuals, HUFs and Firms (other than LLP) being a Resident having Total Income upto Rs.50 lakh and having income from business and profession which is computed under sections 44AD, 44ADA or 44AE, and long-term capital gains under section 112A upto Rs. 1.25 lakh]',
    ],
    documentsChecklist: [
      'Bank Account Statements separating Digital/UPI Receipts (min 6% u/s 44AD) vs Cash Receipts (min 8% u/s 44AD)',
      'Gross Professional Receipts summary (min 50% presumptive profit u/s 44ADA)',
      'Closing Sundry Debtors, Sundry Creditors, Stock-in-trade & Cash Balance as on 31st March',
      'Form 26AS, AIS/TIS, Form 16A (194J / 194C TDS) & GSTIN turnover summary',
    ],
    faqItems: [
      'Under Section 44AD, presumptive business income is minimum 6% on digital/bank turnover and 8% on cash turnover.',
      'Under Section 44ADA, resident professionals declare minimum 50% of gross receipts (up to ₹75L when cash <= 5%).',
    ],
  },
};

export function createEmptyHouseProperty(defaultState = 'Kerala'): HousePropertyItem {
  return {
    id: 'hp-1',
    address: '',
    townCity: '',
    state: defaultState,
    country: '91-INDIA',
    pinCode: '',
    zipCode: '',
    ownerOfProperty: '',
    isCoOwned: 'No',
    ownSharePercent: 100,
    coOwners: [],
    propertyType: '',
    tenants: [],
    grossRentReceived: 0,
    unrealizedRent: 0,
    localTaxesPaid: 0,
    interestOnBorrowedCapital: 0,
    arrearsUnrealizedRentLess30: 0,
  };
}

/**
 * Default fictional Kerala taxpayer profile for student training:
 * - Name: ARJUN NAIR (Kochi, Ernakulam, Kerala - 682036)
 * - Demo Fictional PAN: PRACT1698N
 */
export const DEFAULT_ITR_PORTAL_STATE: ItrPortalSessionState = {
  assessmentYear: '2026-27 (Current A.Y.)',
  filingMode: 'Online',
  taxpayerStatus: 'Individual',
  selectedForm: '',
  filingReason: '',
  seventhProviso: {
    currentAccountDepositOver1Cr: false,
    foreignTravelOver2Lakh: false,
    electricityOver1Lakh: false,
    otherClauseIvConditions: false,
  },
  seenRegimeNotice: false,
  seenPrefillNotice: false,
  personalInfo: {
    firstName: 'ARJUN',
    middleName: '',
    lastName: 'NAIR',
    fatherName: 'KRISHNAN NAIR',
    pan: 'PRACT1698N',
    dateOfBirth: '18/08/1995',
    aadhaarMasked: 'XXXX-XXXX-6820',
    residentialStatus: 'ROR',
    mobile: '9847012345',
    secondaryMobile: '9447012345',
    email: 'arjun.nair.demo@taxbros.test',
    addressFlatDoor: 'Flat 4B',
    addressPremises: 'Skyline Lotus',
    addressArea: 'Panampilly Nagar',
    city: 'Kochi',
    district: 'Ernakulam',
    state: 'Kerala',
    pinCode: '682036',
    secondaryAddressSame: 'Yes',
    secondaryAddress: {
      flatDoorBlock: '',
      premisesBuildingVillage: '',
      roadStreetPostOffice: '',
      areaLocality: '',
      townCityDistrict: '',
      state: 'Kerala',
      country: 'India',
      pinCode: '',
      zipCode: '',
      noZipCode: true,
    },
    natureOfEmployment: '',
    filingModeType: 'NORMAL',
    normalFilingSection: '139(1)',
    noticeFilingSection: '139(9)',
    optOutNewRegime: false,
    form10IEAAckNo: '',
    maintainBooks44AA: 'Yes',
    liableForAudit44AB: 'No',
    isRepresentativeAssessee: false,
    representativeName: '',
    representativePan: '',
    bankAccounts: [
      {
        id: 'bank-kerala-1',
        bankName: 'Federal Bank (Demo — Panampilly Nagar, Kochi)',
        accountNo: '10420100987654',
        ifsc: 'FDRL0001042',
        accountType: 'Savings',
        validated: true,
        nominateForRefund: true,
      },
    ],
    confirmed: false,
  },
  income: {
    salarySec17_1: 285000,
    perquisitesSec17_2: 0,
    profitInLieuSec17_3: 0,
    exemptAllowancesList: [],
    entertainmentAllowance16ii: 0,
    professionalTax16iii: 0,
    houseProperties: [],
    savingsBankInterest: 8481,
    fdDepositInterest: 14000,
    incomeTaxRefundInterest: 0,
    familyPensionGross: 0,
    pfTaxableInterest10_11: 0,
    dividendQuarterly: {
      q1UptoJun15: 0,
      q2Jun16ToSep15: 0,
      q3Sep16ToDec15: 0,
      q4Dec16ToMar15: 0,
      q5Mar16ToMar31: 0,
    },
    otherIncome: 0,
    agriculturalIncomeExempt: 0,
    otherExemptIncome10_10D: 0,
    capitalGains: {
      ltcg112ASaleConsideration: 0,
      ltcg112ACostOfAcquisition: 0,
      stcg111AEquityGain: 0,
      stcgOtherAssetsGain: 0,
      ltcg112PropertySale: 0,
      ltcg112PropertyCost: 0,
      ltcg112Exemption54: 0,
      hasForeignAssetsFA: 'No',
      foreignAssetCountry: '',
      foreignAssetValueInr: 0,
      scheduleALImmovableAssets: 0,
      scheduleALMovableAssets: 0,
      scheduleALLiabilities: 0,
    },
    presumptiveItr4: {
      enable44AD: true,
      businessName44AD: 'Malabar Spice & General Traders',
      businessCode44AD: '09028 - Retail trade of spices & groceries',
      turnoverDigital44AD: 0,
      presumptiveIncomeDigital44AD: 0,
      turnoverCash44AD: 0,
      presumptiveIncomeCash44AD: 0,
      enable44ADA: false,
      professionName44ADA: 'Kochi Tax & IT Consultancy',
      professionCode44ADA: '16019 - Software & IT consultancy',
      grossReceipts44ADA: 0,
      presumptiveIncome44ADA: 0,
      enable44AE: false,
      vehiclesCount44AE: 0,
      presumptiveIncome44AE: 0,
      sundryDebtors: 0,
      sundryCreditors: 0,
      stockInTrade: 0,
      cashBalance: 0,
      gstinOptional: '32PRACT1698N1Z5',
    },
    regularBusinessItr3: {
      businessTradeName: 'Ernakulam Marine & Tech Solutions',
      businessNatureCode: '09028 - Trading & Advisory Services',
      openingStock: 0,
      purchases: 0,
      directExpenses: 0,
      salesGrossReceipts: 0,
      closingStock: 0,
      otherBusinessReceipts: 0,
      indirectExpensesSalariesRent: 0,
      depreciationSec32: 0,
      interestOnBusinessLoan: 0,
      disallowancesSec43B_40a: 0,
      fnoNonSpeculativeIncome: 0,
      intradaySpeculativeIncome: 0,
      proprietorCapital: 0,
      securedUnsecuredLoans: 0,
      fixedAssetsNet: 0,
      currentAssetsLoansAdvances: 0,
      currentLiabilitiesProvisions: 0,
    },
    confirmed: false,
  },
  deductions: {
    sec80C: 7757,
    sec80CCC_80CCD1: 0,
    sec80CCD1B: 0,
    sec80CCD2: 0,
    sec80CCH_agnipath: 0,
    sec80D_selfSenior: false,
    sec80D_selfHealthIns: 0,
    sec80D_parentsSenior: false,
    sec80D_parentsHealthIns: 0,
    sec80D_preventiveCheckup: 0,
    sec80DD_80U: 0,
    sec80E: 0,
    sec80EEA_80EEB: 0,
    sec80G_doneeName: '',
    sec80G_doneePan: '',
    sec80G_donationAmount: 0,
    sec80G_qualifyingRate: 50,
    sec80TTA: 0,
    sec80TTB: 0,
    otherViaDeductions: 0,
    confirmed: false,
  },
  taxPaid: {
    tds1Rows: [
      {
        id: 'tds1-kerala-1',
        tan: 'CHNK01234F',
        employerName: 'INFOPARK TECH SOLUTIONS PVT LTD, KOCHI',
        incomeChargeable: 210000,
        taxDeducted: 12045,
      },
    ],
    tds2Rows: [
      {
        id: 'tds2-kerala-1',
        tan: 'CHNF00987E',
        deductorName: 'THE FEDERAL BANK LTD — PANAMPILLY NAGAR, KOCHI',
        section: '194A',
        grossAmount: 14000,
        taxDeducted: 1400,
        tdsClaimed: 1400,
      },
    ],
    tds3Rows: [],
    tcsRows: [],
    advanceSelfTaxRows: [],
    confirmed: false,
  },
  taxLiability: {
    relief89: 0,
    interest234A: 0,
    interest234B: 0,
    interest234C: 0,
    lateFee234F: 0,
    confirmed: false,
  },
  declarationAccepted: false,
  verificationPlace: 'Kochi',
  verificationMethod: 'EVC_AADHAAR_OTP',
  submittedAckNumber: '',
  submittedDate: '',
};

export interface TaxSlabBreakupRow {
  slabLabel: string;
  ratePercent: number;
  taxableInSlab: number;
  taxAmount: number;
}

export interface ComputedItr1Summary {
  grossSalaryTotal: number; // i = ia + ib + ic
  totalExemptAllowances: number; // ii
  netSalaryBeforeSec16: number; // iii = i - ii
  standardDeduction16ia: number; // iva
  entertainmentAllowance16ii: number; // ivb
  professionalTax16iii: number; // ivc
  totalDeductionsSec16: number; // iv = iva + ivb + ivc
  netSalaryIncome: number; // v = iii - iv
  housePropertyIncome: number; // B2 / Schedule HP
  businessProfessionIncome: number; // Schedule BP (ITR-3 / ITR-4)
  ltcg112ANet: number;
  ltcg112ATaxableAbove125k: number;
  stcg111AEquityGain: number;
  stcgOtherSlabGain: number;
  ltcg112PropertyNet: number;
  totalCapitalGainsIncome: number; // Schedule CG
  dividendTotal: number;
  familyPensionDeduction57iia: number;
  otherSourcesIncome: number; // B3 / Schedule OS
  exemptIncomeTotal: number;
  grossTotalIncome: number;
  rawPrefilledDeductions: number;
  eligibleDeductions: number;
  displaySummaryDeductions: number;
  normalSlabTaxableIncome: number;
  totalTaxableIncome: number;
  slabBreakup: TaxSlabBreakupRow[];
  taxOnNormalSlabIncome: number;
  taxOnSpecialRateCG: number;
  taxOnIncome: number; // normal + special
  rebate87A: number;
  taxAfterRebate: number;
  surcharge: number;
  healthAndEducationCess: number;
  grossTaxAndCess: number;
  relief89: number;
  autoLateFee234F: number;
  totalInterestAndFees: number;
  totalTaxLiability: number;
  tds1Total: number;
  tds2Total: number;
  tds3Total: number;
  tcsTotal: number;
  advanceSelfTaxTotal: number;
  totalTaxesPaid: number;
  netTaxPayable: number;
  refundDue: number;
}

export function computeRegimeComparison(state: ItrPortalSessionState): {
  newRegime: ComputedItr1Summary;
  oldRegime: ComputedItr1Summary;
} {
  const newRegime = computeItr1SummaryForRegime(state, false);
  const oldRegime = computeItr1SummaryForRegime(state, true);
  return { newRegime, oldRegime };
}

export function computeItr1Summary(state: ItrPortalSessionState): ComputedItr1Summary {
  return computeItr1SummaryForRegime(state, state.personalInfo.optOutNewRegime);
}

export function computeDividendTotal(div?: DividendQuarterlyBreakup): number {
  if (!div) return 0;
  return (
    Math.max(0, div.q1UptoJun15) +
    Math.max(0, div.q2Jun16ToSep15) +
    Math.max(0, div.q3Sep16ToDec15) +
    Math.max(0, div.q4Dec16ToMar15) +
    Math.max(0, div.q5Mar16ToMar31)
  );
}

export function computeItr3RegularBusinessNet(b: RegularBusinessItr3State): {
  grossProfit: number;
  netProfitBeforeAdjustments: number;
  netChargeableBusinessIncome: number;
} {
  const credits = Math.max(0, b.salesGrossReceipts) + Math.max(0, b.closingStock);
  const debits =
    Math.max(0, b.openingStock) + Math.max(0, b.purchases) + Math.max(0, b.directExpenses);
  const grossProfit = credits - debits;
  const netProfitBeforeAdjustments =
    grossProfit +
    Math.max(0, b.otherBusinessReceipts) -
    Math.max(0, b.indirectExpensesSalariesRent) -
    Math.max(0, b.depreciationSec32) -
    Math.max(0, b.interestOnBusinessLoan);
  const netChargeableBusinessIncome = Math.max(
    0,
    netProfitBeforeAdjustments +
      Math.max(0, b.disallowancesSec43B_40a) +
      b.fnoNonSpeculativeIncome +
      Math.max(0, b.intradaySpeculativeIncome),
  );
  return { grossProfit, netProfitBeforeAdjustments, netChargeableBusinessIncome };
}

export function computeItr4PresumptiveNet(p4: PresumptiveBusinessItr4State): number {
  let total = 0;
  if (p4.enable44AD) {
    const minDigital = Math.round(Math.max(0, p4.turnoverDigital44AD) * 0.06);
    const minCash = Math.round(Math.max(0, p4.turnoverCash44AD) * 0.08);
    total +=
      Math.max(minDigital, Math.max(0, p4.presumptiveIncomeDigital44AD)) +
      Math.max(minCash, Math.max(0, p4.presumptiveIncomeCash44AD));
  }
  if (p4.enable44ADA) {
    const minProf = Math.round(Math.max(0, p4.grossReceipts44ADA) * 0.5);
    total += Math.max(minProf, Math.max(0, p4.presumptiveIncome44ADA));
  }
  if (p4.enable44AE) {
    total += Math.max(0, p4.presumptiveIncome44AE);
  }
  return total;
}

function computeItr1SummaryForRegime(
  state: ItrPortalSessionState,
  isOldRegime: boolean,
): ComputedItr1Summary {
  const form: ItrFormType = state.selectedForm || 'ITR - 1';
  const inc = state.income;
  const ded = state.deductions;
  const tp = state.taxPaid;
  const tl = state.taxLiability;

  // 1. Salaries (B1 / Schedule S)
  const grossSalaryTotal =
    Math.max(0, inc.salarySec17_1) +
    Math.max(0, inc.perquisitesSec17_2) +
    Math.max(0, inc.profitInLieuSec17_3);

  const rawExemptSum = (inc.exemptAllowancesList ?? []).reduce(
    (acc, item) => acc + Math.max(0, item.amount),
    0,
  );
  const totalExemptAllowances = Math.min(grossSalaryTotal, rawExemptSum);
  const netSalaryBeforeSec16 = Math.max(0, grossSalaryTotal - totalExemptAllowances);

  const maxStdDeduction = isOldRegime ? 50000 : 75000;
  const standardDeduction16ia =
    netSalaryBeforeSec16 > 0 ? Math.min(netSalaryBeforeSec16, maxStdDeduction) : 0;
  const entertainmentAllowance16ii = isOldRegime
    ? Math.min(5000, Math.max(0, inc.entertainmentAllowance16ii))
    : 0;
  const professionalTax16iii = isOldRegime
    ? Math.min(5000, Math.max(0, inc.professionalTax16iii))
    : 0;
  const totalDeductionsSec16 = Math.min(
    netSalaryBeforeSec16,
    standardDeduction16ia + entertainmentAllowance16ii + professionalTax16iii,
  );
  const netSalaryIncome = Math.max(0, netSalaryBeforeSec16 - totalDeductionsSec16);

  // 2. House Property (B2 / Schedule HP)
  const rawHpSum = (inc.houseProperties ?? []).reduce((sum, hp) => {
    const calc = computeSingleHouseProperty(hp, isOldRegime);
    return sum + calc.line1kNetIncome;
  }, 0);
  const housePropertyIncome = isOldRegime ? Math.max(-200000, rawHpSum) : Math.max(0, rawHpSum);

  // 3. Business / Profession (ITR-3 Regular vs ITR-4 Presumptive; 0 in ITR-1 & ITR-2)
  let businessProfessionIncome = 0;
  if (form === 'ITR - 4' && inc.presumptiveItr4) {
    businessProfessionIncome = computeItr4PresumptiveNet(inc.presumptiveItr4);
  } else if (form === 'ITR - 3' && inc.regularBusinessItr3) {
    businessProfessionIncome = computeItr3RegularBusinessNet(
      inc.regularBusinessItr3,
    ).netChargeableBusinessIncome;
  }

  // 4. Capital Gains (Sec 112A in ITR-1/ITR-4; Full Schedule CG in ITR-2/ITR-3)
  const cg = inc.capitalGains ?? DEFAULT_ITR_PORTAL_STATE.income.capitalGains;
  const ltcg112ANet = Math.max(
    0,
    Math.max(0, cg.ltcg112ASaleConsideration) - Math.max(0, cg.ltcg112ACostOfAcquisition),
  );
  const ltcg112ATaxableAbove125k =
    form === 'ITR - 2' || form === 'ITR - 3' ? Math.max(0, ltcg112ANet - 125000) : 0;

  const stcg111AEquityGain =
    form === 'ITR - 2' || form === 'ITR - 3' ? Math.max(0, cg.stcg111AEquityGain) : 0;
  const stcgOtherSlabGain =
    form === 'ITR - 2' || form === 'ITR - 3' ? Math.max(0, cg.stcgOtherAssetsGain) : 0;
  const rawLtcg112Property = Math.max(
    0,
    Math.max(0, cg.ltcg112PropertySale) - Math.max(0, cg.ltcg112PropertyCost),
  );
  const ltcg112PropertyNet =
    form === 'ITR - 2' || form === 'ITR - 3'
      ? Math.max(0, rawLtcg112Property - Math.max(0, cg.ltcg112Exemption54))
      : 0;

  // Note: Exempt portion up to ₹1,25,000 u/s 112A is reported in Schedule CG / 112A, while taxable CG enters GTI in ITR-2/3
  const totalCapitalGainsIncome =
    stcg111AEquityGain + stcgOtherSlabGain + ltcg112ATaxableAbove125k + ltcg112PropertyNet;

  // 5. Other Sources (B3 / Schedule OS)
  const dividendTotal = computeDividendTotal(inc.dividendQuarterly);
  const familyPensionGross = Math.max(0, inc.familyPensionGross ?? 0);
  const familyPensionCap = isOldRegime ? 15000 : 25000;
  const familyPensionDeduction57iia =
    familyPensionGross > 0
      ? Math.min(familyPensionCap, Math.round(familyPensionGross / 3))
      : 0;
  const netFamilyPension = Math.max(0, familyPensionGross - familyPensionDeduction57iia);

  const otherSourcesIncome =
    Math.max(0, inc.savingsBankInterest) +
    Math.max(0, inc.fdDepositInterest) +
    Math.max(0, inc.incomeTaxRefundInterest ?? 0) +
    netFamilyPension +
    Math.max(0, inc.pfTaxableInterest10_11 ?? 0) +
    dividendTotal +
    Math.max(0, inc.otherIncome);

  const exemptIncomeTotal =
    Math.max(0, inc.agriculturalIncomeExempt ?? 0) +
    Math.max(0, inc.otherExemptIncome10_10D ?? 0) +
    Math.min(125000, ltcg112ANet);

  const grossTotalIncome = Math.max(
    0,
    netSalaryIncome +
      housePropertyIncome +
      businessProfessionIncome +
      totalCapitalGainsIncome +
      otherSourcesIncome,
  );

  // 6. Chapter VI-A Deductions (cannot be claimed against Special Rate Capital Gains 111A / 112A / 112)
  const specialRateCGTotal = stcg111AEquityGain + ltcg112ATaxableAbove125k + ltcg112PropertyNet;
  const normalGrossIncome = Math.max(0, grossTotalIncome - specialRateCGTotal);

  const capped80CCE = Math.min(
    150000,
    Math.max(0, ded.sec80C) + Math.max(0, ded.sec80CCC_80CCD1 ?? 0),
  );
  const self80DCap = ded.sec80D_selfSenior ? 50000 : 25000;
  const parents80DCap = ded.sec80D_parentsSenior ? 50000 : 25000;
  const preventiveCapped = Math.min(5000, Math.max(0, ded.sec80D_preventiveCheckup ?? 0));
  const self80DAllowed = Math.min(
    self80DCap,
    Math.max(0, ded.sec80D_selfHealthIns ?? 0) + preventiveCapped,
  );
  const parents80DAllowed = Math.min(
    parents80DCap,
    Math.max(0, ded.sec80D_parentsHealthIns ?? 0),
  );
  const total80D = self80DAllowed + parents80DAllowed;

  const sec80GAllowed = Math.round(
    (Math.max(0, ded.sec80G_donationAmount ?? 0) * (ded.sec80G_qualifyingRate ?? 50)) / 100,
  );

  const rawPrefilledDeductions =
    capped80CCE +
    Math.min(50000, Math.max(0, ded.sec80CCD1B)) +
    Math.max(0, ded.sec80CCD2) +
    Math.max(0, ded.sec80CCH_agnipath ?? 0) +
    total80D +
    Math.min(125000, Math.max(0, ded.sec80DD_80U ?? 0)) +
    Math.max(0, ded.sec80E) +
    Math.min(150000, Math.max(0, ded.sec80EEA_80EEB ?? 0)) +
    sec80GAllowed +
    Math.min(10000, Math.max(0, ded.sec80TTA)) +
    Math.min(50000, Math.max(0, ded.sec80TTB ?? 0)) +
    Math.max(0, ded.otherViaDeductions);

  const newRegimeDeductions =
    Math.max(0, ded.sec80CCD2) + Math.max(0, ded.sec80CCH_agnipath ?? 0);

  const regimeAllowedDeductions = isOldRegime ? rawPrefilledDeductions : newRegimeDeductions;
  const eligibleDeductions = Math.min(normalGrossIncome, regimeAllowedDeductions);

  const displaySummaryDeductions = state.personalInfo.confirmed
    ? eligibleDeductions
    : Math.min(normalGrossIncome, rawPrefilledDeductions);

  const normalSlabTaxableIncome = Math.max(
    0,
    Math.round((normalGrossIncome - eligibleDeductions) / 10) * 10,
  );
  const totalTaxableIncome =
    normalSlabTaxableIncome + Math.round(specialRateCGTotal / 10) * 10;

  // 7. Tax on Normal Slab Income
  const slabBreakup: TaxSlabBreakupRow[] = [];
  let taxOnNormalSlabIncome = 0;

  if (isOldRegime) {
    const oldSlabs: Array<{ from: number; to: number; rate: number; label: string }> = [
      { from: 0, to: 250000, rate: 0, label: 'Up to ₹2,50,000' },
      { from: 250000, to: 500000, rate: 5, label: '₹2,50,001 to ₹5,00,000' },
      { from: 500000, to: 1000000, rate: 20, label: '₹5,00,001 to ₹10,00,000' },
      { from: 1000000, to: Infinity, rate: 30, label: 'Above ₹10,00,000' },
    ];
    for (const s of oldSlabs) {
      const inSlab =
        normalSlabTaxableIncome > s.from
          ? Math.min(normalSlabTaxableIncome, s.to) - s.from
          : 0;
      const amt = Math.round((inSlab * s.rate) / 100);
      taxOnNormalSlabIncome += amt;
      slabBreakup.push({
        slabLabel: s.label,
        ratePercent: s.rate,
        taxableInSlab: inSlab,
        taxAmount: amt,
      });
    }
  } else {
    // Default New Tax Regime Slabs u/s 115BAC (A.Y. 2026-27 / FY 2025-26)
    const isAy2526 = state.assessmentYear.startsWith('2025-26');
    const newSlabs: Array<{ from: number; to: number; rate: number; label: string }> = isAy2526
      ? [
          { from: 0, to: 300000, rate: 0, label: 'Up to ₹3,00,000' },
          { from: 300000, to: 700000, rate: 5, label: '₹3,00,001 to ₹7,00,000' },
          { from: 700000, to: 1000000, rate: 10, label: '₹7,00,001 to ₹10,00,000' },
          { from: 1000000, to: 1200000, rate: 15, label: '₹10,00,001 to ₹12,00,000' },
          { from: 1200000, to: 1500000, rate: 20, label: '₹12,00,001 to ₹15,00,000' },
          { from: 1500000, to: Infinity, rate: 30, label: 'Above ₹15,00,000' },
        ]
      : [
          { from: 0, to: 400000, rate: 0, label: 'Up to ₹4,00,000' },
          { from: 400000, to: 800000, rate: 5, label: '₹4,00,001 to ₹8,00,000' },
          { from: 800000, to: 1200000, rate: 10, label: '₹8,00,001 to ₹12,00,000' },
          { from: 1200000, to: 1600000, rate: 15, label: '₹12,00,001 to ₹16,00,000' },
          { from: 1600000, to: 2000000, rate: 20, label: '₹16,00,001 to ₹20,00,000' },
          { from: 2000000, to: 2400000, rate: 25, label: '₹20,00,001 to ₹24,00,000' },
          { from: 2400000, to: Infinity, rate: 30, label: 'Above ₹24,00,000' },
        ];

    for (const s of newSlabs) {
      const inSlab =
        normalSlabTaxableIncome > s.from
          ? Math.min(normalSlabTaxableIncome, s.to) - s.from
          : 0;
      const amt = Math.round((inSlab * s.rate) / 100);
      taxOnNormalSlabIncome += amt;
      slabBreakup.push({
        slabLabel: s.label,
        ratePercent: s.rate,
        taxableInSlab: inSlab,
        taxAmount: amt,
      });
    }
  }

  // 8. Special-rate Capital Gains Tax (ITR-2 / ITR-3: 111A @ 20%, 112A & 112 @ 12.5%)
  const taxOnSpecialRateCG = Math.round(
    stcg111AEquityGain * 0.2 + (ltcg112ATaxableAbove125k + ltcg112PropertyNet) * 0.125,
  );

  const taxOnIncome = taxOnNormalSlabIncome + taxOnSpecialRateCG;

  // 9. Rebate u/s 87A (Available to Resident Individuals against normal slab tax; not against LTCG 112A)
  let rebate87A = 0;
  const isResidentIndividual =
    state.taxpayerStatus === 'Individual' && state.personalInfo.residentialStatus === 'ROR';

  if (isResidentIndividual) {
    if (isOldRegime) {
      if (totalTaxableIncome <= 500000) {
        rebate87A = Math.min(taxOnNormalSlabIncome, 12500);
      }
    } else {
      const isAy2526 = state.assessmentYear.startsWith('2025-26');
      const limit = isAy2526 ? 700000 : 1200000;
      const maxRebate = isAy2526 ? 25000 : 60000;
      if (normalSlabTaxableIncome <= limit) {
        rebate87A = Math.min(taxOnNormalSlabIncome, maxRebate);
      }
    }
  }

  const taxAfterRebate = Math.max(0, taxOnIncome - rebate87A);

  // Surcharge if Total Taxable Income > ₹50,00,000 (10% above 50L, 15% above 1Cr)
  let surcharge = 0;
  if (totalTaxableIncome > 10000000) {
    surcharge = Math.round(taxAfterRebate * 0.15);
  } else if (totalTaxableIncome > 5000000) {
    surcharge = Math.round(taxAfterRebate * 0.1);
  }

  const healthAndEducationCess = Math.round((taxAfterRebate + surcharge) * 0.04);
  const grossTaxAndCess = taxAfterRebate + surcharge + healthAndEducationCess;

  const relief89 = Math.min(grossTaxAndCess, Math.max(0, tl?.relief89 ?? 0));

  // Late filing fee u/s 234F when Belated Return u/s 139(4) is selected
  const isBelated139_4 =
    state.personalInfo.filingModeType === 'NORMAL' &&
    state.personalInfo.normalFilingSection === '139(4)';
  const autoLateFee234F = isBelated139_4
    ? totalTaxableIncome <= 500000
      ? 1000
      : 5000
    : 0;

  const effective234F = Math.max(autoLateFee234F, Math.max(0, tl?.lateFee234F ?? 0));
  const totalInterestAndFees =
    Math.max(0, tl?.interest234A ?? 0) +
    Math.max(0, tl?.interest234B ?? 0) +
    Math.max(0, tl?.interest234C ?? 0) +
    effective234F;

  const totalTaxLiability = Math.max(0, grossTaxAndCess - relief89 + totalInterestAndFees);

  // 10. Taxes Paid (TDS1 + TDS2 + TDS3 + TCS + Advance/Self-Assessment Tax)
  const tds1Total = (tp.tds1Rows ?? []).reduce(
    (s, r) => s + Math.max(0, r.taxDeducted),
    0,
  );
  const tds2Total = (tp.tds2Rows ?? []).reduce(
    (s, r) => s + Math.max(0, r.tdsClaimed),
    0,
  );
  const tds3Total = (tp.tds3Rows ?? []).reduce(
    (s, r) => s + Math.max(0, r.tdsClaimed),
    0,
  );
  const tcsTotal = (tp.tcsRows ?? []).reduce(
    (s, r) => s + Math.max(0, r.tcsClaimed),
    0,
  );
  const advanceSelfTaxTotal = (tp.advanceSelfTaxRows ?? []).reduce(
    (s, r) => s + Math.max(0, r.taxPaid),
    0,
  );

  const totalTaxesPaid =
    tds1Total + tds2Total + tds3Total + tcsTotal + advanceSelfTaxTotal;

  const netTaxPayable = Math.max(0, totalTaxLiability - totalTaxesPaid);
  const refundDue = Math.max(0, totalTaxesPaid - totalTaxLiability);

  return {
    grossSalaryTotal,
    totalExemptAllowances,
    netSalaryBeforeSec16,
    standardDeduction16ia,
    entertainmentAllowance16ii,
    professionalTax16iii,
    totalDeductionsSec16,
    netSalaryIncome,
    housePropertyIncome,
    businessProfessionIncome,
    ltcg112ANet,
    ltcg112ATaxableAbove125k,
    stcg111AEquityGain,
    stcgOtherSlabGain,
    ltcg112PropertyNet,
    totalCapitalGainsIncome,
    dividendTotal,
    familyPensionDeduction57iia,
    otherSourcesIncome,
    exemptIncomeTotal,
    grossTotalIncome,
    rawPrefilledDeductions,
    eligibleDeductions,
    displaySummaryDeductions,
    normalSlabTaxableIncome,
    totalTaxableIncome,
    slabBreakup,
    taxOnNormalSlabIncome,
    taxOnSpecialRateCG,
    taxOnIncome,
    rebate87A,
    taxAfterRebate,
    surcharge,
    healthAndEducationCess,
    grossTaxAndCess,
    relief89,
    autoLateFee234F,
    totalInterestAndFees,
    totalTaxLiability,
    tds1Total,
    tds2Total,
    tds3Total,
    tcsTotal,
    advanceSelfTaxTotal,
    totalTaxesPaid,
    netTaxPayable,
    refundDue,
  };
}

export interface ItrValidationIssue {
  code: string;
  severity: 'ERROR' | 'WARNING';
  section: ItrSummarySectionKey;
  message: string;
}

export function validateItrReturn(state: ItrPortalSessionState): ItrValidationIssue[] {
  const issues: ItrValidationIssue[] = [];
  const form: ItrFormType = state.selectedForm || 'ITR - 1';
  const p = state.personalInfo;
  const inc = state.income;
  const summary = computeItr1Summary(state);

  if (!p.pan || p.pan.trim().length !== 10) {
    issues.push({
      code: 'VAL-PAN-01',
      severity: 'ERROR',
      section: 'personal-info',
      message: 'PAN must be 10 characters in Personal Information (use fictional prefix like PRACT1698N).',
    });
  }

  if (!p.natureOfEmployment) {
    issues.push({
      code: 'VAL-EMP-01',
      severity: 'ERROR',
      section: 'personal-info',
      message: 'Nature of Employment is mandatory in Personal Information.',
    });
  }

  if (!(p.bankAccounts ?? []).some((b) => b.nominateForRefund)) {
    issues.push({
      code: 'VAL-BANK-01',
      severity: 'ERROR',
      section: 'personal-info',
      message: 'At least one pre-validated bank account must be nominated for refund.',
    });
  }

  if ((form === 'ITR - 1' || form === 'ITR - 4') && summary.totalTaxableIncome > 5000000) {
    issues.push({
      code: 'VAL-ELIG-50L',
      severity: 'ERROR',
      section: 'gross-total-income',
      message: `${form} is only permitted when Total Income does not exceed ₹50,00,000. Please switch to ITR - 2 or ITR - 3.`,
    });
  }

  if (form === 'ITR - 1' && inc.houseProperties.length > 2) {
    issues.push({
      code: 'VAL-HP-02',
      severity: 'ERROR',
      section: 'gross-total-income',
      message: 'More than two house properties cannot be reported in ITR - 1. Use ITR - 2.',
    });
  }

  if (form === 'ITR - 4' && inc.houseProperties.length > 1) {
    issues.push({
      code: 'VAL-HP-04',
      severity: 'ERROR',
      section: 'gross-total-income',
      message: 'ITR - 4 (Sugam) allows at most one house property. Remove extra property or use ITR - 3.',
    });
  }

  if (
    (form === 'ITR - 1' || form === 'ITR - 4') &&
    Math.max(0, inc.agriculturalIncomeExempt) > 5000
  ) {
    issues.push({
      code: 'VAL-AGRI-5K',
      severity: 'ERROR',
      section: 'gross-total-income',
      message: `Agricultural income exceeding ₹5,000 cannot be reported in ${form}. Use ITR - 2 or ITR - 3.`,
    });
  }

  if ((form === 'ITR - 1' || form === 'ITR - 4') && summary.ltcg112ANet > 125000) {
    issues.push({
      code: 'VAL-112A-125K',
      severity: 'ERROR',
      section: 'gross-total-income',
      message: `Long-Term Capital Gains u/s 112A exceeds ₹1,25,000 (₹${summary.ltcg112ANet.toLocaleString('en-IN')}). Use ITR - 2 or ITR - 3.`,
    });
  }

  if (summary.netTaxPayable > 0) {
    issues.push({
      code: 'WARN-TAX-DUE',
      severity: 'WARNING',
      section: 'tax-paid',
      message: `Balance Self-Assessment Tax of ${formatIndianRupee(summary.netTaxPayable)} is payable. You can record a Demo Challan 280 in Tax Paid or proceed with Pay Later.`,
    });
  }

  return issues;
}

/** Builds a rich, realistic Kerala taxpayer sample scenario for any of the 4 ITR forms */
export function buildSampleScenarioForForm(form: ItrFormType): ItrPortalSessionState {
  const base: ItrPortalSessionState = JSON.parse(JSON.stringify(DEFAULT_ITR_PORTAL_STATE));
  base.selectedForm = form;
  base.filingReason = 'BASIC_EXEMPTION';
  base.seenRegimeNotice = true;
  base.seenPrefillNotice = true;
  base.personalInfo.secondaryAddressSame = 'Yes';
  base.personalInfo.natureOfEmployment = 'Others';
  base.personalInfo.confirmed = true;

  if (form === 'ITR - 1') {
    base.income.salarySec17_1 = 960000;
    base.income.perquisitesSec17_2 = 15000;
    base.income.savingsBankInterest = 9200;
    base.income.fdDepositInterest = 28000;
    base.income.dividendQuarterly.q2Jun16ToSep15 = 4500;
    base.income.capitalGains.ltcg112ASaleConsideration = 240000;
    base.income.capitalGains.ltcg112ACostOfAcquisition = 165000; // ₹75,000 exempt LTCG 112A
    base.income.agriculturalIncomeExempt = 3500;
    base.deductions.sec80C = 125000;
    base.deductions.sec80CCD2 = 42000;
    base.deductions.sec80D_selfHealthIns = 18500;
    base.deductions.sec80TTA = 9200;
    base.taxPaid.tds1Rows = [
      {
        id: 'tds1-sample-1',
        tan: 'CHNK01234F',
        employerName: 'INFOPARK TECH SOLUTIONS PVT LTD, KOCHI',
        incomeChargeable: 900000,
        taxDeducted: 38500,
      },
    ];
    base.taxPaid.tds2Rows = [
      {
        id: 'tds2-sample-1',
        tan: 'CHNF00987E',
        deductorName: 'THE FEDERAL BANK LTD — PANAMPILLY NAGAR, KOCHI',
        section: '194A',
        grossAmount: 28000,
        taxDeducted: 2800,
        tdsClaimed: 2800,
      },
    ];
  } else if (form === 'ITR - 2') {
    base.personalInfo.firstName = 'MEERA';
    base.personalInfo.lastName = 'MENON';
    base.personalInfo.fatherName = 'GOPINATHAN MENON';
    base.personalInfo.pan = 'PRACT2408M';
    base.personalInfo.city = 'Thiruvananthapuram';
    base.personalInfo.district = 'Thiruvananthapuram';
    base.personalInfo.pinCode = '695014';
    base.verificationPlace = 'Thiruvananthapuram';
    base.income.salarySec17_1 = 1450000;
    base.income.houseProperties = [
      {
        ...createEmptyHouseProperty('Kerala'),
        id: 'hp-kerala-1',
        address: 'TC 14/820, Vazhuthacaud',
        townCity: 'Thiruvananthapuram',
        pinCode: '695014',
        ownerOfProperty: 'Self',
        propertyType: 'Self Occupied',
        interestOnBorrowedCapital: 180000,
      },
      {
        ...createEmptyHouseProperty('Kerala'),
        id: 'hp-kerala-2',
        address: 'Flat 9C, Marine Drive Residency',
        townCity: 'Kochi',
        pinCode: '682031',
        ownerOfProperty: 'Self',
        propertyType: 'Let Out',
        grossRentReceived: 240000,
        localTaxesPaid: 6000,
        interestOnBorrowedCapital: 65000,
        tenants: [
          {
            id: 'ten-sample-1',
            name: 'RAHUL VARMA',
            pan: 'TEST09988V',
            aadhaar: '',
            panOrTanForTds: '',
          },
        ],
      },
    ];
    base.income.capitalGains.stcg111AEquityGain = 85000;
    base.income.capitalGains.ltcg112ASaleConsideration = 680000;
    base.income.capitalGains.ltcg112ACostOfAcquisition = 380000; // ₹3,00,000 gain -> ₹1,75,000 taxable @ 12.5%
    base.income.savingsBankInterest = 14500;
    base.income.fdDepositInterest = 46000;
    base.taxPaid.tds1Rows = [
      {
        id: 'tds1-itr2-1',
        tan: 'TVMT04455D',
        employerName: 'TECHNOPARK DIGITAL SYSTEMS LTD, TRIVANDRUM',
        incomeChargeable: 1375000,
        taxDeducted: 128000,
      },
    ];
  } else if (form === 'ITR - 3') {
    base.personalInfo.firstName = 'VISHNU';
    base.personalInfo.lastName = 'NAMBIAR';
    base.personalInfo.fatherName = 'SANKARAN NAMBIAR';
    base.personalInfo.pan = 'PRACT3309K';
    base.personalInfo.natureOfEmployment = 'Not Applicable (e.g. Family Pension etc.)';
    base.personalInfo.city = 'Ernakulam';
    base.verificationPlace = 'Ernakulam';
    base.income.salarySec17_1 = 0;
    base.income.regularBusinessItr3 = {
      businessTradeName: 'Ernakulam Marine & Spice Exports',
      businessNatureCode: '09028 - Wholesale & Export Trading',
      openingStock: 620000,
      purchases: 4250000,
      directExpenses: 310000,
      salesGrossReceipts: 6480000,
      closingStock: 740000,
      otherBusinessReceipts: 45000,
      indirectExpensesSalariesRent: 780000,
      depreciationSec32: 145000,
      interestOnBusinessLoan: 95000,
      disallowancesSec43B_40a: 25000,
      fnoNonSpeculativeIncome: 60000,
      intradaySpeculativeIncome: 15000,
      proprietorCapital: 1850000,
      securedUnsecuredLoans: 650000,
      fixedAssetsNet: 1120000,
      currentAssetsLoansAdvances: 1730000,
      currentLiabilitiesProvisions: 350000,
    };
    base.income.savingsBankInterest = 11200;
    base.income.fdDepositInterest = 32000;
    base.taxPaid.tds1Rows = [];
    base.taxPaid.advanceSelfTaxRows = [
      {
        id: 'adv-itr3-1',
        bsrCode: '6010042',
        dateOfDeposit: '15/12/2025',
        challanSerialNo: '04821',
        taxPaid: 85000,
      },
    ];
  } else if (form === 'ITR - 4') {
    base.personalInfo.firstName = 'ANJALI';
    base.personalInfo.lastName = 'KRISHNAN';
    base.personalInfo.fatherName = 'RADHAKRISHNAN P';
    base.personalInfo.pan = 'PRACT4412A';
    base.personalInfo.natureOfEmployment = 'Not Applicable (e.g. Family Pension etc.)';
    base.personalInfo.city = 'Kozhikode';
    base.personalInfo.district = 'Kozhikode';
    base.personalInfo.pinCode = '673001';
    base.verificationPlace = 'Kozhikode';
    base.income.salarySec17_1 = 0;
    base.income.presumptiveItr4 = {
      enable44AD: true,
      businessName44AD: 'Malabar Heritage Spices & Crafts',
      businessCode44AD: '09028 - Retail trade of spices & handicrafts',
      turnoverDigital44AD: 4800000,
      presumptiveIncomeDigital44AD: 320000, // > 6% (2,88,000)
      turnoverCash44AD: 650000,
      presumptiveIncomeCash44AD: 60000, // > 8% (52,000)
      enable44ADA: true,
      professionName44ADA: 'Anjali GST & Accounting Consultancy',
      professionCode44ADA: '14002 - Accounting & Tax Consultancy',
      grossReceipts44ADA: 920000,
      presumptiveIncome44ADA: 480000, // > 50% (4,60,000)
      enable44AE: false,
      vehiclesCount44AE: 0,
      presumptiveIncome44AE: 0,
      sundryDebtors: 285000,
      sundryCreditors: 190000,
      stockInTrade: 440000,
      cashBalance: 68000,
      gstinOptional: '32PRACT4412A1Z8',
    };
    base.income.savingsBankInterest = 7800;
    base.income.fdDepositInterest = 18000;
    base.taxPaid.tds1Rows = [];
    base.taxPaid.tds2Rows = [
      {
        id: 'tds2-itr4-1',
        tan: 'KZKJ01122B',
        deductorName: 'CALICUT EXPORTERS CONSORTIUM PVT LTD',
        section: '194J',
        grossAmount: 920000,
        taxDeducted: 92000,
        tdsClaimed: 92000,
      },
    ];
  }

  return base;
}

export function formatIndianRupee(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}₹${Math.abs(rounded).toLocaleString('en-IN')}`;
}
