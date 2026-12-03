export type McaPortalView =
  | 'mca-home'
  | 'mca-login'
  | 'mca-register'
  | 'my-application'
  | 'spice-part-a'
  | 'spice-part-b'
  | 'linked-forms'
  | 'coi-receipt'
  | 'master-data'
  | 'track-srn'
  | 'dir3-kyc'
  | 'check-name'
  | 'inc-20a'
  | 'fillip-llp'
  | 'aoc-4'
  | 'mgt-7a'
  | 'adt-1'
  | 'fee-calculator'
  | 'about-mca'
  | 'acts-rules';

export const VALID_MCA_VIEWS: McaPortalView[] = [
  'mca-home',
  'mca-login',
  'mca-register',
  'my-application',
  'spice-part-a',
  'spice-part-b',
  'linked-forms',
  'coi-receipt',
  'master-data',
  'track-srn',
  'dir3-kyc',
  'check-name',
  'inc-20a',
  'fillip-llp',
  'aoc-4',
  'mgt-7a',
  'adt-1',
  'fee-calculator',
  'about-mca',
  'acts-rules',
];

export type McaCompanyClass = 'Private' | 'Public' | 'One Person Company (OPC)';

export interface McaSpicePartAState {
  companyType: string;
  companyClass: McaCompanyClass;
  companyCategory: string;
  companySubCategory: string;
  nicCode: string;
  proposedName1: string;
  proposedName2: string;
  autoCheckStatus: '' | 'AVAILABLE' | 'CONFLICT';
  autoCheckMessage: string;
  approvedName: string;
}

export interface McaDirectorSubscriber {
  id: string;
  fullName: string;
  din: string; // Fictional 8-char DIN e.g. TEST0001
  email: string;
  designation: 'Managing Director' | 'Director' | 'Nominee Director';
  sharesSubscribed: number;
  address: string;
}

export interface McaSpicePartBState {
  authorizedCapital: number;
  faceValuePerShare: number;
  paidUpCapital: number;
  addressLine1: string;
  addressLine2: string;
  city: string;
  district: string;
  state: string;
  pinCode: string;
  companyEmail: string;
  policeStation: string;
  aoAreaCode: string;
  aoType: string;
  aoRangeCode: string;
  aoNumber: string;
  directors: McaDirectorSubscriber[];
}

export interface McaLinkedFormsState {
  mainObjectsClause3a: string;
  adoptTableFAoa: boolean;
  applyGstinAgile: boolean;
  epfoRegistered: boolean;
  esicRegistered: boolean;
  preferredBankAgile: string;
  inc9DeclarationAccepted: boolean;
}

export interface McaApplicationRecord {
  srn: string;
  formName: string;
  entityName: string;
  submittedDate: string;
  status: 'Approved' | 'Incorporated' | 'Name Reserved' | 'Submitted';
  feePaid: number;
  cin?: string;
  registrationNumber?: string;
  allottedPan?: string;
  allottedTan?: string;
  rocName?: string;
  authorizedCapital?: number;
  paidUpCapital?: number;
  registeredAddress?: string;
  directors?: Array<{ name: string; din: string; designation: string }>;
}

export interface McaMasterCompanyRecord {
  cin: string;
  companyName: string;
  rocCode: string;
  registrationNumber: string;
  companyCategory: string;
  classOfCompany: string;
  authorizedCapital: number;
  paidUpCapital: number;
  dateOfIncorporation: string;
  registeredAddress: string;
  email: string;
  status: 'Active' | 'Strike Off';
  directors: Array<{ name: string; din: string; designation: string; beginDate: string }>;
}

export interface McaPortalSessionState {
  loggedIn: boolean;
  userFullName: string;
  userEmail: string;
  partA: McaSpicePartAState;
  partB: McaSpicePartBState;
  linkedForms: McaLinkedFormsState;
  applications: McaApplicationRecord[];
  latestCoi: McaApplicationRecord | null;
  masterCompanies: McaMasterCompanyRecord[];
}

export const NIC_2008_DIVISIONS = [
  { code: '01', label: '01 - Crop and animal production, hunting and related service activities' },
  { code: '10', label: '10 - Manufacture of food products & spices' },
  { code: '13', label: '13 - Manufacture of textiles & apparel' },
  { code: '20', label: '20 - Manufacture of chemicals and chemical products' },
  { code: '28', label: '28 - Manufacture of machinery and equipment' },
  { code: '41', label: '41 - Construction of buildings & infrastructure' },
  { code: '46', label: '46 - Wholesale trade, except of motor vehicles and motorcycles' },
  { code: '47', label: '47 - Retail trade, except of motor vehicles and motorcycles' },
  { code: '49', label: '49 - Land transport and logistics services' },
  { code: '55', label: '55 - Accommodation & hospitality services' },
  { code: '58', label: '58 - Publishing, media and digital content activities' },
  { code: '62', label: '62 - Computer programming, consultancy and related activities' },
  { code: '64', label: '64 - Financial service activities (except insurance & pension)' },
  { code: '68', label: '68 - Real estate activities' },
  { code: '69', label: '69 - Legal and accounting activities' },
  { code: '70', label: '70 - Activities of head offices; management consultancy' },
  { code: '74', label: '74 - Other professional, scientific and technical activities' },
  { code: '85', label: '85 - Education & training services' },
  { code: '86', label: '86 - Human health and hospital activities' },
] as const;

export const DEMO_MASTER_COMPANIES: McaMasterCompanyRecord[] = [
  {
    cin: 'U62099KL2023PTC081420',
    companyName: 'INFOPARK TECH SOLUTIONS PRIVATE LIMITED (DEMO)',
    rocCode: 'RoC-Ernakulam',
    registrationNumber: '081420',
    companyCategory: 'Company limited by Shares',
    classOfCompany: 'Private',
    authorizedCapital: 1500000,
    paidUpCapital: 500000,
    dateOfIncorporation: '14/06/2023',
    registeredAddress: 'Suite 402, Infopark Phase II, Kakkanad, Ernakulam, Kerala - 682030',
    email: 'compliance.demo@infoparktech.test',
    status: 'Active',
    directors: [
      { name: 'ARJUN NAIR', din: 'TEST0001', designation: 'Managing Director', beginDate: '14/06/2023' },
      { name: 'MEERA MENON', din: 'TEST0002', designation: 'Director', beginDate: '14/06/2023' },
    ],
  },
  {
    cin: 'U10795KL2021PTC072109',
    companyName: 'MALABAR SPICE EXPORTS PRIVATE LIMITED (DEMO)',
    rocCode: 'RoC-Ernakulam',
    registrationNumber: '072109',
    companyCategory: 'Company limited by Shares',
    classOfCompany: 'Private',
    authorizedCapital: 2500000,
    paidUpCapital: 1000000,
    dateOfIncorporation: '09/11/2021',
    registeredAddress: '18/412, Beach Road, Kozhikode, Kerala - 673001',
    email: 'roc.demo@malabarspice.test',
    status: 'Active',
    directors: [
      { name: 'VISHNU NAMBIAR', din: 'PRACT003', designation: 'Managing Director', beginDate: '09/11/2021' },
      { name: 'ANJALI KRISHNAN', din: 'PRACT004', designation: 'Director', beginDate: '09/11/2021' },
    ],
  },
];

export const DEFAULT_PART_A: McaSpicePartAState = {
  companyType: 'New Company (Others)',
  companyClass: 'Private',
  companyCategory: 'Company limited by shares',
  companySubCategory: 'Non-government company',
  nicCode: '62',
  proposedName1: '',
  proposedName2: '',
  autoCheckStatus: '',
  autoCheckMessage: '',
  approvedName: '',
};

export const DEFAULT_PART_B: McaSpicePartBState = {
  authorizedCapital: 1000000,
  faceValuePerShare: 10,
  paidUpCapital: 100000,
  addressLine1: '',
  addressLine2: '',
  city: 'Kochi',
  district: 'Ernakulam',
  state: 'Kerala',
  pinCode: '',
  companyEmail: '',
  policeStation: 'Ernakulam Town South',
  aoAreaCode: 'KRL',
  aoType: 'C',
  aoRangeCode: '101',
  aoNumber: '01',
  directors: [
    {
      id: 'dir-1',
      fullName: '',
      din: '',
      email: '',
      designation: 'Managing Director',
      sharesSubscribed: 5000,
      address: '',
    },
    {
      id: 'dir-2',
      fullName: '',
      din: '',
      email: '',
      designation: 'Director',
      sharesSubscribed: 5000,
      address: '',
    },
  ],
};

export const DEFAULT_LINKED_FORMS: McaLinkedFormsState = {
  mainObjectsClause3a:
    'To carry on the business of software development, IT consultancy, cloud solutions, digital accounting services, and allied technology products in India and abroad.',
  adoptTableFAoa: true,
  applyGstinAgile: true,
  epfoRegistered: true,
  esicRegistered: true,
  preferredBankAgile: 'Federal Bank (Kochi)',
  inc9DeclarationAccepted: false,
};

export const DEFAULT_MCA_PORTAL_STATE: McaPortalSessionState = {
  loggedIn: false,
  userFullName: 'ARJUN NAIR',
  userEmail: 'arjun.nair.demo@taxbros.test',
  partA: DEFAULT_PART_A,
  partB: DEFAULT_PART_B,
  linkedForms: DEFAULT_LINKED_FORMS,
  applications: [
    {
      srn: 'AA9482103',
      formName: 'SPICe+ (INC-32)',
      entityName: 'INFOPARK TECH SOLUTIONS PRIVATE LIMITED (DEMO)',
      submittedDate: '14/06/2023',
      status: 'Incorporated',
      feePaid: 3000,
      cin: 'U62099KL2023PTC081420',
      registrationNumber: '081420',
      allottedPan: 'PRACT8142C',
      allottedTan: 'CHNI08142F',
      rocName: 'RoC-Ernakulam',
      authorizedCapital: 1500000,
      paidUpCapital: 500000,
      registeredAddress: 'Suite 402, Infopark Phase II, Kakkanad, Ernakulam, Kerala - 682030',
    },
  ],
  latestCoi: null,
  masterCompanies: DEMO_MASTER_COMPANIES,
};

export interface McaSpiceFeeBreakdown {
  mcaFilingFee: number; // ₹0 for Authorised Capital <= ₹15,00,000!
  moaStampDuty: number;
  aoaStampDuty: number;
  inc32StampDuty: number;
  panTanFee: number;
  totalPayable: number;
}

/**
 * Computes realistic MCA SPICe+ fees + Kerala Stamp Duty:
 * - MCA Incorporation Filing Fee is ₹0 when Authorised Capital <= ₹15,00,000 (MCA Ease of Doing Business rule)
 * - Above ₹15,00,000: ₹2,000 + ₹200 per ₹1,00,000 above ₹15L (simplified training schedule)
 * - Kerala Stamp Duty: MoA ₹1,000, AoA ₹1,000 (up to ₹10L) / ₹2,000 (>₹10L), INC-32 ₹100
 * - PAN + TAN statutory fee: ₹131
 */
export function computeMcaSpiceFees(authorizedCapital: number, state: string): McaSpiceFeeBreakdown {
  const cap = Math.max(0, authorizedCapital);
  const mcaFilingFee =
    cap <= 1500000 ? 0 : 2000 + Math.ceil((cap - 1500000) / 100000) * 200;

  const isKerala = state.trim().toLowerCase() === 'kerala';
  const moaStampDuty = isKerala ? 1000 : 500;
  const aoaStampDuty = isKerala ? (cap <= 1000000 ? 1000 : 2000) : 1000;
  const inc32StampDuty = 100;
  const panTanFee = 131;

  return {
    mcaFilingFee,
    moaStampDuty,
    aoaStampDuty,
    inc32StampDuty,
    panTanFee,
    totalPayable: mcaFilingFee + moaStampDuty + aoaStampDuty + inc32StampDuty + panTanFee,
  };
}

export function getRocForState(state: string): string {
  const s = state.trim().toLowerCase();
  if (s === 'kerala') return 'RoC-Ernakulam';
  if (s === 'karnataka') return 'RoC-Bangalore';
  if (s === 'tamil nadu') return 'RoC-Chennai';
  if (s === 'maharashtra') return 'RoC-Mumbai';
  if (s === 'delhi') return 'RoC-Delhi';
  return `RoC-${state || 'Ernakulam'}`;
}

export function checkCompanyNameAvailability(
  proposedName: string,
  companyClass: McaCompanyClass,
  existingCompanies: McaMasterCompanyRecord[],
): { ok: boolean; message: string } {
  const clean = proposedName.trim().toUpperCase();
  if (clean.length < 5) {
    return { ok: false, message: 'Proposed company name is too short.' };
  }
  if (companyClass === 'Private' && !clean.endsWith('PRIVATE LIMITED')) {
    return {
      ok: false,
      message: 'Private company name must end with "PRIVATE LIMITED".',
    };
  }
  if (companyClass === 'One Person Company (OPC)' && !clean.includes('(OPC) PRIVATE LIMITED')) {
    return {
      ok: false,
      message: 'OPC name must end with "(OPC) PRIVATE LIMITED".',
    };
  }
  if (
    companyClass === 'Public' &&
    (!clean.endsWith('LIMITED') || clean.endsWith('PRIVATE LIMITED'))
  ) {
    return {
      ok: false,
      message: 'Public company name must end with "LIMITED" (not "PRIVATE LIMITED").',
    };
  }

  const normalized = clean.replace(/\(DEMO\)/g, '').replace(/\s+/g, ' ').trim();
  const conflict = existingCompanies.find((c) => {
    const existingNorm = c.companyName.toUpperCase().replace(/\(DEMO\)/g, '').replace(/\s+/g, ' ').trim();
    return existingNorm === normalized;
  });
  if (conflict) {
    return {
      ok: false,
      message: `Identical/resembling company already exists (${conflict.cin}). Choose a distinct name.`,
    };
  }
  return {
    ok: true,
    message: 'Auto-Check Passed: Proposed name is available and complies with Companies (Incorporation) Rules.',
  };
}

export function buildSampleKeralaSpiceState(): {
  partA: McaSpicePartAState;
  partB: McaSpicePartBState;
  linkedForms: McaLinkedFormsState;
} {
  return {
    partA: {
      companyType: 'New Company (Others)',
      companyClass: 'Private',
      companyCategory: 'Company limited by shares',
      companySubCategory: 'Non-government company',
      nicCode: '62',
      proposedName1: 'MALABAR CLOUD VENTURES PRIVATE LIMITED',
      proposedName2: 'KOCHI FINTECH SOLUTIONS PRIVATE LIMITED',
      autoCheckStatus: 'AVAILABLE',
      autoCheckMessage:
        'Auto-Check Passed: Proposed name is available and complies with Companies (Incorporation) Rules.',
      approvedName: 'MALABAR CLOUD VENTURES PRIVATE LIMITED',
    },
    partB: {
      authorizedCapital: 1000000,
      faceValuePerShare: 10,
      paidUpCapital: 100000,
      addressLine1: 'Door No. 14/320, Skyline Lotus',
      addressLine2: 'Panampilly Nagar',
      city: 'Kochi',
      district: 'Ernakulam',
      state: 'Kerala',
      pinCode: '682036',
      companyEmail: 'roc.demo@malabarcloud.test',
      policeStation: 'Ernakulam Town South',
      aoAreaCode: 'KRL',
      aoType: 'C',
      aoRangeCode: '101',
      aoNumber: '01',
      directors: [
        {
          id: 'dir-sample-1',
          fullName: 'ARJUN NAIR',
          din: 'TEST0001',
          email: 'arjun.nair.demo@taxbros.test',
          designation: 'Managing Director',
          sharesSubscribed: 5000,
          address: 'Panampilly Nagar, Kochi, Kerala',
        },
        {
          id: 'dir-sample-2',
          fullName: 'MEERA MENON',
          din: 'TEST0002',
          email: 'meera.menon.demo@taxbros.test',
          designation: 'Director',
          sharesSubscribed: 5000,
          address: 'Vazhuthacaud, Thiruvananthapuram, Kerala',
        },
      ],
    },
    linkedForms: {
      ...DEFAULT_LINKED_FORMS,
      inc9DeclarationAccepted: true,
    },
  };
}

export function formatMcaRupee(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
