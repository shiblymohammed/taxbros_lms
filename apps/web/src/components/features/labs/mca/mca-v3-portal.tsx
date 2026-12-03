'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Calculator,
  ChevronDown,
  ClipboardList,
  Database,
  FileCheck2,
  FileText,
  Landmark,
  LogOut,
  RotateCcw,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { labsApi, type McaFormData } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import {
  buildSampleKeralaSpiceState,
  computeMcaSpiceFees,
  DEFAULT_LINKED_FORMS,
  DEFAULT_MCA_PORTAL_STATE,
  DEFAULT_PART_A,
  DEFAULT_PART_B,
  formatMcaRupee,
  getRocForState,
  type McaApplicationRecord,
  type McaCompanyClass,
  type McaMasterCompanyRecord,
  type McaPortalSessionState,
  type McaPortalView,
} from './mca-types';
import {
  McaLinkedFormsView,
  McaSpicePartAView,
  McaSpicePartBView,
} from './mca-spice-flow';
import {
  McaCoiReceiptView,
  McaDir3KycView,
  McaLoginView,
  McaMasterDataView,
  McaMyApplicationView,
  McaTrackSrnView,
} from './mca-services-views';
import {
  McaCheckCompanyNameView,
  McaFeeCalculatorView,
  McaFillipLlpView,
  McaInc20AView,
  McaStaticReferenceView,
} from './mca-extra-services';
import {
  McaAdt1View,
  McaAoc4View,
  McaMgt7AView,
  McaRegisterView,
} from './mca-annual-filings';

const STORAGE_KEY = 'taxbros_mca_v3_lab_portal_v1';

function todayIndianDate(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function generateSrn(prefix = 'AA'): string {
  const num = Math.floor(1000000 + Math.random() * 9000000);
  return `${prefix}${num}`;
}

function generateFallbackCin(nicCode: string, state: string): { cin: string; regNo: string } {
  const regNo = String(Math.floor(100000 + Math.random() * 899999));
  const st = state.trim().toLowerCase() === 'kerala' ? 'KL' : 'KA';
  const nic = (nicCode || '62').slice(0, 2).padEnd(2, '0');
  const year = new Date().getFullYear();
  return {
    cin: `U${nic}099${st}${year}PTC${regNo}`,
    regNo,
  };
}

function generateLlpin(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `AAZ-${num}`;
}

function generateDemoPanTan(): { pan: string; tan: string } {
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return {
    pan: `PRACT${digits}C`,
    tan: `CHNI0${digits}F`,
  };
}

const VIEW_LABELS: Record<McaPortalView, string> = {
  'mca-home': 'Home',
  'mca-login': 'Sign In',
  'mca-register': 'New User Registration',
  'my-application': 'My Workspace — Application History & Mini Dashboard',
  'spice-part-a': 'SPICe+ Part A (Name Reservation)',
  'spice-part-b': 'SPICe+ Part B (Company Incorporation)',
  'linked-forms': 'Linked Forms (e-MOA, e-AOA, AGILE-PRO-S, INC-9)',
  'coi-receipt': 'Certificate of Incorporation (Form INC-11)',
  'master-data': 'Master Data Services V3 (Company / LLP)',
  'track-srn': 'Track SRN / Transaction Status',
  'dir3-kyc': 'DIN Services — DIR-3 KYC Web',
  'check-name': 'Check Company Name',
  'inc-20a': 'Form INC-20A (Commencement of Business)',
  'fillip-llp': 'Form FiLLiP (LLP Incorporation)',
  'aoc-4': 'Form AOC-4 (Financial Statements)',
  'mgt-7a': 'Form MGT-7A (Annual Return)',
  'adt-1': 'Form ADT-1 (Auditor Appointment)',
  'fee-calculator': 'Enquire Fees (MCA Fee Calculator)',
  'about-mca': 'About MCA',
  'acts-rules': 'Acts & Rules',
};

const MCA_UPDATES = [
  {
    date: '02/12/2026',
    title: 'Zero MCA Filing Fee for SPICe+ (INC-32) up to ₹15,00,000 Authorised Capital',
    category: 'Incorporation',
  },
  {
    date: '20/11/2026',
    title: 'Web-based SPICe+, e-MOA (INC-33), e-AOA (INC-34), AGILE-PRO-S & FiLLiP live on MCA21 V3',
    category: 'MCA21 V3',
  },
  {
    date: '10/10/2026',
    title: 'Mandatory Form INC-20A Declaration within 180 days of Company Incorporation (Sec 10A)',
    category: 'Compliance',
  },
  {
    date: '25/09/2026',
    title: 'Annual Form DIR-3 KYC Web filing due on or before 30th September (Zero Fee)',
    category: 'DIN Services',
  },
];

export function McaV3Portal({ labTitle }: { labTitle?: string }) {
  const { toast } = useToast();
  const [state, setState] = useState<McaPortalSessionState>(DEFAULT_MCA_PORTAL_STATE);
  const [view, setView] = useState<McaPortalView>('mca-home');
  const [servicesOpen, setServicesOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [masterSearchQuery, setMasterSearchQuery] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');

  // Hydrate persisted practice session via microtask
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<McaPortalSessionState>;
        queueMicrotask(() => {
          setState((prev) => ({
            ...prev,
            ...parsed,
            partA: { ...DEFAULT_PART_A, ...(parsed.partA ?? {}) },
            partB: { ...DEFAULT_PART_B, ...(parsed.partB ?? {}) },
            linkedForms: { ...DEFAULT_LINKED_FORMS, ...(parsed.linkedForms ?? {}) },
          }));
        });
      }
    } catch {
      // Ignore corrupt sessionStorage
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const navigate = (next: McaPortalView) => {
    setServicesOpen(false);
    setView(next);
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim().toLowerCase();
    if (!q) return;
    if (q.includes('spice') || q.includes('incorporat')) {
      navigate('spice-part-a');
    } else if (q.includes('aoc')) {
      navigate('aoc-4');
    } else if (q.includes('mgt')) {
      navigate('mgt-7a');
    } else if (q.includes('adt') || q.includes('auditor')) {
      navigate('adt-1');
    } else if (q.includes('register') || q.includes('sign up')) {
      navigate('mca-register');
    } else if (q.includes('inc-20a') || q.includes('20a') || q.includes('commencement')) {
      navigate('inc-20a');
    } else if (q.includes('llp') || q.includes('fillip')) {
      navigate('fillip-llp');
    } else if (q.includes('fee') || q.includes('stamp')) {
      navigate('fee-calculator');
    } else if (q.includes('name')) {
      navigate('check-name');
    } else if (q.includes('kyc') || q.includes('dir') || q.includes('din')) {
      navigate('dir3-kyc');
    } else if (q.includes('srn') || q.includes('track') || q.startsWith('aa') || q.startsWith('ab')) {
      navigate('track-srn');
    } else {
      setMasterSearchQuery(globalSearch.trim());
      navigate('master-data');
    }
    setGlobalSearch('');
  };

  const handleFillSampleKerala = () => {
    const sample = buildSampleKeralaSpiceState();
    setState((prev) => ({
      ...prev,
      loggedIn: true,
      partA: sample.partA,
      partB: sample.partB,
      linkedForms: sample.linkedForms,
    }));
    setView('spice-part-a');
    toast({
      title: 'Sample Kerala Company Data Loaded',
      description:
        'Loaded MALABAR CLOUD VENTURES PRIVATE LIMITED (RoC-Ernakulam, Kochi) with fictional DINs TEST0001 / TEST0002.',
    });
  };

  const handleResetPractice = () => {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setState(DEFAULT_MCA_PORTAL_STATE);
    setView('mca-home');
    toast({
      title: 'MCA V3 Practice Portal Reset',
      description: 'All draft forms and session records have been cleared.',
    });
  };

  const handleUseNameInSpice = (name: string, companyClass: McaCompanyClass) => {
    setState((prev) => ({
      ...prev,
      partA: {
        ...prev.partA,
        companyClass,
        proposedName1: name,
        approvedName: name,
        autoCheckStatus: 'AVAILABLE',
        autoCheckMessage:
          'Auto-Check Passed: Proposed name is available and complies with Companies (Incorporation) Rules.',
      },
    }));
    navigate('spice-part-a');
  };

  const handleReserveNameOnly = () => {
    const entityName = (state.partA.approvedName || state.partA.proposedName1).trim().toUpperCase();
    const srn = generateSrn('AA');
    const record: McaApplicationRecord = {
      srn,
      formName: 'SPICe+ Part A (Name Reservation)',
      entityName,
      submittedDate: todayIndianDate(),
      status: 'Name Reserved',
      feePaid: 1000,
    };

    setState((prev) => ({
      ...prev,
      applications: [record, ...prev.applications],
      partA: DEFAULT_PART_A,
    }));
    toast({
      title: 'SPICe+ Part A Approved — Name Reserved',
      description: `${entityName} reserved under SRN ${srn}. Open Mini Dashboard to fill Part B.`,
    });
    setView('my-application');
  };

  const handleFinalSubmitIncorporation = async () => {
    setSubmitting(true);
    const companyName = (state.partA.approvedName || state.partA.proposedName1)
      .trim()
      .toUpperCase();
    const b = state.partB;
    const fullAddress = [
      b.addressLine1,
      b.addressLine2,
      b.city,
      b.district,
      b.state,
      b.pinCode ? `- ${b.pinCode}` : '',
    ]
      .filter(Boolean)
      .join(', ');
    const rocName = getRocForState(b.state || 'Kerala');
    const fees = computeMcaSpiceFees(b.authorizedCapital, b.state || 'Kerala');

    const payload: McaFormData = {
      companyName,
      registeredAddress: fullAddress || 'Panampilly Nagar, Kochi, Kerala - 682036',
      authorizedCapital: b.authorizedCapital,
      city: b.city,
      state: b.state,
      pincode: b.pinCode,
      directors: b.directors.map((d) => ({
        name: d.fullName.trim().toUpperCase(),
        din: d.din.trim().toUpperCase(),
        email: d.email.trim(),
        address: d.address.trim() || fullAddress,
      })),
    };

    let cin = '';
    let regNo = '';
    let dateStr = todayIndianDate();

    try {
      const response = await labsApi.submitMcaLab(payload);
      cin = response.result?.cin || '';
      regNo = response.result?.registrationNumber || '';
      if (response.result?.certificateDate) {
        const dt = new Date(response.result.certificateDate);
        if (!Number.isNaN(dt.getTime())) {
          dateStr = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(
            2,
            '0',
          )}/${dt.getFullYear()}`;
        }
      }
    } catch {
      // Graceful offline fallback
    }

    if (!cin) {
      const fb = generateFallbackCin(state.partA.nicCode, b.state || 'Kerala');
      cin = fb.cin;
      regNo = fb.regNo;
    }

    const srn = generateSrn('AB');
    const { pan, tan } = generateDemoPanTan();
    const directorsList = b.directors.map((d) => ({
      name: d.fullName.trim().toUpperCase(),
      din: d.din.trim().toUpperCase(),
      designation: d.designation,
      beginDate: dateStr,
    }));

    const coiRecord: McaApplicationRecord = {
      srn,
      formName: 'SPICe+ (INC-32) + Linked Forms',
      entityName: companyName,
      submittedDate: dateStr,
      status: 'Incorporated',
      feePaid: fees.totalPayable,
      cin,
      registrationNumber: regNo,
      allottedPan: pan,
      allottedTan: tan,
      rocName,
      authorizedCapital: b.authorizedCapital,
      paidUpCapital: b.paidUpCapital,
      registeredAddress: fullAddress,
      directors: directorsList.map((d) => ({
        name: d.name,
        din: d.din,
        designation: d.designation,
      })),
    };

    const masterRecord: McaMasterCompanyRecord = {
      cin,
      companyName,
      rocCode: rocName,
      registrationNumber: regNo,
      companyCategory: state.partA.companyCategory || 'Company limited by shares',
      classOfCompany: state.partA.companyClass || 'Private',
      authorizedCapital: b.authorizedCapital,
      paidUpCapital: b.paidUpCapital,
      dateOfIncorporation: dateStr,
      registeredAddress: fullAddress,
      email: b.companyEmail || 'roc.demo@company.test',
      status: 'Active',
      directors: directorsList,
    };

    setState((prev) => ({
      ...prev,
      applications: [coiRecord, ...prev.applications],
      masterCompanies: [masterRecord, ...prev.masterCompanies],
      latestCoi: coiRecord,
      partA: DEFAULT_PART_A,
      partB: DEFAULT_PART_B,
      linkedForms: DEFAULT_LINKED_FORMS,
    }));

    setSubmitting(false);
    setView('coi-receipt');
    toast({
      title: 'Company Incorporated (Form INC-11 Issued)',
      description: `CIN ${cin} generated under SRN ${srn}. All SPICe+ inputs have been cleared.`,
    });
  };

  const handleSubmitDir3Kyc = (payload: {
    din: string;
    directorName: string;
    email: string;
    mobile: string;
  }): string => {
    const srn = generateSrn('KY');
    const record: McaApplicationRecord = {
      srn,
      formName: 'DIR-3 KYC Web',
      entityName: `${payload.directorName} (DIN: ${payload.din})`,
      submittedDate: todayIndianDate(),
      status: 'Approved',
      feePaid: 0,
    };
    setState((prev) => ({ ...prev, applications: [record, ...prev.applications] }));
    toast({ title: 'DIR-3 KYC Web Approved', description: `SRN ${srn} generated for DIN ${payload.din}.` });
    return srn;
  };

  const handleSubmitInc20A = (payload: {
    cin: string;
    companyName: string;
    bankName: string;
    accountNo: string;
    paidUpAmount: number;
  }): string => {
    const srn = generateSrn('AC');
    const record: McaApplicationRecord = {
      srn,
      formName: 'Form INC-20A (Commencement)',
      entityName: `${payload.companyName} (${payload.cin})`,
      submittedDate: todayIndianDate(),
      status: 'Approved',
      feePaid: 500,
    };
    setState((prev) => ({ ...prev, applications: [record, ...prev.applications] }));
    toast({
      title: 'Form INC-20A Approved (STP)',
      description: `SRN ${srn} generated for ${payload.cin}.`,
    });
    return srn;
  };

  const handleSubmitLlp = (payload: {
    llpName: string;
    nicCode: string;
    state: string;
    address: string;
    contribution: number;
    partners: Array<{ name: string; dpin: string; email: string }>;
  }): { srn: string; llpin: string } => {
    const srn = generateSrn('LL');
    const llpin = generateLlpin();
    const dateStr = todayIndianDate();
    const rocName = getRocForState(payload.state || 'Kerala');

    const appRecord: McaApplicationRecord = {
      srn,
      formName: 'Form FiLLiP (LLP Incorporation)',
      entityName: payload.llpName,
      submittedDate: dateStr,
      status: 'Incorporated',
      feePaid: 500,
      cin: llpin,
      rocName,
      authorizedCapital: payload.contribution,
      paidUpCapital: payload.contribution,
      registeredAddress: payload.address,
      directors: payload.partners.map((p) => ({
        name: p.name,
        din: p.dpin,
        designation: 'Designated Partner',
      })),
    };

    const masterRecord: McaMasterCompanyRecord = {
      cin: llpin,
      companyName: payload.llpName,
      rocCode: rocName,
      registrationNumber: llpin,
      companyCategory: 'Limited Liability Partnership (LLP)',
      classOfCompany: 'LLP',
      authorizedCapital: payload.contribution,
      paidUpCapital: payload.contribution,
      dateOfIncorporation: dateStr,
      registeredAddress: payload.address,
      email: payload.partners[0]?.email || 'llp.demo@taxbros.test',
      status: 'Active',
      directors: payload.partners.map((p) => ({
        name: p.name,
        din: p.dpin,
        designation: 'Designated Partner',
        beginDate: dateStr,
      })),
    };

    setState((prev) => ({
      ...prev,
      applications: [appRecord, ...prev.applications],
      masterCompanies: [masterRecord, ...prev.masterCompanies],
    }));

    toast({
      title: 'LLP Incorporated (Form 16 Issued)',
      description: `LLPIN ${llpin} allotted under SRN ${srn}.`,
    });
    return { srn, llpin };
  };

  const handleSubmitAoc4 = (payload: {
    cin: string;
    companyName: string;
    fy: string;
    revenue: number;
    netProfit: number;
  }): string => {
    const srn = generateSrn('AO');
    const record: McaApplicationRecord = {
      srn,
      formName: `Form AOC-4 (FY ${payload.fy})`,
      entityName: `${payload.companyName} (${payload.cin})`,
      submittedDate: todayIndianDate(),
      status: 'Approved',
      feePaid: 400,
    };
    setState((prev) => ({ ...prev, applications: [record, ...prev.applications] }));
    toast({ title: 'Form AOC-4 Approved (STP)', description: `SRN ${srn} generated for ${payload.cin}.` });
    return srn;
  };

  const handleSubmitMgt7A = (payload: {
    cin: string;
    companyName: string;
    fy: string;
    turnover: number;
    boardMeetings: number;
  }): string => {
    const srn = generateSrn('MG');
    const record: McaApplicationRecord = {
      srn,
      formName: `Form MGT-7A (FY ${payload.fy})`,
      entityName: `${payload.companyName} (${payload.cin})`,
      submittedDate: todayIndianDate(),
      status: 'Approved',
      feePaid: 400,
    };
    setState((prev) => ({ ...prev, applications: [record, ...prev.applications] }));
    toast({ title: 'Form MGT-7A Approved (STP)', description: `SRN ${srn} generated for ${payload.cin}.` });
    return srn;
  };

  const handleSubmitAdt1 = (payload: {
    cin: string;
    companyName: string;
    auditorFirm: string;
    frn: string;
  }): string => {
    const srn = generateSrn('AD');
    const record: McaApplicationRecord = {
      srn,
      formName: 'Form ADT-1 (Auditor Appointment)',
      entityName: `${payload.companyName} — ${payload.auditorFirm}`,
      submittedDate: todayIndianDate(),
      status: 'Approved',
      feePaid: 400,
    };
    setState((prev) => ({ ...prev, applications: [record, ...prev.applications] }));
    toast({ title: 'Form ADT-1 Approved (STP)', description: `SRN ${srn} generated for ${payload.cin}.` });
    return srn;
  };

  const isSpiceActive =
    view === 'spice-part-a' || view === 'spice-part-b' || view === 'linked-forms';
  const isServicesActive =
    isSpiceActive ||
    view === 'check-name' ||
    view === 'inc-20a' ||
    view === 'fillip-llp' ||
    view === 'aoc-4' ||
    view === 'mgt-7a' ||
    view === 'adt-1' ||
    view === 'dir3-kyc' ||
    view === 'track-srn' ||
    view === 'fee-calculator';

  const rootTextClass =
    fontScale === 'sm' ? 'text-[14px]' : fontScale === 'lg' ? 'text-[14px]' : 'text-[13px]';

  return (
    <div className={`min-h-screen bg-[#f5f7fa] font-sans text-[#212529] ${rootTextClass}`}>
      {/* 0. LMS DEMO / PRACTICE BAR */}
      <div className="border-b border-[#d97706] bg-[#fffbeb] px-4 py-1.5 text-[13px] text-[#78350f] print:hidden">
        <div className="mx-auto flex max-w-[1260px] flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/student/labs"
              className="rounded-[2px] border border-[#b45309] bg-white px-2.5 py-0.5 font-semibold text-[#92400e] hover:bg-[#fef3c7]"
            >
              &larr; Exit to Practice Labs
            </Link>
            <span className="rounded-[2px] bg-[#b45309] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              DEMO / PRACTICE PORTAL
            </span>
            <span className="font-medium">
              {labTitle || 'MCA21 V3 Portal Training Simulation (mca.gov.in)'} &mdash; Fictional
              Data Only
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFillSampleKerala}
              className="inline-flex h-[26px] items-center gap-1 rounded-[2px] bg-[#003c71] px-2.5 text-[13px] font-semibold text-white hover:bg-[#002b52]"
            >
              <Sparkles className="h-3 w-3" />
              Fill Sample Demo Data (Kerala)
            </button>
            <button
              type="button"
              onClick={handleResetPractice}
              className="inline-flex h-[26px] items-center gap-1 rounded-[2px] border border-[#b45309] bg-white px-2.5 text-[13px] font-semibold text-[#92400e] hover:bg-[#fef3c7]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Practice
            </button>
          </div>
        </div>
      </div>

      {/* 1. OFFICIAL MCA.GOV.IN TOP UTILITY BAR (Light Gray / Clean GoI Style) */}
      <div className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[13px] text-[#475569] print:hidden">
        <div className="mx-auto flex max-w-[1260px] flex-wrap items-center justify-between gap-2 px-4 py-1">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#1e293b]">Government of India</span>
            <span className="text-[#cbd5e1]">|</span>
            <a href="#mca-main" className="hover:text-[#003c71] hover:underline">
              Skip to Main Content
            </a>
            <span className="hidden text-[#cbd5e1] sm:inline">|</span>
            <span className="hidden sm:inline">Screen Reader Access</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setFontScale('sm')}
                className={`rounded-[2px] border px-1.5 py-0.5 text-[10px] font-semibold ${
                  fontScale === 'sm'
                    ? 'border-[#003c71] bg-[#003c71] text-white'
                    : 'border-[#cbd5e1] bg-white text-[#334155]'
                }`}
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontScale('md')}
                className={`rounded-[2px] border px-1.5 py-0.5 text-[10px] font-semibold ${
                  fontScale === 'md'
                    ? 'border-[#003c71] bg-[#003c71] text-white'
                    : 'border-[#cbd5e1] bg-white text-[#334155]'
                }`}
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontScale('lg')}
                className={`rounded-[2px] border px-1.5 py-0.5 text-[10px] font-semibold ${
                  fontScale === 'lg'
                    ? 'border-[#003c71] bg-[#003c71] text-white'
                    : 'border-[#cbd5e1] bg-white text-[#334155]'
                }`}
              >
                A+
              </button>
            </div>
            <span className="text-[#cbd5e1]">|</span>
            <span className="font-medium text-[#1e293b]">English</span>
            <span className="text-[#cbd5e1]">|</span>
            {state.loggedIn ? (
              <span className="font-semibold text-[#003c71]">
                {state.userFullName} (Business User)
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('mca-login')}
                  className="font-semibold text-[#003c71] hover:underline"
                >
                  Sign In
                </button>
                <span className="text-[#cbd5e1]">/</span>
                <button
                  type="button"
                  onClick={() => navigate('mca-register')}
                  className="font-semibold text-[#003c71] hover:underline"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. OFFICIAL MCA.GOV.IN WHITE BRANDING HEADER */}
      <header className="border-b border-[#d8e0ea] bg-white print:hidden">
        <div className="mx-auto flex max-w-[1260px] flex-wrap items-center justify-between gap-4 px-4 py-3">
          <button
            type="button"
            onClick={() => navigate('mca-home')}
            className="flex items-center gap-3.5 text-left"
          >
            <div className="flex h-[50px] w-[42px] shrink-0 flex-col items-center justify-center rounded-[2px] border border-[#dce3ec] bg-[#fafbfd]">
              <Landmark className="h-6 w-6 text-[#003c71]" />
              <span className="text-[7px] font-bold uppercase text-[#6b4f1d]">GoI</span>
            </div>
            <div className="border-l border-[#dce3ec] pl-3.5">
              <div className="text-[22px] font-bold leading-tight text-[#003c71]">
                Ministry of Corporate Affairs
              </div>
              <div className="text-[13px] text-[#475569]">
                Government of India &bull; Empowering Business, Protecting Investors (MCA21 V3)
              </div>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <form onSubmit={handleGlobalSearch} className="flex items-center">
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search MCA Services, CIN, SRN, Form..."
                className="h-[40px] w-[220px] rounded-l-[2px] border border-r-0 border-[#cbd5e1] bg-white px-3 text-[14px] focus:border-[#003c71] focus:outline-none sm:w-[260px]"
              />
              <button
                type="submit"
                aria-label="Search MCA Portal"
                className="flex h-[40px] w-[36px] items-center justify-center rounded-r-[2px] bg-[#003c71] text-white hover:bg-[#002b52]"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>

            {state.loggedIn ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('my-application')}
                  className="rounded-[2px] border border-[#cbd5e1] bg-[#f8fafc] px-3 py-1 text-left hover:bg-[#eef4fb]"
                >
                  <div className="text-[13px] font-bold text-[#003c71]">{state.userFullName}</div>
                  <div className="text-[10px] text-[#64748b]">My Workspace &bull; Kochi</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setState((prev) => ({ ...prev, loggedIn: false }));
                    navigate('mca-home');
                  }}
                  className="inline-flex h-[40px] items-center gap-1 rounded-[2px] border border-[#cbd5e1] bg-white px-3 text-[13px] font-semibold text-[#334155] hover:bg-[#f1f5f9]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('mca-login')}
                  className="h-[40px] rounded-[2px] border border-[#003c71] bg-white px-4 text-[14px] font-semibold text-[#003c71] hover:bg-[#eef4fb]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('mca-register')}
                  className="h-[40px] rounded-[2px] border border-[#003c71] bg-[#003c71] px-4 text-[14px] font-semibold text-white hover:bg-[#002b52]"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3. EXACT OFFICIAL MCA.GOV.IN 7-ITEM PRIMARY NAVIGATION BAR */}
        <nav className="bg-[#003c71] text-[14px] text-white">
          <div className="mx-auto flex max-w-[1260px] flex-wrap items-center px-4">
            <button
              type="button"
              onClick={() => navigate('mca-home')}
              className={`border-b-[3px] px-4 py-2.5 font-medium hover:bg-[#002b52] ${
                view === 'mca-home' ? 'border-white bg-[#002b52] font-semibold' : 'border-transparent'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => navigate('about-mca')}
              className={`border-b-[3px] px-4 py-2.5 font-medium hover:bg-[#002b52] ${
                view === 'about-mca' ? 'border-white bg-[#002b52] font-semibold' : 'border-transparent'
              }`}
            >
              About MCA
            </button>

            <button
              type="button"
              onClick={() => navigate('acts-rules')}
              className={`border-b-[3px] px-4 py-2.5 font-medium hover:bg-[#002b52] ${
                view === 'acts-rules' ? 'border-white bg-[#002b52] font-semibold' : 'border-transparent'
              }`}
            >
              Acts &amp; Rules
            </button>

            <button
              type="button"
              onClick={() => navigate('my-application')}
              className={`border-b-[3px] px-4 py-2.5 font-medium hover:bg-[#002b52] ${
                view === 'my-application'
                  ? 'border-white bg-[#002b52] font-semibold'
                  : 'border-transparent'
              }`}
            >
              My Workspace ({state.applications.length})
            </button>

            {/* MCA Services Official Mega-Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setServicesOpen((o) => !o)}
                className={`inline-flex items-center gap-1 border-b-[3px] px-4 py-2.5 font-medium hover:bg-[#002b52] ${
                  servicesOpen || isServicesActive
                    ? 'border-white bg-[#002b52] font-semibold'
                    : 'border-transparent'
                }`}
              >
                MCA Services
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {servicesOpen ? (
                <div className="absolute left-0 top-full z-40 grid w-[820px] max-w-[94vw] grid-cols-1 border border-[#003c71] bg-white text-[#1e293b] shadow-lg sm:grid-cols-2 md:grid-cols-4">
                  <div className="border-b border-[#e2e8f0] p-3 md:border-b-0 md:border-r">
                    <div className="mb-2 border-b border-[#003c71] pb-1 text-[13px] font-bold uppercase text-[#003c71]">
                      Company e-Filing
                    </div>
                    <ul className="space-y-1 text-[14px]">
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('spice-part-a')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          SPICe+ (INC-32) Incorporation
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('inc-20a')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Form INC-20A (Commencement)
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('aoc-4')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Form AOC-4 (Financial Statements)
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('mgt-7a')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Form MGT-7A (Annual Return)
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('adt-1')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Form ADT-1 (Auditor Appointment)
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('check-name')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Check Company Name
                        </button>
                      </li>
                    </ul>
                  </div>

                  <div className="border-b border-[#e2e8f0] p-3 md:border-b-0 md:border-r">
                    <div className="mb-2 border-b border-[#003c71] pb-1 text-[13px] font-bold uppercase text-[#003c71]">
                      LLP e-Filing
                    </div>
                    <ul className="space-y-1 text-[14px]">
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('fillip-llp')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Form FiLLiP (LLP Incorporation)
                        </button>
                      </li>
                    </ul>
                  </div>

                  <div className="border-b border-[#e2e8f0] p-3 md:border-b-0 md:border-r">
                    <div className="mb-2 border-b border-[#003c71] pb-1 text-[13px] font-bold uppercase text-[#003c71]">
                      Master Data &amp; DIN
                    </div>
                    <ul className="space-y-1 text-[14px]">
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('master-data')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Master Data Services V3
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('dir3-kyc')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          DIR-3 KYC Web
                        </button>
                      </li>
                    </ul>
                  </div>

                  <div className="p-3">
                    <div className="mb-2 border-b border-[#003c71] pb-1 text-[13px] font-bold uppercase text-[#003c71]">
                      Fee &amp; Track Services
                    </div>
                    <ul className="space-y-1 text-[14px]">
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('my-application')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Application History / Mini Dashboard
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('track-srn')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Track SRN / Transaction Status
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('fee-calculator')}
                          className="w-full rounded-[2px] px-2 py-1.5 text-left hover:bg-[#eef4fb] hover:text-[#003c71]"
                        >
                          Enquire Fees (Fee Calculator)
                        </button>
                      </li>
                    </ul>
                  </div>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => navigate('master-data')}
              className={`border-b-[3px] px-4 py-2.5 font-medium hover:bg-[#002b52] ${
                view === 'master-data'
                  ? 'border-white bg-[#002b52] font-semibold'
                  : 'border-transparent'
              }`}
            >
              Data &amp; Reports
            </button>

            <button
              type="button"
              onClick={() => navigate('fee-calculator')}
              className={`border-b-[3px] px-4 py-2.5 font-medium hover:bg-[#002b52] ${
                view === 'fee-calculator'
                  ? 'border-white bg-[#002b52] font-semibold'
                  : 'border-transparent'
              }`}
            >
              Fee Calculator
            </button>
          </div>
        </nav>
      </header>

      {/* 4. BREADCRUMB BAR */}
      {view !== 'mca-home' ? (
        <div className="border-b border-[#e2e8f0] bg-white px-4 py-1.5 text-[13px] text-[#64748b] print:hidden">
          <div className="mx-auto flex max-w-[1260px] items-center gap-1.5">
            <button
              type="button"
              onClick={() => navigate('mca-home')}
              className="font-medium text-[#003c71] hover:underline"
            >
              Home
            </button>
            <span>&gt;</span>
            <span className="font-semibold text-[#1e293b]">{VIEW_LABELS[view]}</span>
          </div>
        </div>
      ) : null}

      {/* 5. MAIN PORTAL CONTENT */}
      <main id="mca-main" className="w-full px-4 py-5">
        {view === 'mca-home' ? (
          <div className="space-y-5">
            {/* Clean Official MCA21 V3 Institutional Banner (No flashy gradients) */}
            <section className="border border-[#d8e0ea] bg-white">
              <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
                <div className="space-y-2.5 md:col-span-8">
                  <div className="text-[13px] font-bold uppercase tracking-wider text-[#1d4f91]">
                    MCA21 Version 3.0 &bull; Integrated Web-Based Filing System
                  </div>
                  <h1 className="text-[22px] font-bold leading-snug text-[#003c71]">
                    Ministry of Corporate Affairs &mdash; Online Company &amp; LLP e-Filing Portal
                  </h1>
                  <p className="text-[13px] leading-relaxed text-[#475569]">
                    File <strong>SPICe+ (INC-32)</strong> with linked <strong>e-MOA (INC-33)</strong>,{' '}
                    <strong>e-AOA (INC-34)</strong>, <strong>AGILE-PRO-S (INC-35)</strong>,{' '}
                    <strong>Form INC-20A</strong>, <strong>Form FiLLiP (LLP)</strong>, and{' '}
                    <strong>DIR-3 KYC Web</strong> directly in the browser under{' '}
                    <strong>RoC-Ernakulam</strong> jurisdiction.
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => navigate('spice-part-a')}
                      className="h-[40px] rounded-[2px] bg-[#003c71] px-4 text-[14px] font-semibold text-white hover:bg-[#002b52]"
                    >
                      SPICe+ (INC-32) Incorporation
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('fillip-llp')}
                      className="h-[40px] rounded-[2px] border border-[#003c71] bg-white px-4 text-[14px] font-semibold text-[#003c71] hover:bg-[#eef4fb]"
                    >
                      FiLLiP (LLP Incorporation)
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('master-data')}
                      className="h-[40px] rounded-[2px] border border-[#cbd5e1] bg-[#f8fafc] px-4 text-[14px] font-semibold text-[#334155] hover:bg-[#eef4fb]"
                    >
                      Master Data Services V3
                    </button>
                  </div>
                </div>

                {/* Right My Workspace Summary Box */}
                <div className="border border-[#dce3ec] bg-[#f8fafc] p-4 md:col-span-4">
                  <div className="mb-2 border-b border-[#d8e0ea] pb-1.5 text-[14px] font-bold text-[#003c71]">
                    My Workspace &amp; Quick Login
                  </div>
                  <div className="space-y-1.5 text-[14px] text-[#334155]">
                    <div className="flex justify-between">
                      <span>User Status:</span>
                      <strong className="text-[#003c71]">
                        {state.loggedIn ? state.userFullName : 'Not Signed In'}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Filed SRNs:</span>
                      <strong className="font-mono">{state.applications.length}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Registry Entities:</span>
                      <strong className="font-mono">{state.masterCompanies.length}</strong>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('my-application')}
                      className="h-[38px] flex-1 rounded-[2px] bg-[#003c71] text-[13px] font-semibold text-white hover:bg-[#002b52]"
                    >
                      My Application
                    </button>
                    {!state.loggedIn ? (
                      <button
                        type="button"
                        onClick={() => navigate('mca-login')}
                        className="h-[38px] flex-1 rounded-[2px] border border-[#003c71] bg-white text-[13px] font-semibold text-[#003c71] hover:bg-[#eef4fb]"
                      >
                        Sign In
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>

            {/* Official Announcement Bar */}
            <div className="flex flex-wrap items-center gap-3 border border-[#d8e0ea] bg-white px-4 py-2 text-[14px]">
              <span className="rounded-[2px] bg-[#003c71] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                What&apos;s New
              </span>
              <span className="text-[#334155]">
                SPICe+ filing fee is <strong>₹0</strong> for Authorised Capital up to{' '}
                <strong>₹15,00,000</strong>. Use fictional DINs (
                <span className="font-mono font-semibold text-[#003c71]">TEST0001</span> /{' '}
                <span className="font-mono font-semibold text-[#003c71]">TEST0002</span>) &amp; Demo
                DSC PIN <span className="font-mono font-semibold text-[#003c71]">123456</span>.
              </span>
            </div>

            {/* Official MCA Services Directory (8 Complete Working Services) */}
            <section>
              <h2 className="mb-2.5 border-l-[3px] border-[#003c71] pl-2.5 text-[15px] font-bold text-[#003c71]">
                MCA Services &mdash; E-Filing &amp; Public Search
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    title: 'SPICe+ (INC-32)',
                    desc: 'Part A Name Reservation, Part B Incorporation, e-MOA, e-AOA & AGILE-PRO-S',
                    icon: Building2,
                    view: 'spice-part-a' as McaPortalView,
                  },
                  {
                    title: 'Form INC-20A',
                    desc: 'Declaration for Commencement of Business within 180 days (Section 10A)',
                    icon: FileCheck2,
                    view: 'inc-20a' as McaPortalView,
                  },
                  {
                    title: 'Form AOC-4',
                    desc: 'Annual Filing of Financial Statements — Balance Sheet & P&L (Section 137)',
                    icon: FileText,
                    view: 'aoc-4' as McaPortalView,
                  },
                  {
                    title: 'Form MGT-7A',
                    desc: 'Annual Return for Small Companies & OPC (Section 92)',
                    icon: ClipboardList,
                    view: 'mgt-7a' as McaPortalView,
                  },
                  {
                    title: 'Form ADT-1',
                    desc: 'Notice to Registrar for Appointment of Statutory Auditor (Section 139)',
                    icon: FileCheck2,
                    view: 'adt-1' as McaPortalView,
                  },
                  {
                    title: 'Form FiLLiP (LLP)',
                    desc: 'Incorporate a Limited Liability Partnership & generate LLPIN (Form 16)',
                    icon: Building2,
                    view: 'fillip-llp' as McaPortalView,
                  },
                  {
                    title: 'Check Company Name',
                    desc: 'Check availability of proposed company name against existing registry',
                    icon: Search,
                    view: 'check-name' as McaPortalView,
                  },
                  {
                    title: 'Master Data Services V3',
                    desc: 'View Company / LLP Master Data, CIN/LLPIN, capital & directors',
                    icon: Database,
                    view: 'master-data' as McaPortalView,
                  },
                  {
                    title: 'DIR-3 KYC Web',
                    desc: 'Annual Director KYC verification with Mobile & Email OTP',
                    icon: UserCheck,
                    view: 'dir3-kyc' as McaPortalView,
                  },
                  {
                    title: 'Track SRN Status',
                    desc: 'Track Service Request Number (SRN) status & download Form INC-11 COI',
                    icon: ClipboardList,
                    view: 'track-srn' as McaPortalView,
                  },
                  {
                    title: 'Enquire Fees',
                    desc: 'Calculate SPICe+, FiLLiP, INC-20A & Kerala State Stamp Duty',
                    icon: Calculator,
                    view: 'fee-calculator' as McaPortalView,
                  },
                ].map((svc) => {
                  const Icon = svc.icon;
                  return (
                    <button
                      key={svc.title}
                      type="button"
                      onClick={() => navigate(svc.view)}
                      className="flex flex-col justify-between border border-[#d8e0ea] bg-white p-3.5 text-left transition-colors hover:border-[#003c71] hover:bg-[#f8fbff]"
                    >
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <Icon className="h-4 w-4 text-[#003c71]" />
                          <span className="text-[13px] font-bold text-[#003c71]">{svc.title}</span>
                        </div>
                        <p className="text-[13px] leading-relaxed text-[#475569]">{svc.desc}</p>
                      </div>
                      <div className="mt-2.5 text-[13px] font-semibold text-[#1d4f91]">
                        Open Service &rarr;
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Notices & Important Circulars Table */}
            <section className="border border-[#d8e0ea] bg-white">
              <div className="flex items-center justify-between border-b border-[#d8e0ea] bg-[#f1f5f9] px-4 py-2 text-[13px] font-bold text-[#003c71]">
                <span className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  News &amp; Important Updates
                </span>
                <span className="text-[13px] font-normal text-[#64748b]">MCA21 V3 Notices</span>
              </div>
              <table className="w-full border-collapse text-[14px]">
                <tbody>
                  {MCA_UPDATES.map((u) => (
                    <tr key={u.title} className="border-b border-[#edf2f7] last:border-b-0">
                      <td className="w-[100px] px-4 py-2 font-mono text-[13px] text-[#64748b]">
                        {u.date}
                      </td>
                      <td className="px-4 py-2 font-medium text-[#1e293b]">{u.title}</td>
                      <td className="w-[120px] px-4 py-2 text-right">
                        <span className="rounded-[2px] border border-[#cbd5e1] bg-[#f8fafc] px-2 py-0.5 text-[10px] font-semibold text-[#003c71]">
                          {u.category}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        ) : null}

        {view === 'mca-login' ? (
          <McaLoginView
            onLoginSuccess={(fullName, email) => {
              setState((prev) => ({
                ...prev,
                loggedIn: true,
                userFullName: fullName,
                userEmail: email,
              }));
              toast({ title: 'Signed in to MCA21 V3 Portal', description: `Welcome, ${fullName}.` });
              setView('my-application');
            }}
            onGoToRegister={() => navigate('mca-register')}
          />
        ) : null}

        {view === 'mca-register' ? (
          <McaRegisterView
            onRegisterSuccess={(fullName, email, userCategory) => {
              setState((prev) => ({
                ...prev,
                loggedIn: true,
                userFullName: fullName,
                userEmail: email,
              }));
              toast({
                title: `MCA21 V3 ${userCategory} Account Created`,
                description: `Welcome, ${fullName}. You are now signed in.`,
              });
              setView('my-application');
            }}
            onGoToLogin={() => navigate('mca-login')}
          />
        ) : null}

        {view === 'my-application' ? (
          <McaMyApplicationView
            state={state}
            onNavigate={navigate}
            onOpenCoi={(record) => {
              setState((prev) => ({ ...prev, latestCoi: record }));
              setView('coi-receipt');
            }}
          />
        ) : null}

        {/* Authentic SPICe+ V3 Entry Bar (New Application / Existing Application) + Left Stepper */}
        {isSpiceActive ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[#d8e0ea] bg-white px-4 py-2 text-[14px]">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#003c71]">SPICe+ (INC-32) Workspace:</span>
                <button
                  type="button"
                  onClick={() => navigate('spice-part-a')}
                  className="rounded-[2px] bg-[#003c71] px-3 py-1 text-[13px] font-semibold text-white"
                >
                  New Application
                </button>
                <button
                  type="button"
                  onClick={() => navigate('my-application')}
                  className="rounded-[2px] border border-[#003c71] bg-white px-3 py-1 text-[13px] font-semibold text-[#003c71] hover:bg-[#eef4fb]"
                >
                  Existing Application / Mini Dashboard ({state.applications.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  toast({
                    title: 'Draft Saved to MCA21 V3 Session',
                    description: 'Your SPICe+ draft is saved automatically in this session.',
                  })
                }
                className="rounded-[2px] border border-[#cbd5e1] bg-[#f8fafc] px-3 py-1 text-[13px] font-semibold text-[#334155] hover:bg-[#eef4fb]"
              >
                Save Draft
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <aside className="border border-[#d8e0ea] bg-white lg:col-span-3">
                <div className="border-b border-[#d8e0ea] bg-[#003c71] px-3.5 py-2.5 text-[14px] font-semibold uppercase text-white">
                  SPICe+ Webform Stages
                </div>
                <div className="divide-y divide-[#edf2f7] text-[14px]">
                  {[
                    {
                      id: 'spice-part-a' as McaPortalView,
                      num: '1',
                      title: 'SPICe+ Part A',
                      sub: 'Name Reservation & NIC Code',
                    },
                    {
                      id: 'spice-part-b' as McaPortalView,
                      num: '2',
                      title: 'SPICe+ Part B (INC-32)',
                      sub: 'Capital, RoC, Directors & Stamp Duty',
                    },
                    {
                      id: 'linked-forms' as McaPortalView,
                      num: '3',
                      title: 'Linked Forms & DSC',
                      sub: 'e-MOA, e-AOA, AGILE-PRO-S, INC-9',
                    },
                  ].map((item) => {
                    const active = view === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left ${
                          active
                            ? 'border-l-[3px] border-[#003c71] bg-[#eef4fb]'
                            : 'border-l-[3px] border-transparent hover:bg-[#f8fafc]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                            active ? 'bg-[#003c71] text-white' : 'bg-[#e2e8f0] text-[#475569]'
                          }`}
                        >
                          {item.num}
                        </span>
                        <div>
                          <div className="font-bold text-[#003c71]">{item.title}</div>
                          <div className="text-[13px] text-[#64748b]">{item.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-[#e2e8f0] bg-[#f8fafc] p-3 text-[13px] text-[#475569]">
                  <div className="mb-1 font-bold text-[#003c71]">Active Draft Summary</div>
                  <div>
                    <strong>Name:</strong>{' '}
                    {state.partA.approvedName || state.partA.proposedName1 || 'Not entered'}
                  </div>
                  <div>
                    <strong>RoC:</strong> {getRocForState(state.partB.state || 'Kerala')}
                  </div>
                  <div>
                    <strong>Capital:</strong> {formatMcaRupee(state.partB.authorizedCapital)}
                  </div>
                </div>
              </aside>

              <div className="lg:col-span-9">
                {view === 'spice-part-a' ? (
                  <McaSpicePartAView
                    state={state}
                    onChange={setState}
                    onReserveNameOnly={handleReserveNameOnly}
                    onProceedToPartB={() => setView('spice-part-b')}
                  />
                ) : null}

                {view === 'spice-part-b' ? (
                  <McaSpicePartBView
                    state={state}
                    onChange={setState}
                    onBackToPartA={() => setView('spice-part-a')}
                    onProceedToLinkedForms={() => setView('linked-forms')}
                  />
                ) : null}

                {view === 'linked-forms' ? (
                  <McaLinkedFormsView
                    state={state}
                    onChange={setState}
                    submitting={submitting}
                    onBackToPartB={() => setView('spice-part-b')}
                    onFinalSubmitIncorporation={handleFinalSubmitIncorporation}
                  />
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {view === 'coi-receipt' ? (
          <McaCoiReceiptView
            record={state.latestCoi}
            onStartNew={() => setView('spice-part-a')}
            onViewMasterData={(cin) => {
              setMasterSearchQuery(cin);
              setView('master-data');
            }}
            onBackToApplications={() => setView('my-application')}
          />
        ) : null}

        {view === 'master-data' ? (
          <McaMasterDataView
            key={masterSearchQuery || 'default'}
            companies={state.masterCompanies}
            initialQuery={masterSearchQuery}
          />
        ) : null}

        {view === 'track-srn' ? (
          <McaTrackSrnView
            applications={state.applications}
            onOpenCoi={(record) => {
              setState((prev) => ({ ...prev, latestCoi: record }));
              setView('coi-receipt');
            }}
          />
        ) : null}

        {view === 'dir3-kyc' ? <McaDir3KycView onSubmitKyc={handleSubmitDir3Kyc} /> : null}

        {view === 'check-name' ? (
          <McaCheckCompanyNameView
            companies={state.masterCompanies}
            onUseNameInSpice={handleUseNameInSpice}
          />
        ) : null}

        {view === 'inc-20a' ? (
          <McaInc20AView
            companies={state.masterCompanies}
            onSubmitInc20A={handleSubmitInc20A}
          />
        ) : null}

        {view === 'fillip-llp' ? <McaFillipLlpView onSubmitLlp={handleSubmitLlp} /> : null}

        {view === 'aoc-4' ? (
          <McaAoc4View companies={state.masterCompanies} onSubmitAoc4={handleSubmitAoc4} />
        ) : null}

        {view === 'mgt-7a' ? (
          <McaMgt7AView companies={state.masterCompanies} onSubmitMgt7A={handleSubmitMgt7A} />
        ) : null}

        {view === 'adt-1' ? (
          <McaAdt1View companies={state.masterCompanies} onSubmitAdt1={handleSubmitAdt1} />
        ) : null}

        {view === 'fee-calculator' ? <McaFeeCalculatorView /> : null}

        {view === 'about-mca' || view === 'acts-rules' ? (
          <McaStaticReferenceView mode={view} />
        ) : null}
      </main>

      {/* 6. OFFICIAL MCA21 V3 FOOTER */}
      <footer className="mt-10 border-t border-[#cbd5e1] bg-[#003c71] text-[#dbe7f8] print:hidden">
        <div className="mx-auto grid max-w-[1260px] grid-cols-1 gap-6 px-4 py-6 text-[14px] md:grid-cols-4">
          <div>
            <div className="mb-2 font-bold text-white">Quick Links</div>
            <ul className="space-y-1 text-[13px]">
              <li>
                <button type="button" onClick={() => navigate('spice-part-a')} className="hover:underline">
                  SPICe+ (INC-32)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('fillip-llp')} className="hover:underline">
                  Form FiLLiP (LLP)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('inc-20a')} className="hover:underline">
                  Form INC-20A
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('master-data')} className="hover:underline">
                  Master Data Services V3
                </button>
              </li>
            </ul>
          </div>
          <div>
            <div className="mb-2 font-bold text-white">DIN &amp; Fee Services</div>
            <ul className="space-y-1 text-[13px]">
              <li>
                <button type="button" onClick={() => navigate('dir3-kyc')} className="hover:underline">
                  DIR-3 KYC Web
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('track-srn')} className="hover:underline">
                  Track SRN Status
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('fee-calculator')} className="hover:underline">
                  Enquire Fees
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('check-name')} className="hover:underline">
                  Check Company Name
                </button>
              </li>
            </ul>
          </div>
          <div>
            <div className="mb-2 font-bold text-white">RoC Jurisdiction (Demo)</div>
            <p className="text-[13px] leading-relaxed">
              Registrar of Companies, Ernakulam — Company Law Bhawan, BMC Road, Kakkanad, Kochi,
              Kerala - 682021
            </p>
          </div>
          <div>
            <div className="mb-2 font-bold text-white">Practice Portal Disclaimer</div>
            <p className="text-[13px] leading-relaxed">
              This is an educational MCA21 V3 simulation inside TaxBros LMS. No real government
              filings, CIN/LLPIN allotments, or payments occur here.
            </p>
          </div>
        </div>
        <div className="border-t border-[#18508e] bg-[#002b52] px-4 py-2.5 text-[13px] text-[#b7cde8]">
          <div className="mx-auto flex max-w-[1260px] flex-wrap items-center justify-between gap-2">
            <span>Ministry of Corporate Affairs, Government of India &mdash; Training Simulation</span>
            <span>TaxBros LMS &bull; MCA21 V3 Practice Mode</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
