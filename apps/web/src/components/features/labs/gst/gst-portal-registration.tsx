'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Globe,
  Landmark,
  LogOut,
  Mail,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  GST_TAXPAYER_TYPES,
  INDIA_STATES_AND_DISTRICTS,
  getDistrictsForState,
  getGstCodeForState,
} from '@/lib/india-states-districts';
import { labsApi } from '@/lib/api';
import { FICTIONAL_PAN_PREFIXES } from '@/lib/lab-validation';
import { useToast } from '@/hooks/use-toast';
import {
  DEFAULT_BUSINESS_DETAILS,
  GstPartBApplication,
  PART_B_TABS,
  type BusinessDetailsFormState,
  type PartBTabKey,
} from './gst-part-b-application';
import {
  DEFAULT_PROMOTER_PARTNERS_STATE,
  type PromoterPartnersState,
} from './gst-promoter-partners-tab';
import {
  DEFAULT_AUTHORIZED_SIGNATORY_STATE,
  type AuthorizedSignatoryState,
} from './gst-authorized-signatory-tab';
import {
  DEFAULT_AUTHORIZED_REPRESENTATIVE_STATE,
  type AuthorizedRepresentativeState,
} from './gst-authorized-representative-tab';
import {
  DEFAULT_PRINCIPAL_PLACE_STATE,
  type PrincipalPlaceState,
} from './gst-principal-place-tab';
import {
  DEFAULT_ADDITIONAL_PLACES_STATE,
  type AdditionalPlacesState,
} from './gst-additional-places-tab';
import {
  DEFAULT_GOODS_SERVICES_STATE,
  type GoodsAndServicesState,
} from './gst-goods-services-tab';
import {
  DEFAULT_STATE_SPECIFIC_STATE,
  type StateSpecificInfoState,
} from './gst-state-specific-tab';
import {
  DEFAULT_AADHAAR_AUTH_STATE,
  type AadhaarAuthState,
} from './gst-aadhaar-auth-tab';
import {
  DEFAULT_VERIFICATION_STATE,
  type VerificationFormState,
} from './gst-verification-tab';
import { useLabsHome } from '@/lib/labs-home';
import { InlineWave } from '@/components/ui/wave-loader';
import {
  DEFAULT_GST_FULL_PORTAL_STATE,
  type GstFullPortalState,
  type GstTaxHeads,
} from './gst-portal-types';
import {
  GstLedgersView,
  GstTaxpayerDashboardView,
  GstTaxpayerLoginView,
  GstTaxpayerWelcomeView,
} from './gst-dashboard-ledgers';
import {
  GstGstr1EditorView,
  GstGstr2bViewerView,
  GstGstr3bEditorView,
  GstReturnsDashboardView,
} from './gst-returns-module';
import {
  GstCreateChallanView,
  GstSearchTaxpayerView,
  GstTrackApplicationView,
} from './gst-payments-tools';
import {
  GstEinvoiceView,
  GstEwayBillView,
  GstRegServicesView,
} from './gst-extended-modules';

type RegistrationMode = 'NEW_REGISTRATION' | 'TRN';

export type PortalView =
  | 'portal-home'
  | 'gst-login'
  | 'taxpayer-welcome'
  | 'taxpayer-dashboard'
  | 'returns-dashboard'
  | 'gstr-1'
  | 'gstr-2b'
  | 'gstr-3b'
  | 'create-challan'
  | 'ledgers'
  | 'eway-bill'
  | 'e-invoice'
  | 'reg-services'
  | 'track-status'
  | 'search-taxpayer'
  | 'new-registration'
  | 'verify-otp'
  | 'trn-generated'
  | 'trn-login'
  | 'trn-otp'
  | 'saved-applications'
  | 'part-b'
  | 'acknowledgement';

const VALID_PORTAL_VIEWS: PortalView[] = [
  'portal-home',
  'gst-login',
  'taxpayer-welcome',
  'taxpayer-dashboard',
  'returns-dashboard',
  'gstr-1',
  'gstr-2b',
  'gstr-3b',
  'create-challan',
  'ledgers',
  'eway-bill',
  'e-invoice',
  'reg-services',
  'track-status',
  'search-taxpayer',
  'new-registration',
  'verify-otp',
  'trn-generated',
  'trn-login',
  'trn-otp',
  'saved-applications',
  'part-b',
  'acknowledgement',
];

interface NewRegFormState {
  taxpayerType: string;
  stateUt: string;
  district: string;
  legalName: string;
  pan: string;
  deductorIdType: 'PAN' | 'TAN';
  tan: string;
  nonResidentIdType: 'PAN' | 'PASSPORT' | 'TIN';
  passportNumber: string;
  foreignTin: string;
  email: string;
  mobile: string;
}

type IdentityFieldMode = 'PAN_ONLY' | 'PAN_OR_TAN' | 'NON_RESIDENT' | 'OIDAR_TIN' | 'NONE';

interface TaxpayerCategoryConfig {
  showStateDistrict: boolean;
  legalNameLabel: string;
  legalNameHint?: string;
  legalNamePlaceholder: string;
  idMode: IdentityFieldMode;
}

function getTaxpayerCategoryConfig(taxpayerType: string): TaxpayerCategoryConfig {
  switch (taxpayerType) {
    case 'Tax Deductor':
      return {
        showStateDistrict: true,
        legalNameLabel: 'Legal Name of the Tax Deductor',
        legalNameHint: '(As mentioned in PAN/ TAN)',
        legalNamePlaceholder: 'Enter Legal Name of Tax Deductor',
        idMode: 'PAN_OR_TAN',
      };
    case 'Tax Collector (e-Commerce)':
      return {
        showStateDistrict: true,
        legalNameLabel: 'Legal Name of the e-Commerce Operator',
        legalNameHint: '(As mentioned in PAN)',
        legalNamePlaceholder: 'Enter Legal Name of e-Commerce Operator',
        idMode: 'PAN_ONLY',
      };
    case 'GST Practitioner':
      return {
        showStateDistrict: true,
        legalNameLabel: 'Applicant Name',
        legalNameHint: '(As mentioned in PAN)',
        legalNamePlaceholder: 'Enter Applicant Name',
        idMode: 'PAN_ONLY',
      };
    case 'Non Resident Taxable Person':
      return {
        showStateDistrict: true,
        legalNameLabel: 'Legal Name of the Non-Resident',
        legalNamePlaceholder: 'Enter Legal Name of Non-Resident',
        idMode: 'NON_RESIDENT',
      };
    case 'United Nation Body':
      return {
        showStateDistrict: true,
        legalNameLabel: 'Name of the Entity',
        legalNamePlaceholder: 'Enter Name of the Entity',
        idMode: 'NONE',
      };
    case 'Consulate or Embassy of Foreign Country':
      return {
        showStateDistrict: true,
        legalNameLabel: 'Name of the Consulate / Embassy',
        legalNamePlaceholder: 'Enter Name of Consulate / Embassy',
        idMode: 'NONE',
      };
    case 'Other Notified Person':
      return {
        showStateDistrict: true,
        legalNameLabel: 'Name of the Notified Person',
        legalNamePlaceholder: 'Enter Name of Notified Person',
        idMode: 'NONE',
      };
    case 'Non-Resident Online Services Provider':
      return {
        showStateDistrict: false,
        legalNameLabel: 'Legal Name of the Non-Resident Online Services Provider',
        legalNamePlaceholder: 'Enter Legal Name of Online Services Provider',
        idMode: 'OIDAR_TIN',
      };
    case 'Taxpayer':
    default:
      return {
        showStateDistrict: true,
        legalNameLabel: 'Legal Name of the Business',
        legalNameHint: '(As mentioned in PAN)',
        legalNamePlaceholder: 'Enter Legal Name of Business',
        idMode: 'PAN_ONLY',
      };
  }
}

interface GeneratedTrnRecord {
  trn: string;
  createdAt: string;
  expiryDate: string;
  form: NewRegFormState;
  submittedArn?: string;
  submittedAt?: string;
  submittedMethod?: 'EVC' | 'DSC';
}

interface PersistedSessionState {
  newReg: NewRegFormState;
  trnInput: string;
  savedTrns: GeneratedTrnRecord[];
  activeTrnRecord: GeneratedTrnRecord | null;
  businessDetails?: BusinessDetailsFormState;
  promoterPartners?: PromoterPartnersState;
  authorizedSignatory?: AuthorizedSignatoryState;
  authorizedRepresentative?: AuthorizedRepresentativeState;
  principalPlace?: PrincipalPlaceState;
  additionalPlaces?: AdditionalPlacesState;
  goodsServices?: GoodsAndServicesState;
  stateSpecific?: StateSpecificInfoState;
  aadhaarAuth?: AadhaarAuthState;
  verification?: VerificationFormState;
  fullPortal?: GstFullPortalState;
}

const SESSION_STORAGE_KEY = 'taxbros_gst_lab_portal_v1';
const PAN_EXAMPLE_CHARS = ['A', 'B', 'C', 'D', 'E', '1', '2', '3', '4', 'X'];
const TAN_EXAMPLE_CHARS = ['A', 'B', 'C', 'D', '1', '2', '3', '4', '5', 'X'];
const DEMO_MOBILE_OTP = '123456';
const DEMO_EMAIL_OTP = '654321';
const DEMO_TRN_OTP = '123456';

const DEFAULT_NEW_REG: NewRegFormState = {
  taxpayerType: 'Taxpayer',
  stateUt: '',
  district: '',
  legalName: '',
  pan: '',
  deductorIdType: 'PAN',
  tan: '',
  nonResidentIdType: 'PAN',
  passportNumber: '',
  foreignTin: '',
  email: '',
  mobile: '',
};

function generateSixDigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateSimulatedTrn(stateUt: string): string {
  const gstCode = getGstCodeForState(stateUt);
  const randomDigits = String(Math.floor(1000000000 + Math.random() * 9000000000));
  return `${gstCode}${randomDigits}TRN`;
}

function formatDdMmYyyy(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function toSafeBackendPan(pan: string): string {
  const clean = pan.trim().toUpperCase();
  if (FICTIONAL_PAN_PREFIXES.some((p) => clean.startsWith(p))) {
    return clean;
  }
  const suffix = clean.slice(5).padEnd(5, '0').slice(0, 5);
  return `TRAIN${suffix}`;
}

function parsePortalView(raw: string | null): PortalView {
  if (raw && (VALID_PORTAL_VIEWS as string[]).includes(raw)) {
    return raw as PortalView;
  }
  return 'portal-home';
}

function parsePartBTab(raw: string | null): PartBTabKey {
  if (raw && PART_B_TABS.some((t) => t.key === raw)) {
    return raw as PartBTabKey;
  }
  return 'business-details';
}

function MandatoryDot() {
  return (
    <span
      aria-hidden="true"
      className="ml-1 inline-block h-[7px] w-[7px] -translate-y-[3px] rounded-full bg-[#e50000]"
    />
  );
}

function InfoBadgeIcon() {
  return (
    <span
      aria-hidden="true"
      className="mt-[1px] inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full bg-[#666666] font-serif text-[10px] font-bold leading-none text-white"
    >
      i
    </span>
  );
}

function GstRadio({
  checked,
  label,
  onSelect,
  name,
}: {
  checked: boolean;
  label: string;
  onSelect: () => void;
  name: string;
}) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2 text-[14px] text-[#333333]">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <span
        className={`inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border transition-colors ${
          checked
            ? 'border-[#cccccc] bg-white shadow-inner'
            : 'border-[#d0d0d0] bg-[#eeeeee]'
        }`}
      >
        {checked && <span className="h-[10px] w-[10px] rounded-full bg-[#3fa63f]" />}
      </span>
      <span>{label}</span>
    </label>
  );
}

function SimulatedCaptchaGraphic({
  code,
  onRefresh,
  onSpeak,
}: {
  code: string;
  onRefresh: () => void;
  onSpeak: () => void;
}) {
  return (
    <div className="mt-2 inline-flex items-stretch">
      <div className="h-[52px] w-[186px] overflow-hidden border border-black bg-[#b5b5b5] select-none">
        <svg
          viewBox="0 0 186 52"
          className="h-full w-full"
          role="img"
          aria-label="Simulated verification characters for training"
        >
          <defs>
            <pattern id="gstGrid" width="5" height="5" patternUnits="userSpaceOnUse">
              <rect width="5" height="5" fill="#dcdcdc" />
              <path d="M 5 0 L 0 0 0 5" fill="none" stroke="#2b2b2b" strokeWidth="0.9" />
            </pattern>
          </defs>
          <rect width="186" height="52" fill="url(#gstGrid)" />
          <path
            d="M0 14 Q 65 8, 120 18 T 186 12 M0 38 Q 65 45, 120 34 T 186 40"
            fill="none"
            stroke="#3a3a3a"
            strokeWidth="0.8"
            opacity="0.55"
          />
          <text
            x="16"
            y="36"
            fontFamily="Arial, Helvetica, sans-serif"
            fontSize="28"
            fontWeight="700"
            letterSpacing="3"
            fill="#0a0a0a"
          >
            {code}
          </text>
          <path
            d="M 2 33 C 42 35, 76 46, 118 41 C 148 37, 165 40, 184 42"
            fill="none"
            stroke="#e60000"
            strokeWidth="2.4"
          />
        </svg>
      </div>

      <div className="ml-[2px] flex flex-col justify-between">
        <button
          type="button"
          onClick={onSpeak}
          title="Play audio of characters"
          aria-label="Play audio of characters"
          className="flex h-[25px] w-[34px] items-center justify-center rounded-[2px] border border-[#999999] bg-[#f4f4f4] text-[#222222] hover:bg-[#e4e4e4]"
        >
          <Volume2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRefresh}
          title="Refresh characters"
          aria-label="Refresh characters"
          className="flex h-[25px] w-[34px] items-center justify-center rounded-[2px] border border-[#999999] bg-[#f4f4f4] text-[#222222] hover:bg-[#e4e4e4]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function GstPortalRegistration() {
  const router = useRouter();
  const labsHome = useLabsHome();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  // Active portal screen driven by URL `?view=...` so Browser Back/Forward & Breadcrumbs work natively
  const currentView = parsePortalView(searchParams.get('view'));
  const activePartBTab = parsePartBTab(searchParams.get('tab'));

  const mode: RegistrationMode =
    currentView === 'trn-login' || currentView === 'trn-otp' ? 'TRN' : 'NEW_REGISTRATION';
  const isStep1 = currentView === 'new-registration' || currentView === 'trn-login';
  const isStep2 = currentView === 'verify-otp' || currentView === 'trn-otp';
  const isWideLayout =
    currentView === 'portal-home' ||
    currentView === 'gst-login' ||
    currentView === 'taxpayer-welcome' ||
    currentView === 'taxpayer-dashboard' ||
    currentView === 'returns-dashboard' ||
    currentView === 'gstr-1' ||
    currentView === 'gstr-2b' ||
    currentView === 'gstr-3b' ||
    currentView === 'create-challan' ||
    currentView === 'ledgers' ||
    currentView === 'eway-bill' ||
    currentView === 'e-invoice' ||
    currentView === 'reg-services' ||
    currentView === 'track-status' ||
    currentView === 'search-taxpayer' ||
    currentView === 'trn-generated' ||
    currentView === 'saved-applications' ||
    currentView === 'part-b' ||
    currentView === 'acknowledgement';
  const isTaxpayerModuleView =
    currentView === 'taxpayer-welcome' ||
    currentView === 'taxpayer-dashboard' ||
    currentView === 'returns-dashboard' ||
    currentView === 'gstr-1' ||
    currentView === 'gstr-2b' ||
    currentView === 'gstr-3b' ||
    currentView === 'create-challan' ||
    currentView === 'ledgers';
  const isLoggedInTrnSession =
    currentView === 'saved-applications' ||
    currentView === 'part-b' ||
    currentView === 'acknowledgement';

  // Form & TRN state (persisted in sessionStorage across URL history navigation)
  const [newReg, setNewReg] = useState<NewRegFormState>(DEFAULT_NEW_REG);
  const [trnInput, setTrnInput] = useState('');
  const [captchaCode, setCaptchaCode] = useState('313453');
  const [captchaInput, setCaptchaInput] = useState('');
  const [mobileOtp, setMobileOtp] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [trnOtp, setTrnOtp] = useState('');

  const [savedTrns, setSavedTrns] = useState<GeneratedTrnRecord[]>([]);
  const [activeTrnRecord, setActiveTrnRecord] = useState<GeneratedTrnRecord | null>(null);
  const [businessDetails, setBusinessDetails] = useState<BusinessDetailsFormState>(
    DEFAULT_BUSINESS_DETAILS,
  );
  const [promoterPartners, setPromoterPartners] = useState<PromoterPartnersState>(
    DEFAULT_PROMOTER_PARTNERS_STATE,
  );
  const [authorizedSignatory, setAuthorizedSignatory] = useState<AuthorizedSignatoryState>(
    DEFAULT_AUTHORIZED_SIGNATORY_STATE,
  );
  const [authorizedRepresentative, setAuthorizedRepresentative] =
    useState<AuthorizedRepresentativeState>(DEFAULT_AUTHORIZED_REPRESENTATIVE_STATE);
  const [principalPlace, setPrincipalPlace] = useState<PrincipalPlaceState>(
    DEFAULT_PRINCIPAL_PLACE_STATE,
  );
  const [additionalPlaces, setAdditionalPlaces] = useState<AdditionalPlacesState>(
    DEFAULT_ADDITIONAL_PLACES_STATE,
  );
  const [goodsServices, setGoodsServices] = useState<GoodsAndServicesState>(
    DEFAULT_GOODS_SERVICES_STATE,
  );
  const [stateSpecific, setStateSpecific] = useState<StateSpecificInfoState>(
    DEFAULT_STATE_SPECIFIC_STATE,
  );
  const [aadhaarAuth, setAadhaarAuth] = useState<AadhaarAuthState>(
    DEFAULT_AADHAAR_AUTH_STATE,
  );
  const [verification, setVerification] = useState<VerificationFormState>(
    DEFAULT_VERIFICATION_STATE,
  );
  const [fullPortal, setFullPortal] = useState<GstFullPortalState>(
    DEFAULT_GST_FULL_PORTAL_STATE,
  );
  const [challanPrefill, setChallanPrefill] = useState<GstTaxHeads | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittingAttempt, setSubmittingAttempt] = useState(false);
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);
  const servicesMenuRef = useRef<HTMLDivElement | null>(null);

  // Hydrate persisted portal state on mount asynchronously via microtask
  useEffect(() => {
    let parsed: Partial<PersistedSessionState> | null = null;
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        parsed = JSON.parse(raw) as Partial<PersistedSessionState>;
      }
    } catch {
      // Ignore invalid session storage
    }

    queueMicrotask(() => {
      setCaptchaCode(generateSixDigitCode());
      if (parsed) {
        if (parsed.newReg) setNewReg({ ...DEFAULT_NEW_REG, ...parsed.newReg });
        if (typeof parsed.trnInput === 'string') setTrnInput(parsed.trnInput);
        if (Array.isArray(parsed.savedTrns)) setSavedTrns(parsed.savedTrns);
        if (parsed.activeTrnRecord) setActiveTrnRecord(parsed.activeTrnRecord);
        if (parsed.businessDetails) {
          setBusinessDetails({ ...DEFAULT_BUSINESS_DETAILS, ...parsed.businessDetails });
        }
        if (parsed.promoterPartners) {
          setPromoterPartners({
            ...DEFAULT_PROMOTER_PARTNERS_STATE,
            ...parsed.promoterPartners,
          });
        }
        if (parsed.authorizedSignatory) {
          setAuthorizedSignatory({
            ...DEFAULT_AUTHORIZED_SIGNATORY_STATE,
            ...parsed.authorizedSignatory,
          });
        }
        if (parsed.authorizedRepresentative) {
          setAuthorizedRepresentative({
            ...DEFAULT_AUTHORIZED_REPRESENTATIVE_STATE,
            ...parsed.authorizedRepresentative,
          });
        }
        if (parsed.principalPlace) {
          setPrincipalPlace({
            ...DEFAULT_PRINCIPAL_PLACE_STATE,
            ...parsed.principalPlace,
          });
        }
        if (parsed.additionalPlaces) {
          setAdditionalPlaces({
            ...DEFAULT_ADDITIONAL_PLACES_STATE,
            ...parsed.additionalPlaces,
          });
        }
        if (parsed.goodsServices) {
          setGoodsServices({
            ...DEFAULT_GOODS_SERVICES_STATE,
            ...parsed.goodsServices,
          });
        }
        if (parsed.stateSpecific) {
          setStateSpecific({
            ...DEFAULT_STATE_SPECIFIC_STATE,
            ...parsed.stateSpecific,
          });
        }
        if (parsed.aadhaarAuth) {
          setAadhaarAuth({
            ...DEFAULT_AADHAAR_AUTH_STATE,
            ...parsed.aadhaarAuth,
          });
        }
        if (parsed.verification) {
          setVerification({
            ...DEFAULT_VERIFICATION_STATE,
            ...parsed.verification,
          });
        }
        if (parsed.fullPortal) {
          setFullPortal({
            ...DEFAULT_GST_FULL_PORTAL_STATE,
            ...parsed.fullPortal,
            ewayBills: Array.isArray(parsed.fullPortal.ewayBills)
              ? parsed.fullPortal.ewayBills
              : [],
            einvoices: Array.isArray(parsed.fullPortal.einvoices)
              ? parsed.fullPortal.einvoices
              : [],
            serviceApplications: Array.isArray(parsed.fullPortal.serviceApplications)
              ? parsed.fullPortal.serviceApplications
              : [],
            activeReturnPeriod: {
              ...DEFAULT_GST_FULL_PORTAL_STATE.activeReturnPeriod,
              ...parsed.fullPortal.activeReturnPeriod,
            },
          });
        }
      }
      setHydrated(true);
    });
  }, []);

  // Persist changes to sessionStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedSessionState = {
        newReg,
        trnInput,
        savedTrns,
        activeTrnRecord,
        businessDetails,
        promoterPartners,
        authorizedSignatory,
        authorizedRepresentative,
        principalPlace,
        additionalPlaces,
        goodsServices,
        stateSpecific,
        aadhaarAuth,
        verification,
        fullPortal,
      };
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    hydrated,
    newReg,
    trnInput,
    savedTrns,
    activeTrnRecord,
    businessDetails,
    promoterPartners,
    authorizedSignatory,
    authorizedRepresentative,
    principalPlace,
    additionalPlaces,
    goodsServices,
    stateSpecific,
    aadhaarAuth,
    verification,
    fullPortal,
  ]);

  // Close Services dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (servicesMenuRef.current && !servicesMenuRef.current.contains(event.target as Node)) {
        setServicesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Clear validation errors & close dropdown whenever URL view changes (including Browser Back/Forward)
  useEffect(() => {
    queueMicrotask(() => {
      setErrors({});
      setServicesMenuOpen(false);
    });
  }, [currentView]);

  const navigateToView = useCallback(
    (nextView: PortalView, partBTab?: PartBTabKey) => {
      setErrors({});
      setServicesMenuOpen(false);
      if (nextView === 'part-b') {
        const tab = partBTab ?? 'business-details';
        if (currentView === 'part-b' && activePartBTab === tab) return;
        router.push(`${pathname}?view=part-b&tab=${tab}`, { scroll: false });
        return;
      }
      if (nextView === currentView) return;
      const targetUrl =
        nextView === 'portal-home' ? pathname : `${pathname}?view=${nextView}`;
      router.push(targetUrl, { scroll: false });
    },
    [activePartBTab, currentView, pathname, router],
  );

  const categoryConfig = useMemo(
    () => getTaxpayerCategoryConfig(newReg.taxpayerType),
    [newReg.taxpayerType],
  );

  const districts = useMemo(
    () => (newReg.stateUt ? getDistrictsForState(newReg.stateUt) : []),
    [newReg.stateUt],
  );

  const refreshCaptcha = useCallback(() => {
    setCaptchaCode(generateSixDigitCode());
    setCaptchaInput('');
  }, []);

  const speakCaptcha = useCallback(() => {
    const spaced = captchaCode.split('').join(' ');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spaced);
      utterance.rate = 0.8;
      window.speechSynthesis.speak(utterance);
    } else {
      toast({
        title: 'Audio Characters (Simulation)',
        description: `Characters: ${spaced}`,
      });
    }
  }, [captchaCode, toast]);

  const clearFieldError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleModeChange = (nextMode: RegistrationMode) => {
    setMobileOtp('');
    setEmailOtp('');
    setTrnOtp('');
    if (nextMode === 'TRN') {
      refreshCaptcha();
      navigateToView('trn-login');
    } else {
      navigateToView('new-registration');
    }
  };

  const handleStateChange = (stateName: string) => {
    setNewReg((prev) => ({
      ...prev,
      stateUt: stateName,
      district: '',
    }));
    clearFieldError('stateUt');
    clearFieldError('district');
  };

  const validateNewRegistrationStep1 = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const cfg = getTaxpayerCategoryConfig(newReg.taxpayerType);

    if (!newReg.taxpayerType) {
      nextErrors.taxpayerType = 'Please select Taxpayer Type.';
    }
    if (cfg.showStateDistrict) {
      if (!newReg.stateUt) {
        nextErrors.stateUt = 'Please select State / UT.';
      }
      if (newReg.stateUt && districts.length > 0 && !newReg.district) {
        nextErrors.district = 'Please select District.';
      }
    }
    if (!newReg.legalName.trim()) {
      nextErrors.legalName = `Please enter ${cfg.legalNameLabel}.`;
    }

    const validatePanValue = (rawPan: string) => {
      const cleanPan = rawPan.trim().toUpperCase();
      const validStructure =
        /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan) ||
        /^(TEST0|DEMO0|TRAIN|LEARN|PRACT|SAMPL)[A-Z0-9]{5}$/.test(cleanPan);
      if (!cleanPan) {
        nextErrors.pan = 'Please enter Permanent Account Number (PAN).';
      } else if (!validStructure) {
        nextErrors.pan =
          'Invalid PAN format. Enter 5 letters, 4 digits & 1 letter (e.g., ABCDE1234X or TRAIN1234X).';
      }
    };

    if (cfg.idMode === 'PAN_ONLY') {
      validatePanValue(newReg.pan);
    } else if (cfg.idMode === 'PAN_OR_TAN') {
      if (newReg.deductorIdType === 'PAN') {
        validatePanValue(newReg.pan);
      } else {
        const cleanTan = newReg.tan.trim().toUpperCase();
        if (!cleanTan) {
          nextErrors.tan = 'Please enter TAN.';
        } else if (!/^[A-Z]{4}[0-9]{5}[A-Z]$/.test(cleanTan)) {
          nextErrors.tan =
            'Invalid TAN format. Enter 4 letters, 5 digits & 1 letter (e.g., ABCD12345X).';
        }
      }
    } else if (cfg.idMode === 'NON_RESIDENT') {
      if (newReg.nonResidentIdType === 'PAN') {
        validatePanValue(newReg.pan);
      } else if (newReg.nonResidentIdType === 'PASSPORT') {
        const cleanPassport = newReg.passportNumber.trim().toUpperCase();
        if (!cleanPassport) {
          nextErrors.passportNumber = 'Please enter Passport Number.';
        } else if (cleanPassport.length < 6 || cleanPassport.length > 12) {
          nextErrors.passportNumber = 'Passport Number must be 6 to 12 alphanumeric characters.';
        }
      } else {
        const cleanTin = newReg.foreignTin.trim();
        if (!cleanTin) {
          nextErrors.foreignTin = 'Please enter Tax Identification Number (TIN).';
        } else if (cleanTin.length < 4) {
          nextErrors.foreignTin = 'TIN must be at least 4 characters.';
        }
      }
    } else if (cfg.idMode === 'OIDAR_TIN') {
      const cleanTin = newReg.foreignTin.trim();
      if (!cleanTin) {
        nextErrors.foreignTin = 'Please enter Tax Identification Number (TIN) / Unique Number.';
      } else if (cleanTin.length < 4) {
        nextErrors.foreignTin = 'TIN / Unique Number must be at least 4 characters.';
      }
      if (newReg.pan.trim()) {
        validatePanValue(newReg.pan);
      }
    }
    // cfg.idMode === 'NONE' (UN Body, Consulate/Embassy, Other Notified Person) requires no PAN

    const cleanEmail = newReg.email.trim();
    if (!cleanEmail) {
      nextErrors.email = 'Please enter Email Address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Please enter a valid Email Address.';
    }

    const cleanMobile = newReg.mobile.trim();
    if (!cleanMobile) {
      nextErrors.mobile = 'Please enter Mobile Number.';
    } else if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      nextErrors.mobile = 'Please enter a valid 10-digit Indian Mobile Number.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateTrnStep1 = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const cleanTrn = trnInput.trim().toUpperCase();

    if (!cleanTrn) {
      nextErrors.trn = 'Please enter Temporary Reference Number (TRN).';
    } else if (!/^\d{12}TRN$/.test(cleanTrn)) {
      nextErrors.trn =
        'Invalid TRN format. Expected 12 digits followed by TRN (e.g., 321234567890TRN).';
    }

    if (!captchaInput.trim()) {
      nextErrors.captcha = 'Please enter characters displayed in the image.';
    } else if (captchaInput.trim() !== captchaCode) {
      nextErrors.captcha = 'Characters entered do not match the image. Please try again.';
    }

    setErrors(nextErrors);
    if (nextErrors.captcha && captchaInput.trim()) {
      refreshCaptcha();
    }
    return Object.keys(nextErrors).length === 0;
  };

  const handleStep1Proceed = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'NEW_REGISTRATION') {
      if (!validateNewRegistrationStep1()) return;
      setMobileOtp('');
      setEmailOtp('');
      navigateToView('verify-otp');
      toast({
        title: 'Simulated OTPs Sent',
        description: `Enter any 6-digit OTP (e.g. ${DEMO_MOBILE_OTP} / ${DEMO_EMAIL_OTP}) to verify.`,
      });
    } else {
      if (!validateTrnStep1()) return;
      const cleanTrn = trnInput.trim().toUpperCase();
        const matched = savedTrns.find((r) => r.trn === cleanTrn) ?? {
        trn: cleanTrn,
        createdAt: formatDdMmYyyy(new Date()),
        expiryDate: formatDdMmYyyy(new Date(Date.now() + 15 * 86400000)),
        form: {
          ...DEFAULT_NEW_REG,
          taxpayerType: 'Taxpayer',
          stateUt: 'Kerala',
          district: 'Ernakulam',
          legalName: 'Demo Practice Enterprise',
          pan: 'ABCDE1234X',
          email: 'demo@taxbros.test',
          mobile: '9876543210',
        },
      };
      setActiveTrnRecord(matched);
      setTrnOtp('');
      navigateToView('trn-otp');
      toast({
        title: 'Simulated OTP Sent',
        description: `Enter any 6-digit OTP (e.g. ${DEMO_TRN_OTP}) to verify TRN.`,
      });
    }
  };

  const handleStep2Verify = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (mode === 'NEW_REGISTRATION') {
      if (!/^\d{6}$/.test(mobileOtp.trim())) {
        nextErrors.mobileOtp = 'Please enter the 6-digit Mobile OTP (e.g., 123456).';
      }
      if (!/^\d{6}$/.test(emailOtp.trim())) {
        nextErrors.emailOtp = 'Please enter the 6-digit Email OTP (e.g., 654321).';
      }
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) return;

      const generatedTrn = generateSimulatedTrn(newReg.stateUt || 'Kerala');
      const now = new Date();
      const expiry = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
      const record: GeneratedTrnRecord = {
        trn: generatedTrn,
        createdAt: formatDdMmYyyy(now),
        expiryDate: formatDdMmYyyy(expiry),
        form: { ...newReg, pan: newReg.pan.trim().toUpperCase() },
      };

      setSavedTrns((prev) => [record, ...prev]);
      setActiveTrnRecord(record);
      // Clear Part A & Part B form fields after Part A completion so new forms start empty
      setNewReg(DEFAULT_NEW_REG);
      setMobileOtp('');
      setEmailOtp('');
      setCaptchaInput('');
      setBusinessDetails(DEFAULT_BUSINESS_DETAILS);
      setPromoterPartners(DEFAULT_PROMOTER_PARTNERS_STATE);
      setAuthorizedSignatory(DEFAULT_AUTHORIZED_SIGNATORY_STATE);
      setAuthorizedRepresentative(DEFAULT_AUTHORIZED_REPRESENTATIVE_STATE);
      setPrincipalPlace(DEFAULT_PRINCIPAL_PLACE_STATE);
      setAdditionalPlaces(DEFAULT_ADDITIONAL_PLACES_STATE);
      setGoodsServices(DEFAULT_GOODS_SERVICES_STATE);
      setStateSpecific(DEFAULT_STATE_SPECIFIC_STATE);
      setAadhaarAuth(DEFAULT_AADHAAR_AUTH_STATE);
      setVerification(DEFAULT_VERIFICATION_STATE);
      navigateToView('trn-generated');

      // Record lab practice attempt in backend asynchronously (non-blocking)
      if (newReg.legalName.trim()) {
        setSubmittingAttempt(true);
        labsApi
          .submitGstLab({
            businessName: newReg.legalName.trim(),
            businessType: newReg.taxpayerType || 'Taxpayer',
            pan: toSafeBackendPan(newReg.pan || newReg.tan || 'TRAIN0000U'),
            address: `${newReg.district ? `${newReg.district}, ` : ''}${newReg.stateUt || 'Centralised Jurisdiction'}`,
            signatory: newReg.legalName.trim(),
          })
          .catch(() => {
            // Non-blocking
          })
          .finally(() => {
            setSubmittingAttempt(false);
          });
      }
    } else {
      if (!/^\d{6}$/.test(trnOtp.trim())) {
        nextErrors.trnOtp = 'Please enter a 6-digit OTP (e.g., 123456).';
        setErrors(nextErrors);
        return;
      }
      setErrors({});
      navigateToView('saved-applications');
    }
  };

  const handleResetPracticeSession = () => {
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setNewReg(DEFAULT_NEW_REG);
    setTrnInput('');
    setMobileOtp('');
    setEmailOtp('');
    setTrnOtp('');
    setSavedTrns([]);
    setActiveTrnRecord(null);
    setBusinessDetails(DEFAULT_BUSINESS_DETAILS);
    setPromoterPartners(DEFAULT_PROMOTER_PARTNERS_STATE);
    setAuthorizedSignatory(DEFAULT_AUTHORIZED_SIGNATORY_STATE);
    setAuthorizedRepresentative(DEFAULT_AUTHORIZED_REPRESENTATIVE_STATE);
    setPrincipalPlace(DEFAULT_PRINCIPAL_PLACE_STATE);
    setAdditionalPlaces(DEFAULT_ADDITIONAL_PLACES_STATE);
    setGoodsServices(DEFAULT_GOODS_SERVICES_STATE);
    setStateSpecific(DEFAULT_STATE_SPECIFIC_STATE);
    setAadhaarAuth(DEFAULT_AADHAAR_AUTH_STATE);
    setVerification(DEFAULT_VERIFICATION_STATE);
    setFullPortal(DEFAULT_GST_FULL_PORTAL_STATE);
    setChallanPrefill(null);
    refreshCaptcha();
    navigateToView('portal-home');
    toast({
      title: 'Practice Session Reset',
      description: 'Restored default Kerala demo taxpayer, ledgers, returns, and registration state.',
    });
  };

  const handleFillSamplePartA = () => {
    setNewReg({
      ...DEFAULT_NEW_REG,
      taxpayerType: 'Taxpayer',
      stateUt: 'Kerala',
      district: 'Ernakulam',
      legalName: 'DEMO PRACTICE TRADERS',
      pan: 'TRAIN1234X',
      email: 'student.demo@taxbros.test',
      mobile: '9876543210',
    });
    setErrors({});
    toast({
      title: 'Demo Practice Data Filled',
      description: 'Sample fictional taxpayer details loaded for testing.',
    });
  };

  const proceedToTrnLogin = (trn: string) => {
    setTrnInput(trn);
    setMobileOtp('');
    setEmailOtp('');
    refreshCaptcha();
    navigateToView('trn-login');
  };

  // Fallback display record if user lands on ?view=trn-generated or ?view=saved-applications via URL/refresh
  const displayTrnRecord: GeneratedTrnRecord = useMemo(() => {
    if (activeTrnRecord) return activeTrnRecord;
    if (savedTrns.length > 0) return savedTrns[0];
    const now = new Date();
    return {
      trn: '321234567890TRN',
      createdAt: formatDdMmYyyy(now),
      expiryDate: formatDdMmYyyy(new Date(now.getTime() + 15 * 86400000)),
      form: newReg.legalName ? newReg : DEFAULT_NEW_REG,
    };
  }, [activeTrnRecord, savedTrns, newReg]);

  const handlePartBFinalSubmit = (payload: {
    method: 'EVC' | 'DSC';
    signatoryName: string;
    place: string;
  }) => {
    const gstCode = getGstCodeForState(displayTrnRecord.form.stateUt || 'Kerala');
    const simulatedArn = `AA${gstCode}1126${String(Math.floor(100000 + Math.random() * 900000))}Z`;
    const submittedDate = formatDdMmYyyy(new Date());

    const updatedRecord: GeneratedTrnRecord = {
      ...displayTrnRecord,
      submittedArn: simulatedArn,
      submittedAt: submittedDate,
      submittedMethod: payload.method,
    };

    setActiveTrnRecord(updatedRecord);
    setSavedTrns((prev) => {
      const exists = prev.some((r) => r.trn === updatedRecord.trn);
      if (exists) {
        return prev.map((r) => (r.trn === updatedRecord.trn ? updatedRecord : r));
      }
      return [updatedRecord, ...prev];
    });

    // Record complete GST Registration Lab submission in backend
    const businessName =
      businessDetails.tradeName.trim() ||
      displayTrnRecord.form.legalName.trim() ||
      'Demo GST Practice Enterprise';
    const fullAddress = [
      principalPlace.buildingNo,
      principalPlace.roadStreet,
      principalPlace.city || displayTrnRecord.form.district,
      displayTrnRecord.form.stateUt || 'Kerala',
      principalPlace.pinCode,
    ]
      .filter(Boolean)
      .join(', ');

    labsApi
      .submitGstLab({
        businessName,
        businessType:
          businessDetails.constitutionOfBusiness ||
          displayTrnRecord.form.taxpayerType ||
          'Proprietorship',
        pan: toSafeBackendPan(
          displayTrnRecord.form.pan || displayTrnRecord.form.tan || 'TRAIN0000U',
        ),
        address: fullAddress || `${payload.place}, ${displayTrnRecord.form.stateUt || 'India'}`,
        signatory: payload.signatoryName,
      })
      .catch(() => {
        // Non-blocking in case student tests offline
      });

    // Clear all registration form fields after final submission while preserving ARN record for Acknowledgement
    setNewReg(DEFAULT_NEW_REG);
    setTrnInput('');
    setTrnOtp('');
    setCaptchaInput('');
    setBusinessDetails(DEFAULT_BUSINESS_DETAILS);
    setPromoterPartners(DEFAULT_PROMOTER_PARTNERS_STATE);
    setAuthorizedSignatory(DEFAULT_AUTHORIZED_SIGNATORY_STATE);
    setAuthorizedRepresentative(DEFAULT_AUTHORIZED_REPRESENTATIVE_STATE);
    setPrincipalPlace(DEFAULT_PRINCIPAL_PLACE_STATE);
    setAdditionalPlaces(DEFAULT_ADDITIONAL_PLACES_STATE);
    setGoodsServices(DEFAULT_GOODS_SERVICES_STATE);
    setStateSpecific(DEFAULT_STATE_SPECIFIC_STATE);
    setAadhaarAuth(DEFAULT_AADHAAR_AUTH_STATE);
    setVerification(DEFAULT_VERIFICATION_STATE);

    navigateToView('acknowledgement');
  };

  // Interactive breadcrumb items per screen
  const breadcrumbs = useMemo(() => {
    if (currentView === 'portal-home') {
      return [{ label: 'Home' }];
    }
    if (currentView === 'gst-login') {
      return [
        { label: 'Home', onClick: () => navigateToView('portal-home') },
        { label: 'Login' },
      ];
    }
    if (currentView === 'taxpayer-welcome' || currentView === 'taxpayer-dashboard') {
      return [
        { label: 'Dashboard' },
      ];
    }
    if (currentView === 'returns-dashboard') {
      return [
        { label: 'Dashboard', onClick: () => navigateToView('taxpayer-dashboard') },
        { label: 'Returns' },
      ];
    }
    if (currentView === 'gstr-1' || currentView === 'gstr-2b' || currentView === 'gstr-3b') {
      const labelMap = {
        'gstr-1': 'GSTR-1',
        'gstr-2b': 'GSTR-2B',
        'gstr-3b': 'GSTR-3B',
      } as const;
      return [
        { label: 'Dashboard', onClick: () => navigateToView('taxpayer-dashboard') },
        { label: 'Returns', onClick: () => navigateToView('returns-dashboard') },
        { label: labelMap[currentView] },
      ];
    }
    if (currentView === 'create-challan') {
      return [
        { label: 'Dashboard', onClick: () => navigateToView('taxpayer-dashboard') },
        { label: 'Payments' },
        { label: 'Create Challan (PMT-06)' },
      ];
    }
    if (currentView === 'ledgers') {
      return [
        { label: 'Dashboard', onClick: () => navigateToView('taxpayer-dashboard') },
        { label: 'Services', onClick: () => setServicesMenuOpen(true) },
        { label: 'Ledgers' },
      ];
    }
    if (currentView === 'eway-bill') {
      return [
        { label: 'Dashboard', onClick: () => navigateToView('taxpayer-dashboard') },
        { label: 'e-Way Bill (EWB-01)' },
      ];
    }
    if (currentView === 'e-invoice') {
      return [
        { label: 'Dashboard', onClick: () => navigateToView('taxpayer-dashboard') },
        { label: 'e-Invoice (IRP)' },
      ];
    }
    if (currentView === 'reg-services') {
      return [
        { label: 'Dashboard', onClick: () => navigateToView('taxpayer-dashboard') },
        { label: 'Services', onClick: () => setServicesMenuOpen(true) },
        { label: 'Amendment / LUT / Cancellation' },
      ];
    }
    if (currentView === 'track-status') {
      return [
        { label: 'Home', onClick: () => navigateToView('portal-home') },
        { label: 'Services', onClick: () => setServicesMenuOpen(true) },
        { label: 'Track Application Status' },
      ];
    }
    if (currentView === 'search-taxpayer') {
      return [
        { label: 'Home', onClick: () => navigateToView('portal-home') },
        { label: 'Search Taxpayer (GSTIN)' },
      ];
    }
    if (currentView === 'acknowledgement') {
      return [
        { label: 'Dashboard', onClick: () => navigateToView('saved-applications') },
        { label: 'Application for New Registration' },
      ];
    }
    if (currentView === 'part-b') {
      const currentTabLabel =
        PART_B_TABS.find((t) => t.key === activePartBTab)?.label ?? 'Business Details';
      return [
        { label: 'Dashboard', onClick: () => navigateToView('saved-applications') },
        { label: currentTabLabel },
      ];
    }
    if (currentView === 'trn-generated') {
      return [
        { label: 'Home', onClick: () => navigateToView('portal-home') },
        { label: 'Registration', onClick: () => navigateToView('new-registration') },
        { label: 'Verify' },
      ];
    }
    if (currentView === 'saved-applications') {
      return [
        { label: 'Dashboard' },
        { label: 'Services', onClick: () => setServicesMenuOpen(true) },
        { label: 'User Services', onClick: () => navigateToView('saved-applications') },
        { label: 'My Saved Applications' },
      ];
    }
    if (currentView === 'verify-otp') {
      return [
        { label: 'Home', onClick: () => navigateToView('portal-home') },
        { label: 'Services', onClick: () => setServicesMenuOpen(true) },
        { label: 'Registration', onClick: () => navigateToView('new-registration') },
        { label: 'New Registration', onClick: () => navigateToView('new-registration') },
        { label: 'Verify OTP' },
      ];
    }
    if (currentView === 'trn-otp') {
      return [
        { label: 'Home', onClick: () => navigateToView('portal-home') },
        { label: 'Services', onClick: () => setServicesMenuOpen(true) },
        { label: 'Registration', onClick: () => navigateToView('trn-login') },
        { label: 'New Registration (TRN)', onClick: () => navigateToView('trn-login') },
        { label: 'Verify OTP' },
      ];
    }
    // Step 1: 'new-registration' or 'trn-login'
    return [
      { label: 'Home', onClick: () => navigateToView('portal-home') },
      { label: 'Services', onClick: () => setServicesMenuOpen(true) },
      { label: 'Registration', onClick: () => navigateToView('new-registration') },
      { label: 'New Registration' },
    ];
  }, [activePartBTab, currentView, navigateToView]);

  return (
    <div className="flex min-h-screen flex-col bg-[#eceff1]">
      {/* Top LMS Practice Control Bar (Clear Demo / Practice / Testing Notice + Helpers) */}
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => router.push(labsHome)}
              className="inline-flex items-center gap-1.5 font-medium text-[#1b3c73] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Exit to Practice Labs
            </button>
            <span className="inline-flex items-center rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-950">
              DEMO / PRACTICE PORTAL
            </span>
            <span className="hidden text-amber-900 lg:inline">
              For Student Training &amp; Testing Only — Use Fictional / Demo Details
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {currentView === 'new-registration' && (
              <button
                type="button"
                onClick={handleFillSamplePartA}
                className="inline-flex items-center gap-1 rounded border border-[#1b3c73]/30 bg-white px-2.5 py-0.5 font-medium text-[#1b3c73] shadow-2xs hover:bg-blue-50"
              >
                <Sparkles className="h-3 w-3" />
                Fill Sample Demo Data
              </button>
            )}
            {isStep2 && (
              <span className="rounded border border-amber-400 bg-white px-2.5 py-0.5 font-medium text-amber-950 shadow-2xs">
                {mode === 'NEW_REGISTRATION' ? (
                  <>
                    Demo SMS OTP: <strong className="font-mono">{DEMO_MOBILE_OTP}</strong> &bull; Email OTP:{' '}
                    <strong className="font-mono">{DEMO_EMAIL_OTP}</strong> (any 6 digits work)
                  </>
                ) : (
                  <>
                    Demo Mobile/Email OTP: <strong className="font-mono">{DEMO_TRN_OTP}</strong> (any 6 digits work)
                  </>
                )}
              </span>
            )}
            <button
              type="button"
              onClick={handleResetPracticeSession}
              title="Clear current draft and start a brand-new practice session"
              className="inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2.5 py-0.5 font-medium text-amber-950 shadow-2xs hover:bg-amber-100/60"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Practice
            </button>
          </div>
        </div>
      </div>

      {/* Simulated GST Portal Header (Exact Official gst.gov.in Header & Nav) */}
      <header className="bg-[#0B1E59] text-white shadow-sm">
        {/* Top-right accessibility utility bar (Skip to Main Content | Contrast | A+ A-) */}
        <div className="mx-auto flex max-w-[1200px] items-center justify-end gap-3 px-4 pt-1.5 text-[11px] text-white/90">
          <span>Skip to Main Content</span>
          <span
            aria-hidden="true"
            className="inline-block h-3 w-3 rounded-full border border-white bg-gradient-to-r from-white from-50% to-[#0B1E59] to-50%"
          />
          <span className="font-semibold">A⁺</span>
          <span className="font-semibold">A⁻</span>
        </div>

        {/* Main branding + User / Register / Login */}
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 pb-3 pt-1">
          <button
            type="button"
            onClick={() =>
              navigateToView(
                fullPortal.loggedIn || isTaxpayerModuleView ? 'taxpayer-welcome' : 'portal-home'
              )
            }
            className="flex items-center gap-3.5 text-left focus:outline-none"
          >
            <div className="flex h-12 w-10 shrink-0 flex-col items-center justify-center text-white">
              <Landmark className="h-9 w-9 text-white/95" />
            </div>
            <div>
              <div className="text-xl font-normal tracking-tight text-white sm:text-[26px] sm:leading-tight">
                Goods and Services Tax
              </div>
              <div className="mt-0.5 text-xs text-white/95 sm:text-[14px]">
                Government of India, States and Union Territories
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2.5">
            {isLoggedInTrnSession || fullPortal.loggedIn || isTaxpayerModuleView ? (
              <div className="flex items-center gap-3">
                {!isLoggedInTrnSession && (
                  <button
                    type="button"
                    onClick={() => navigateToView('taxpayer-welcome')}
                    className="hidden items-center gap-2 rounded px-2 py-1 text-left text-[12px] font-semibold uppercase tracking-wide text-white hover:bg-white/10 sm:inline-flex"
                  >
                    <span>{fullPortal.profile.tradeName || fullPortal.profile.legalName}</span>
                    <span className="text-[10px] opacity-80">▾</span>
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#17C4BB] text-[10px] font-bold text-white">
                      0
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setFullPortal((prev) => ({ ...prev, loggedIn: false }));
                    refreshCaptcha();
                    navigateToView(isLoggedInTrnSession ? 'trn-login' : 'portal-home');
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-white/30 px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigateToView('new-registration')}
                  className="inline-flex h-[34px] items-center rounded-[4px] border border-white bg-white px-[15px] text-[14px] font-bold uppercase text-[#2C4E86] hover:bg-gray-100"
                >
                  REGISTER
                </button>
                <button
                  type="button"
                  onClick={() => {
                    refreshCaptcha();
                    navigateToView('gst-login');
                  }}
                  className="inline-flex h-[34px] items-center rounded-[4px] border border-white bg-white px-[15px] text-[14px] font-bold uppercase text-[#2C4E86] hover:bg-gray-100"
                >
                  LOGIN
                </button>
              </>
            )}
          </div>
        </div>

        {/* Exact Official Primary Menu Bar (#2C4E86) */}
        <nav className="relative border-t border-white/10 bg-[#2C4E86]" ref={servicesMenuRef}>
          <div className="mx-auto flex max-w-[1200px] items-stretch overflow-x-auto px-4 text-[13.5px] text-white">
            {fullPortal.loggedIn || isTaxpayerModuleView || isLoggedInTrnSession ? (
              <button
                type="button"
                onClick={() => {
                  setFullPortal((prev) => ({ ...prev, loggedIn: true }));
                  navigateToView('taxpayer-dashboard');
                }}
                className={`flex items-center px-5 py-3 whitespace-nowrap transition-colors ${
                  currentView === 'taxpayer-dashboard'
                    ? 'bg-[#17C4BB] font-medium text-[#0b1e59]'
                    : 'hover:bg-[#17C4BB] hover:text-[#0b1e59]'
                }`}
              >
                Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateToView('portal-home')}
                className={`flex items-center px-5 py-3 whitespace-nowrap transition-colors ${
                  currentView === 'portal-home'
                    ? 'bg-[#17C4BB] font-medium text-[#0b1e59]'
                    : 'hover:bg-[#17C4BB] hover:text-[#0b1e59]'
                }`}
              >
                Home
              </button>
            )}

            <button
              type="button"
              onClick={() => setServicesMenuOpen((prev) => !prev)}
              aria-expanded={servicesMenuOpen}
              className={`flex items-center px-5 py-3 whitespace-nowrap transition-colors ${
                servicesMenuOpen ||
                currentView === 'returns-dashboard' ||
                currentView === 'gstr-1' ||
                currentView === 'gstr-2b' ||
                currentView === 'gstr-3b' ||
                currentView === 'create-challan' ||
                currentView === 'ledgers' ||
                currentView === 'eway-bill' ||
                currentView === 'reg-services' ||
                currentView === 'track-status' ||
                currentView === 'new-registration'
                  ? 'bg-[#17C4BB] font-medium text-[#0b1e59]'
                  : 'hover:bg-[#17C4BB] hover:text-[#0b1e59]'
              }`}
            >
              Services <span className="ml-1 text-[10px]">▾</span>
            </button>

            <button
              type="button"
              onClick={() =>
                toast({
                  title: 'GST Law (Practice Reference)',
                  description: 'Covers CGST Act 2017, IGST Act 2017, Section 39(10) Sequential Filing & Rule 88A ITC Set-off.',
                })
              }
              className="flex items-center px-5 py-3 whitespace-nowrap transition-colors hover:bg-[#17C4BB] hover:text-[#0b1e59]"
            >
              GST Law
            </button>

            <button
              type="button"
              onClick={() =>
                toast({
                  title: 'Offline Tools & Downloads',
                  description: 'Use Services → Returns → PREPARE ONLINE to practice GSTR-1 and GSTR-3B directly.',
                })
              }
              className="flex items-center px-5 py-3 whitespace-nowrap transition-colors hover:bg-[#17C4BB] hover:text-[#0b1e59]"
            >
              Downloads <span className="ml-1 text-[10px]">▾</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToView('search-taxpayer')}
              className={`flex items-center px-5 py-3 whitespace-nowrap transition-colors ${
                currentView === 'search-taxpayer'
                  ? 'bg-[#17C4BB] font-medium text-[#0b1e59]'
                  : 'hover:bg-[#17C4BB] hover:text-[#0b1e59]'
              }`}
            >
              Search Taxpayer <span className="ml-1 text-[10px]">▾</span>
            </button>

            <button
              type="button"
              onClick={() =>
                toast({
                  title: 'Help and Taxpayer Facilities',
                  description: 'Use Services menu to access Registration, Returns, Challan Payments, Ledgers, e-Way Bill & Track Status.',
                })
              }
              className="flex items-center px-5 py-3 whitespace-nowrap transition-colors hover:bg-[#17C4BB] hover:text-[#0b1e59]"
            >
              Help and Taxpayer Facilities
            </button>

            <button
              type="button"
              onClick={() => navigateToView('e-invoice')}
              className={`flex items-center px-5 py-3 whitespace-nowrap transition-colors ${
                currentView === 'e-invoice'
                  ? 'bg-[#17C4BB] font-medium text-[#0b1e59]'
                  : 'hover:bg-[#17C4BB] hover:text-[#0b1e59]'
              }`}
            >
              e-Invoice
            </button>

            <button
              type="button"
              onClick={() =>
                toast({
                  title: 'News and Updates',
                  description: 'Advisory: Sequential filing of GSTR-1 before GSTR-3B is active for FY 2026-27.',
                })
              }
              className="flex items-center px-5 py-3 whitespace-nowrap transition-colors hover:bg-[#17C4BB] hover:text-[#0b1e59]"
            >
              News and Updates
            </button>
          </div>

          {/* Complete Official-Style Services Mega-Menu */}
          {servicesMenuOpen && (
            <div className="absolute left-0 right-0 z-30 border-b border-[#0d234a] bg-[#102a5c] text-white shadow-lg">
              <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 px-6 py-5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <div className="mb-2 border-b border-white/20 pb-1.5 text-[13px] font-semibold text-[#5eead4]">
                    Registration
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('new-registration')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        New Registration (REG-01)
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          refreshCaptcha();
                          navigateToView('trn-login');
                        }}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        Access via TRN (Part B)
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('reg-services')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        Amendment (REG-14) / LUT / Cancel
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('track-status')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        Track Application Status (ARN)
                      </button>
                    </li>
                  </ul>
                </div>

                <div>
                  <div className="mb-2 border-b border-white/20 pb-1.5 text-[13px] font-semibold text-[#5eead4]">
                    Returns
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('returns-dashboard')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        Returns Dashboard
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('gstr-1')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        GSTR-1 (Outward Supplies)
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('gstr-2b')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        GSTR-2B (Auto-drafted ITC)
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('gstr-3b')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        GSTR-3B (Monthly Summary &amp; Offset)
                      </button>
                    </li>
                  </ul>
                </div>

                <div>
                  <div className="mb-2 border-b border-white/20 pb-1.5 text-[13px] font-semibold text-[#5eead4]">
                    Payments &amp; Ledgers
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('create-challan')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        Create Challan (PMT-06)
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('ledgers')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        Electronic Cash / Credit / Liability
                      </button>
                    </li>
                  </ul>
                </div>

                <div>
                  <div className="mb-2 border-b border-white/20 pb-1.5 text-[13px] font-semibold text-[#5eead4]">
                    User Services
                  </div>
                  <ul className="space-y-2">
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('taxpayer-dashboard')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        Taxpayer Dashboard
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateToView('search-taxpayer')}
                        className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        Search Taxpayer (GSTIN)
                      </button>
                    </li>
                    {savedTrns.length > 0 && (
                      <li>
                        <button
                          type="button"
                          onClick={() => navigateToView('saved-applications')}
                          className="flex items-center gap-1 text-white/95 hover:text-[#5eead4] hover:underline"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                          My Saved Applications
                        </button>
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </nav>
      </header>

      {/* Interactive Breadcrumb + Language row */}
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-2.5 text-[13px]">
        <nav aria-label="GST Portal Breadcrumb" className="flex flex-wrap items-center gap-1 text-[#1a1a1a]">
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1">
                {crumb.onClick && !isLast ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    className="text-[#1f5d9c] hover:underline focus:underline focus:outline-none"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span className={isLast ? 'text-[#1a1a1a]' : 'text-[#1f5d9c]'}>
                    {crumb.label}
                  </span>
                )}
                {!isLast && <ChevronRight className="h-3.5 w-3.5 text-[#8c96a3]" />}
              </span>
            );
          })}
        </nav>

        <div className="inline-flex items-center gap-1.5 text-[13px] text-[#1a1a1a]">
          <Globe className="h-3.5 w-3.5 fill-[#1a1a1a] text-white" />
          <span>English</span>
        </div>
      </div>

      {/* Main Content Container */}
      <div
        id="gst-portal-content"
        className={`mx-auto w-full flex-1 pb-10 px-3 sm:px-4 ${
          isWideLayout ? 'max-w-[1200px]' : 'mt-2 max-w-[820px]'
        }`}
      >
        {currentView === 'part-b' ? (
          <GstPartBApplication
            legalName={displayTrnRecord.form.legalName}
            pan={displayTrnRecord.form.pan}
            mobile={displayTrnRecord.form.mobile}
            email={displayTrnRecord.form.email}
            stateUt={displayTrnRecord.form.stateUt}
            initialDistrict={displayTrnRecord.form.district}
            expiryDate={displayTrnRecord.expiryDate}
            lastModified={displayTrnRecord.createdAt}
            activeTab={activePartBTab}
            onSelectTab={(tab) => navigateToView('part-b', tab)}
            businessDetails={businessDetails}
            onChangeBusinessDetails={setBusinessDetails}
            promoterPartners={promoterPartners}
            onChangePromoterPartners={setPromoterPartners}
            authorizedSignatory={authorizedSignatory}
            onChangeAuthorizedSignatory={setAuthorizedSignatory}
            authorizedRepresentative={authorizedRepresentative}
            onChangeAuthorizedRepresentative={setAuthorizedRepresentative}
            principalPlace={principalPlace}
            onChangePrincipalPlace={setPrincipalPlace}
            additionalPlaces={additionalPlaces}
            onChangeAdditionalPlaces={setAdditionalPlaces}
            goodsServices={goodsServices}
            onChangeGoodsServices={setGoodsServices}
            stateSpecific={stateSpecific}
            onChangeStateSpecific={setStateSpecific}
            aadhaarAuth={aadhaarAuth}
            onChangeAadhaarAuth={setAadhaarAuth}
            verification={verification}
            onChangeVerification={setVerification}
            onFinalSubmit={handlePartBFinalSubmit}
            onBackToSavedApplications={() => navigateToView('saved-applications')}
          />
        ) : (
        <div
          className={`bg-white ${
            isWideLayout
              ? 'min-h-[440px] px-5 py-6 sm:px-7 sm:py-8'
              : 'rounded-[2px] border border-[#dddddd] px-5 py-7 shadow-xs sm:px-14 sm:py-8'
          }`}
        >
          {/* REAL GST.GOV.IN PORTAL HOME VIEW */}
          {currentView === 'portal-home' && (
            <div className="space-y-5 text-[13px] text-[#222222]">
              {/* Official Hero Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 border border-[#c5d0de] bg-[#edf4fc] px-5 py-4">
                <div>
                  <h1 className="text-[19px] font-semibold text-[#14315d]">
                    Goods and Services Tax — Common Portal (Training Simulation)
                  </h1>
                  <p className="mt-0.5 text-[12px] text-[#444444]">
                    Login as a registered Kerala taxpayer or select any service from the menu bar
                    above.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => navigateToView('new-registration')}
                    className="h-[36px] rounded-[2px] bg-[#14315d] px-4 text-[12px] font-semibold uppercase text-white hover:bg-[#0e2447]"
                  >
                    REGISTER NOW
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      refreshCaptcha();
                      navigateToView('gst-login');
                    }}
                    className="h-[36px] rounded-[2px] border border-[#14315d] bg-white px-4 text-[12px] font-semibold uppercase text-[#14315d] hover:bg-[#f2f6fb]"
                  >
                    LOGIN
                  </button>
                </div>
              </div>

              {/* 2-Column Real gst.gov.in Home Layout: Popular Services + Upcoming Due Dates */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="border border-[#d6d6d6] bg-white lg:col-span-8">
                  <div className="bg-[#2c4e86] px-4 py-2 text-[13px] font-semibold text-white">
                    Popular Services
                  </div>
                  <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                    {[
                      {
                        title: 'Taxpayer Dashboard',
                        desc: 'View Electronic Cash, Credit & Liability Ledgers',
                        action: () => {
                          setFullPortal((prev) => ({ ...prev, loggedIn: true }));
                          navigateToView('taxpayer-dashboard');
                        },
                      },
                      {
                        title: 'Returns Dashboard (GSTR-1 / 2B / 3B)',
                        desc: 'Prepare & File Monthly Returns and Offset Tax',
                        action: () => {
                          setFullPortal((prev) => ({ ...prev, loggedIn: true }));
                          navigateToView('returns-dashboard');
                        },
                      },
                      {
                        title: 'Create Challan (PMT-06)',
                        desc: 'Generate CPIN and pay GST via E-Payment / OTC',
                        action: () => {
                          setFullPortal((prev) => ({ ...prev, loggedIn: true }));
                          navigateToView('create-challan');
                        },
                      },
                      {
                        title: 'New Registration (GST REG-01)',
                        desc: 'Part A (TRN) and all 10 Part B Registration Tabs',
                        action: () => navigateToView('new-registration'),
                      },
                      {
                        title: 'E-Way Bill System (EWB-01)',
                        desc: 'Generate 12-digit E-Way Bill for consignment > ₹50,000',
                        action: () => navigateToView('eway-bill'),
                      },
                      {
                        title: 'Electronic Ledgers (Cash / Credit / Liability)',
                        desc: 'Inspect Electronic Cash, ITC Credit & Liability Registers',
                        action: () => {
                          setFullPortal((prev) => ({ ...prev, loggedIn: true }));
                          navigateToView('ledgers');
                        },
                      },
                      {
                        title: 'e-Invoice System (IRP — IRN & QR)',
                        desc: 'Generate 64-character IRN & Ack No. for B2B Invoices',
                        action: () => navigateToView('e-invoice'),
                      },
                      {
                        title: 'Registration Services (REG-14 / RFD-11 / REG-16)',
                        desc: 'Core/Non-Core Amendment, Furnish LUT & Cancellation',
                        action: () => navigateToView('reg-services'),
                      },
                      {
                        title: 'Search Taxpayer (GSTIN / UIN)',
                        desc: 'Verify GSTIN status, jurisdiction & HSN details',
                        action: () => navigateToView('search-taxpayer'),
                      },
                      {
                        title: 'Track Application Status (ARN)',
                        desc: 'Check status of Registration, Return & Service ARNs',
                        action: () => navigateToView('track-status'),
                      },
                    ].map((svc) => (
                      <button
                        key={svc.title}
                        type="button"
                        onClick={svc.action}
                        className="border border-[#d6dce5] bg-[#f8fafd] p-3.5 text-left hover:border-[#14315d] hover:bg-[#edf4fc]"
                      >
                        <div className="text-[13px] font-semibold text-[#1f5d9c]">
                          &rsaquo; {svc.title}
                        </div>
                        <div className="mt-1 text-[11.5px] text-[#555555]">{svc.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right Column: Upcoming Due Dates (Exact gst.gov.in Home sidebar) */}
                <div className="space-y-4 lg:col-span-4">
                  <div className="border border-[#d6d6d6] bg-white">
                    <div className="bg-[#2c4e86] px-4 py-2 text-[13px] font-semibold text-white">
                      Upcoming Due Dates
                    </div>
                    <table className="w-full border-collapse text-[12px]">
                      <tbody>
                        {[
                          { form: 'GSTR-1 (Monthly)', due: '11th of next month' },
                          { form: 'IFF (QRMP)', due: '13th of next month' },
                          { form: 'GSTR-2B Generated', due: '14th of next month' },
                          { form: 'GSTR-3B (Monthly)', due: '20th of next month' },
                          { form: 'PMT-06 (QRMP)', due: '25th of next month' },
                        ].map((row) => (
                          <tr key={row.form} className="border-b border-[#e5e5e5]">
                            <td className="px-3.5 py-2 font-semibold text-[#14315d]">{row.form}</td>
                            <td className="px-3.5 py-2 text-right text-[#444444]">{row.due}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="border border-[#d6d6d6] bg-white">
                    <div className="bg-[#2C4E86] px-4 py-2 text-[13px] font-semibold text-white">
                      Practice Help Desk
                    </div>
                    <div className="space-y-1.5 p-3.5 text-[12px] text-[#444444]">
                      <div>
                        Practice EVC / OTP: <strong className="font-mono">123456</strong>
                      </div>
                      <div>
                        Register a new taxpayer via <strong>REGISTER NOW</strong> or sign in with
                        any practice credentials.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {savedTrns.length > 0 && (
                <div className="border border-[#d6e9c6] bg-[#f4fbf1] p-3.5 text-[12px] text-[#2b542c]">
                  <div className="font-semibold">TRNs generated in this session:</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {savedTrns.map((item) => (
                      <button
                        key={item.trn}
                        type="button"
                        onClick={() => proceedToTrnLogin(item.trn)}
                        className="border border-[#b2dba1] bg-white px-3 py-1 font-mono font-semibold text-[#1c367e] hover:bg-blue-50"
                      >
                        {item.trn} ({item.form.legalName})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* REGISTERED TAXPAYER LOGIN */}
          {currentView === 'gst-login' && (
            <GstTaxpayerLoginView
              portal={fullPortal}
              captchaCode={captchaCode}
              onRefreshCaptcha={refreshCaptcha}
              onLoginSuccess={() => {
                setFullPortal((prev) => ({ ...prev, loggedIn: true }));
                navigateToView('taxpayer-welcome');
                toast({
                  title: 'Logged in to GST Portal (Demo)',
                  description: `Welcome ${fullPortal.profile.tradeName} (${fullPortal.profile.gstin}).`,
                });
              }}
              onGoToRegister={() => navigateToView('new-registration')}
            />
          )}

          {/* POST-LOGIN WELCOME SCREEN (services.gst.gov.in/services/auth/fowelcome) */}
          {currentView === 'taxpayer-welcome' && (
            <GstTaxpayerWelcomeView
              portal={fullPortal}
              onNavigate={(target) => navigateToView(target)}
              onChangeFilingFrequency={(freq) =>
                setFullPortal((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, filingFrequency: freq },
                }))
              }
            />
          )}

          {/* OFFICIAL DASHBOARD TAB (services.gst.gov.in/services/auth/dashboard) */}
          {currentView === 'taxpayer-dashboard' && (
            <GstTaxpayerDashboardView
              portal={fullPortal}
              onNavigate={(target) => navigateToView(target)}
            />
          )}

          {/* RETURNS DASHBOARD */}
          {currentView === 'returns-dashboard' && (
            <GstReturnsDashboardView
              portal={fullPortal}
              onChangePortal={setFullPortal}
              onNavigate={(target) => navigateToView(target)}
            />
          )}

          {/* GSTR-1 */}
          {currentView === 'gstr-1' && (
            <GstGstr1EditorView
              portal={fullPortal}
              onChangePortal={setFullPortal}
              onBackToReturns={() => navigateToView('returns-dashboard')}
            />
          )}

          {/* GSTR-2B */}
          {currentView === 'gstr-2b' && (
            <GstGstr2bViewerView
              portal={fullPortal}
              onBackToReturns={() => navigateToView('returns-dashboard')}
              onGoToGstr3b={() => navigateToView('gstr-3b')}
            />
          )}

          {/* GSTR-3B */}
          {currentView === 'gstr-3b' && (
            <GstGstr3bEditorView
              portal={fullPortal}
              onChangePortal={setFullPortal}
              onBackToReturns={() => navigateToView('returns-dashboard')}
              onCreateChallanForShortfall={(shortfall) => {
                setChallanPrefill(shortfall);
                navigateToView('create-challan');
              }}
            />
          )}

          {/* CREATE CHALLAN (PMT-06) */}
          {currentView === 'create-challan' && (
            <GstCreateChallanView
              portal={fullPortal}
              prefillTax={challanPrefill}
              onClearPrefill={() => setChallanPrefill(null)}
              onChangePortal={setFullPortal}
              onNavigate={(target) => navigateToView(target)}
            />
          )}

          {/* ELECTRONIC LEDGERS */}
          {currentView === 'ledgers' && (
            <GstLedgersView
              portal={fullPortal}
              onNavigate={(target) => navigateToView(target)}
            />
          )}

          {/* E-WAY BILL (EWB-01) */}
          {currentView === 'eway-bill' && (
            <GstEwayBillView portal={fullPortal} onChangePortal={setFullPortal} />
          )}

          {/* E-INVOICE (IRP) */}
          {currentView === 'e-invoice' && (
            <GstEinvoiceView portal={fullPortal} onChangePortal={setFullPortal} />
          )}

          {/* REGISTRATION SERVICES: AMENDMENT (REG-14), LUT (RFD-11) & CANCELLATION (REG-16) */}
          {currentView === 'reg-services' && (
            <GstRegServicesView portal={fullPortal} onChangePortal={setFullPortal} />
          )}

          {/* TRACK APPLICATION STATUS (ARN) */}
          {currentView === 'track-status' && (
            <GstTrackApplicationView
              portal={fullPortal}
              registrationArns={[
                ...savedTrns
                  .filter((r) => Boolean(r.submittedArn))
                  .map((r) => ({
                    arn: r.submittedArn!,
                    formType: 'GST REG-01 (New Registration)',
                    date: r.submittedAt ?? r.createdAt,
                    status: 'Pending for Officer Processing',
                  })),
                ...(fullPortal.serviceApplications ?? []).map((app) => ({
                  arn: app.arn,
                  formType: app.formType,
                  date: app.submittedDate,
                  status: app.status,
                })),
              ]}
            />
          )}

          {/* SEARCH TAXPAYER (GSTIN) */}
          {currentView === 'search-taxpayer' && <GstSearchTaxpayerView portal={fullPortal} />}

          {/* Stepper (shown on Step 1 & Step 2) */}
          {(isStep1 || isStep2) && (
            <div className="mb-6 flex items-start justify-center">
              <button
                type="button"
                disabled={isStep1}
                onClick={() =>
                  navigateToView(mode === 'TRN' ? 'trn-login' : 'new-registration')
                }
                className={`flex flex-col items-center focus:outline-none ${
                  isStep2 ? 'cursor-pointer hover:opacity-90' : 'cursor-default'
                }`}
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white ${
                    isStep1 ? 'bg-[#ec971f]' : 'border border-[#1e6315] bg-[#2a7b1d]'
                  }`}
                >
                  {isStep1 ? '1' : <Check className="h-5 w-5 stroke-[3]" />}
                </div>
                <span
                  className={`mt-1.5 text-xs ${
                    isStep1 ? 'text-[#ec971f]' : 'text-[#2a7b1d]'
                  }`}
                >
                  User Credentials
                </span>
              </button>

              <div className="mt-[19px] -mx-2 h-[2px] w-20 bg-[#555555] sm:w-24" />

              <div className="flex flex-col items-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white ${
                    isStep2 ? 'border border-[#c0780b] bg-[#dc8b11]' : 'bg-[#777777]'
                  }`}
                >
                  2
                </div>
                <span
                  className={`mt-1.5 text-xs ${
                    isStep2 ? 'text-[#b8760f]' : 'text-[#777777]'
                  }`}
                >
                  OTP Verification
                </span>
              </div>
            </div>
          )}

          {/* STEP 1: User Credentials (matches Screenshots 1, 2, 3) */}
          {isStep1 && (
            <form onSubmit={handleStep1Proceed} noValidate>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eeeeee] pb-2">
                <h1 className="text-[20px] font-normal text-[#333333]">New Registration</h1>
                <span className="rounded bg-[#eef4fb] px-2.5 py-0.5 text-[11px] font-medium text-[#1b3c73]">
                  Demo / Practice Mode — Use Fictional Data
                </span>
              </div>

              <div className="mt-1.5 flex justify-end text-[13px] text-[#333333]">
                <span className="inline-flex items-center">
                  <span className="mr-1.5 inline-block h-[8px] w-[8px] rounded-full bg-[#e50000]" />
                  indicates mandatory fields
                </span>
              </div>

              {/* Radio Options */}
              <div className="mt-3 flex flex-wrap items-center gap-6">
                <GstRadio
                  name="registrationMode"
                  checked={mode === 'NEW_REGISTRATION'}
                  onSelect={() => handleModeChange('NEW_REGISTRATION')}
                  label="New Registration"
                />
                <GstRadio
                  name="registrationMode"
                  checked={mode === 'TRN'}
                  onSelect={() => handleModeChange('TRN')}
                  label="Temporary Reference Number (TRN)"
                />
              </div>

              {mode === 'NEW_REGISTRATION' ? (
                <div className="mt-4 space-y-4">
                  {/* I am a */}
                  <div>
                    <label
                      htmlFor="gst-taxpayer-type"
                      className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                    >
                      I am a
                      <MandatoryDot />
                    </label>
                    <select
                      id="gst-taxpayer-type"
                      value={newReg.taxpayerType}
                      onChange={(e) => {
                        setNewReg((prev) => ({ ...prev, taxpayerType: e.target.value }));
                        setErrors({});
                      }}
                      className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#555555] focus:border-[#66afe9] focus:outline-none ${
                        errors.taxpayerType ? 'border-[#e50000]' : 'border-[#cccccc]'
                      }`}
                    >
                      <option value="">Select</option>
                      {GST_TAXPAYER_TYPES.map((typeOption) => (
                        <option key={typeOption} value={typeOption}>
                          {typeOption}
                        </option>
                      ))}
                    </select>
                    {errors.taxpayerType && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.taxpayerType}</p>
                    )}
                  </div>

                  {/* State / UT & District (hidden for OIDAR Non-Resident Online Services Provider) */}
                  {categoryConfig.showStateDistrict && (
                    <>
                      <div>
                        <label
                          htmlFor="gst-state-ut"
                          className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                        >
                          State / UT
                          <MandatoryDot />
                        </label>
                        <select
                          id="gst-state-ut"
                          value={newReg.stateUt}
                          onChange={(e) => handleStateChange(e.target.value)}
                          className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#555555] focus:border-[#66afe9] focus:outline-none ${
                            errors.stateUt ? 'border-[#e50000]' : 'border-[#cccccc]'
                          }`}
                        >
                          <option value="">Select</option>
                          {INDIA_STATES_AND_DISTRICTS.map((st) => (
                            <option key={st.name} value={st.name}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                        {errors.stateUt && (
                          <p className="mt-1 text-xs text-[#d9534f]">{errors.stateUt}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="gst-district"
                          className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                        >
                          District
                        </label>
                        <select
                          id="gst-district"
                          value={newReg.district}
                          disabled={!newReg.stateUt}
                          onChange={(e) => {
                            setNewReg((prev) => ({ ...prev, district: e.target.value }));
                            clearFieldError('district');
                          }}
                          className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#555555] focus:border-[#66afe9] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#f7f7f7] ${
                            errors.district ? 'border-[#e50000]' : 'border-[#cccccc]'
                          }`}
                        >
                          <option value="">Select</option>
                          {districts.map((dist) => (
                            <option key={dist} value={dist}>
                              {dist}
                            </option>
                          ))}
                        </select>
                        {errors.district && (
                          <p className="mt-1 text-xs text-[#d9534f]">{errors.district}</p>
                        )}
                      </div>
                    </>
                  )}

                  {/* Legal Name / Entity Name (dynamic per taxpayer category) */}
                  <div>
                    <label
                      htmlFor="gst-legal-name"
                      className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                    >
                      {categoryConfig.legalNameLabel}{' '}
                      {categoryConfig.legalNameHint && (
                        <span className="text-[12px] text-[#1d4f91]">
                          {categoryConfig.legalNameHint}
                        </span>
                      )}
                      <MandatoryDot />
                    </label>
                    <input
                      id="gst-legal-name"
                      type="text"
                      value={newReg.legalName}
                      onChange={(e) => {
                        setNewReg((prev) => ({ ...prev, legalName: e.target.value }));
                        clearFieldError('legalName');
                      }}
                      placeholder={categoryConfig.legalNamePlaceholder}
                      className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                        errors.legalName ? 'border-[#e50000]' : 'border-[#cccccc]'
                      }`}
                    />
                    {errors.legalName && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.legalName}</p>
                    )}
                  </div>

                  {/* Identity Number Section — dynamically switches by GST Portal category */}
                  {categoryConfig.idMode === 'PAN_ONLY' && (
                    <div>
                      <label
                        htmlFor="gst-pan"
                        className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                      >
                        Permanent Account Number (PAN)
                        <MandatoryDot />
                      </label>
                      <input
                        id="gst-pan"
                        type="text"
                        maxLength={10}
                        value={newReg.pan}
                        onChange={(e) => {
                          setNewReg((prev) => ({
                            ...prev,
                            pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                          }));
                          clearFieldError('pan');
                        }}
                        placeholder="Enter Permanent Account Number (PAN)"
                        className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                          errors.pan ? 'border-[#e50000]' : 'border-[#cccccc]'
                        }`}
                      />
                      {errors.pan && (
                        <p className="mt-1 text-xs text-[#d9534f]">{errors.pan}</p>
                      )}

                      <div className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[#666666]">
                        <InfoBadgeIcon />
                        <span>
                          If you don&apos;t have PAN, Click{' '}
                          <button
                            type="button"
                            onClick={() =>
                              toast({
                                title: 'Simulation Info',
                                description:
                                  'On the live portal this opens the NSDL PAN application page. For practice, enter a sample PAN such as ABCDE1234X.',
                              })
                            }
                            className="text-[#337ab7] hover:underline"
                          >
                            here
                          </button>{' '}
                          to apply
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <span className="mr-1 text-[13px] text-[#333333]">Eg:</span>
                        {PAN_EXAMPLE_CHARS.map((ch, idx) => (
                          <span
                            key={`${ch}-${idx}`}
                            className="inline-flex h-[20px] min-w-[18px] items-center justify-center rounded-[2px] bg-[#f9e2e7] px-1 text-[11px] font-medium text-[#c7254e]"
                          >
                            {ch}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {categoryConfig.idMode === 'PAN_OR_TAN' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-6">
                        <GstRadio
                          name="deductorIdType"
                          checked={newReg.deductorIdType === 'PAN'}
                          onSelect={() => {
                            setNewReg((prev) => ({ ...prev, deductorIdType: 'PAN' }));
                            clearFieldError('tan');
                          }}
                          label="Permanent Account Number (PAN)"
                        />
                        <GstRadio
                          name="deductorIdType"
                          checked={newReg.deductorIdType === 'TAN'}
                          onSelect={() => {
                            setNewReg((prev) => ({ ...prev, deductorIdType: 'TAN' }));
                            clearFieldError('pan');
                          }}
                          label="Tax Deduction and Collection Account Number (TAN)"
                        />
                      </div>

                      {newReg.deductorIdType === 'PAN' ? (
                        <div>
                          <label
                            htmlFor="gst-deductor-pan"
                            className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                          >
                            Enter Permanent Account Number (PAN)
                            <MandatoryDot />
                          </label>
                          <input
                            id="gst-deductor-pan"
                            type="text"
                            maxLength={10}
                            value={newReg.pan}
                            onChange={(e) => {
                              setNewReg((prev) => ({
                                ...prev,
                                pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                              }));
                              clearFieldError('pan');
                            }}
                            placeholder="Enter Permanent Account Number (PAN)"
                            className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                              errors.pan ? 'border-[#e50000]' : 'border-[#cccccc]'
                            }`}
                          />
                          {errors.pan && (
                            <p className="mt-1 text-xs text-[#d9534f]">{errors.pan}</p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            <span className="mr-1 text-[13px] text-[#333333]">Eg:</span>
                            {PAN_EXAMPLE_CHARS.map((ch, idx) => (
                              <span
                                key={`${ch}-${idx}`}
                                className="inline-flex h-[20px] min-w-[18px] items-center justify-center rounded-[2px] bg-[#f9e2e7] px-1 text-[11px] font-medium text-[#c7254e]"
                              >
                                {ch}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label
                            htmlFor="gst-deductor-tan"
                            className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                          >
                            Enter Tax Deduction and Collection Account Number (TAN)
                            <MandatoryDot />
                          </label>
                          <input
                            id="gst-deductor-tan"
                            type="text"
                            maxLength={10}
                            value={newReg.tan}
                            onChange={(e) => {
                              setNewReg((prev) => ({
                                ...prev,
                                tan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                              }));
                              clearFieldError('tan');
                            }}
                            placeholder="Enter TAN"
                            className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                              errors.tan ? 'border-[#e50000]' : 'border-[#cccccc]'
                            }`}
                          />
                          {errors.tan && (
                            <p className="mt-1 text-xs text-[#d9534f]">{errors.tan}</p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            <span className="mr-1 text-[13px] text-[#333333]">Eg:</span>
                            {TAN_EXAMPLE_CHARS.map((ch, idx) => (
                              <span
                                key={`${ch}-${idx}`}
                                className="inline-flex h-[20px] min-w-[18px] items-center justify-center rounded-[2px] bg-[#f9e2e7] px-1 text-[11px] font-medium text-[#c7254e]"
                              >
                                {ch}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {categoryConfig.idMode === 'NON_RESIDENT' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-5">
                        <GstRadio
                          name="nonResidentIdType"
                          checked={newReg.nonResidentIdType === 'PAN'}
                          onSelect={() => {
                            setNewReg((prev) => ({ ...prev, nonResidentIdType: 'PAN' }));
                            clearFieldError('passportNumber');
                            clearFieldError('foreignTin');
                          }}
                          label="PAN"
                        />
                        <GstRadio
                          name="nonResidentIdType"
                          checked={newReg.nonResidentIdType === 'PASSPORT'}
                          onSelect={() => {
                            setNewReg((prev) => ({ ...prev, nonResidentIdType: 'PASSPORT' }));
                            clearFieldError('pan');
                            clearFieldError('foreignTin');
                          }}
                          label="Passport Number"
                        />
                        <GstRadio
                          name="nonResidentIdType"
                          checked={newReg.nonResidentIdType === 'TIN'}
                          onSelect={() => {
                            setNewReg((prev) => ({ ...prev, nonResidentIdType: 'TIN' }));
                            clearFieldError('pan');
                            clearFieldError('passportNumber');
                          }}
                          label="Tax Identification Number (TIN)"
                        />
                      </div>

                      {newReg.nonResidentIdType === 'PAN' && (
                        <div>
                          <label
                            htmlFor="gst-nr-pan"
                            className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                          >
                            Permanent Account Number (PAN) of the Non-Resident
                            <MandatoryDot />
                          </label>
                          <input
                            id="gst-nr-pan"
                            type="text"
                            maxLength={10}
                            value={newReg.pan}
                            onChange={(e) => {
                              setNewReg((prev) => ({
                                ...prev,
                                pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                              }));
                              clearFieldError('pan');
                            }}
                            placeholder="Enter PAN of Non-Resident"
                            className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                              errors.pan ? 'border-[#e50000]' : 'border-[#cccccc]'
                            }`}
                          />
                          {errors.pan && (
                            <p className="mt-1 text-xs text-[#d9534f]">{errors.pan}</p>
                          )}
                        </div>
                      )}

                      {newReg.nonResidentIdType === 'PASSPORT' && (
                        <div>
                          <label
                            htmlFor="gst-nr-passport"
                            className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                          >
                            Passport Number of the Non-Resident
                            <MandatoryDot />
                          </label>
                          <input
                            id="gst-nr-passport"
                            type="text"
                            maxLength={12}
                            value={newReg.passportNumber}
                            onChange={(e) => {
                              setNewReg((prev) => ({
                                ...prev,
                                passportNumber: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                              }));
                              clearFieldError('passportNumber');
                            }}
                            placeholder="Enter Passport Number"
                            className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                              errors.passportNumber ? 'border-[#e50000]' : 'border-[#cccccc]'
                            }`}
                          />
                          {errors.passportNumber && (
                            <p className="mt-1 text-xs text-[#d9534f]">{errors.passportNumber}</p>
                          )}
                        </div>
                      )}

                      {newReg.nonResidentIdType === 'TIN' && (
                        <div>
                          <label
                            htmlFor="gst-nr-tin"
                            className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                          >
                            Tax Identification Number (TIN) / Unique Number
                            <MandatoryDot />
                          </label>
                          <input
                            id="gst-nr-tin"
                            type="text"
                            maxLength={20}
                            value={newReg.foreignTin}
                            onChange={(e) => {
                              setNewReg((prev) => ({
                                ...prev,
                                foreignTin: e.target.value.toUpperCase(),
                              }));
                              clearFieldError('foreignTin');
                            }}
                            placeholder="Enter TIN / Unique Number issued by Foreign Government"
                            className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                              errors.foreignTin ? 'border-[#e50000]' : 'border-[#cccccc]'
                            }`}
                          />
                          {errors.foreignTin && (
                            <p className="mt-1 text-xs text-[#d9534f]">{errors.foreignTin}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {categoryConfig.idMode === 'OIDAR_TIN' && (
                    <div className="space-y-4">
                      <div>
                        <label
                          htmlFor="gst-oidar-tin"
                          className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                        >
                          Tax Identification Number (TIN) / Unique Number{' '}
                          <span className="text-[12px] text-[#1d4f91]">
                            (Issued by Government of Foreign Country)
                          </span>
                          <MandatoryDot />
                        </label>
                        <input
                          id="gst-oidar-tin"
                          type="text"
                          maxLength={20}
                          value={newReg.foreignTin}
                          onChange={(e) => {
                            setNewReg((prev) => ({
                              ...prev,
                              foreignTin: e.target.value.toUpperCase(),
                            }));
                            clearFieldError('foreignTin');
                          }}
                          placeholder="Enter TIN / Unique Number"
                          className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                            errors.foreignTin ? 'border-[#e50000]' : 'border-[#cccccc]'
                          }`}
                        />
                        {errors.foreignTin && (
                          <p className="mt-1 text-xs text-[#d9534f]">{errors.foreignTin}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="gst-oidar-pan"
                          className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                        >
                          Permanent Account Number (PAN){' '}
                          <span className="text-[12px] text-[#666666]">(Optional, if available)</span>
                        </label>
                        <input
                          id="gst-oidar-pan"
                          type="text"
                          maxLength={10}
                          value={newReg.pan}
                          onChange={(e) => {
                            setNewReg((prev) => ({
                              ...prev,
                              pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                            }));
                            clearFieldError('pan');
                          }}
                          placeholder="Enter Permanent Account Number (PAN)"
                          className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                            errors.pan ? 'border-[#e50000]' : 'border-[#cccccc]'
                          }`}
                        />
                        {errors.pan && (
                          <p className="mt-1 text-xs text-[#d9534f]">{errors.pan}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Email Address */}
                  <div>
                    <label
                      htmlFor="gst-email"
                      className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                    >
                      Email Address
                      <MandatoryDot />
                    </label>
                    <div className="flex">
                      <span className="inline-flex h-[38px] w-[42px] shrink-0 items-center justify-center border border-r-0 border-[#cccccc] bg-[#eeeeee] text-[#333333]">
                        <Mail className="h-4 w-4 fill-[#333333] text-white" />
                      </span>
                      <input
                        id="gst-email"
                        type="email"
                        value={newReg.email}
                        onChange={(e) => {
                          setNewReg((prev) => ({ ...prev, email: e.target.value }));
                          clearFieldError('email');
                        }}
                        placeholder="Enter Email Address"
                        className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                          errors.email ? 'border-[#e50000]' : 'border-[#cccccc]'
                        }`}
                      />
                    </div>
                    {errors.email && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.email}</p>
                    )}
                    <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-[#666666]">
                      <InfoBadgeIcon />
                      <span>OTP will be sent to this Email Address</span>
                    </div>
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <label
                      htmlFor="gst-mobile"
                      className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                    >
                      Mobile Number
                      <MandatoryDot />
                    </label>
                    <div className="flex">
                      <span className="inline-flex h-[38px] shrink-0 items-center justify-center border border-r-0 border-[#cccccc] bg-[#eeeeee] px-3 text-[14px] text-[#333333]">
                        +91
                      </span>
                      <input
                        id="gst-mobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={newReg.mobile}
                        onChange={(e) => {
                          setNewReg((prev) => ({
                            ...prev,
                            mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                          }));
                          clearFieldError('mobile');
                        }}
                        placeholder="Enter Mobile Number"
                        className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                          errors.mobile ? 'border-[#e50000]' : 'border-[#cccccc]'
                        }`}
                      />
                    </div>
                    {errors.mobile && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.mobile}</p>
                    )}
                    <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-[#666666]">
                      <InfoBadgeIcon />
                      <span>Separate OTP will be sent to this mobile number</span>
                    </div>
                  </div>

                  {/* PROCEED */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      className="h-[40px] w-full bg-[#284b82] text-[14px] font-normal uppercase tracking-wide text-white transition-colors hover:bg-[#1e3a66]"
                    >
                      PROCEED
                    </button>
                  </div>
                </div>
              ) : (
                /* TRN Mode (matches Screenshot 3) */
                <div className="mt-4 space-y-4">
                  {savedTrns.length > 0 && (
                    <div className="rounded border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                      <span className="font-semibold">Recent Demo TRN:</span>{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setTrnInput(savedTrns[0].trn);
                          clearFieldError('trn');
                        }}
                        className="font-mono font-bold underline"
                      >
                        {savedTrns[0].trn}
                      </button>{' '}
                      (click to fill)
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="gst-trn-input"
                      className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                    >
                      Temporary Reference Number (TRN)
                      <MandatoryDot />
                    </label>
                    <input
                      id="gst-trn-input"
                      type="text"
                      maxLength={15}
                      value={trnInput}
                      onChange={(e) => {
                        setTrnInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                        clearFieldError('trn');
                      }}
                      placeholder="Enter Temporary Reference Number (TRN)"
                      className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                        errors.trn ? 'border-[#e50000]' : 'border-[#cccccc]'
                      }`}
                    />
                    {errors.trn && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.trn}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="gst-captcha-input"
                      className="mb-1.5 block text-[14px] font-normal text-[#333333]"
                    >
                      Type the characters you see in the image below
                      <MandatoryDot />
                    </label>
                    <input
                      id="gst-captcha-input"
                      type="text"
                      maxLength={6}
                      value={captchaInput}
                      onChange={(e) => {
                        setCaptchaInput(e.target.value.replace(/\s/g, ''));
                        clearFieldError('captcha');
                      }}
                      placeholder="Enter characters as displayed in the CAPTCHA image"
                      className={`h-[38px] w-full border bg-white px-3 text-[14px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                        errors.captcha ? 'border-[#e50000]' : 'border-[#cccccc]'
                      }`}
                    />
                    {errors.captcha && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.captcha}</p>
                    )}

                    <SimulatedCaptchaGraphic
                      code={captchaCode}
                      onRefresh={refreshCaptcha}
                      onSpeak={speakCaptcha}
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      className="h-[40px] w-full bg-[#284b82] text-[14px] font-normal uppercase tracking-wide text-white transition-colors hover:bg-[#1e3a66]"
                    >
                      PROCEED
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* STEP 2: OTP Verification (matches Screenshot 4) */}
          {isStep2 && (
            <form onSubmit={handleStep2Verify} noValidate>
              <div className="border-b border-[#eeeeee] pb-2">
                <h2 className="text-[20px] font-normal text-[#222222]">Verify OTP</h2>
              </div>

              <div className="mt-1.5 flex justify-end text-[13px] text-[#222222]">
                <span className="inline-flex items-center">
                  <span className="mr-1.5 inline-block h-[8px] w-[8px] rounded-full bg-[#e50000]" />
                  indicates mandatory fields
                </span>
              </div>

              {mode === 'NEW_REGISTRATION' ? (
                <div className="mt-3 space-y-5">
                  <div>
                    <label
                      htmlFor="gst-mobile-otp"
                      className="mb-1.5 block text-[15px] font-normal text-[#222222]"
                    >
                      Mobile OTP
                      <MandatoryDot />
                    </label>
                    <input
                      id="gst-mobile-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={mobileOtp}
                      onChange={(e) => {
                        setMobileOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        clearFieldError('mobileOtp');
                      }}
                      className={`h-[40px] w-full border bg-white px-3 text-[14px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                        errors.mobileOtp ? 'border-[#e50000]' : 'border-[#bbbbbb]'
                      }`}
                    />
                    {errors.mobileOtp && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.mobileOtp}</p>
                    )}
                    <div className="mt-2 flex items-center gap-1.5 text-[13.5px] text-[#333333]">
                      <InfoBadgeIcon />
                      <span>Enter OTP sent to your mobile number</span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="gst-email-otp"
                      className="mb-1.5 block text-[15px] font-normal text-[#222222]"
                    >
                      Email OTP
                      <MandatoryDot />
                    </label>
                    <input
                      id="gst-email-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={emailOtp}
                      onChange={(e) => {
                        setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        clearFieldError('emailOtp');
                      }}
                      className={`h-[40px] w-full border bg-white px-3 text-[14px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                        errors.emailOtp ? 'border-[#e50000]' : 'border-[#bbbbbb]'
                      }`}
                    />
                    {errors.emailOtp && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.emailOtp}</p>
                    )}
                    <div className="mt-2 flex items-center gap-1.5 text-[13.5px] text-[#333333]">
                      <InfoBadgeIcon />
                      <span>Enter OTP sent to your Email Address</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5 text-[13.5px] text-[#333333]">
                      <InfoBadgeIcon />
                      <span>Please check the junk/spam folder in case you do not get email.</span>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        toast({
                          title: 'OTP Resent (Demo Simulation)',
                          description: `Mobile OTP: ${DEMO_MOBILE_OTP} | Email OTP: ${DEMO_EMAIL_OTP}`,
                        })
                      }
                      className="text-[15px] text-[#13466e] hover:underline"
                    >
                      Need OTP to be resent? Click here
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 space-y-5">
                  <div>
                    <label
                      htmlFor="gst-trn-otp"
                      className="mb-1.5 block text-[15px] font-normal text-[#222222]"
                    >
                      Mobile / Email OTP
                      <MandatoryDot />
                    </label>
                    <input
                      id="gst-trn-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={trnOtp}
                      onChange={(e) => {
                        setTrnOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        clearFieldError('trnOtp');
                      }}
                      className={`h-[40px] w-full border bg-white px-3 text-[14px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                        errors.trnOtp ? 'border-[#e50000]' : 'border-[#bbbbbb]'
                      }`}
                    />
                    {errors.trnOtp && (
                      <p className="mt-1 text-xs text-[#d9534f]">{errors.trnOtp}</p>
                    )}
                    <div className="mt-2 flex items-center gap-1.5 text-[13.5px] text-[#333333]">
                      <InfoBadgeIcon />
                      <span>Enter OTP sent to your mobile number and email address</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5 text-[13.5px] text-[#333333]">
                      <InfoBadgeIcon />
                      <span>Please check the junk/spam folder in case you do not get email.</span>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        toast({
                          title: 'OTP Resent (Demo Simulation)',
                          description: `Mobile / Email OTP: ${DEMO_TRN_OTP}`,
                        })
                      }
                      className="text-[15px] text-[#13466e] hover:underline"
                    >
                      Need OTP to be resent? Click here
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-8 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    navigateToView(mode === 'TRN' ? 'trn-login' : 'new-registration')
                  }
                  className="h-[40px] min-w-[116px] border border-[#333333] bg-white px-6 text-[15px] font-normal uppercase text-[#111111] transition-colors hover:bg-gray-50"
                >
                  BACK
                </button>
                <button
                  type="submit"
                  disabled={submittingAttempt}
                  className="inline-flex h-[40px] min-w-[148px] items-center justify-center gap-2 bg-[#233e6b] px-7 text-[15px] font-normal uppercase tracking-wide text-white transition-colors hover:bg-[#1a3054] disabled:opacity-60"
                >
                  {submittingAttempt && <InlineWave />}
                  {submittingAttempt ? 'VERIFYING...' : 'PROCEED'}
                </button>
              </div>
            </form>
          )}

          {/* PART A SUCCESS: TRN Generated (matches Verify screenshot) */}
          {currentView === 'trn-generated' && (
            <div>
              <div className="border border-[#d6e9c6] bg-[#dff0d8] px-5 py-4 text-[14.5px] leading-snug text-[#2f6f31]">
                You have successfully submitted Part A of the registration process. Your Temporary
                Reference Number (TRN) is{' '}
                <span className="font-medium select-all">{displayTrnRecord.trn}</span>.
              </div>

              <p className="mt-6 text-[14px] leading-[1.65] text-[#111111]">
                Using this TRN you can access the application from My saved Applications and submit
                on GST Portal. Part B of the application form needs to be completed within 15 days,
                i.e. by &apos; {displayTrnRecord.expiryDate} &apos; using this TRN.
              </p>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => proceedToTrnLogin(displayTrnRecord.trn)}
                  className="h-[40px] min-w-[120px] bg-[#23406e] px-7 text-[14px] font-normal uppercase tracking-wide text-white shadow-xs transition-colors hover:bg-[#1a3054]"
                >
                  PROCEED
                </button>
              </div>
            </div>
          )}

          {/* MY SAVED APPLICATIONS (matches Image 1: My Saved Applications + Track Application Status) */}
          {currentView === 'saved-applications' && (
            <div>
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[20px] font-normal text-[#0b1e59]">My Saved Applications</h2>
                <button
                  type="button"
                  onClick={() => {
                    setFullPortal((prev) => ({ ...prev, loggedIn: true }));
                    navigateToView('taxpayer-dashboard');
                  }}
                  className="inline-flex h-[34px] items-center rounded-[2px] bg-[#14315d] px-4 text-[12px] font-semibold uppercase tracking-wide text-white hover:bg-[#0e2447]"
                >
                  Go to Taxpayer Dashboard
                </button>
              </div>

              <div className="overflow-x-auto border border-[#dcdcdc]">
                <table className="w-full border-collapse text-[14px]">
                  <thead>
                    <tr className="divide-x divide-[#dcdcdc] border-b border-[#dcdcdc] bg-white text-[#111111]">
                      <th className="px-4 py-3 text-center font-bold">Creation Date</th>
                      <th className="px-4 py-3 text-center font-bold">Form No.</th>
                      <th className="px-5 py-3 text-center font-bold">Form Description</th>
                      <th className="px-4 py-3 text-center font-bold">Expiry Date</th>
                      <th className="px-4 py-3 text-center font-bold">Status</th>
                      <th className="px-4 py-3 text-center font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="divide-x divide-[#dcdcdc] bg-[#f5f5f5] text-[#222222]">
                      <td className="px-4 py-5 text-center">{displayTrnRecord.createdAt}</td>
                      <td className="px-4 py-5 text-center">GST REG-01</td>
                      <td className="px-5 py-5 text-left">Application for New Registration</td>
                      <td className="px-4 py-5 text-center">{displayTrnRecord.expiryDate}</td>
                      <td className="px-4 py-5 text-center">
                        <span className="inline-flex items-center gap-1.5">
                          <span>Draft</span>
                          <span
                            title="Application saved as draft. Click the edit button under Action to complete Part B."
                            className="inline-flex h-[16px] w-[16px] items-center justify-center rounded-full bg-[#1667b3] font-serif text-[10px] font-bold leading-none text-white"
                          >
                            i
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => navigateToView('part-b', 'business-details')}
                          title="Edit Application (Part B)"
                          aria-label="Edit Application (Part B)"
                          className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-[2px] bg-[#1e375b] text-white transition-colors hover:bg-[#142640]"
                        >
                          <Pencil className="h-4 w-4 fill-white" />
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-12">
                <h2 className="mb-2.5 text-[20px] font-normal text-[#0b1e59]">
                  Track Application Status
                </h2>
                <div className="overflow-x-auto border border-[#dcdcdc]">
                  <table className="w-full border-collapse text-[14px]">
                    <thead>
                      <tr className="divide-x divide-[#dcdcdc] border-b border-[#dcdcdc] bg-white text-[#111111]">
                        <th className="px-4 py-3 text-center font-bold">ARN</th>
                        <th className="px-4 py-3 text-center font-bold">Form No.</th>
                        <th className="px-4 py-3 text-center font-bold">Form Description</th>
                        <th className="px-4 py-3 text-center font-bold">Submission Date</th>
                        <th className="px-4 py-3 text-center font-bold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#dcdcdc]">
                      {displayTrnRecord.submittedArn && (
                        <tr className="divide-x divide-[#dcdcdc] bg-[#f5f5f5] text-[#222222]">
                          <td className="px-4 py-4 text-center font-mono font-semibold text-[#0b1e59]">
                            {displayTrnRecord.submittedArn}
                          </td>
                          <td className="px-4 py-4 text-center">GST REG-01</td>
                          <td className="px-4 py-4 text-left">Application for New Registration</td>
                          <td className="px-4 py-4 text-center">{displayTrnRecord.submittedAt}</td>
                          <td className="px-4 py-4 text-center font-medium text-[#2f6f31]">
                            Pending for Validation
                          </td>
                        </tr>
                      )}
                      {fullPortal.serviceApplications.map((app) => (
                        <tr
                          key={app.id}
                          className="divide-x divide-[#dcdcdc] bg-white text-[#222222]"
                        >
                          <td className="px-4 py-4 text-center font-mono font-semibold text-[#0b1e59]">
                            {app.arn}
                          </td>
                          <td className="px-4 py-4 text-center">{app.formType}</td>
                          <td className="px-4 py-4 text-left">{app.summary}</td>
                          <td className="px-4 py-4 text-center">{app.submittedDate}</td>
                          <td className="px-4 py-4 text-center font-medium text-[#2f6f31]">
                            {app.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* FINAL PART B ACKNOWLEDGEMENT / SUCCESS SCREEN (matches Image 10 + Training Summary) */}
          {currentView === 'acknowledgement' && (
            <div className="py-1">
              <div className="flex items-center gap-1.5 text-[18px] font-normal text-[#222222]">
                <CheckCircle2 className="h-[18px] w-[18px] fill-[#3fa63f] text-white" />
                <span>SUCCESS</span>
              </div>

              <p className="mt-1.5 text-[14px] text-[#222222]">Thank you for submission.</p>

              <p className="mt-2.5 text-[14px] leading-[1.6] text-[#222222]">
                System is verifying / validating the information submitted by you. Acknowledgment
                (ARN) will be made available at your registered email and mobile No. shortly.
              </p>

              {/* Student Training / Practice Summary Card */}
              <div className="mt-8 rounded border border-[#c7d8ee] bg-[#f6f9fe] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dbe6f5] pb-3">
                  <div className="text-sm font-semibold text-[#0b1e59]">
                    Practice Lab Completion Summary (Demo / Testing Only)
                  </div>
                  <span className="rounded bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-900">
                    Simulated Submission — Not Filed on Real GST Portal
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-[#222222] sm:grid-cols-3">
                  <div>
                    <span className="text-[#666666]">Simulated Demo ARN:</span>
                    <div className="mt-0.5 font-mono text-sm font-bold text-[#0b1e59]">
                      {displayTrnRecord.submittedArn || 'AA321126001234Z'}
                    </div>
                  </div>
                  <div>
                    <span className="text-[#666666]">Simulated Demo TRN:</span>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-[#222222]">
                      {displayTrnRecord.trn}
                    </div>
                  </div>
                  <div>
                    <span className="text-[#666666]">Verification Mode:</span>
                    <div className="mt-0.5 text-sm font-semibold text-[#2f6f31]">
                      {displayTrnRecord.submittedMethod || 'EVC'} (Completed)
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFullPortal((prev) => ({
                        ...prev,
                        loggedIn: true,
                        profile: {
                          ...prev.profile,
                          legalName: displayTrnRecord.form.legalName || prev.profile.legalName,
                          tradeName:
                            businessDetails.tradeName.trim() ||
                            displayTrnRecord.form.legalName ||
                            prev.profile.tradeName,
                          stateName: displayTrnRecord.form.stateUt || prev.profile.stateName,
                          district: displayTrnRecord.form.district || prev.profile.district,
                        },
                      }));
                      navigateToView('taxpayer-dashboard');
                    }}
                    className="h-[36px] bg-[#00B37E] px-5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-[#00996b]"
                  >
                    Go to Taxpayer Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToView('saved-applications')}
                    className="h-[36px] bg-[#1f3b6d] px-5 text-xs font-medium uppercase tracking-wide text-white hover:bg-[#162b52]"
                  >
                    View Track Application Status
                  </button>
                  <button
                    type="button"
                    onClick={handleResetPracticeSession}
                    className="h-[36px] border border-[#1f3b6d] bg-white px-5 text-xs font-medium uppercase tracking-wide text-[#1f3b6d] hover:bg-blue-50"
                  >
                    Start New Practice Registration
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        )}
      </div>

      {/* Simulated GSTN Portal Footer */}
      <footer className="mt-auto bg-[#0c2352] px-4 py-3 text-xs text-white/85">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3">
          <span>© 2026-27 TaxBros LMS — Demo GST Portal for Student Practice &amp; Testing</span>
          <span>Form GST REG-01 (Part A &amp; Part B Training Simulation)</span>
          <span>Not connected to or affiliated with gst.gov.in</span>
        </div>
      </footer>
    </div>
  );
}
