'use client';

import { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Headset,
  IdCard,
  MapPin,
  MapPinned,
  Plus,
  ShoppingCart,
  Trash2,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { getDistrictsForState } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';
import {
  GstPromoterPartnersTab,
  isValidDdMmYyyyDate,
  type PromoterPartnersState,
} from './gst-promoter-partners-tab';
import {
  GstAuthorizedSignatoryTab,
  type AuthorizedSignatoryState,
} from './gst-authorized-signatory-tab';
import {
  GstAuthorizedRepresentativeTab,
  type AuthorizedRepresentativeState,
} from './gst-authorized-representative-tab';
import {
  GstPrincipalPlaceTab,
  type PrincipalPlaceState,
} from './gst-principal-place-tab';
import {
  GstAdditionalPlacesTab,
  type AdditionalPlacesState,
} from './gst-additional-places-tab';
import {
  GstGoodsServicesTab,
  type GoodsAndServicesState,
} from './gst-goods-services-tab';
import {
  GstStateSpecificTab,
  type StateSpecificInfoState,
} from './gst-state-specific-tab';
import {
  GstAadhaarAuthTab,
  type AadhaarAuthState,
} from './gst-aadhaar-auth-tab';
import {
  GstVerificationTab,
  type VerificationFormState,
} from './gst-verification-tab';
import { GstDocumentChecklist, buildDocumentChecklist } from './gst-document-checklist';

export const CONSTITUTION_PROOF_TYPES = [
  'Partnership Deed',
  'Registration Certificate / Proof of Constitution',
  'Others',
] as const;

export type PartBTabKey =
  | 'business-details'
  | 'promoter-partners'
  | 'authorized-signatory'
  | 'authorized-representative'
  | 'principal-place'
  | 'additional-places'
  | 'goods-services'
  | 'state-specific'
  | 'aadhaar-auth'
  | 'verification';

export interface PartBTabDef {
  key: PartBTabKey;
  label: string;
}

export const PART_B_TABS: PartBTabDef[] = [
  { key: 'business-details', label: 'Business Details' },
  { key: 'promoter-partners', label: 'Promoter / Partners' },
  { key: 'authorized-signatory', label: 'Authorized Signatory' },
  { key: 'authorized-representative', label: 'Authorized Representative' },
  { key: 'principal-place', label: 'Principal Place of Business' },
  { key: 'additional-places', label: 'Additional Places of Business' },
  { key: 'goods-services', label: 'Goods and Services' },
  { key: 'state-specific', label: 'State Specific Information' },
  { key: 'aadhaar-auth', label: 'Aadhaar Authentication' },
  { key: 'verification', label: 'Verification' },
];

export const CONSTITUTION_OF_BUSINESS_OPTIONS = [
  'Foreign Company',
  'Foreign Limited Liability Partnership',
  'Government Department',
  'Hindu Undivided Family',
  'Limited Liability Partnership',
  'Local Authority',
  'Others',
  'Partnership',
  'Private Limited Company',
  'Proprietorship',
  'Public Limited Company',
  'Public Sector Undertaking',
  'Society/ Club/ Trust/ AOP',
  'Statutory Body',
  'Unlimited Company',
] as const;

export const REASON_TO_OBTAIN_REGISTRATION_OPTIONS = [
  'Crossing the Threshold',
  'Inter-State supply',
  'Liability to pay as recipient of goods or services',
  'Transfer / Succession of business',
  'Death of the Proprietor',
  'De-merger',
  'Change in constitution of business',
  'Merger /Amalgamation',
  'E-Commerce Operator',
  'Selling through e-Commerce portal',
  'Voluntary Basis',
  'Input Service Distributor only',
  'Supplies on behalf of other taxable Person',
  'SEZ Unit',
  'SEZ Developer',
  'Others',
  'Corporate Debtor undergoing the Corporate Insolvency Resolution Process with IRP/RP',
] as const;

export const EXISTING_REGISTRATION_TYPES = [
  'Central Sales Tax Registration Number',
  'Central Excise Registration Number',
  'Service Tax Registration Number',
  'State VAT Registration Number',
  'Luxury Tax Registration Number',
  'Entry Tax Registration Number',
  'Entertainment Tax Registration Number',
  'Import/Export Code Number',
  'TIN Number',
  'GSTIN',
  'Temporary ID',
  'Others',
] as const;

export interface ExistingRegistrationEntry {
  id: string;
  type: string;
  registrationNo: string;
  dateOfRegistration: string;
}

export interface BusinessDetailsFormState {
  tradeName: string;
  additionalTradeNames: string[];
  constitutionOfBusiness: string;
  district: string;
  isCasualTaxablePerson: boolean;
  optionForComposition: boolean;
  optionUnderRule14A: '' | 'Yes' | 'No';
  reasonToObtain: string;
  dateOfCommencement: string;
  dateOfLiability: string;
  existingRegistrations: ExistingRegistrationEntry[];
  /** Proof of constitution (not needed for a proprietorship). May be missing in older sessions. */
  constitutionProofType?: string;
  constitutionProofFileName?: string;
  saved: boolean;
}

export const DEFAULT_BUSINESS_DETAILS: BusinessDetailsFormState = {
  tradeName: '',
  additionalTradeNames: [],
  constitutionOfBusiness: '',
  district: '',
  isCasualTaxablePerson: false,
  optionForComposition: false,
  optionUnderRule14A: '',
  reasonToObtain: '',
  dateOfCommencement: '',
  dateOfLiability: '',
  existingRegistrations: [],
  constitutionProofType: '',
  constitutionProofFileName: '',
  saved: false,
};

interface GstPartBApplicationProps {
  legalName: string;
  pan: string;
  mobile: string;
  email: string;
  stateUt: string;
  initialDistrict: string;
  expiryDate: string;
  lastModified: string;
  activeTab: PartBTabKey;
  onSelectTab: (tab: PartBTabKey) => void;
  businessDetails: BusinessDetailsFormState;
  onChangeBusinessDetails: (updater: (prev: BusinessDetailsFormState) => BusinessDetailsFormState) => void;
  promoterPartners: PromoterPartnersState;
  onChangePromoterPartners: (updater: (prev: PromoterPartnersState) => PromoterPartnersState) => void;
  authorizedSignatory: AuthorizedSignatoryState;
  onChangeAuthorizedSignatory: (
    updater: (prev: AuthorizedSignatoryState) => AuthorizedSignatoryState,
  ) => void;
  authorizedRepresentative: AuthorizedRepresentativeState;
  onChangeAuthorizedRepresentative: (
    updater: (prev: AuthorizedRepresentativeState) => AuthorizedRepresentativeState,
  ) => void;
  principalPlace: PrincipalPlaceState;
  onChangePrincipalPlace: (
    updater: (prev: PrincipalPlaceState) => PrincipalPlaceState,
  ) => void;
  additionalPlaces: AdditionalPlacesState;
  onChangeAdditionalPlaces: (
    updater: (prev: AdditionalPlacesState) => AdditionalPlacesState,
  ) => void;
  goodsServices: GoodsAndServicesState;
  onChangeGoodsServices: (
    updater: (prev: GoodsAndServicesState) => GoodsAndServicesState,
  ) => void;
  stateSpecific: StateSpecificInfoState;
  onChangeStateSpecific: (
    updater: (prev: StateSpecificInfoState) => StateSpecificInfoState,
  ) => void;
  aadhaarAuth: AadhaarAuthState;
  onChangeAadhaarAuth: (updater: (prev: AadhaarAuthState) => AadhaarAuthState) => void;
  verification: VerificationFormState;
  onChangeVerification: (
    updater: (prev: VerificationFormState) => VerificationFormState,
  ) => void;
  onFinalSubmit: (payload: {
    method: 'EVC' | 'DSC';
    signatoryName: string;
    place: string;
  }) => void;
  onBackToSavedApplications: () => void;
}

function PartBTabIcon({ tabKey, completed }: { tabKey: PartBTabKey; completed: boolean }) {
  const cls = `mb-1.5 h-6 w-6 stroke-[1.5] ${completed ? 'text-white' : 'text-[#55606e]'}`;
  switch (tabKey) {
    case 'business-details':
      return <Briefcase className={cls} />;
    case 'promoter-partners':
      return <User className={cls} />;
    case 'authorized-signatory':
      return <UserCheck className={cls} />;
    case 'authorized-representative':
      return <Headset className={cls} />;
    case 'principal-place':
      return <MapPin className={cls} />;
    case 'additional-places':
      return <MapPinned className={cls} />;
    case 'goods-services':
      return <ShoppingCart className={cls} />;
    case 'state-specific':
      return <FileSpreadsheet className={cls} />;
    case 'aadhaar-auth':
      return <IdCard className={cls} />;
    case 'verification':
      return <CheckCircle2 className={cls} />;
  }
}

function MandatoryDot() {
  return (
    <span
      aria-hidden="true"
      className="ml-1 inline-block h-[7px] w-[7px] -translate-y-[3px] rounded-full bg-[#e50000]"
    />
  );
}

function InfoCircle({ title }: { title?: string }) {
  return (
    <span
      title={title}
      aria-hidden="true"
      className="inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full bg-[#222222] font-serif text-[10px] font-bold leading-none text-white"
    >
      i
    </span>
  );
}

function GstToggleSwitch({
  checked,
  onChange,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  id: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative mt-1.5 inline-flex h-[30px] w-[58px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors focus:outline-none ${
        checked ? 'bg-[#23406e]' : 'bg-[#767676]'
      }`}
    >
      <span
        className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-[28px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

function parseDdMmYyyyTimestamp(val: string): number | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(val.trim());
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
}

function DateInputWithPicker({
  id,
  value,
  onChange,
  prefixLabel,
  hasError,
}: {
  id: string;
  value: string;
  onChange: (nextValue: string) => void;
  prefixLabel?: string;
  hasError?: boolean;
}) {
  const hiddenDateRef = useRef<HTMLInputElement | null>(null);

  const handleNativeDatePick = (isoValue: string) => {
    if (!isoValue) return;
    const [yyyy, mm, dd] = isoValue.split('-');
    if (yyyy && mm && dd) {
      onChange(`${dd}/${mm}/${yyyy}`);
    }
  };

  return (
    <div className="flex">
      {prefixLabel && (
        <span className="inline-flex h-[38px] shrink-0 items-center border border-r-0 border-[#cccccc] bg-[#eeeeee] px-3 text-[13px] text-[#333333]">
          {prefixLabel}
        </span>
      )}
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw.length < value.length) {
            onChange(raw);
            return;
          }
          const digits = raw.replace(/\D/g, '').slice(0, 8);
          const formatted =
            digits.length <= 2
              ? digits
              : digits.length <= 4
                ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                : `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
          onChange(formatted);
        }}
        placeholder="DD/MM/YYYY"
        maxLength={10}
        className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
          hasError ? 'border-[#e50000]' : 'border-[#cccccc]'
        }`}
      />
      <button
        type="button"
        onClick={() => {
          if (hiddenDateRef.current?.showPicker) {
            hiddenDateRef.current.showPicker();
          } else {
            hiddenDateRef.current?.focus();
          }
        }}
        title="Pick date"
        className=" relative inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center border border-l-0 border-[#cccccc] bg-[#eeeeee] text-[#444444] hover:bg-[#e2e2e2]"
      >
        <Calendar className="h-4 w-4" />
        <input
          ref={hiddenDateRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => handleNativeDatePick(e.target.value)}
          className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
        />
      </button>
    </div>
  );
}

export function GstPartBApplication({
  legalName,
  pan,
  mobile,
  email,
  stateUt,
  initialDistrict,
  expiryDate,
  lastModified,
  activeTab,
  onSelectTab,
  businessDetails,
  onChangeBusinessDetails,
  promoterPartners,
  onChangePromoterPartners,
  authorizedSignatory,
  onChangeAuthorizedSignatory,
  authorizedRepresentative,
  onChangeAuthorizedRepresentative,
  principalPlace,
  onChangePrincipalPlace,
  additionalPlaces,
  onChangeAdditionalPlaces,
  goodsServices,
  onChangeGoodsServices,
  stateSpecific,
  onChangeStateSpecific,
  aadhaarAuth,
  onChangeAadhaarAuth,
  verification,
  onChangeVerification,
  onFinalSubmit,
  onBackToSavedApplications,
}: GstPartBApplicationProps) {
  const { toast } = useToast();
  const [additionalTradeDraft, setAdditionalTradeDraft] = useState('');
  const [existingDraft, setExistingDraft] = useState({
    type: '',
    registrationNo: '',
    dateOfRegistration: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const constitutionProofInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveState = stateUt || 'Kerala';
  const stateDistricts = useMemo(() => getDistrictsForState(effectiveState), [effectiveState]);
  const selectedDistrict = businessDetails.district || initialDistrict || '';

  const linkedPromoter = useMemo(() => {
    if (
      promoterPartners.current.alsoAuthorizedSignatory &&
      promoterPartners.current.firstName.trim()
    ) {
      return promoterPartners.current;
    }
    return promoterPartners.savedList.find((p) => p.alsoAuthorizedSignatory) ?? null;
  }, [promoterPartners]);

  const hasStateSpecificData = Boolean(
    stateSpecific.ptEmployeeCode.trim() ||
      stateSpecific.ptRegistrationCertNo.trim() ||
      stateSpecific.stateExciseLicenseNo.trim() ||
      stateSpecific.exciseLicenseHolderName.trim(),
  );

  const completedTabs = useMemo(() => {
    const map: Partial<Record<PartBTabKey, boolean>> = {};
    if (businessDetails.saved) map['business-details'] = true;
    if (promoterPartners.saved) map['promoter-partners'] = true;
    if (authorizedSignatory.saved) map['authorized-signatory'] = true;
    if (authorizedRepresentative.saved && authorizedRepresentative.hasRepresentative) {
      map['authorized-representative'] = true;
    }
    if (principalPlace.saved) map['principal-place'] = true;
    if (additionalPlaces.saved && principalPlace.haveAdditionalPlace) {
      map['additional-places'] = true;
    }
    if (goodsServices.saved) map['goods-services'] = true;
    if (stateSpecific.saved && hasStateSpecificData) map['state-specific'] = true;
    if (aadhaarAuth.saved) map['aadhaar-auth'] = true;
    if (verification.saved) map['verification'] = true;
    return map;
  }, [
    businessDetails.saved,
    promoterPartners.saved,
    authorizedSignatory.saved,
    authorizedRepresentative.saved,
    authorizedRepresentative.hasRepresentative,
    principalPlace.saved,
    principalPlace.haveAdditionalPlace,
    additionalPlaces.saved,
    goodsServices.saved,
    stateSpecific.saved,
    hasStateSpecificData,
    aadhaarAuth.saved,
    verification.saved,
  ]);

  const profilePercentage = useMemo(() => {
    const weights: Record<PartBTabKey, number> = {
      'business-details': 25,
      'promoter-partners': 30,
      'authorized-signatory': 24,
      'authorized-representative': 0,
      'principal-place': 17,
      'additional-places': 0,
      'goods-services': 2,
      'state-specific': 0,
      'aadhaar-auth': 1,
      verification: 1,
    };
    let total = 0;
    for (const tab of PART_B_TABS) {
      if (completedTabs[tab.key]) {
        total += weights[tab.key];
      }
    }
    return Math.min(100, total);
  }, [completedTabs]);

  const incompleteMandatoryTabs = useMemo(() => {
    const requiredKeys: Array<{ key: PartBTabKey; label: string }> = [
      { key: 'business-details', label: 'Business Details' },
      { key: 'promoter-partners', label: 'Promoter / Partners' },
      { key: 'authorized-signatory', label: 'Authorized Signatory' },
      { key: 'principal-place', label: 'Principal Place of Business' },
      { key: 'aadhaar-auth', label: 'Aadhaar Authentication' },
    ];
    return requiredKeys.filter((item) => !completedTabs[item.key]);
  }, [completedTabs]);

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleAddAdditionalTradeName = () => {
    const trimmed = additionalTradeDraft.trim();
    if (!trimmed) return;
    onChangeBusinessDetails((prev) => ({
      ...prev,
      additionalTradeNames: [...prev.additionalTradeNames, trimmed],
    }));
    setAdditionalTradeDraft('');
  };

  const handleRemoveAdditionalTradeName = (idx: number) => {
    onChangeBusinessDetails((prev) => ({
      ...prev,
      additionalTradeNames: prev.additionalTradeNames.filter((_, i) => i !== idx),
    }));
  };

  const handleAddExistingRegistration = () => {
    const regErrors: Record<string, string> = {};
    if (!existingDraft.type) {
      regErrors.existingType = 'Select Type of Registration.';
    }
    if (!existingDraft.registrationNo.trim()) {
      regErrors.existingRegNo = 'Enter Registration No.';
    }
    if (!existingDraft.dateOfRegistration.trim()) {
      regErrors.existingRegDate = 'Enter Date of Registration.';
    }
    if (Object.keys(regErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...regErrors }));
      return;
    }

    onChangeBusinessDetails((prev) => ({
      ...prev,
      existingRegistrations: [
        ...prev.existingRegistrations,
        {
          id: `${Date.now()}`,
          type: existingDraft.type,
          registrationNo: existingDraft.registrationNo.trim(),
          dateOfRegistration: existingDraft.dateOfRegistration.trim(),
        },
      ],
    }));
    setExistingDraft({ type: '', registrationNo: '', dateOfRegistration: '' });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.existingType;
      delete next.existingRegNo;
      delete next.existingRegDate;
      return next;
    });
  };

  const needsConstitutionProof =
    Boolean(businessDetails.constitutionOfBusiness) &&
    businessDetails.constitutionOfBusiness !== 'Proprietorship';

  const handleConstitutionProofUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed =
      file.type === 'application/pdf' || file.type === 'image/jpeg' || /\.(pdf|jpe?g)$/i.test(file.name);
    if (!allowed) {
      setErrors((prev) => ({ ...prev, constitutionProof: 'File with PDF or JPEG format is only allowed.' }));
      e.target.value = '';
      return;
    }
    if (file.size > 1024 * 1024) {
      setErrors((prev) => ({ ...prev, constitutionProof: 'Maximum file size for upload is 1 MB.' }));
      e.target.value = '';
      return;
    }
    onChangeBusinessDetails((prev) => ({ ...prev, constitutionProofFileName: file.name }));
    clearError('constitutionProof');
  };

  const handleSaveAndContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!businessDetails.constitutionOfBusiness) {
      nextErrors.constitutionOfBusiness = 'Please select Constitution of Business.';
    }
    if (stateDistricts.length > 0 && !selectedDistrict) {
      nextErrors.district = 'Please select District.';
    }
    if (needsConstitutionProof) {
      if (!businessDetails.constitutionProofType) {
        nextErrors.constitutionProofType = 'Please select the type of document.';
      }
      if (!businessDetails.constitutionProofFileName) {
        nextErrors.constitutionProof = 'Please upload the proof of constitution of business.';
      }
    }
    if (!businessDetails.optionUnderRule14A) {
      nextErrors.optionUnderRule14A = 'Please select Yes or No for Rule 14A.';
    }
    if (!businessDetails.reasonToObtain) {
      nextErrors.reasonToObtain = 'Please select Reason to obtain registration.';
    }
    if (!businessDetails.dateOfCommencement.trim()) {
      nextErrors.dateOfCommencement = 'Please enter Date of commencement of Business.';
    } else if (!isValidDdMmYyyyDate(businessDetails.dateOfCommencement)) {
      nextErrors.dateOfCommencement = 'Enter valid date in DD/MM/YYYY format.';
    }
    if (!businessDetails.dateOfLiability.trim()) {
      nextErrors.dateOfLiability = 'Please enter Date on which liability to register arises.';
    } else if (!isValidDdMmYyyyDate(businessDetails.dateOfLiability)) {
      nextErrors.dateOfLiability = 'Enter valid date in DD/MM/YYYY format.';
    } else {
      const commTs = parseDdMmYyyyTimestamp(businessDetails.dateOfCommencement);
      const liabTs = parseDdMmYyyyTimestamp(businessDetails.dateOfLiability);
      if (commTs !== null && liabTs !== null && liabTs < commTs) {
        nextErrors.dateOfLiability =
          'Liability date cannot be earlier than Date of commencement of Business.';
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast({
        title: 'Validation Error',
        description: 'Please complete all mandatory fields marked with red dot.',
        variant: 'destructive',
      });
      return;
    }

    onChangeBusinessDetails((prev) => ({
      ...prev,
      district: selectedDistrict,
      saved: true,
    }));

    toast({
      title: 'Business Details Saved',
      description: 'Part B — Business Details saved successfully.',
    });
    onSelectTab('promoter-partners');
  };

  return (
    <div className="space-y-3">
      {/* Thin Alert Bell Strip with Aadhaar advisory ticker (matches Image 4) */}
      <div className="flex items-center gap-2.5 overflow-hidden bg-[#f2e7cb] px-3 py-1.5 text-xs">
        <Bell className="h-3.5 w-3.5 shrink-0 fill-[#d9261c] text-[#d9261c]" />
        <span className="truncate font-semibold text-[#b82018]">
          Mobile number/e-mail id linked with Aadhaar can be verified at{' '}
          <span className="text-[#165996]">
            https://resident.uidai.gov.in/verify-email-mobile
          </span>{' '}
          . Please wait 60 seconds before regenerating the OTP for Aadhaar authentication on GST
          portal.
        </span>
      </div>

      {/* Golden-Yellow Application Summary Banner */}
      <div className="grid grid-cols-2 gap-4 bg-[#e9d76b] px-6 py-4 text-[#1a1a1a] sm:grid-cols-4">
        <div>
          <div className="text-[14px] text-[#222222]">Application Type</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[18px] font-normal text-[#111111]">
            <span>New Registration</span>
            <span className="rounded bg-[#0b1e59]/10 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#0b1e59]">
              Demo / Practice
            </span>
          </div>
        </div>
        <div>
          <div className="text-[14px] text-[#222222]">Due Date to Complete</div>
          <div className="mt-1 text-[18px] font-normal text-[#111111]">{expiryDate}</div>
        </div>
        <div>
          <div className="text-[14px] text-[#222222]">Last Modified</div>
          <div className="mt-1 text-[18px] font-normal text-[#111111]">{lastModified}</div>
        </div>
        <div>
          <div className="text-[14px] text-[#222222]">Profile</div>
          <div className="mt-1 text-[18px] font-normal text-[#111111]">{profilePercentage}%</div>
        </div>
      </div>

      {/* 10-Tab Part B Bar (completed = dark navy + white checkmark, active = pure white) */}
      <div className="overflow-x-auto border border-[#b9c1cb] bg-[#dce2ea]">
        <div className="grid min-w-[940px] grid-cols-10 divide-x divide-[#b9c1cb]">
          {PART_B_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            const isCompleted = Boolean(completedTabs[tab.key]) && !isActive;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSelectTab(tab.key)}
                className={`relative flex min-h-[92px] flex-col items-center justify-center px-2 py-2.5 text-center text-[11.5px] leading-tight transition-colors ${
                  isCompleted
                    ? 'bg-[#1f3b6d] font-normal text-white hover:bg-[#19315b]'
                    : isActive
                      ? 'bg-white font-medium text-[#111111]'
                      : 'bg-[#e3e8ee] text-[#222222] hover:bg-[#edf1f5]'
                }`}
              >
                {isCompleted && (
                  <Check className="absolute top-1.5 right-1.5 h-4 w-4 stroke-[3] text-white" />
                )}
                <PartBTabIcon tabKey={tab.key} completed={isCompleted} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main White Form Card */}
      <div className="border border-[#d8dde5] bg-white px-5 py-5 sm:px-7 sm:py-6">
        {activeTab === 'business-details' ? (
          <form onSubmit={handleSaveAndContinue} noValidate>
            <div className="flex justify-end text-[12.5px] text-[#222222]">
              <span className="inline-flex items-center">
                <span className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full bg-[#e50000]" />
                indicates mandatory fields
              </span>
            </div>

            <div className="mt-1 border-b border-[#dcdcdc] pb-2">
              <h2 className="text-[18px] font-normal text-[#0b1e59]">Details of your Business</h2>
            </div>

            {/* Read-only Legal Name / PAN / PAN Creation Date box */}
            <div className="mt-3 grid grid-cols-1 gap-4 bg-[#efefef] px-4 py-4 md:grid-cols-3">
              <div>
                <div className="text-[13.5px] text-[#222222]">Legal Name of the Business</div>
                <div className="mt-1.5 text-[14px] font-semibold text-[#111111]">
                  {legalName || 'DEMO ENTERPRISE'}
                </div>
              </div>
              <div>
                <div className="text-[13.5px] text-[#222222]">Permanent Account Number (PAN)</div>
                <div className="mt-1.5 font-mono text-[14px] font-semibold text-[#111111]">
                  {pan || 'ABCDE1234X'}
                </div>
              </div>
              <div>
                <div className="text-[13.5px] text-[#222222]">Date of Creation of PAN</div>
                <div className="mt-1.5 text-[14px] font-bold text-[#111111]">
                  Pan date not available
                </div>
              </div>
            </div>

            {/* Trade Name & Constitution of Business */}
            <div className="mt-4 grid grid-cols-1 gap-6 px-4 md:grid-cols-12">
              <div className="md:col-span-5">
                <label
                  htmlFor="partb-trade-name"
                  className="mb-1.5 block text-[13.5px] text-[#222222]"
                >
                  Trade Name
                </label>
                <input
                  id="partb-trade-name"
                  type="text"
                  value={businessDetails.tradeName}
                  onChange={(e) =>
                    onChangeBusinessDetails((prev) => ({ ...prev, tradeName: e.target.value }))
                  }
                  placeholder="Enter Trade Name"
                  className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
                />
              </div>

              <div className="md:col-span-5 md:col-start-6">
                <label
                  htmlFor="partb-constitution"
                  className="mb-1.5 block text-[13.5px] text-[#222222]"
                >
                  Constitution of Business (Select Appropriate)
                  <MandatoryDot />
                </label>
                <select
                  id="partb-constitution"
                  value={businessDetails.constitutionOfBusiness}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeBusinessDetails((prev) => ({
                      ...prev,
                      constitutionOfBusiness: val,
                    }));
                    clearError('constitutionOfBusiness');
                  }}
                  className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                    errors.constitutionOfBusiness ? 'border-[#e50000]' : 'border-[#cccccc]'
                  }`}
                >
                  <option value="">Select</option>
                  {CONSTITUTION_OF_BUSINESS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {errors.constitutionOfBusiness && (
                  <p className="mt-1 text-xs text-[#d9534f]">{errors.constitutionOfBusiness}</p>
                )}
              </div>
            </div>

            {/* Additional Trade Name */}
            <div className="mt-5 bg-[#f5f5f5] px-4 py-4">
              <label
                htmlFor="partb-additional-trade-name"
                className="mb-1.5 block text-[13.5px] text-[#222222]"
              >
                Additional Trade Name
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  id="partb-additional-trade-name"
                  type="text"
                  disabled={!businessDetails.tradeName.trim()}
                  value={additionalTradeDraft}
                  onChange={(e) => setAdditionalTradeDraft(e.target.value)}
                  placeholder="Enter Trade Name"
                  className="h-[38px] w-full max-w-[340px] border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none disabled:bg-[#e6e6e6]"
                />
                <button
                  type="button"
                  disabled={!additionalTradeDraft.trim()}
                  onClick={handleAddAdditionalTradeName}
                  className="inline-flex h-[38px] items-center gap-1 bg-[#23406e] px-5 text-[13px] font-medium uppercase text-white transition-colors hover:bg-[#1a3054] disabled:cursor-not-allowed disabled:bg-[#a9b4c7]"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                  ADD
                </button>
                <button
                  type="button"
                  disabled={!additionalTradeDraft}
                  onClick={() => setAdditionalTradeDraft('')}
                  className="inline-flex h-[38px] items-center gap-1 border border-[#cccccc] bg-white px-4 text-[13px] uppercase text-[#555555] hover:bg-gray-50 disabled:cursor-not-allowed disabled:text-[#aaaaaa]"
                >
                  <X className="h-3.5 w-3.5" />
                  CANCEL
                </button>
              </div>

              {businessDetails.additionalTradeNames.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {businessDetails.additionalTradeNames.map((name, idx) => (
                    <span
                      key={`${name}-${idx}`}
                      className="inline-flex items-center gap-2 rounded border border-[#c8d4e6] bg-white px-3 py-1 text-xs text-[#1c367e]"
                    >
                      {name}
                      <button
                        type="button"
                        onClick={() => handleRemoveAdditionalTradeName(idx)}
                        className="text-red-600 hover:text-red-800"
                        title="Remove"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Name of the State & District */}
            <div className="mt-5 grid grid-cols-1 gap-6 px-4 md:grid-cols-12">
              <div className="md:col-span-5">
                <div className="text-[13.5px] text-[#222222]">Name of the State</div>
                <div className="mt-2 text-[14px] text-[#111111]">{effectiveState}</div>
              </div>

              <div className="md:col-span-5 md:col-start-6">
                <label
                  htmlFor="partb-district"
                  className="mb-1.5 block text-[13.5px] text-[#222222]"
                >
                  District
                  <MandatoryDot />
                </label>
                <select
                  id="partb-district"
                  value={selectedDistrict}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeBusinessDetails((prev) => ({ ...prev, district: val }));
                    clearError('district');
                  }}
                  className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                    errors.district ? 'border-[#e50000]' : 'border-[#cccccc]'
                  }`}
                >
                  <option value="">Select</option>
                  {stateDistricts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                {errors.district && (
                  <p className="mt-1 text-xs text-[#d9534f]">{errors.district}</p>
                )}
              </div>
            </div>

            {/* Casual Taxable Person toggle */}
            <div className="mt-5 bg-[#f5f5f5] px-4 py-4">
              <div className="max-w-sm">
                <label
                  htmlFor="toggle-casual"
                  className="inline-flex items-center gap-1.5 text-[13.5px] leading-snug text-[#222222]"
                >
                  <span>Are you applying for registration as a casual taxable person?</span>
                  <InfoCircle title="Select Yes only if supplying occasionally in a State/UT where you have no fixed place of business." />
                </label>
                <div>
                  <GstToggleSwitch
                    id="toggle-casual"
                    checked={businessDetails.isCasualTaxablePerson}
                    onChange={(next) =>
                      onChangeBusinessDetails((prev) => ({
                        ...prev,
                        isCasualTaxablePerson: next,
                        optionForComposition: next ? false : prev.optionForComposition,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* Option For Composition toggle */}
            <div className="mt-3 px-4 py-3">
              <label
                htmlFor="toggle-composition"
                className="inline-flex items-center gap-1.5 text-[13.5px] text-[#222222]"
              >
                <span>Option For Composition</span>
                <InfoCircle title="Opt for Composition Levy under Section 10 of the CGST Act." />
              </label>
              <div>
                <GstToggleSwitch
                  id="toggle-composition"
                  checked={businessDetails.optionForComposition}
                  onChange={(next) =>
                    onChangeBusinessDetails((prev) => ({
                      ...prev,
                      optionForComposition: next,
                      isCasualTaxablePerson: next ? false : prev.isCasualTaxablePerson,
                    }))
                  }
                />
              </div>
            </div>

            {/* Option for registration under Rule 14A */}
            <div className="mt-3 bg-[#f5f5f5] px-4 py-4">
              <div className="text-[13.5px] text-[#222222]">
                Option for registration under Rule 14A
                <MandatoryDot />
              </div>

              <div className="mt-2.5 flex items-center gap-6">
                {(['Yes', 'No'] as const).map((choice) => {
                  const selected = businessDetails.optionUnderRule14A === choice;
                  return (
                    <label
                      key={choice}
                      className="inline-flex cursor-pointer items-center gap-2 text-[13.5px] text-[#222222]"
                    >
                      <input
                        type="radio"
                        name="rule14a"
                        checked={selected}
                        onChange={() => {
                          onChangeBusinessDetails((prev) => ({
                            ...prev,
                            optionUnderRule14A: choice,
                          }));
                          clearError('optionUnderRule14A');
                        }}
                        className="sr-only"
                      />
                      <span
                        className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border ${
                          selected ? 'border-[#23406e] bg-white' : 'border-[#bbbbbb] bg-white'
                        }`}
                      >
                        {selected && (
                          <span className="h-[9px] w-[9px] rounded-full bg-[#3fa63f]" />
                        )}
                      </span>
                      <span>{choice}</span>
                    </label>
                  );
                })}
              </div>
              {errors.optionUnderRule14A && (
                <p className="mt-1 text-xs text-[#d9534f]">{errors.optionUnderRule14A}</p>
              )}

              <div className="mt-3 flex items-start gap-1.5 text-[13px] leading-[1.6] text-[#111111]">
                <span className="mt-0.5">
                  <InfoCircle />
                </span>
                <span>
                  You may avail option under Rule 14A if the ITC to be passed on is less than or
                  equal to 2.5 lakhs per month, otherwise please click on{' '}
                  <strong>&apos;No&apos;</strong>. Further, to avail said option, Aadhaar
                  Authentication is mandatory. Please note that by filing this application under
                  Rule 14A, you are also declaring that the aforesaid business shall abide by the
                  conditions and restrictions specified in the Act or the rules for opting to
                  register under Rule 14A.
                </span>
              </div>
            </div>

            {/* Reason to obtain registration + Dates */}
            <div className="mt-5 grid grid-cols-1 gap-5 px-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="partb-reason"
                  className="mb-1.5 block text-[13.5px] text-[#222222]"
                >
                  Reason to obtain registration
                  <MandatoryDot />
                </label>
                <select
                  id="partb-reason"
                  value={businessDetails.reasonToObtain}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeBusinessDetails((prev) => ({ ...prev, reasonToObtain: val }));
                    clearError('reasonToObtain');
                  }}
                  className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                    errors.reasonToObtain ? 'border-[#e50000]' : 'border-[#cccccc]'
                  }`}
                >
                  <option value="">Select</option>
                  {REASON_TO_OBTAIN_REGISTRATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {errors.reasonToObtain && (
                  <p className="mt-1 text-xs text-[#d9534f]">{errors.reasonToObtain}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="partb-commencement-date"
                  className="mb-1.5 block text-[13.5px] text-[#222222]"
                >
                  Date of commencement of Business
                  <MandatoryDot />
                </label>
                <DateInputWithPicker
                  id="partb-commencement-date"
                  prefixLabel="From"
                  value={businessDetails.dateOfCommencement}
                  hasError={Boolean(errors.dateOfCommencement)}
                  onChange={(val) => {
                    onChangeBusinessDetails((prev) => ({ ...prev, dateOfCommencement: val }));
                    clearError('dateOfCommencement');
                  }}
                />
                {errors.dateOfCommencement && (
                  <p className="mt-1 text-xs text-[#d9534f]">{errors.dateOfCommencement}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="partb-liability-date"
                  className="mb-1.5 block text-[13.5px] text-[#222222]"
                >
                  Date on which liability to register arises
                  <MandatoryDot />
                </label>
                <DateInputWithPicker
                  id="partb-liability-date"
                  value={businessDetails.dateOfLiability}
                  hasError={Boolean(errors.dateOfLiability)}
                  onChange={(val) => {
                    onChangeBusinessDetails((prev) => ({ ...prev, dateOfLiability: val }));
                    clearError('dateOfLiability');
                  }}
                />
                {errors.dateOfLiability && (
                  <p className="mt-1 text-xs text-[#d9534f]">{errors.dateOfLiability}</p>
                )}
              </div>
            </div>

            {/* Indicate Existing Registrations */}
            <div className="mt-6">
              <div className="border-b border-[#dcdcdc] px-4 pb-1.5">
                <h3 className="text-[16px] font-normal text-[#0b1e59]">
                  Indicate Existing Registrations
                </h3>
              </div>

              <div className="mt-1 bg-[#f5f5f5] px-4 py-4">
                <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <label
                      htmlFor="existing-reg-type"
                      className="mb-1.5 block text-[13px] text-[#222222]"
                    >
                      Type of Registration
                    </label>
                    <select
                      id="existing-reg-type"
                      value={existingDraft.type}
                      onChange={(e) => {
                        setExistingDraft((prev) => ({ ...prev, type: e.target.value }));
                        clearError('existingType');
                      }}
                      className={`h-[38px] w-full border bg-white px-3 text-[13px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                        errors.existingType ? 'border-[#e50000]' : 'border-[#cccccc]'
                      }`}
                    >
                      <option value="">Select</option>
                      {EXISTING_REGISTRATION_TYPES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor="existing-reg-no"
                      className="mb-1.5 block text-[13px] text-[#222222]"
                    >
                      Registration No.
                      <MandatoryDot />
                    </label>
                    <input
                      id="existing-reg-no"
                      type="text"
                      value={existingDraft.registrationNo}
                      onChange={(e) => {
                        setExistingDraft((prev) => ({ ...prev, registrationNo: e.target.value }));
                        clearError('existingRegNo');
                      }}
                      className={`h-[38px] w-full border bg-white px-3 text-[13px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                        errors.existingRegNo ? 'border-[#e50000]' : 'border-[#cccccc]'
                      }`}
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor="existing-reg-date"
                      className="mb-1.5 block text-[13px] text-[#222222]"
                    >
                      Date of Registration
                      <MandatoryDot />
                    </label>
                    <DateInputWithPicker
                      id="existing-reg-date"
                      value={existingDraft.dateOfRegistration}
                      hasError={Boolean(errors.existingRegDate)}
                      onChange={(val) => {
                        setExistingDraft((prev) => ({ ...prev, dateOfRegistration: val }));
                        clearError('existingRegDate');
                      }}
                    />
                  </div>

                  <div className="flex items-center gap-2 md:col-span-3">
                    <button
                      type="button"
                      onClick={handleAddExistingRegistration}
                      className="inline-flex h-[38px] items-center gap-1 bg-[#23406e] px-4 text-[13px] font-medium uppercase text-white hover:bg-[#1a3054]"
                    >
                      <Plus className="h-4 w-4 stroke-[2.5]" />
                      ADD
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExistingDraft({ type: '', registrationNo: '', dateOfRegistration: '' });
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.existingType;
                          delete next.existingRegNo;
                          delete next.existingRegDate;
                          return next;
                        });
                      }}
                      className="inline-flex h-[38px] items-center gap-1 border border-[#bbbbbb] bg-white px-4 text-[13px] uppercase text-[#222222] hover:bg-gray-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      CANCEL
                    </button>
                  </div>
                </div>

                {(errors.existingType || errors.existingRegNo || errors.existingRegDate) && (
                  <p className="mt-2 text-xs text-[#d9534f]">
                    {[errors.existingType, errors.existingRegNo, errors.existingRegDate]
                      .filter(Boolean)
                      .join(' ')}
                  </p>
                )}

                {businessDetails.existingRegistrations.length > 0 && (
                  <div className="mt-4 overflow-x-auto border border-[#dcdcdc] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#dcdcdc] bg-[#eef1f5] text-[#222222]">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Type of Registration</th>
                          <th className="px-3 py-2 font-semibold">Registration No.</th>
                          <th className="px-3 py-2 font-semibold">Date of Registration</th>
                          <th className="px-3 py-2 text-center font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {businessDetails.existingRegistrations.map((entry) => (
                          <tr key={entry.id} className="border-t border-[#eaeaea]">
                            <td className="px-3 py-2">{entry.type}</td>
                            <td className="px-3 py-2 font-mono">{entry.registrationNo}</td>
                            <td className="px-3 py-2">{entry.dateOfRegistration}</td>
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  onChangeBusinessDetails((prev) => ({
                                    ...prev,
                                    existingRegistrations: prev.existingRegistrations.filter(
                                      (item) => item.id !== entry.id,
                                    ),
                                  }))
                                }
                                className="inline-flex items-center justify-center rounded p-1 text-red-600 hover:bg-red-50"
                                title="Delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Document Upload: proof of constitution (not for a proprietorship) */}
            {needsConstitutionProof && (
              <div className="mt-6">
                <div className="border-b border-[#dcdcdc] pb-1.5">
                  <h3 className="text-[17px] font-normal text-[#111111]">Document Upload</h3>
                </div>
                <div className="mt-3 max-w-[540px] space-y-2.5 px-1">
                  <label htmlFor="partb-constitution-proof" className="block text-[13.5px] text-[#222222]">
                    Proof of Constitution of Business
                    <span className="ml-1 inline-block h-[6px] w-[6px] -translate-y-[2px] rounded-full bg-[#e50000]" />
                  </label>
                  <select
                    id="partb-constitution-proof"
                    value={businessDetails.constitutionProofType ?? ''}
                    onChange={(e) => {
                      const value = e.target.value;
                      onChangeBusinessDetails((prev) => ({ ...prev, constitutionProofType: value }));
                      clearError('constitutionProofType');
                    }}
                    className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] ${
                      errors.constitutionProofType ? 'border-[#e50000]' : 'border-[#cccccc]'
                    }`}
                  >
                    <option value="">Select</option>
                    {CONSTITUTION_PROOF_TYPES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  {errors.constitutionProofType && (
                    <p className="text-xs text-[#d9534f]">{errors.constitutionProofType}</p>
                  )}
                  <p className="text-[12.5px] text-[#333333]">ⓘ File with PDF or JPEG format is only allowed.</p>
                  <p className="text-[12.5px] text-[#333333]">ⓘ Maximum file size for upload is 1 MB</p>
                  <input
                    ref={constitutionProofInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                    onChange={handleConstitutionProofUpload}
                    className="sr-only"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => constitutionProofInputRef.current?.click()}
                      className="rounded-[2px] border border-[#999999] bg-[#efefef] px-3 py-1 text-[12.5px] text-[#222222] hover:bg-[#e4e4e4]"
                    >
                      Choose file
                    </button>
                    <span className="text-[12.5px] text-[#222222]">
                      {businessDetails.constitutionProofFileName || 'No file chosen'}
                    </span>
                    {!businessDetails.constitutionProofFileName && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeBusinessDetails((prev) => ({
                            ...prev,
                            constitutionProofFileName: 'partnership_deed_demo.pdf',
                          }));
                          clearError('constitutionProof');
                        }}
                        className="ml-2 text-xs text-[#1f5d9c] hover:underline"
                      >
                        (Attach sample PDF)
                      </button>
                    )}
                  </div>
                  {errors.constitutionProof && (
                    <p className="text-xs text-[#d9534f]">{errors.constitutionProof}</p>
                  )}
                </div>
              </div>
            )}

            {/* Bottom Action Buttons: BACK & SAVE & CONTINUE */}
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onBackToSavedApplications}
                className="h-[40px] min-w-[100px] border border-[#aaaaaa] bg-white px-6 text-[13.5px] uppercase text-[#222222] hover:bg-gray-50"
              >
                BACK
              </button>
              <button
                type="submit"
                className="h-[40px] bg-[#23406e] px-6 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#1a3054]"
              >
                SAVE &amp; CONTINUE
              </button>
            </div>
          </form>
        ) : activeTab === 'promoter-partners' ? (
          <GstPromoterPartnersTab
            constitutionOfBusiness={businessDetails.constitutionOfBusiness}
            partAPan={pan}
            partAMobile={mobile}
            partAEmail={email}
            partAState={effectiveState}
            partADistrict={selectedDistrict}
            state={promoterPartners}
            onChange={onChangePromoterPartners}
            onBack={() => onSelectTab('business-details')}
            onSaveAndContinue={() => onSelectTab('authorized-signatory')}
          />
        ) : activeTab === 'authorized-signatory' ? (
          <GstAuthorizedSignatoryTab
            constitutionOfBusiness={businessDetails.constitutionOfBusiness}
            linkedPromoter={linkedPromoter}
            state={authorizedSignatory}
            onChange={onChangeAuthorizedSignatory}
            onBack={() => onSelectTab('promoter-partners')}
            onSaveAndContinue={() => onSelectTab('authorized-representative')}
          />
        ) : activeTab === 'authorized-representative' ? (
          <GstAuthorizedRepresentativeTab
            state={authorizedRepresentative}
            onChange={onChangeAuthorizedRepresentative}
            onBack={() => onSelectTab('authorized-signatory')}
            onSaveAndContinue={() => onSelectTab('principal-place')}
          />
        ) : activeTab === 'principal-place' ? (
          <GstPrincipalPlaceTab
            stateUt={effectiveState}
            defaultDistrict={selectedDistrict}
            defaultEmail={promoterPartners.current.email || email}
            defaultMobile={promoterPartners.current.mobile || mobile}
            state={principalPlace}
            onChange={onChangePrincipalPlace}
            onBack={() => onSelectTab('authorized-representative')}
            onSaveAndContinue={() => onSelectTab('additional-places')}
          />
        ) : activeTab === 'additional-places' ? (
          <GstAdditionalPlacesTab
            stateUt={effectiveState}
            haveAdditionalPlace={principalPlace.haveAdditionalPlace}
            state={additionalPlaces}
            onChange={onChangeAdditionalPlaces}
            onBack={() => onSelectTab('principal-place')}
            onContinue={() => onSelectTab('goods-services')}
          />
        ) : activeTab === 'goods-services' ? (
          <GstGoodsServicesTab
            state={goodsServices}
            onChange={onChangeGoodsServices}
            onBack={() => onSelectTab('additional-places')}
            onSaveAndContinue={() => onSelectTab('state-specific')}
          />
        ) : activeTab === 'state-specific' ? (
          <GstStateSpecificTab
            state={stateSpecific}
            onChange={onChangeStateSpecific}
            onBack={() => onSelectTab('goods-services')}
            onSaveAndContinue={() => onSelectTab('aadhaar-auth')}
          />
        ) : activeTab === 'aadhaar-auth' ? (
          <GstAadhaarAuthTab
            fallbackLegalName={legalName}
            fallbackEmail={email}
            fallbackMobile={mobile}
            promoterPartners={promoterPartners}
            authorizedSignatory={authorizedSignatory}
            state={aadhaarAuth}
            onChange={onChangeAadhaarAuth}
            onBack={() => onSelectTab('state-specific')}
            onSaveAndContinue={() => onSelectTab('verification')}
          />
        ) : (
          <>
          <GstDocumentChecklist
            rows={buildDocumentChecklist({
              constitutionOfBusiness: businessDetails.constitutionOfBusiness,
              constitutionProofFileName: businessDetails.constitutionProofFileName ?? '',
              promoterPartners,
              authorizedSignatory,
              principalPlace,
            })}
            onJumpToTab={onSelectTab}
          />
          <GstVerificationTab
            fallbackLegalName={legalName}
            currentDate={lastModified}
            promoterPartners={promoterPartners}
            authorizedSignatory={authorizedSignatory}
            incompleteTabs={incompleteMandatoryTabs}
            onJumpToTab={onSelectTab}
            state={verification}
            onChange={onChangeVerification}
            onBack={() => onSelectTab('aadhaar-auth')}
            onApplicationSubmitted={onFinalSubmit}
          />
          </>
        )}
      </div>
    </div>
  );
}
