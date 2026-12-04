'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  ChevronDown,
  ChevronRight,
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
  UserCircle2,
} from 'lucide-react';
import { labsApi, type McaFormData } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { useLabsHome } from '@/lib/labs-home';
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
  'mca-register': 'Register',
  'my-application': 'My Application',
  'spice-part-a': 'SPICe+ Part A (Name Reservation)',
  'spice-part-b': 'SPICe+ Part B (Company Incorporation)',
  'linked-forms': 'Linked Forms (e-MOA, e-AOA, AGILE-PRO-S, INC-9)',
  'coi-receipt': 'Certificate of Incorporation (Form INC-11)',
  'master-data': 'Master Data Services',
  'track-srn': 'Track SRN / Transaction Status',
  'dir3-kyc': 'DIR-3 KYC Web',
  'check-name': 'Check Company / LLP Name',
  'inc-20a': 'Form INC-20A (Commencement of Business)',
  'fillip-llp': 'FiLLiP — Incorporation of LLP',
  'aoc-4': 'Form AOC-4 (Financial Statements)',
  'mgt-7a': 'Form MGT-7A (Annual Return)',
  'adt-1': 'Form ADT-1 (Appointment of Auditor)',
  'fee-calculator': 'Enquire Fees',
  'about-mca': 'About MCA',
  'acts-rules': 'Acts & Rules',
};

type MegaCategoryKey = 'company' | 'llp' | 'master-data' | 'fo-services' | 'fee-payment';

const MEGA_MENU_CATEGORIES: Array<{
  key: MegaCategoryKey;
  label: string;
  items: Array<{ label: string; view: McaPortalView }>;
}> = [
  {
    key: 'company',
    label: 'Company e-Filing',
    items: [
      { label: 'SPICe+ (INC-32) — New Company Incorporation', view: 'spice-part-a' },
      { label: 'Form INC-20A — Commencement of Business', view: 'inc-20a' },
      { label: 'Form AOC-4 — Financial Statements', view: 'aoc-4' },
      { label: 'Form MGT-7A — Annual Return (Small / OPC)', view: 'mgt-7a' },
      { label: 'Form ADT-1 — Appointment of Auditor', view: 'adt-1' },
      { label: 'DIR-3 KYC Web — Director KYC', view: 'dir3-kyc' },
    ],
  },
  {
    key: 'llp',
    label: 'LLP e-Filing',
    items: [
      { label: 'FiLLiP — Incorporation of LLP', view: 'fillip-llp' },
      { label: 'Check LLP Name Availability', view: 'check-name' },
      { label: 'Track LLP SRN Status', view: 'track-srn' },
    ],
  },
  {
    key: 'master-data',
    label: 'Master Data',
    items: [
      { label: 'Master Data Services (Company / LLP)', view: 'master-data' },
      { label: 'Check Company / LLP Name', view: 'check-name' },
    ],
  },
  {
    key: 'fo-services',
    label: 'FO Services',
    items: [
      { label: 'Check Company / LLP Name', view: 'check-name' },
      { label: 'Enquire Fees (Fee Calculator)', view: 'fee-calculator' },
      { label: 'Track SRN / Transaction Status', view: 'track-srn' },
      { label: 'Verify DIN / DIR-3 KYC Web', view: 'dir3-kyc' },
    ],
  },
  {
    key: 'fee-payment',
    label: 'Fee And Payment Services',
    items: [
      { label: 'Enquire Fees & Kerala Stamp Duty Calculator', view: 'fee-calculator' },
      { label: 'Track Payment / SRN Status', view: 'track-srn' },
      { label: 'My Application / Mini Dashboard', view: 'my-application' },
    ],
  },
];

export function McaV3Portal({ labTitle }: { labTitle?: string }) {
  const { toast } = useToast();
  const labsHome = useLabsHome();
  const [state, setState] = useState<McaPortalSessionState>(DEFAULT_MCA_PORTAL_STATE);
  const [view, setView] = useState<McaPortalView>('mca-home');
  const [servicesOpen, setServicesOpen] = useState(false);
  const [activeMegaCat, setActiveMegaCat] = useState<MegaCategoryKey>('company');
  const [submitting, setSubmitting] = useState(false);
  const [masterSearchQuery, setMasterSearchQuery] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');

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
    let preview = false;
    let regNo = '';
    let dateStr = todayIndianDate();

    try {
      const response = await labsApi.submitMcaLab(payload);
      cin = response.result?.cin || '';
      preview = response.preview === true;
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
      description: preview
        ? `Preview only: CIN ${cin} generated under SRN ${srn} and nothing was saved.`
        : `CIN ${cin} generated under SRN ${srn}. All SPICe+ inputs have been cleared.`,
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
    toast({ title: 'Form INC-20A Approved (STP)', description: `SRN ${srn} generated for ${payload.cin}.` });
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
    toast({ title: 'LLP Incorporated (Form 16 Issued)', description: `LLPIN ${llpin} allotted under SRN ${srn}.` });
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

  const activeMegaObj =
    MEGA_MENU_CATEGORIES.find((c) => c.key === activeMegaCat) ?? MEGA_MENU_CATEGORIES[0];

  return (
    <div className="flex min-h-screen w-full flex-col bg-white font-sans text-[14px] text-[#212529]">
      {/* 1. COMPACT SIMULATION DISCLAIMER STRIP (#fff9e6) */}
      <div className="border-b border-[#ecd59a] bg-[#fff9e6] px-4 py-1.5 text-[12px] text-[#78350f] print:hidden">
        <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={labsHome}
              className="font-semibold text-[#1b325f] hover:underline"
            >
              &larr; Back to Practice Labs
            </Link>
            <span className="text-[#d4b06a]">|</span>
            <span className="font-medium">
              {labTitle || 'TaxBros LMS MCA21 V3 Practice Simulator'} &mdash; Training Environment
              (Fictional Data Only)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFillSampleKerala}
              className="inline-flex h-[26px] items-center gap-1 rounded-[4px] bg-[#1b325f] px-2.5 text-[11px] font-semibold text-white hover:bg-[#13294b]"
            >
              <Sparkles className="h-3 w-3" />
              Fill Demo Data (Kerala)
            </button>
            <button
              type="button"
              onClick={handleResetPractice}
              className="inline-flex h-[26px] items-center gap-1 rounded-[4px] border border-[#b45309] bg-white px-2.5 text-[11px] font-semibold text-[#92400e] hover:bg-[#fef3c7]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* 2. CLEAN MCA IDENTITY BANNER (~84px, pure white, max-w-1140px) */}
      <header className="bg-white print:hidden">
        <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-4 px-4 py-3.5">
          {/* Left: Compact Emblem + M/C/A Monogram + Tagline */}
          <button
            type="button"
            onClick={() => navigate('mca-home')}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex items-center gap-2">
              <div className="flex flex-col gap-0.5">
                {['M', 'C', 'A'].map((letter) => (
                  <span
                    key={letter}
                    className="flex h-[16px] w-[16px] items-center justify-center rounded-[2px] bg-[#13294b] text-[10px] font-bold text-white"
                  >
                    {letter}
                  </span>
                ))}
              </div>
              <div>
                <div className="text-[15px] font-bold leading-tight text-[#13294b]">
                  MINISTRY OF
                  <br />
                  CORPORATE AFFAIRS
                </div>
                <div className="text-[10px] font-bold tracking-wider text-[#005a8d]">
                  GOVERNMENT OF INDIA
                </div>
              </div>
            </div>

            <div className="hidden border-l border-[#cbd5e1] pl-3 lg:block">
              <div className="text-[11px] font-bold tracking-wide text-[#13294b]">
                EMPOWERING BUSINESS, PROTECTING INVESTORS
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider">
                <span className="text-[#d97706]">REGULATOR</span>
                <span className="text-[#94a3b8]">&bull;</span>
                <span className="text-[#15803d]">INTEGRATOR</span>
                <span className="text-[#94a3b8]">&bull;</span>
                <span className="text-[#dc2626]">FACILITATOR</span>
                <span className="text-[#94a3b8]">&bull;</span>
                <span className="text-[#005a8d]">EDUCATOR</span>
              </div>
            </div>
          </button>

          {/* Right: Compact Search Pill + Login/Register */}
          <div className="flex flex-wrap items-center gap-3">
            <form onSubmit={handleGlobalSearch} className="flex items-center">
              <div className="flex h-[38px] w-[220px] items-center rounded-[6px] border border-[#dce1e8] bg-[#eef0f3] pl-3 pr-1 sm:w-[270px]">
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search forms, CIN, SRN..."
                  className="h-full flex-1 bg-transparent text-[13px] text-[#333333] placeholder:text-[#64748b] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Search MCA Simulator"
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-[4px] text-[#13294b] hover:bg-black/5"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>
            </form>

            {state.loggedIn ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('my-application')}
                  className="rounded-[6px] border border-[#005a8d] bg-[#eef4fc] px-3 py-1 text-left hover:bg-[#e1ecfa]"
                >
                  <div className="text-[12px] font-bold text-[#13294b]">{state.userFullName}</div>
                  <div className="text-[10px] text-[#005a8d]">My Application ({state.applications.length})</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setState((prev) => ({ ...prev, loggedIn: false }));
                    navigate('mca-home');
                  }}
                  className="inline-flex h-[38px] items-center gap-1 rounded-[6px] border border-[#cbd5e1] bg-white px-3 text-[13px] font-medium text-[#334155] hover:bg-[#f1f5f9]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="rounded-[7px] border border-[#13294b] p-[2px]">
                <button
                  type="button"
                  onClick={() => navigate('mca-login')}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[5px] bg-[#13294b] px-4 text-[13px] font-medium text-white hover:bg-[#1b325f]"
                >
                  <UserCircle2 className="h-4 w-4" />
                  Login/Register
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3. PRIMARY NAVIGATION BAR (#1b325f, 44px, centered with | dividers) */}
        <nav className="bg-[#1b325f] text-[13px] text-white">
          <div className="relative mx-auto flex min-h-[44px] max-w-[1140px] flex-wrap items-center justify-center px-2">
            <button
              type="button"
              onClick={() => navigate('mca-home')}
              className={`h-[44px] border-b-[3px] px-3.5 hover:text-[#93c5fd] ${
                view === 'mca-home' ? 'border-white font-semibold' : 'border-transparent'
              }`}
            >
              HOME
            </button>
            <span className="text-white/25">|</span>

            <button
              type="button"
              onClick={() => navigate('about-mca')}
              className={`h-[44px] border-b-[3px] px-3.5 hover:text-[#93c5fd] ${
                view === 'about-mca' ? 'border-white font-semibold' : 'border-transparent'
              }`}
            >
              About MCA
            </button>
            <span className="text-white/25">|</span>

            <button
              type="button"
              onClick={() => navigate('acts-rules')}
              className={`h-[44px] border-b-[3px] px-3.5 hover:text-[#93c5fd] ${
                view === 'acts-rules' ? 'border-white font-semibold' : 'border-transparent'
              }`}
            >
              Acts &amp; Rules
            </button>
            <span className="text-white/25">|</span>

            <button
              type="button"
              onClick={() => navigate('my-application')}
              className={`h-[44px] border-b-[3px] px-3.5 hover:text-[#93c5fd] ${
                view === 'my-application' ? 'border-white font-semibold' : 'border-transparent'
              }`}
            >
              My Application
            </button>
            <span className="text-white/25">|</span>

            <button
              type="button"
              onClick={() => setServicesOpen((o) => !o)}
              className={`inline-flex h-[44px] items-center gap-1 border-b-[3px] px-3.5 hover:text-[#93c5fd] ${
                servicesOpen || isServicesActive
                  ? 'border-white font-semibold'
                  : 'border-transparent'
              }`}
            >
              MCA Services
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <span className="text-white/25">|</span>

            <button
              type="button"
              onClick={() => navigate('fee-calculator')}
              className={`h-[44px] border-b-[3px] px-3.5 hover:text-[#93c5fd] ${
                view === 'fee-calculator' ? 'border-white font-semibold' : 'border-transparent'
              }`}
            >
              Additional Services
            </button>
            <span className="text-white/25">|</span>

            <button
              type="button"
              onClick={() => navigate('master-data')}
              className={`h-[44px] border-b-[3px] px-3.5 hover:text-[#93c5fd] ${
                view === 'master-data' ? 'border-white font-semibold' : 'border-transparent'
              }`}
            >
              Data &amp; Reports
            </button>
            <span className="text-white/25">|</span>

            <button
              type="button"
              onClick={() => navigate('acts-rules')}
              className="h-[44px] border-b-[3px] border-transparent px-3.5 hover:text-[#93c5fd]"
            >
              Help &amp; FAQs
            </button>
            <span className="text-white/25">|</span>

            <button
              type="button"
              onClick={() => navigate('about-mca')}
              className="h-[44px] border-b-[3px] border-transparent px-3.5 hover:text-[#93c5fd]"
            >
              Contact Us
            </button>

            {/* Clean 2-Panel MCA Services Mega-Menu */}
            {servicesOpen ? (
              <div className="absolute left-0 top-[44px] z-50 grid w-full grid-cols-1 border border-[#cbd5e1] bg-white text-left text-[#212529] shadow-xl md:grid-cols-12">
                <div className="border-r border-[#d8dee6] bg-[#ededed] md:col-span-3">
                  {MEGA_MENU_CATEGORIES.map((cat) => {
                    const active = activeMegaCat === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onMouseEnter={() => setActiveMegaCat(cat.key)}
                        onClick={() => setActiveMegaCat(cat.key)}
                        className={`flex w-full items-center justify-between border-b border-[#dcdcdc] px-4 py-3 text-left text-[13px] ${
                          active
                            ? 'bg-white font-semibold text-[#005a8d]'
                            : 'text-[#212529] hover:bg-[#e3e7ed]'
                        }`}
                      >
                        <span>{cat.label}</span>
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-[2px] bg-[#1b325f] text-white">
                          <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-5 md:col-span-9">
                  <div className="mb-3 border-b border-[#e2e8f0] pb-2 text-[15px] font-semibold text-[#1b325f]">
                    {activeMegaObj.label}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {activeMegaObj.items.map((item) => (
                      <button
                        key={`${activeMegaObj.key}-${item.label}`}
                        type="button"
                        onClick={() => navigate(item.view)}
                        className="flex items-center justify-between rounded-[4px] border border-[#e2e8f0] bg-[#fafbfd] px-3.5 py-2.5 text-left text-[13px] text-[#212529] hover:border-[#005a8d] hover:bg-[#eef4fc] hover:text-[#005a8d]"
                      >
                        <span>{item.label}</span>
                        <ChevronRight className="h-4 w-4 text-[#005a8d]" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </nav>
      </header>

      {/* BREADCRUMB (for non-home pages) */}
      {view !== 'mca-home' ? (
        <div className="bg-white print:hidden">
          <div className="mx-auto flex max-w-[1140px] items-center gap-1.5 px-4 pt-4 text-[13px] text-[#64748b]">
            <button
              type="button"
              onClick={() => navigate('mca-home')}
              className="uppercase tracking-wide text-[#64748b] hover:text-[#1b325f] hover:underline"
            >
              HOME
            </button>
            <span>&rsaquo;</span>
            <span className="font-semibold text-[#212529]">{VIEW_LABELS[view]}</span>
          </div>
        </div>
      ) : null}

      {/* MAIN CONTENT */}
      <main id="mca-main" className="w-full flex-1">
        {view === 'mca-home' ? (
          <div className="space-y-5 pb-10">
            {/* BAND 1: SINGLE STATIC FOCUSED PRACTICE HERO (~260px, centered 1140px) */}
            <section className="mx-auto max-w-[1140px] px-4 pt-5">
              <div className="grid grid-cols-1 items-center gap-6 rounded-[6px] bg-gradient-to-r from-[#0f254e] via-[#1b3a73] to-[#005a8d] px-8 py-7 text-white lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <h1 className="text-[24px] font-bold leading-snug text-white">
                    MCA21 V3 Portal &mdash; Student Filing Practice
                  </h1>
                  <div className="h-[2px] w-20 bg-[#f59e0b]" />
                  <p className="text-[14px] leading-relaxed text-[#dbe7f8]">
                    Practice real corporate filings end-to-end — SPICe+ (INC-32), e-MOA, e-AOA,
                    AGILE-PRO-S, Form INC-20A, AOC-4, MGT-7A, ADT-1, FiLLiP &amp; DIR-3 KYC — with
                    instant SRNs, Form INC-11 COI, and Master Data updates.
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate('spice-part-a')}
                      className="h-[40px] rounded-[4px] bg-white px-5 text-[13px] font-semibold text-[#13294b] hover:bg-[#eef4fc]"
                    >
                      Start SPICe+ Filing
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('mca-register')}
                      className="h-[40px] rounded-[4px] border border-white/70 bg-transparent px-4 text-[13px] font-medium text-white hover:bg-white/10"
                    >
                      Register Practice Account
                    </button>
                  </div>
                </div>

                {/* Right 3x2 Interactive Filing Icon Grid */}
                <div className="grid grid-cols-3 gap-2.5 lg:col-span-5">
                  {[
                    { label: 'SPICe+', icon: Building2, view: 'spice-part-a' as McaPortalView },
                    { label: 'INC-20A', icon: FileCheck2, view: 'inc-20a' as McaPortalView },
                    { label: 'AOC-4', icon: FileText, view: 'aoc-4' as McaPortalView },
                    { label: 'MGT-7A', icon: ClipboardList, view: 'mgt-7a' as McaPortalView },
                    { label: 'FiLLiP', icon: Landmark, view: 'fillip-llp' as McaPortalView },
                    { label: 'DIR-3 KYC', icon: UserCheck, view: 'dir3-kyc' as McaPortalView },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => navigate(item.view)}
                        className="flex flex-col items-center justify-center gap-1.5 rounded-[6px] border border-white/20 bg-white/10 px-2 py-3.5 text-center text-[12px] font-semibold text-white transition-colors hover:bg-white/20"
                      >
                        <Icon className="h-5 w-5 text-[#ffd699]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* BAND 2: THIN #1b325f SINGLE-LINE PRACTICE NOTICE STRIP */}
            <div className="bg-[#1b325f] py-2 text-[13px] text-white">
              <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-center gap-3 px-4 text-center">
                <span>
                  Training Simulation Active &mdash; Zero MCA Fee for SPICe+ up to ₹15 Lakh Capital
                </span>
                <span className="text-white/40">|</span>
                <span className="text-[#ffd699]">
                  Demo DSC PIN: <strong>123456</strong> &bull; Fictional DINs:{' '}
                  <strong>TEST0001</strong> / <strong>TEST0002</strong>
                </span>
              </div>
            </div>

            {/* BAND 3: COMPACT 3-COLUMN KPI STRIP (#eef4fc card with subtle shadow) */}
            <section className="mx-auto max-w-[1140px] px-4">
              <div className="grid grid-cols-1 divide-y divide-[#d5e2f2] rounded-[8px] bg-[#eef4fc] py-5 shadow-[0_2px_10px_rgba(0,0,0,0.08)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {[
                  {
                    count: String(state.masterCompanies.length),
                    label: 'Companies & LLPs in Registry',
                    sub: 'Live Practice Master Data (RoC-Ernakulam)',
                  },
                  {
                    count: String(state.applications.length),
                    label: 'Filed Applications (SRNs)',
                    sub: 'Tracked in My Application',
                  },
                  {
                    count: '10+',
                    label: 'Interactive V3 Webforms',
                    sub: 'SPICe+, INC-20A, AOC-4, MGT-7A, FiLLiP, KYC',
                  },
                ].map((stat) => (
                  <div key={stat.label} className="px-6 py-2 text-center">
                    <div className="text-[32px] font-bold leading-tight text-[#13294b]">
                      {stat.count}
                    </div>
                    <div className="mx-auto my-2 h-[2px] w-14 bg-[#005a8d]/40" />
                    <div className="text-[14px] font-semibold text-[#1e293b]">{stat.label}</div>
                    <div className="mt-0.5 text-[12px] text-[#64748b]">{stat.sub}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* BAND 4: 4-COLUMN QUICK-ACTION PRACTICE GRID (Clean white rounded 8px cards) */}
            <section className="mx-auto max-w-[1140px] px-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    title: 'Company e-Filing',
                    desc: 'SPICe+ Part A & B, e-MOA, e-AOA, AGILE-PRO-S, Form INC-20A & Check Name.',
                    view: 'spice-part-a' as McaPortalView,
                    icon: Building2,
                  },
                  {
                    title: 'LLP e-Filing',
                    desc: 'Form FiLLiP LLP Incorporation with instant LLPIN allotment & Master Data entry.',
                    view: 'fillip-llp' as McaPortalView,
                    icon: Landmark,
                  },
                  {
                    title: 'Annual Filings',
                    desc: 'Practice Form AOC-4 (Financials), Form MGT-7A (Annual Return) & Form ADT-1.',
                    view: 'aoc-4' as McaPortalView,
                    icon: FileText,
                  },
                  {
                    title: 'Master Data & DIN',
                    desc: 'View Company/LLP Master Data, DIR-3 KYC Web, Track SRN & Enquire Fees.',
                    view: 'master-data' as McaPortalView,
                    icon: Database,
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.title}
                      type="button"
                      onClick={() => navigate(card.view)}
                      className="flex flex-col justify-between rounded-[8px] border border-[#e2e8f0] bg-white p-5 text-left transition-all hover:border-[#005a8d] hover:bg-[#f8fbff]"
                    >
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <Icon className="h-4 w-4 text-[#005a8d]" />
                          <span className="text-[15px] font-bold text-[#005a8d]">{card.title}</span>
                        </div>
                        <p className="text-[13px] leading-relaxed text-[#475569]">{card.desc}</p>
                      </div>
                      <div className="mt-3 text-[12px] font-semibold text-[#1b325f]">
                        Open Practice Module &rarr;
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        ) : (
          <div className="mx-auto max-w-[1140px] px-4 py-6">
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

            {isSpiceActive ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border border-[#d8e0ea] bg-[#eef4fc] px-4 py-2.5 text-[14px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#13294b]">SPICe+ (INC-32) Workspace:</span>
                    <button
                      type="button"
                      onClick={() => navigate('spice-part-a')}
                      className="rounded-[4px] bg-[#005a8d] px-3 py-1 text-[13px] font-semibold text-white"
                    >
                      New Application
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('my-application')}
                      className="rounded-[4px] border border-[#005a8d] bg-white px-3 py-1 text-[13px] font-semibold text-[#005a8d] hover:bg-[#eef4fb]"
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
                    className="rounded-[4px] border border-[#cbd5e1] bg-white px-3 py-1 text-[13px] font-semibold text-[#334155] hover:bg-[#eef4fb]"
                  >
                    Save Draft
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <aside className="border border-[#d8e0ea] bg-white lg:col-span-3">
                    <div className="border-b border-[#d8e0ea] bg-[#1b325f] px-3.5 py-2.5 text-[13px] font-semibold uppercase text-white">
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
                                ? 'border-l-[3px] border-[#005a8d] bg-[#eef4fc]'
                                : 'border-l-[3px] border-transparent hover:bg-[#f8fafc]'
                            }`}
                          >
                            <span
                              className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                                active ? 'bg-[#005a8d] text-white' : 'bg-[#e2e8f0] text-[#475569]'
                              }`}
                            >
                              {item.num}
                            </span>
                            <div>
                              <div className="font-bold text-[#13294b]">{item.title}</div>
                              <div className="text-[12px] text-[#64748b]">{item.sub}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-[#e2e8f0] bg-[#f8fafc] p-3 text-[13px] text-[#475569]">
                      <div className="mb-1 font-bold text-[#13294b]">Active Draft Summary</div>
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
          </div>
        )}
      </main>

      {/* MINIMAL SINGLE-LINE DARK NAVY FOOTER (~44px) */}
      <footer className="mt-auto bg-[#1b325f] py-3 text-center text-[12px] text-[#dbe7f8] print:hidden">
        <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-center gap-3 px-4">
          <span>
            TaxBros LMS &mdash; MCA21 V3 Educational Practice Simulator (Not affiliated with
            mca.gov.in)
          </span>
          <span className="text-white/30">|</span>
          <button type="button" onClick={() => navigate('about-mca')} className="hover:underline">
            About Simulator
          </button>
          <span className="text-white/30">|</span>
          <button type="button" onClick={() => navigate('acts-rules')} className="hover:underline">
            Companies Act Reference
          </button>
        </div>
      </footer>
    </div>
  );
}
