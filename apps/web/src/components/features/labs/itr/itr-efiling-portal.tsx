'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  Info,
  Landmark,
  Phone,
  RotateCcw,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { labsApi } from '@/lib/api';
import { FICTIONAL_PAN_PREFIXES } from '@/lib/lab-validation';
import { useToast } from '@/hooks/use-toast';
import {
  buildSampleScenarioForForm,
  computeItr1Summary,
  DEFAULT_ITR_PORTAL_STATE,
  formatIndianRupee,
  ITR_FORM_DESCRIPTIONS,
  ITR_FORM_OPTIONS,
  type ItrFormType,
  type ItrPortalSessionState,
  type ItrPortalView,
  type ItrSummarySectionKey,
} from './itr-types';
import { Itr1SectionEditor } from './itr-1-section-editors';
import {
  ItrPreviewReturnView,
  ItrSubmittedAcknowledgementView,
  ItrValidationScreenView,
  ItrVerifyReturnView,
} from './itr-preview-verify-views';
import { useLabsHome } from '@/lib/labs-home';

const SESSION_STORAGE_KEY = 'taxbros_itr_lab_portal_v4';

const VALID_VIEWS: ItrPortalView[] = [
  'select-status',
  'select-form',
  'itr-intro',
  'filing-reason',
  'return-summary',
  'itr-section',
  'preview-return',
  'validation-screen',
  'verify-return',
  'itr-submitted',
];

const VALID_SECTIONS: ItrSummarySectionKey[] = [
  'personal-info',
  'gross-total-income',
  'total-deductions',
  'tax-paid',
  'tax-liability',
];

function parseView(raw: string | null): ItrPortalView {
  if (raw && (VALID_VIEWS as string[]).includes(raw)) {
    return raw as ItrPortalView;
  }
  return 'select-form';
}

function parseSection(raw: string | null): ItrSummarySectionKey {
  if (raw && (VALID_SECTIONS as string[]).includes(raw)) {
    return raw as ItrSummarySectionKey;
  }
  return 'personal-info';
}

function toSafeBackendPan(rawPan: string): string {
  const clean = rawPan.trim().toUpperCase();
  if (clean.length === 10 && FICTIONAL_PAN_PREFIXES.some((p) => clean.startsWith(p))) {
    return clean;
  }
  const suffix = clean.slice(5).padEnd(5, '0').slice(0, 5);
  return `PRACT${suffix}`;
}

function generateSimulatedAckNumber(): string {
  return String(Math.floor(100000000000000 + Math.random() * 900000000000000));
}

/** Official-style modal header illustration (Document + Envelope + Green Checkmark, matching Images 3 & 7) */
function AdvisoryDocumentIllustration() {
  return (
    <div className="mx-auto flex h-20 w-24 items-center justify-center">
      <svg viewBox="0 0 110 92" className="h-full w-full">
        <circle cx="55" cy="46" r="32" fill="#2b4594" />
        <ellipse cx="30" cy="46" rx="10" ry="6" fill="#dbeafe" />
        <ellipse cx="82" cy="36" rx="11" ry="6" fill="#dbeafe" />
        {/* Top chat icon */}
        <rect x="52" y="8" width="16" height="10" rx="2" fill="#3b5998" />
        {/* Left small mail icon */}
        <rect x="20" y="24" width="15" height="11" rx="2" fill="#2b4594" />
        <path d="M 21 25 L 27.5 30 L 34 25" stroke="#ffffff" strokeWidth="1.3" fill="none" />
        {/* Center document sheet */}
        <rect x="39" y="25" width="30" height="40" rx="2" fill="#ffffff" />
        <path d="M 61 25 L 69 33 L 61 33 Z" fill="#cbd5e1" />
        <line x1="44" y1="38" x2="63" y2="38" stroke="#cbd5e1" strokeWidth="2.2" />
        <line x1="44" y1="44" x2="63" y2="44" stroke="#cbd5e1" strokeWidth="2.2" />
        <line x1="44" y1="50" x2="58" y2="50" stroke="#cbd5e1" strokeWidth="2.2" />
        {/* Green checkmark badge */}
        <circle cx="67" cy="64" r="10" fill="#16a34a" stroke="#ffffff" strokeWidth="2" />
        <path
          d="M 62.5 64 L 65.5 67 L 71.5 61"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** Clipboard + Taxpayer SVG Illustration matching Image 4 */
function ItrOnboardingIllustration() {
  return (
    <svg viewBox="0 0 320 230" className="mx-auto h-auto w-full max-w-[300px]">
      {/* Ground shadow */}
      <ellipse cx="165" cy="212" rx="125" ry="9" fill="#eef2f7" />
      {/* Background stylized trees */}
      <g opacity="0.65">
        <ellipse cx="62" cy="148" rx="18" ry="26" fill="#fde68a" />
        <line x1="62" y1="135" x2="62" y2="205" stroke="#9ca3af" strokeWidth="1.5" />
        <ellipse cx="90" cy="160" rx="14" ry="20" fill="#fef3c7" />
        <line x1="90" y1="150" x2="90" y2="205" stroke="#9ca3af" strokeWidth="1.5" />
        <ellipse cx="268" cy="155" rx="16" ry="24" fill="#fde68a" />
        <line x1="268" y1="142" x2="268" y2="205" stroke="#9ca3af" strokeWidth="1.5" />
      </g>
      {/* Large Clipboard */}
      <rect
        x="110"
        y="24"
        width="126"
        height="182"
        rx="10"
        fill="#dbe4f3"
        stroke="#cbd5e1"
        strokeWidth="2"
      />
      <rect x="120" y="36" width="106" height="158" rx="6" fill="#f1f5f9" />
      {/* Clipboard Top Clip */}
      <rect x="150" y="16" width="46" height="16" rx="4" fill="#94a3b8" />
      <circle cx="173" cy="16" r="6" fill="#94a3b8" />
      {/* Checklist Rows inside Clipboard */}
      <circle cx="140" cy="64" r="11" fill="#cbd5e1" />
      <circle cx="140" cy="61" r="4" fill="#ffffff" />
      <path d="M 133 71 Q 140 66 147 71" fill="#ffffff" />
      <line x1="160" y1="60" x2="210" y2="60" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
      <line x1="160" y1="70" x2="196" y2="70" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />

      <rect x="133" y="95" width="14" height="10" rx="2" fill="#94a3b8" />
      <line x1="160" y1="100" x2="208" y2="100" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />

      <polygon points="140,126 134,138 146,138" fill="#94a3b8" />
      <line x1="160" y1="133" x2="205" y2="133" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />

      <circle cx="140" cy="166" r="6" fill="#cbd5e1" />
      <line x1="160" y1="166" x2="202" y2="166" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />

      {/* Person character ticking clipboard */}
      <circle cx="195" cy="78" r="10" fill="#1f2937" />
      <path
        d="M 180 96 Q 195 92 208 98 L 222 76 L 226 80 L 210 112 L 208 144 L 182 144 L 176 116 Z"
        fill="#3b82f6"
      />
      {/* Trousers */}
      <path d="M 183 144 L 186 202 L 193 202 L 196 158 L 201 202 L 208 202 L 207 144 Z" fill="#9ca3af" />
      {/* Shoes */}
      <ellipse cx="188" cy="205" rx="7" ry="3.5" fill="#111827" />
      <ellipse cx="206" cy="205" rx="7" ry="3.5" fill="#111827" />
      {/* Pen */}
      <line x1="218" y1="78" x2="232" y2="70" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function ItrEfilingPortal() {
  const router = useRouter();
  const labsHome = useLabsHome();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const currentView = parseView(searchParams.get('view'));
  const currentSection = parseSection(searchParams.get('section'));

  const [portalState, setPortalState] = useState<ItrPortalSessionState>(DEFAULT_ITR_PORTAL_STATE);
  const [hydrated, setHydrated] = useState(false);

  // Modals & UI popovers
  const [regimeModalOpen, setRegimeModalOpen] = useState(false);
  const [prefillModalOpen, setPrefillModalOpen] = useState(false);
  const [helpDecideOpen, setHelpDecideOpen] = useState(false);
  const [efileMenuOpen, setEfileMenuOpen] = useState(false);
  const [evcOtp, setEvcOtp] = useState('');
  const [evcError, setEvcError] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [sessionSecondsLeft, setSessionSecondsLeft] = useState(15 * 60);

  const efileMenuRef = useRef<HTMLDivElement | null>(null);

  // Hydrate state from sessionStorage asynchronously via microtask
  useEffect(() => {
    let parsedState: Partial<ItrPortalSessionState> | null = null;
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        parsedState = JSON.parse(raw) as Partial<ItrPortalSessionState>;
      }
    } catch {
      // Ignore storage errors
    }

    queueMicrotask(() => {
      if (parsedState) {
        const parsed = parsedState;
        setPortalState((prev) => ({
          ...prev,
          ...parsed,
          personalInfo: {
            ...prev.personalInfo,
            ...parsed.personalInfo,
            secondaryAddress: {
              ...prev.personalInfo.secondaryAddress,
              ...parsed.personalInfo?.secondaryAddress,
            },
            bankAccounts: Array.isArray(parsed.personalInfo?.bankAccounts)
              ? parsed.personalInfo.bankAccounts
              : prev.personalInfo.bankAccounts,
          },
          income: {
            ...prev.income,
            ...parsed.income,
            exemptAllowancesList: Array.isArray(parsed.income?.exemptAllowancesList)
              ? parsed.income.exemptAllowancesList
              : prev.income.exemptAllowancesList,
            houseProperties: Array.isArray(parsed.income?.houseProperties)
              ? parsed.income.houseProperties
              : prev.income.houseProperties,
            dividendQuarterly: {
              ...prev.income.dividendQuarterly,
              ...parsed.income?.dividendQuarterly,
            },
            capitalGains: {
              ...prev.income.capitalGains,
              ...parsed.income?.capitalGains,
            },
            presumptiveItr4: {
              ...prev.income.presumptiveItr4,
              ...parsed.income?.presumptiveItr4,
            },
            regularBusinessItr3: {
              ...prev.income.regularBusinessItr3,
              ...parsed.income?.regularBusinessItr3,
            },
          },
          deductions: { ...prev.deductions, ...parsed.deductions },
          taxPaid: {
            ...prev.taxPaid,
            ...parsed.taxPaid,
            tds1Rows: Array.isArray(parsed.taxPaid?.tds1Rows)
              ? parsed.taxPaid.tds1Rows
              : prev.taxPaid.tds1Rows,
            tds2Rows: Array.isArray(parsed.taxPaid?.tds2Rows)
              ? parsed.taxPaid.tds2Rows
              : prev.taxPaid.tds2Rows,
            tds3Rows: Array.isArray(parsed.taxPaid?.tds3Rows)
              ? parsed.taxPaid.tds3Rows
              : prev.taxPaid.tds3Rows,
            tcsRows: Array.isArray(parsed.taxPaid?.tcsRows)
              ? parsed.taxPaid.tcsRows
              : prev.taxPaid.tcsRows,
            advanceSelfTaxRows: Array.isArray(parsed.taxPaid?.advanceSelfTaxRows)
              ? parsed.taxPaid.advanceSelfTaxRows
              : prev.taxPaid.advanceSelfTaxRows,
          },
          taxLiability: { ...prev.taxLiability, ...parsed.taxLiability },
          seventhProviso: { ...prev.seventhProviso, ...parsed.seventhProviso },
        }));
      }
      setHydrated(true);
    });
  }, []);

  // Persist state to sessionStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(portalState));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, portalState]);

  // Live 15:00 Session Timer in Royal-Blue Nav Bar (matches top-right of Images 1, 3, 4, 7, 8)
  useEffect(() => {
    const interval = window.setInterval(() => {
      setSessionSecondsLeft((prev) => (prev > 0 ? prev - 1 : 15 * 60));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Close e-File menu on outside click
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (efileMenuRef.current && !efileMenuRef.current.contains(e.target as Node)) {
        setEfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const navigateTo = useCallback(
    (view: ItrPortalView, opts?: { section?: ItrSummarySectionKey }) => {
      setEfileMenuOpen(false);
      const params = new URLSearchParams();
      if (view !== 'select-form') {
        params.set('view', view);
      }
      if (view === 'itr-section' && opts?.section) {
        params.set('section', opts.section);
      }
      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  const handleResetPractice = () => {
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setPortalState(DEFAULT_ITR_PORTAL_STATE);
    setRegimeModalOpen(false);
    setPrefillModalOpen(false);
    setEvcOtp('');
    setEvcError('');
    setSessionSecondsLeft(15 * 60);
    navigateTo('select-form');
    toast({
      title: 'ITR Practice Session Reset',
      description: 'Restored default pre-filled demo taxpayer data.',
    });
  };

  const handleFillSampleData = () => {
    const targetForm: ItrFormType = portalState.selectedForm || 'ITR - 1';
    const sample = buildSampleScenarioForForm(targetForm);
    setPortalState(sample);
    toast({
      title: `${targetForm} Sample Kerala Scenario Loaded`,
      description: `Pre-filled realistic demo data for ${sample.personalInfo.firstName} ${sample.personalInfo.lastName} (${sample.personalInfo.city}, Kerala).`,
    });
    if (currentView === 'select-status' || currentView === 'select-form') {
      navigateTo('return-summary');
    }
  };

  const activeForm: ItrFormType = portalState.selectedForm || 'ITR - 1';
  const summary = computeItr1Summary(portalState);

  const minsStr = String(Math.floor(sessionSecondsLeft / 60)).padStart(2, '0');
  const secsStr = String(sessionSecondsLeft % 60).padStart(2, '0');

  const fullName = [portalState.personalInfo.firstName, portalState.personalInfo.lastName]
    .filter(Boolean)
    .join(' ');

  // Determine whether Filing Reason Continue button is enabled (Images 5 & 6)
  const hasValidFilingReason =
    portalState.filingReason === 'BASIC_EXEMPTION' ||
    portalState.filingReason === 'OTHERS' ||
    (portalState.filingReason === 'SEVENTH_PROVISO' &&
      (portalState.seventhProviso.currentAccountDepositOver1Cr ||
        portalState.seventhProviso.foreignTravelOver2Lakh ||
        portalState.seventhProviso.electricityOver1Lakh ||
        portalState.seventhProviso.otherClauseIvConditions));

  const allFiveSectionsConfirmed =
    portalState.personalInfo.confirmed &&
    portalState.income.confirmed &&
    portalState.deductions.confirmed &&
    portalState.taxPaid.confirmed &&
    portalState.taxLiability.confirmed;

  const handleProceedWithForm = () => {
    if (!portalState.selectedForm) return;
    setRegimeModalOpen(true);
    navigateTo('itr-intro');
  };

  const handleContinueFromReason = () => {
    if (!hasValidFilingReason) return;
    setPrefillModalOpen(true);
    navigateTo('return-summary');
  };

  const handleConfirmSection = (sec: ItrSummarySectionKey) => {
    setPortalState((prev) => {
      switch (sec) {
        case 'personal-info':
          return { ...prev, personalInfo: { ...prev.personalInfo, confirmed: true } };
        case 'gross-total-income':
          return { ...prev, income: { ...prev.income, confirmed: true } };
        case 'total-deductions':
          return { ...prev, deductions: { ...prev.deductions, confirmed: true } };
        case 'tax-paid':
          return { ...prev, taxPaid: { ...prev.taxPaid, confirmed: true } };
        case 'tax-liability':
          return { ...prev, taxLiability: { ...prev.taxLiability, confirmed: true } };
      }
    });
    toast({
      title: 'Section Confirmed',
      description: 'Your confirmation has been recorded in Return Summary.',
    });
    navigateTo('return-summary');
  };

  const handleFinalSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    const needsOtp =
      portalState.verificationMethod === 'EVC_AADHAAR_OTP' ||
      portalState.verificationMethod === 'EVC_BANK_ACCOUNT';

    if (needsOtp && !/^\d{6}$/.test(evcOtp.trim())) {
      setEvcError('Please enter a 6-digit Demo OTP / EVC (e.g., 123456).');
      return;
    }

    setSubmittingReturn(true);
    let ackNo = generateSimulatedAckNumber();
    const todayStr = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const sourceLabelMap: Record<ItrFormType, string> = {
      'ITR - 1': 'Salary, House Property & Other Sources (ITR-1)',
      'ITR - 2': 'Salary, Capital Gains & House Property (ITR-2)',
      'ITR - 3': 'Business/Profession Books, P&L & Other Heads (ITR-3)',
      'ITR - 4': 'Presumptive Business/Profession u/s 44AD/44ADA (ITR-4)',
    };

    try {
      const res = await labsApi.submitItrLab({
        taxpayerName: fullName || 'ARJUN NAIR',
        pan: toSafeBackendPan(portalState.personalInfo.pan),
        incomeSource: sourceLabelMap[activeForm],
        grossIncome: summary.grossTotalIncome,
        deductions: summary.eligibleDeductions,
      });
      if (res?.result?.acknowledgementNumber) {
        ackNo = res.result.acknowledgementNumber;
      }
    } catch {
      // Non-blocking fallback in offline/demo sessions
    } finally {
      setSubmittingReturn(false);
    }

    setEvcOtp('');
    setEvcError('');
    setPortalState((prev) => ({
      ...prev,
      declarationAccepted: false,
      submittedAckNumber: ackNo,
      submittedDate: todayStr,
    }));
    navigateTo('itr-submitted');
  };

  // Interactive Breadcrumbs matching Images 1, 3, 4, 6, 7, 8
  const breadcrumbs: Array<{ label: string; onClick?: () => void }> = (() => {
    const base: Array<{ label: string; onClick?: () => void }> = [
      { label: 'Dashboard', onClick: () => navigateTo('select-status') },
      { label: 'e-file' },
      { label: 'Income Tax Return' },
    ];
    if (currentView === 'select-status') {
      base.push({ label: 'Select Status' });
      return base;
    }
    base.push({ label: 'Select Status', onClick: () => navigateTo('select-status') });
    if (currentView === 'select-form') {
      base.push({ label: 'Select ITR Form' });
      return base;
    }
    base.push({ label: 'Select ITR Form', onClick: () => navigateTo('select-form') });
    if (currentView === 'itr-intro' || currentView === 'filing-reason') {
      base.push({ label: 'ITR' });
      return base;
    }
    base.push({ label: 'ITR', onClick: () => navigateTo('itr-intro') });
    if (currentView === 'return-summary') {
      base.push({ label: 'Return Summary' });
      return base;
    }
    base.push({ label: 'Return Summary', onClick: () => navigateTo('return-summary') });
    if (currentView === 'itr-section') {
      const sectionLabels: Record<ItrSummarySectionKey, string> = {
        'personal-info': 'Personal Information',
        'gross-total-income': 'Gross Total Income',
        'total-deductions': 'Total Deductions',
        'tax-paid': 'Tax Paid',
        'tax-liability': 'Total Tax Liability',
      };
      base.push({ label: sectionLabels[currentSection] });
      return base;
    }
    if (currentView === 'preview-return') {
      base.push({ label: 'Preview & Submit' });
      return base;
    }
    if (currentView === 'validation-screen') {
      base.push({ label: 'Preview & Submit', onClick: () => navigateTo('preview-return') });
      base.push({ label: 'Validation' });
      return base;
    }
    if (currentView === 'verify-return') {
      base.push({ label: 'Preview & Submit', onClick: () => navigateTo('preview-return') });
      base.push({ label: 'Validation', onClick: () => navigateTo('validation-screen') });
      base.push({ label: 'Complete Verification' });
      return base;
    }
    base.push({ label: 'ITR-V Acknowledgement' });
    return base;
  })();

  const summaryCards: Array<{
    key: ItrSummarySectionKey;
    badge: string;
    title: string;
    mandatory?: boolean;
    subtitle: string;
    rightValue: string;
    confirmed: boolean;
    unlocked: boolean;
  }> = [
    {
      key: 'personal-info',
      badge: 'P Info',
      title: 'Personal Information',
      mandatory: true,
      subtitle: 'Details of personal information, contact details, and bank account details',
      rightValue: portalState.personalInfo.pan || 'PRACT1698N',
      confirmed: portalState.personalInfo.confirmed,
      unlocked: true,
    },
    {
      key: 'gross-total-income',
      badge: 'GTI',
      title: 'Gross Total Income',
      mandatory: true,
      subtitle: 'Please verify your income sources as collected from various sources and proceed',
      rightValue: formatIndianRupee(summary.grossTotalIncome),
      confirmed: portalState.income.confirmed,
      unlocked: portalState.personalInfo.confirmed,
    },
    {
      key: 'total-deductions',
      badge: 'Tot',
      title: 'Total Deductions',
      mandatory: true,
      subtitle: 'Please verify your deduction details and proceed further',
      rightValue: formatIndianRupee(summary.displaySummaryDeductions),
      confirmed: portalState.deductions.confirmed,
      unlocked: portalState.personalInfo.confirmed && portalState.income.confirmed,
    },
    {
      key: 'tax-paid',
      badge: 'TP',
      title: 'Tax Paid',
      subtitle:
        'Please verify details of taxes paid by you in the last financial year and proceed further',
      rightValue: formatIndianRupee(summary.totalTaxesPaid),
      confirmed: portalState.taxPaid.confirmed,
      unlocked:
        portalState.personalInfo.confirmed &&
        portalState.income.confirmed &&
        portalState.deductions.confirmed,
    },
    {
      key: 'tax-liability',
      badge: 'Tax Liab',
      title: 'Verify your tax liability details',
      subtitle: 'Please verify your tax liability details and proceed further',
      rightValue: formatIndianRupee(summary.totalTaxLiability),
      confirmed: portalState.taxLiability.confirmed,
      unlocked:
        portalState.personalInfo.confirmed &&
        portalState.income.confirmed &&
        portalState.deductions.confirmed &&
        portalState.taxPaid.confirmed,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fb] text-[#111827]">
      {/* =================================================================== */}
      {/* TOP LMS TRAINING & PRACTICE BAR                                     */}
      {/* =================================================================== */}
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => router.push(labsHome)}
              className="inline-flex items-center gap-1.5 font-medium text-[#1e3a8a] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Exit to Practice Labs
            </button>
            <span className="inline-flex items-center rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-950">
              DEMO / PRACTICE PORTAL
            </span>
            <span className="hidden text-amber-900 md:inline">
              Income Tax e-Filing Training &amp; Testing Simulation — Fictional Data Only
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFillSampleData}
              className="inline-flex items-center gap-1 rounded border border-[#1e40af] bg-[#eff6ff] px-2.5 py-0.5 font-semibold text-[#1e3a8a] shadow-2xs hover:bg-blue-100"
            >
              <Sparkles className="h-3 w-3" />
              Fill Sample Demo Data ({activeForm})
            </button>
            <button
              type="button"
              onClick={handleResetPractice}
              className="inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2.5 py-0.5 font-medium text-amber-950 shadow-2xs hover:bg-amber-100/60"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Practice
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* OFFICIAL INCOME TAX e-FILING 2.0 TOP UTILITY HEADER                 */}
      {/* =================================================================== */}
      <header className="border-b border-[#e5e7eb] bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          {/* Left: e-Filing Logo */}
          <button
            type="button"
            onClick={() => navigateTo('select-form')}
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-emerald-700/30 bg-emerald-50 text-emerald-800">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[19px] font-extrabold tracking-tight text-[#111827]">
                  e-Filing
                </span>
                <span className="font-serif text-[12px] italic font-semibold text-[#dc2626]">
                  Anywhere Anytime
                </span>
                <span className="ml-1 rounded bg-blue-50 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-[#1e3a8a]">
                  Demo / Practice
                </span>
              </div>
              <div className="text-[10.5px] font-medium text-[#374151]">
                Income Tax Department, Government of India (Training Simulation)
              </div>
            </div>
          </button>

          {/* Right: Utility Controls + Taxpayer Profile */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#374151]">
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Phone className="h-3.5 w-3.5" />
              <span>Call Us</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </span>
            <span className="hidden h-4 w-px bg-[#d1d5db] sm:inline-block" />
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Globe className="h-3.5 w-3.5" />
              <span>English</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </span>
            <span className="hidden h-4 w-px bg-[#d1d5db] md:inline-block" />
            <div className="hidden items-center gap-1.5 font-semibold md:flex">
              <span>A⁻</span>
              <span className="rounded-[2px] bg-[#1e3a8a] px-1.5 py-0.5 text-[11px] text-white">
                A
              </span>
              <span>A⁺</span>
            </div>
            <span className="hidden h-4 w-px bg-[#d1d5db] md:inline-block" />

            {/* User Profile Pill */}
            <button
              type="button"
              onClick={() => navigateTo('itr-section', { section: 'personal-info' })}
              title="Click to view/edit Demo Taxpayer Profile"
              className="flex items-center gap-2 rounded px-1.5 py-0.5 text-left hover:bg-gray-100"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded bg-[#e5e7eb] text-[#6b7280]">
                <User className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1 text-[11.5px] font-bold text-[#111827]">
                  <span>{fullName || 'ARJUN NAIR'}</span>
                  <ChevronDown className="h-3 w-3" />
                </div>
                <div className="text-[10.5px] text-[#4b5563]">
                  {portalState.taxpayerStatus} (Demo)
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Royal Blue Primary Navigation Bar */}
        <nav className="relative bg-[#1f3a8a] text-white" ref={efileMenuRef}>
          <div className="mx-auto flex max-w-[1360px] items-center justify-between overflow-x-auto px-4 text-[13px]">
            <div className="flex items-stretch">
              <button
                type="button"
                onClick={() => navigateTo('select-status')}
                className="px-3.5 py-3 font-medium whitespace-nowrap hover:bg-white/10"
              >
                Dashboard
              </button>

              <button
                type="button"
                onClick={() => setEfileMenuOpen((prev) => !prev)}
                className="flex items-center gap-1 border-b-[3px] border-white px-3.5 py-3 font-semibold whitespace-nowrap hover:bg-white/10"
              >
                <span>e-File</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {[
                'Authorised Partners',
                'Services',
                'AIS',
                'Pending Actions',
                'Grievances',
                'Help',
              ].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    toast({
                      title: `${item} (Practice Info)`,
                      description:
                        'Use e-File > Income Tax Returns > File Income Tax Return for this lab.',
                    })
                  }
                  className="hidden items-center gap-1 px-3.5 py-3 font-medium whitespace-nowrap text-white/95 hover:bg-white/10 lg:flex"
                >
                  <span>{item}</span>
                  {item !== 'AIS' && item !== 'Help' && <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>

            {/* Session Time Digital Counter (matches top-right of blue bar) */}
            <div className="flex shrink-0 items-center gap-1.5 py-2 pl-4 text-xs">
              <span className="text-white/90">Session Time</span>
              <div className="flex items-center gap-0.5 font-mono text-xs font-bold">
                <span className="rounded-[2px] bg-[#132663] px-1.5 py-0.5">{minsStr[0]}</span>
                <span className="rounded-[2px] bg-[#132663] px-1.5 py-0.5">{minsStr[1]}</span>
                <span className="px-0.5">:</span>
                <span className="rounded-[2px] bg-[#132663] px-1.5 py-0.5">{secsStr[0]}</span>
                <span className="rounded-[2px] bg-[#132663] px-1.5 py-0.5">{secsStr[1]}</span>
              </div>
            </div>
          </div>

          {/* e-File Dropdown Menu */}
          {efileMenuOpen && (
            <div className="absolute left-0 z-30 w-full border-b border-[#cbd5e1] bg-white text-[#111827] shadow-lg">
              <div className="mx-auto max-w-[1360px] px-6 py-4">
                <div className="text-xs font-bold uppercase tracking-wider text-[#6b7280]">
                  Income Tax Returns
                </div>
                <div className="mt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigateTo('select-status')}
                    className="rounded border border-[#cbd5e1] bg-[#f8fafc] px-4 py-2 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                  >
                    File Income Tax Return (Select A.Y. &amp; Status)
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('select-form')}
                    className="rounded border border-[#cbd5e1] bg-[#f8fafc] px-4 py-2 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                  >
                    Select ITR Form (ITR-1 / ITR-2 / ITR-3 / ITR-4)
                  </button>
                  {portalState.selectedForm && (
                    <button
                      type="button"
                      onClick={() => navigateTo('return-summary')}
                      className="rounded border border-[#cbd5e1] bg-[#f8fafc] px-4 py-2 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                    >
                      Resume {portalState.selectedForm} Return Summary
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </nav>
      </header>

      {/* =================================================================== */}
      {/* INTERACTIVE BREADCRUMB ROW                                          */}
      {/* =================================================================== */}
      <div className="mx-auto w-full max-w-[1360px] px-4 pt-5 pb-2">
        <nav aria-label="e-Filing Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                {crumb.onClick && !isLast ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    className="font-medium text-[#1d4ed8] hover:underline"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span className={isLast ? 'text-[#374151]' : 'text-[#4b5563]'}>
                    {crumb.label}
                  </span>
                )}
                {!isLast && <ChevronRight className="h-3.5 w-3.5 text-[#9ca3af]" />}
              </span>
            );
          })}
        </nav>
      </div>

      {/* =================================================================== */}
      {/* MAIN CONTENT AREA                                                   */}
      {/* =================================================================== */}
      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-4 pb-12">
        {/* ----------------------------------------------------------------- */}
        {/* VIEW 0: SELECT ASSESSMENT YEAR & STATUS (reachable via Breadcrumb)*/}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'select-status' && (
          <div className="space-y-6">
            <div>
              <div className="text-[15px] font-semibold text-[#111827]">Income Tax Returns</div>
              <h1 className="mt-1 text-[26px] font-bold text-[#111827]">
                Select Assessment Year, Mode of Filing &amp; Status
              </h1>
            </div>

            <div className="rounded-md border border-[#e5e7eb] bg-white p-6 shadow-2xs space-y-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                    Select Assessment Year *
                  </label>
                  <select
                    value={portalState.assessmentYear}
                    onChange={(e) =>
                      setPortalState((prev) => ({ ...prev, assessmentYear: e.target.value }))
                    }
                    className="h-10 w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                  >
                    <option value="2026-27 (Current A.Y.)">2026-27 (Current A.Y.)</option>
                    <option value="2025-26">2025-26</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                    Select Mode of Filing *
                  </label>
                  <div className="flex gap-4 pt-2 text-sm">
                    {(['Online', 'Offline'] as const).map((m) => (
                      <label key={m} className="inline-flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name="filing-mode"
                          checked={portalState.filingMode === m}
                          onChange={() =>
                            setPortalState((prev) => ({ ...prev, filingMode: m }))
                          }
                          className="h-4 w-4 accent-[#1f3a8a]"
                        />
                        <span>
                          {m} {m === 'Online' ? '(Recommended)' : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-[#111827]">
                  Select Status applicable to you to proceed further *
                </div>
                <div className="flex flex-wrap gap-3">
                  {(['Individual', 'HUF', 'Others'] as const).map((st) => {
                    const active = portalState.taxpayerStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          setPortalState((prev) => ({ ...prev, taxpayerStatus: st }))
                        }
                        className={`h-10 min-w-[120px] rounded border px-5 text-sm font-semibold transition-colors ${
                          active
                            ? 'border-[#1f3a8a] bg-[#eef4ff] text-[#1f3a8a]'
                            : 'border-[#cbd5e1] bg-white text-[#374151] hover:bg-gray-50'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => navigateTo('select-form')}
                className="inline-flex h-10 items-center gap-1 rounded bg-[#213f8f] px-6 text-sm font-semibold text-white hover:bg-[#193170]"
              >
                <span>Continue</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 1: SELECT ITR FORM (Matches Images 1 & 2)                    */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'select-form' && (
          <div className="pt-2">
            <div className="text-[15px] font-bold text-[#111827]">Income Tax Returns</div>
            <h1 className="mt-1 text-[26px] font-bold text-[#111827]">
              You need to choose an ITR Form to proceed
            </h1>

            <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-12">
              {/* Left Column: Help me decide */}
              <div className="flex flex-col justify-between md:col-span-4 md:border-r md:border-[#e5e7eb] md:pr-8">
                <div>
                  <p className="text-[13.5px] text-[#111827]">
                    Help me decide which ITR Form to file
                  </p>
                  <button
                    type="button"
                    onClick={() => setHelpDecideOpen(true)}
                    className="mt-5 inline-flex h-[40px] items-center gap-1.5 rounded-[4px] bg-[#213f8f] px-6 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
                  >
                    <span>Proceed</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-10 md:mt-20">
                  <button
                    type="button"
                    onClick={() => navigateTo('select-status')}
                    className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>
                </div>
              </div>

              {/* Right Column: I know which ITR Form I need to file (Images 1 & 2) */}
              <div className="md:col-span-8 md:pl-4">
                <label
                  htmlFor="itr-form-select"
                  className="mb-2.5 block text-[13.5px] font-bold text-[#111827]"
                >
                  I know which ITR Form I need to file
                </label>

                <select
                  id="itr-form-select"
                  value={portalState.selectedForm}
                  onChange={(e) =>
                    setPortalState((prev) => ({
                      ...prev,
                      selectedForm: e.target.value as '' | ItrFormType,
                    }))
                  }
                  className="h-[42px] w-full max-w-[235px] rounded-[4px] border border-[#6b7280] bg-white px-3 text-[14px] font-medium text-[#111827] focus:border-[#213f8f] focus:outline-none"
                >
                  <option value="">Select ITR Form</option>
                  {ITR_FORM_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>

                {/* Eligibility text + Proceed With ITR - X button (matches Image 2) */}
                {portalState.selectedForm && (
                  <div className="mt-4 max-w-2xl space-y-4 text-[12.5px] leading-[1.65] text-[#1f2937]">
                    {ITR_FORM_DESCRIPTIONS[portalState.selectedForm].paragraphs.map(
                      (para, idx) => (
                        <p key={idx}>{para}</p>
                      ),
                    )}

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleProceedWithForm}
                        className="inline-flex h-[40px] items-center justify-center rounded-[4px] bg-[#213f8f] px-5 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
                      >
                        Proceed With {portalState.selectedForm}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 2: ITR ONBOARDING + 3 STEPS + NEW REGIME MODAL (Images 3,4)  */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'itr-intro' && (
          <div className="pt-2">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <h1 className="text-[30px] font-bold tracking-tight text-[#111827] sm:text-[34px]">
                  {ITR_FORM_DESCRIPTIONS[activeForm].fullTitle}
                </h1>

                <div className="mt-3 space-y-1 text-[12.5px] leading-[1.6] text-[#1f2937]">
                  {ITR_FORM_DESCRIPTIONS[activeForm].paragraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>

                {/* 3-Step Horizontal Stepper (Image 4) */}
                <div className="mt-7 grid max-w-xl grid-cols-3 gap-3">
                  {[
                    {
                      step: '1',
                      lines: ['Validate your', 'Returns breakup', '(Pre-filled)'],
                    },
                    {
                      step: '2',
                      lines: ['Confirm your Return', 'Summary'],
                    },
                    {
                      step: '3',
                      lines: ['Verify & Submit your', 'Return'],
                    },
                  ].map((item, idx) => (
                    <div key={item.step} className="relative">
                      <div className="flex items-center">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#cbd5e1] bg-white text-sm font-bold text-[#111827]">
                          {item.step}
                        </span>
                        {idx < 2 && <div className="ml-2 h-px flex-1 bg-[#cbd5e1]" />}
                      </div>
                      <div className="mt-2.5 text-[12px] leading-snug text-[#1f2937]">
                        {item.lines.map((line) => (
                          <div key={line}>{line}</div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Back & Let's Get Started Buttons */}
                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => navigateTo('select-form')}
                    className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('filing-reason')}
                    className="inline-flex h-[40px] items-center gap-1.5 rounded-[4px] bg-[#213f8f] px-6 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
                  >
                    <span>Let&apos;s Get Started</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4">
                <ItrOnboardingIllustration />
              </div>
            </div>

            {/* Bottom Documents & FAQ Strip (Image 4) */}
            <div className="mt-10 grid grid-cols-1 gap-6 rounded-md border border-[#e5e7eb] bg-white p-6 md:grid-cols-2">
              <div>
                <h2 className="text-[14px] font-bold text-[#111827]">
                  Documents list to help you file faster ({activeForm})
                </h2>
                <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs text-[#4b5563]">
                  {ITR_FORM_DESCRIPTIONS[activeForm].documentsChecklist.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="text-[14px] font-bold text-[#111827]">
                  Frequently Asked Questions (FAQ)
                </h2>
                <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs text-[#4b5563]">
                  {ITR_FORM_DESCRIPTIONS[activeForm].faqItems.map((faq) => (
                    <li key={faq}>{faq}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 3: FILING REASON QUESTIONS (Matches Images 5 & 6)            */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'filing-reason' && (
          <div className="pt-2">
            <h1 className="text-[26px] font-bold text-[#111827]">
              Please answer the following questions to proceed further
            </h1>

            <div className="mt-5 rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs">
              <div className="text-[13.5px] font-bold text-[#111827]">
                Are you filing the income tax return for any of the following reasons?
              </div>

              <div className="mt-5 space-y-4 text-[13.5px] text-[#111827]">
                {/* Option 1 */}
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="radio"
                    name="itr-filing-reason"
                    checked={portalState.filingReason === 'BASIC_EXEMPTION'}
                    onChange={() =>
                      setPortalState((prev) => ({
                        ...prev,
                        filingReason: 'BASIC_EXEMPTION',
                      }))
                    }
                    className="h-[18px] w-[18px] accent-[#1d4ed8]"
                  />
                  <span className="font-medium">
                    Taxable income is more than basic exemption limit
                  </span>
                </label>

                {/* Option 2: Seventh Proviso to section 139(1) */}
                <div>
                  <label className="flex cursor-pointer items-center gap-3">
                    <input
                      type="radio"
                      name="itr-filing-reason"
                      checked={portalState.filingReason === 'SEVENTH_PROVISO'}
                      onChange={() =>
                        setPortalState((prev) => ({
                          ...prev,
                          filingReason: 'SEVENTH_PROVISO',
                        }))
                      }
                      className="h-[18px] w-[18px] accent-[#1d4ed8]"
                    />
                    <span className="inline-flex flex-wrap items-center gap-1.5 font-medium">
                      <span>
                        Filing return of income due to fulfilling any one or more below mentioned
                        conditions as per Seventh Proviso to section 139(1):
                      </span>
                      <span
                        title="Mandatory return filing conditions even when total income is below basic exemption limit."
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#4b5563] text-xs font-serif text-[#374151]"
                      >
                        i
                      </span>
                    </span>
                  </label>

                  {/* 4 Sub-checkboxes (Images 5 & 6) */}
                  <div className="mt-3.5 space-y-3 pl-8 text-[13px] text-[#374151]">
                    {(
                      [
                        {
                          field: 'currentAccountDepositOver1Cr',
                          label:
                            'Deposited amount or aggregate of amounts exceeding ₹ 1 crore in one or more current accounts during the previous year',
                        },
                        {
                          field: 'foreignTravelOver2Lakh',
                          label:
                            'Incurred expenditure of an amount or aggregate of amount exceeding ₹ 2 lakhs for travel to a foreign country for yourself or for any other person;',
                        },
                        {
                          field: 'electricityOver1Lakh',
                          label:
                            'Incurred expenditure of amount or aggregate of amount exceeding ₹ 1 lakh on consumption of electricity during the previous year',
                        },
                        {
                          field: 'otherClauseIvConditions',
                          label:
                            'Are you required to file a return as per other conditions prescribed under clause (iv) of seventh proviso to section 139(1)',
                        },
                      ] as const
                    ).map((sub) => {
                      const isChecked = portalState.seventhProviso[sub.field];
                      return (
                        <label
                          key={sub.field}
                          className="flex cursor-pointer items-start gap-3 leading-relaxed"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setPortalState((prev) => ({
                                ...prev,
                                filingReason: 'SEVENTH_PROVISO',
                                seventhProviso: {
                                  ...prev.seventhProviso,
                                  [sub.field]: checked,
                                },
                              }));
                            }}
                            className="mt-0.5 h-[17px] w-[17px] shrink-0 rounded-[2px] accent-[#1d4ed8]"
                          />
                          <span>{sub.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Option 3: Others */}
                <label className="flex cursor-pointer items-center gap-3 pt-1">
                  <input
                    type="radio"
                    name="itr-filing-reason"
                    checked={portalState.filingReason === 'OTHERS'}
                    onChange={() =>
                      setPortalState((prev) => ({
                        ...prev,
                        filingReason: 'OTHERS',
                      }))
                    }
                    className="h-[18px] w-[18px] accent-[#1d4ed8]"
                  />
                  <span className="font-medium">Others</span>
                </label>
              </div>
            </div>

            <div className="mt-7 flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigateTo('itr-intro')}
                className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <button
                type="button"
                disabled={!hasValidFilingReason}
                onClick={handleContinueFromReason}
                className="inline-flex h-[40px] items-center gap-1.5 rounded-[4px] bg-[#213f8f] px-6 text-[13.5px] font-semibold text-white hover:bg-[#193170] disabled:cursor-not-allowed disabled:bg-[#d1d5db] disabled:text-[#6b7280]"
              >
                <span>Continue</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 4: RETURN SUMMARY HUB (Matches Images 7, 8 & 9)              */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'return-summary' && (
          <div className="pt-1">
            <h1 className="text-[26px] font-bold text-[#111827]">
              Let&apos;s validate your pre-filled return
            </h1>
            <p className="mt-2 max-w-4xl text-[13px] leading-[1.6] text-[#1f2937]">
              Income Tax return (ITR) is pre-filled based on the information available for pre-fill
              on eFiling. There may be situations where such information may not be complete. The
              facility of pre-filling is only for providing assistance to the Taxpayers for filing
              their ITRs. Please verify the pre-filled data with your records and AIS/TIS before
              finalising and submitting the ITR. You have the option to make changes to pre-filled
              data.
            </p>

            {/* Return Summary Header + Stopwatch Badge (Image 8) */}
            <div className="mt-6 flex items-end justify-between">
              <h2 className="text-[24px] font-bold text-[#111827]">Return Summary</h2>
              <div className="flex flex-col items-center">
                <div className="relative flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#1e3a8a] bg-[#eef4ff] font-mono text-[11px] font-bold text-[#1e3a8a]">
                  <span className="absolute -top-2 h-1.5 w-3 rounded bg-[#1e3a8a]" />
                  00:00
                </div>
                <span className="mt-1 text-[11px] font-bold text-[#111827]">
                  Let&apos;s Get Started
                </span>
              </div>
            </div>

            {/* 5 Return Summary Section Rows (Matches Images 8 & 9) */}
            <div className="mt-3 divide-y divide-[#e5e7eb] overflow-hidden rounded-[4px] border border-[#e5e7eb] bg-white shadow-2xs">
              {summaryCards.map((card) => {
                const isInteractive = card.unlocked;
                return (
                  <button
                    key={card.key}
                    type="button"
                    disabled={!isInteractive}
                    onClick={() => navigateTo('itr-section', { section: card.key })}
                    className={`flex w-full items-center justify-between gap-4 px-5 py-5 text-left transition-colors ${
                      isInteractive
                        ? 'bg-white hover:bg-[#f8faff]'
                        : 'cursor-not-allowed bg-[#fafafa] opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-5">
                      {/* Left Royal-Blue Tile (matches Screenshot 6) */}
                      <div
                        className={`flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[4px] px-1 text-center text-[12px] font-semibold text-white ${
                          isInteractive || card.confirmed ? 'bg-[#0b5ec4]' : 'bg-[#7ba6da]'
                        }`}
                      >
                        {card.badge}
                      </div>

                      {/* Title, (Mandatory) & Inline Green Confirmed Badge (Screenshot 6) */}
                      <div>
                        <div
                          className={`flex flex-wrap items-center gap-1.5 text-[14.5px] font-bold ${
                            isInteractive || card.confirmed ? 'text-[#111827]' : 'text-[#6b7280]'
                          }`}
                        >
                          <span>{card.title}</span>
                          {card.mandatory && (
                            <span className="font-normal text-[#6b7280]">(Mandatory)</span>
                          )}
                          {card.confirmed && (
                            <span className="ml-0.5 inline-flex items-center gap-1 text-[12.5px] font-bold text-[#111827]">
                              <span className="inline-flex h-[17px] w-[17px] items-center justify-center rounded-full bg-[#15803d] text-white">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </span>
                              <span>Confirmed</span>
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[12.5px] text-[#6b7280]">{card.subtitle}</div>
                      </div>
                    </div>

                    {/* Right Value + Modify if required / Provide your confirmation (Screenshot 6) */}
                    <div className="flex shrink-0 items-center gap-2.5 text-right">
                      <div>
                        <div
                          className={`text-[14.5px] font-bold ${
                            isInteractive || card.confirmed ? 'text-[#111827]' : 'text-[#6b7280]'
                          }`}
                        >
                          {card.rightValue}
                        </div>
                        <div
                          className={`mt-0.5 text-[12px] ${
                            isInteractive || card.confirmed
                              ? 'font-medium text-[#111827]'
                              : 'text-[#6b7280]'
                          }`}
                        >
                          {card.confirmed ? 'Modify if required' : 'Provide your confirmation'}
                        </div>
                      </div>
                      <ChevronRight
                        className={`h-4 w-4 ${
                          isInteractive || card.confirmed ? 'text-[#374151]' : 'text-[#9ca3af]'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live Refund / Net Tax Payable Banner once all 5 sections are confirmed */}
            {allFiveSectionsConfirmed && (
              <div
                className={`mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[4px] border p-5 ${
                  summary.refundDue > 0
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide">
                    {activeForm} Computation Summary ({portalState.personalInfo.optOutNewRegime ? 'Old Regime' : 'New Regime'})
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold">
                    {summary.refundDue > 0
                      ? `You are eligible for a Refund of ${formatIndianRupee(summary.refundDue)}`
                      : summary.netTaxPayable > 0
                        ? `Net Self-Assessment Tax Payable: ${formatIndianRupee(summary.netTaxPayable)}`
                        : 'Nil Tax Payable / Nil Refund (₹0)'}
                  </div>
                </div>
                <span className="rounded bg-white/80 px-3 py-1 text-xs font-semibold">
                  All 5 Sections Confirmed — Ready to Preview &amp; Validate
                </span>
              </div>
            )}

            {/* Bottom Navigation: Back | Proceed To Preview & Validation */}
            <div className="mt-7 flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigateTo('filing-reason')}
                className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <button
                type="button"
                disabled={!allFiveSectionsConfirmed}
                onClick={() => navigateTo('preview-return')}
                className="inline-flex h-[40px] items-center gap-1.5 rounded-[4px] bg-[#213f8f] px-6 text-[13.5px] font-semibold text-white hover:bg-[#193170] disabled:cursor-not-allowed disabled:bg-[#c5c9d0] disabled:text-[#6b7280]"
              >
                <span>Proceed</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 5: INDIVIDUAL SECTION EDITOR                                 */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'itr-section' && (
          <Itr1SectionEditor
            section={currentSection}
            state={portalState}
            onChange={setPortalState}
            onBackToSummary={() => navigateTo('return-summary')}
            onEditFilingReason={() => navigateTo('filing-reason')}
            onConfirmSection={handleConfirmSection}
          />
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 6: PREVIEW AND SUBMIT YOUR RETURN                            */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'preview-return' && (
          <ItrPreviewReturnView
            state={portalState}
            onChange={setPortalState}
            onBackToSummary={() => navigateTo('return-summary')}
            onProceedToValidation={() => navigateTo('validation-screen')}
          />
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 7: VALIDATION SCREEN                                         */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'validation-screen' && (
          <ItrValidationScreenView
            state={portalState}
            onBackToPreview={() => navigateTo('preview-return')}
            onJumpToSection={(sec) => navigateTo('itr-section', { section: sec })}
            onProceedToVerify={() => navigateTo('verify-return')}
          />
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 8: COMPLETE YOUR VERIFICATION                                */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'verify-return' && (
          <ItrVerifyReturnView
            state={portalState}
            onChange={setPortalState}
            evcOtp={evcOtp}
            setEvcOtp={setEvcOtp}
            evcError={evcError}
            setEvcError={setEvcError}
            submittingReturn={submittingReturn}
            onBackToValidation={() => navigateTo('validation-screen')}
            onSubmitReturn={handleFinalSubmitReturn}
          />
        )}

        {/* ----------------------------------------------------------------- */}
        {/* VIEW 9: ITR-V / ACKNOWLEDGEMENT RECEIPT                           */}
        {/* ----------------------------------------------------------------- */}
        {currentView === 'itr-submitted' && (
          <ItrSubmittedAcknowledgementView
            state={portalState}
            onResetPractice={handleResetPractice}
            onSwitchForm={() => navigateTo('select-form')}
          />
        )}
      </main>

      {/* =================================================================== */}
      {/* OFFICIAL-STYLE PORTAL FOOTER (Matches Image 1)                      */}
      {/* =================================================================== */}
      <footer className="mt-auto border-t border-[#e5e7eb] bg-[#eff2f6] px-4 py-4 text-[11.5px] text-[#374151]">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Landmark className="h-6 w-6 text-[#1f2937]" />
            <div className="leading-tight">
              <div className="font-bold text-[#111827]">india.gov.in</div>
              <div className="text-[10px] text-[#6b7280]">
                national portal of india (UI Training Simulation)
              </div>
            </div>
          </div>

          <div className="text-right leading-relaxed">
            <div>
              Feedback | Website Policies | Accessibility Statement | Site Map | Browser Support
            </div>
            <div className="text-[11px] text-[#4b5563]">
              TaxBros LMS Demo &amp; Practice Environment — For Student Training Only (Not
              affiliated with incometax.gov.in)
            </div>
          </div>
        </div>
      </footer>

      {/* =================================================================== */}
      {/* MODAL 1: NEW TAX REGIME DEFAULT POPUP (Matches Image 3)             */}
      {/* =================================================================== */}
      {regimeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
        >
          <div className="relative w-full max-w-[540px] rounded-[4px] bg-white px-7 py-7 text-center shadow-xl">
            <button
              type="button"
              onClick={() => setRegimeModalOpen(false)}
              className="absolute top-4 right-4 text-[#4b5563] hover:text-[#111827]"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <AdvisoryDocumentIllustration />

            <div className="mt-4 space-y-3.5 text-[12.5px] font-bold leading-[1.6] text-[#991b1b]">
              <p>
                Please note New Tax Regime is the default regime. Kindly compare the tax liability
                as per new and old tax regime, before filing your return of income.
              </p>
              <p>
                List of significant exemptions and deductions NOT available under New Tax Regime:
                HRA, LTA, deductions u/s 80C, 80D, 80U, 80E, 80G, 80TTA, 80TTB and other chapter
                VIA deductions.
              </p>
            </div>

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setRegimeModalOpen(false)}
                className="h-[38px] min-w-[78px] rounded-[4px] bg-[#213f8f] px-6 text-xs font-semibold uppercase text-white hover:bg-[#193170]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: PRE-FILLED DATA ADVISORY POPUP (Matches Image 7)           */}
      {/* =================================================================== */}
      {prefillModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
        >
          <div className="relative w-full max-w-[540px] rounded-[4px] bg-white px-7 py-7 text-center shadow-xl">
            <button
              type="button"
              onClick={() => setPrefillModalOpen(false)}
              className="absolute top-4 right-4 text-[#4b5563] hover:text-[#111827]"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <AdvisoryDocumentIllustration />

            <p className="mt-4 text-[12.5px] font-bold leading-[1.65] text-[#991b1b]">
              Income Tax return (ITR) is pre-filled based on the information available for pre-fill
              on eFiling. There may be situations where such information may not be complete. The
              facility of pre-filling is only for providing assistance to the Taxpayers for filing
              their ITRs. Please verify the pre-filled data with your records and AIS/TIS before
              finalising and submitting the ITR. You have the option to make changes to pre-filled
              data.
            </p>

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setPrefillModalOpen(false)}
                className="h-[38px] min-w-[78px] rounded-[4px] bg-[#213f8f] px-6 text-xs font-semibold uppercase text-white hover:bg-[#193170]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: HELP ME DECIDE WHICH ITR FORM TO FILE                      */}
      {/* =================================================================== */}
      {helpDecideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
        >
          <div className="relative w-full max-w-[580px] rounded-md bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setHelpDecideOpen(false)}
              className="absolute top-4 right-4 text-[#4b5563] hover:text-[#111827]"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-lg font-bold text-[#111827]">
              <Info className="h-5 w-5 text-[#213f8f]" />
              <span>Which ITR Form Should I File? (Quick Student Guide)</span>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#374151]">
              <div className="rounded border border-[#cbd5e1] p-3">
                <strong className="text-[#1e3a8a]">ITR - 1 (Sahaj):</strong> Resident Individuals
                with Total Income up to ₹50 Lakh from Salary/Pension, One/Two House Properties,
                Other Sources (Interest), and LTCG u/s 112A up to ₹1.25 Lakh.
              </div>
              <div className="rounded border border-[#cbd5e1] p-3">
                <strong className="text-[#1e3a8a]">ITR - 2:</strong> Individuals &amp; HUFs without
                Business/Profession income, having Capital Gains, Foreign Assets/Income, or Total
                Income &gt; ₹50 Lakh.
              </div>
              <div className="rounded border border-[#cbd5e1] p-3">
                <strong className="text-[#1e3a8a]">ITR - 3:</strong> Individuals &amp; HUFs having
                income from Business or Profession (regular books / audit / F&amp;O).
              </div>
              <div className="rounded border border-[#cbd5e1] p-3">
                <strong className="text-[#1e3a8a]">ITR - 4 (Sugam):</strong> Resident Individuals,
                HUFs &amp; Firms (other than LLP) with Total Income up to ₹50 Lakh opting for
                Presumptive Taxation u/s 44AD, 44ADA, or 44AE.
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {ITR_FORM_OPTIONS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setPortalState((prev) => ({ ...prev, selectedForm: f }));
                    setHelpDecideOpen(false);
                  }}
                  className="h-9 rounded bg-[#213f8f] px-4 text-xs font-semibold text-white hover:bg-[#193170]"
                >
                  Select {f}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
