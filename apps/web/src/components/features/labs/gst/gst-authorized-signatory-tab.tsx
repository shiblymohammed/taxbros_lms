'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CloudUpload,
  FileImage,
  IdCard,
  Mail,
  Phone,
  RotateCcw,
  Smartphone,
  Trash2,
  User,
} from 'lucide-react';
import { INDIA_STATES_AND_DISTRICTS, getDistrictsForState } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';
import {
  createEmptyPromoter,
  isValidDdMmYyyyDate,
  type PromoterPartnerEntry,
} from './gst-promoter-partners-tab';

export const AUTHORIZED_SIGNATORY_PROOF_TYPES = [
  'Letter of Authorisation',
  'Copy of resolution passed by BoD / Managing Committee and Acceptance letter',
] as const;

export interface AuthorizedSignatoryEntry extends PromoterPartnerEntry {
  isPrimary: boolean;
  fromPromoter: boolean;
  proofType: string;
  proofFileName: string;
}

export interface AuthorizedSignatoryState {
  current: AuthorizedSignatoryEntry;
  savedList: AuthorizedSignatoryEntry[];
  saved: boolean;
}

export function createEmptySignatory(): AuthorizedSignatoryEntry {
  return {
    ...createEmptyPromoter(),
    id: 'signatory-1',
    isPrimary: false,
    fromPromoter: false,
    proofType: '',
    proofFileName: '',
  };
}

export function signatoryFromPromoter(
  promoter: PromoterPartnerEntry,
  existingPrimary?: boolean,
): AuthorizedSignatoryEntry {
  return {
    ...promoter,
    id: `signatory-${promoter.id}`,
    isPrimary: existingPrimary ?? false,
    fromPromoter: true,
    proofType: '',
    proofFileName: '',
  };
}

export const DEFAULT_AUTHORIZED_SIGNATORY_STATE: AuthorizedSignatoryState = {
  current: createEmptySignatory(),
  savedList: [],
  saved: false,
};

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

interface GstAuthorizedSignatoryTabProps {
  constitutionOfBusiness: string;
  linkedPromoter: PromoterPartnerEntry | null;
  state: AuthorizedSignatoryState;
  onChange: (updater: (prev: AuthorizedSignatoryState) => AuthorizedSignatoryState) => void;
  onBack: () => void;
  onSaveAndContinue: () => void;
}

export function GstAuthorizedSignatoryTab({
  constitutionOfBusiness,
  linkedPromoter,
  state,
  onChange,
  onBack,
  onSaveAndContinue,
}: GstAuthorizedSignatoryTabProps) {
  const { toast } = useToast();
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const proofInputRef = useRef<HTMLInputElement | null>(null);
  const dobPickerRef = useRef<HTMLInputElement | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showList, setShowList] = useState(false);

  const isProprietorship =
    !constitutionOfBusiness || constitutionOfBusiness === 'Proprietorship';

  // Auto-populate or unlock from Promoter when "Also Authorized Signatory" is toggled in Tab 2
  useEffect(() => {
    if (!linkedPromoter) {
      onChange((prev) => {
        if (prev.current.fromPromoter) {
          return {
            ...prev,
            current: createEmptySignatory(),
          };
        }
        return prev;
      });
      return;
    }
    onChange((prev) => {
      // Only overwrite current if linked from promoter or no signatory has been started yet
      if (
        prev.current.fromPromoter ||
        (!prev.current.firstName.trim() && prev.savedList.length === 0)
      ) {
        return {
          ...prev,
          current: signatoryFromPromoter(linkedPromoter, prev.current.isPrimary),
        };
      }
      return prev;
    });
  }, [linkedPromoter, onChange]);

  const form = state.current;
  const isReadOnlyFromPromoter = form.fromPromoter;
  const isProprietorSelfSignatory = isProprietorship && isReadOnlyFromPromoter;

  const availableDistricts = useMemo(
    () => (form.state ? getDistrictsForState(form.state) : []),
    [form.state],
  );

  const updateField = <K extends keyof AuthorizedSignatoryEntry>(
    field: K,
    value: AuthorizedSignatoryEntry[K],
  ) => {
    onChange((prev) => ({
      ...prev,
      current: {
        ...prev.current,
        [field]: value,
      },
    }));
    if (errors[field as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isJpeg = file.type === 'image/jpeg' || /\.(jpe?g)$/i.test(file.name);
    if (!isJpeg) {
      setErrors((prev) => ({ ...prev, photo: 'Only JPEG file format is allowed.' }));
      e.target.value = '';
      return;
    }
    if (file.size > 100 * 1024) {
      setErrors((prev) => ({
        ...prev,
        photo: 'Maximum file size for upload is 100 KB.',
      }));
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateField('photoFileName', file.name);
      updateField('photoDataUrl', typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsDataURL(file);
  };

  const handleTakeSelfie = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#e8eef7';
      ctx.fillRect(0, 0, 160, 200);
      ctx.fillStyle = '#1f3b6d';
      ctx.beginPath();
      ctx.arc(80, 72, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(80, 175, 55, Math.PI, 0);
      ctx.fill();
    }
    updateField('photoFileName', 'signatory_photo.jpg');
    updateField('photoDataUrl', canvas.toDataURL('image/jpeg', 0.8));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.photo;
      return next;
    });
    toast({
      title: 'Photograph Attached',
      description: 'Simulated JPEG photograph (< 100 KB) captured.',
    });
  };

  const handleProofUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isAllowed =
      file.type === 'application/pdf' ||
      file.type === 'image/jpeg' ||
      /\.(pdf|jpe?g)$/i.test(file.name);
    if (!isAllowed) {
      setErrors((prev) => ({
        ...prev,
        proof: 'File with PDF or JPEG format is only allowed.',
      }));
      e.target.value = '';
      return;
    }
    if (file.size > 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        proof: 'Maximum file size for upload is 1 MB.',
      }));
      e.target.value = '';
      return;
    }
    updateField('proofFileName', file.name);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.proof;
      return next;
    });
  };

  const validateSignatory = (): boolean => {
    const nextErrors: Record<string, string> = {};

    const hasExistingPrimary = state.savedList.some(
      (s) => s.isPrimary && s.id !== form.id,
    );
    if (!form.isPrimary && !hasExistingPrimary) {
      nextErrors.isPrimary = 'Please tick Primary Authorized Signatory for at least one signatory.';
    }

    if (!form.firstName.trim()) nextErrors.firstName = 'Please enter First Name.';
    if (!form.fatherFirstName.trim()) nextErrors.fatherFirstName = 'Please enter Father First Name.';
    if (!form.dateOfBirth.trim()) {
      nextErrors.dateOfBirth = 'Please enter Date of Birth (DD/MM/YYYY).';
    } else if (!isValidDdMmYyyyDate(form.dateOfBirth, true)) {
      nextErrors.dateOfBirth = 'Enter a valid past Date of Birth in DD/MM/YYYY format.';
    }
    if (!/^[6-9]\d{9}$/.test(form.mobile.trim())) {
      nextErrors.mobile = 'Please enter a valid 10-digit Mobile Number.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Please enter a valid Email Address.';
    }
    if (!form.gender) nextErrors.gender = 'Please select Gender.';
    if (!form.designation.trim()) nextErrors.designation = 'Please enter Designation / Status.';
    if (form.isIndianCitizen) {
      const panUpper = form.pan.trim().toUpperCase();
      const validPan =
        /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panUpper) ||
        /^(TEST0|DEMO0|TRAIN|LEARN|PRACT|SAMPL)[A-Z0-9]{5}$/.test(panUpper);
      if (!validPan) {
        nextErrors.pan =
          'Enter valid 10-character PAN (e.g., ABCDE1234X or practice PAN TRAIN1234X).';
      }
    }
    if (!form.country) nextErrors.country = 'Please select Country.';
    if (form.country === 'India' && !/^\d{6}$/.test(form.pinCode.trim())) {
      nextErrors.pinCode = 'Please enter 6-digit PIN Code.';
    }
    if (!form.state.trim()) nextErrors.state = 'Please enter State.';
    if (!form.district.trim()) nextErrors.district = 'Please enter District.';
    if (!form.city.trim()) nextErrors.city = 'Please enter City / Town / Village.';
    if (!form.roadStreet.trim()) nextErrors.roadStreet = 'Please enter Road / Street.';
    if (!form.buildingNo.trim()) nextErrors.buildingNo = 'Please enter Building No. / Flat No.';
    if (!form.photoFileName) {
      nextErrors.photo = 'Photograph is required.';
    }

    // Proof of Authorized Signatory is NOT required for proprietor who is also an authorized signatory
    if (!isProprietorSelfSignatory) {
      if (!form.proofType) {
        nextErrors.proofType = 'Please select Proof of details of authorized signatory.';
      }
      if (!form.proofFileName) {
        nextErrors.proof = 'Please upload proof document (PDF or JPEG up to 1 MB).';
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast({
        title: 'Validation Error',
        description:
          nextErrors.isPrimary ??
          'Please complete all mandatory fields marked with red dot.',
        variant: 'destructive',
      });
      return false;
    }
    return true;
  };

  const handleAddNew = () => {
    // Save current if filled & valid, then open a blank editable Authorized Signatory form
    if (form.firstName.trim()) {
      if (!validateSignatory()) return;
      onChange((prev) => ({
        ...prev,
        savedList: [
          ...prev.savedList.filter((item) => item.id !== form.id),
          form,
        ],
        current: {
          ...createEmptySignatory(),
          id: `signatory-${Date.now()}`,
          isPrimary: false,
          fromPromoter: false,
        },
        saved: true,
      }));
      toast({
        title: 'Signatory Saved',
        description: 'You can now enter an additional Authorized Signatory.',
      });
    } else {
      onChange((prev) => ({
        ...prev,
        current: {
          ...createEmptySignatory(),
          id: `signatory-${Date.now()}`,
          fromPromoter: false,
        },
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateSignatory()) return;

    onChange((prev) => ({
      ...prev,
      savedList: [
        ...prev.savedList.filter((item) => item.id !== form.id),
        form,
      ],
      saved: true,
    }));

    toast({
      title: 'Authorized Signatory Saved',
      description: 'Authorized Signatory details saved successfully.',
    });
    onSaveAndContinue();
  };

  const inputBg = isReadOnlyFromPromoter ? 'bg-[#e6e6e6] cursor-not-allowed' : 'bg-white';

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="flex justify-end text-[12.5px] text-[#222222]">
        <span className="inline-flex items-center">
          <span className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full bg-[#e50000]" />
          indicates mandatory fields
        </span>
      </div>

      {/* Heading */}
      <div className="mt-1 border-b border-[#dcdcdc] pb-2">
        <h2 className="text-[18px] font-normal text-[#0b1e59]">
          Details of Authorized Signatory
        </h2>
      </div>

      {/* Primary Authorized Signatory Checkbox (matches Images 1 & 2) */}
      <div className="mt-3 border-b border-[#eeeeee] px-2 pb-3">
        <label className="inline-flex cursor-pointer select-none items-center gap-2.5 text-[13.5px] text-[#222222]">
          <input
            type="checkbox"
            checked={form.isPrimary}
            onChange={(e) => updateField('isPrimary', e.target.checked)}
            className="sr-only"
          />
          <span
            className={`inline-flex h-[19px] w-[19px] items-center justify-center rounded-[2px] border transition-colors ${
              form.isPrimary
                ? 'border-[#3c8d20] bg-[#4ba629] text-white'
                : 'border-[#bbbbbb] bg-white'
            }`}
          >
            {form.isPrimary && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </span>
          <span>Primary Authorized Signatory</span>
        </label>
        {errors.isPrimary && (
          <p className="mt-1 text-xs text-[#d9534f]">{errors.isPrimary}</p>
        )}
        {!isReadOnlyFromPromoter && !linkedPromoter && (
          <p className="mt-2 rounded border border-[#dce6f5] bg-[#f6f9fe] px-3 py-1.5 text-xs text-[#1f3b6d]">
            <strong>Practice Tip:</strong> Entering a separate Authorized Signatory? Complete the
            fields below. If the Proprietor/Partner from Tab 2 is also the signatory, switch ON{' '}
            <strong>&quot;Also Authorized Signatory&quot;</strong> in the{' '}
            <strong>Promoter / Partners</strong> tab to auto-fill these details.
          </p>
        )}
      </div>

      {/* Saved List Drawer */}
      {showList && (
        <div className="mt-4 rounded border border-[#cbd5e1] bg-[#f8fafc] p-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#0b1e59]">
              Saved Authorized Signatories ({state.savedList.length})
            </h4>
            <button
              type="button"
              onClick={() => setShowList(false)}
              className="text-xs text-[#1f5d9c] hover:underline"
            >
              Hide List
            </button>
          </div>
          {state.savedList.length === 0 ? (
            <p className="text-xs text-[#666666]">No Authorized Signatory saved yet.</p>
          ) : (
            <div className="overflow-x-auto border border-[#dcdcdc] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#dcdcdc] bg-[#eef1f5]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Name</th>
                    <th className="px-3 py-2 font-semibold">Primary</th>
                    <th className="px-3 py-2 font-semibold">Designation</th>
                    <th className="px-3 py-2 font-semibold">Mobile</th>
                    <th className="px-3 py-2 text-center font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.savedList.map((s) => (
                    <tr key={s.id} className="border-t border-[#eeeeee]">
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => {
                            onChange((prev) => ({ ...prev, current: s }));
                            setShowList(false);
                          }}
                          className="font-medium text-[#1f5d9c] hover:underline"
                        >
                          {[s.firstName, s.middleName, s.lastName].filter(Boolean).join(' ')}
                        </button>
                      </td>
                      <td className="px-3 py-2">{s.isPrimary ? 'Yes' : 'No'}</td>
                      <td className="px-3 py-2">{s.designation}</td>
                      <td className="px-3 py-2">{s.mobile}</td>
                      <td className="px-3 py-2 text-center">
                        {!s.fromPromoter && (
                          <button
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                savedList: prev.savedList.filter((item) => item.id !== s.id),
                              }))
                            }
                            className="inline-flex rounded p-1 text-red-600 hover:bg-red-50"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. PERSONAL INFORMATION                                               */}
      {/* ===================================================================== */}
      <div className="mt-4 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="inline-flex items-center gap-2 text-[17px] font-normal text-[#111111]">
          <User className="h-4 w-4 fill-[#0b1e59] text-[#0b1e59]" />
          Personal Information
        </h3>
      </div>

      {/* Name of Person */}
      <div className="mt-2 bg-[#f4f4f4] px-4 py-4">
        <div className="mb-3 text-[13.5px] font-medium text-[#111111]">Name of Person</div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              First Name
              <MandatoryDot />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.firstName}
              onChange={(e) => updateField('firstName', e.target.value)}
              placeholder="Enter First Name"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg} ${
                errors.firstName ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.firstName && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.firstName}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">Middle Name</label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.middleName}
              onChange={(e) => updateField('middleName', e.target.value)}
              placeholder="Enter Middle Name"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg}`}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">Last Name</label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.lastName}
              onChange={(e) => updateField('lastName', e.target.value)}
              placeholder="Enter Last Name"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg}`}
            />
          </div>
        </div>
      </div>

      {/* Name of Father */}
      <div className="px-4 py-4">
        <div className="mb-3 text-[13.5px] font-medium text-[#111111]">Name of Father</div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              First Name
              <MandatoryDot />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.fatherFirstName}
              onChange={(e) => updateField('fatherFirstName', e.target.value)}
              placeholder="Enter First Name"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg} ${
                errors.fatherFirstName ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.fatherFirstName && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.fatherFirstName}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">Middle Name</label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.fatherMiddleName}
              onChange={(e) => updateField('fatherMiddleName', e.target.value)}
              placeholder="Enter Middle Name"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg}`}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">Last Name</label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.fatherLastName}
              onChange={(e) => updateField('fatherLastName', e.target.value)}
              placeholder="Enter Last Name"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg}`}
            />
          </div>
        </div>
      </div>

      {/* DOB, Mobile, Email */}
      <div className="bg-[#f4f4f4] px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Date of Birth
              <MandatoryDot />
            </label>
            <div className="flex">
              <input
                type="text"
                inputMode="numeric"
                readOnly={isReadOnlyFromPromoter}
                value={form.dateOfBirth}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw.length < form.dateOfBirth.length) {
                    updateField('dateOfBirth', raw);
                    return;
                  }
                  const digits = raw.replace(/\D/g, '').slice(0, 8);
                  const masked =
                    digits.length <= 2
                      ? digits
                      : digits.length <= 4
                        ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                        : `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
                  updateField('dateOfBirth', masked);
                }}
                placeholder="DD/MM/YYYY"
                maxLength={10}
                className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg} ${
                  errors.dateOfBirth ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              />
              <button
                type="button"
                disabled={isReadOnlyFromPromoter}
                onClick={() => {
                  if (dobPickerRef.current?.showPicker) {
                    dobPickerRef.current.showPicker();
                  } else {
                    dobPickerRef.current?.focus();
                  }
                }}
                title="Pick Date of Birth"
                className="relative inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center border border-l-0 border-[#cccccc] bg-[#eeeeee] text-[#555555] hover:bg-[#e4e4e4] disabled:cursor-not-allowed"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                <input
                  ref={dobPickerRef}
                  type="date"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const [y, m, d] = e.target.value.split('-');
                    if (y && m && d) updateField('dateOfBirth', `${d}/${m}/${y}`);
                  }}
                  className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
                />
              </button>
            </div>
            {errors.dateOfBirth && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.dateOfBirth}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <Smartphone className="h-3.5 w-3.5 text-[#222222]" />
              <span>Mobile Number</span>
              <MandatoryDot />
            </label>
            <div className="flex">
              <span className="inline-flex h-[38px] shrink-0 items-center border border-r-0 border-[#cccccc] bg-[#e6e6e6] px-3 text-[13.5px] text-[#333333]">
                +91
              </span>
              <input
                type="tel"
                readOnly={isReadOnlyFromPromoter}
                maxLength={10}
                value={form.mobile}
                onChange={(e) =>
                  updateField('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))
                }
                placeholder="Enter Mobile Number"
                className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg} ${
                  errors.mobile ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              />
            </div>
            {errors.mobile && <p className="mt-1 text-xs text-[#d9534f]">{errors.mobile}</p>}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <Mail className="h-3.5 w-3.5 text-[#222222]" />
              <span>Email Address</span>
              <MandatoryDot />
            </label>
            <input
              type="email"
              readOnly={isReadOnlyFromPromoter}
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="Enter Email Address"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg} ${
                errors.email ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.email && <p className="mt-1 text-xs text-[#d9534f]">{errors.email}</p>}
          </div>
        </div>
      </div>

      {/* Gender & Telephone */}
      <div className="px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <div className="mb-2.5 text-[13px] text-[#222222]">
              Gender
              <MandatoryDot />
            </div>
            <div className="flex flex-wrap items-center gap-5">
              {(['Male', 'Female', 'Others'] as const).map((g) => {
                const selected = form.gender === g;
                return (
                  <label
                    key={g}
                    className={`inline-flex items-center gap-1.5 text-[13.5px] text-[#222222] ${
                      isReadOnlyFromPromoter ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      name="signatory-gender"
                      disabled={isReadOnlyFromPromoter}
                      checked={selected}
                      onChange={() => updateField('gender', g)}
                      className="sr-only"
                    />
                    <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#cccccc] bg-[#eeeeee]">
                      {selected && (
                        <span className="h-[9px] w-[9px] rounded-full bg-[#666666]" />
                      )}
                    </span>
                    <span>{g}</span>
                  </label>
                );
              })}
            </div>
            {errors.gender && <p className="mt-1 text-xs text-[#d9534f]">{errors.gender}</p>}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <Phone className="h-3.5 w-3.5 fill-[#222222] text-[#222222]" />
              <span>Telephone Number (with STD Code)</span>
            </label>
            <div className="flex">
              <input
                type="text"
                readOnly={isReadOnlyFromPromoter}
                maxLength={5}
                value={form.stdCode}
                onChange={(e) => updateField('stdCode', e.target.value.replace(/\D/g, ''))}
                placeholder="STD"
                className={`h-[38px] w-[82px] shrink-0 border border-r-0 border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg}`}
              />
              <input
                type="text"
                readOnly={isReadOnlyFromPromoter}
                maxLength={10}
                value={form.telephone}
                onChange={(e) => updateField('telephone', e.target.value.replace(/\D/g, ''))}
                placeholder="Enter Telephone Number"
                className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg}`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. IDENTITY INFORMATION                                               */}
      {/* ===================================================================== */}
      <div className="mt-4 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="inline-flex items-center gap-2 text-[17px] font-normal text-[#111111]">
          <IdCard className="h-4 w-4 text-[#0b1e59]" />
          Identity Information
        </h3>
      </div>

      <div className="mt-2 bg-[#f4f4f4] px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Designation / Status
              <MandatoryDot />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.designation}
              onChange={(e) => updateField('designation', e.target.value)}
              placeholder="Enter Designation"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg} ${
                errors.designation ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.designation && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.designation}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>Director Identification Number</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              maxLength={8}
              value={form.din}
              onChange={(e) =>
                updateField('din', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
              }
              placeholder="Enter DIN Number"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:outline-none ${inputBg}`}
            />
          </div>

          <div>
            <div className="mb-1 text-[13px] text-[#222222]">Are you a citizen of India?</div>
            <button
              type="button"
              disabled={isReadOnlyFromPromoter}
              onClick={() => updateField('isIndianCitizen', !form.isIndianCitizen)}
              className={`relative mt-1 inline-flex h-[30px] w-[62px] items-center rounded-full px-1.5 text-[11px] font-bold text-white ${
                form.isIndianCitizen ? 'bg-[#4ba629]' : 'bg-[#767676]'
              } disabled:cursor-not-allowed disabled:opacity-80`}
            >
              {form.isIndianCitizen && <span className="pl-1.5">Yes</span>}
              <span
                className={`inline-block h-[22px] w-[22px] rounded-full bg-white ${
                  form.isIndianCitizen ? 'ml-auto' : 'mr-auto'
                }`}
              />
              {!form.isIndianCitizen && <span className="pr-1.5">No</span>}
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Permanent Account Number (PAN)
              {form.isIndianCitizen && <MandatoryDot />}
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              maxLength={10}
              value={form.pan}
              onChange={(e) =>
                updateField('pan', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
              }
              placeholder="Enter Permanent Account Number (PAN)"
              className={`h-[38px] w-full border px-3 font-mono text-[13.5px] text-[#333333] placeholder:font-sans placeholder:text-[#999999] focus:outline-none ${inputBg} ${
                errors.pan ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.pan && <p className="mt-1 text-xs text-[#d9534f]">{errors.pan}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Passport Number (In case of Foreigner)
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              disabled={form.isIndianCitizen}
              maxLength={12}
              value={form.passportNumber}
              onChange={(e) =>
                updateField(
                  'passportNumber',
                  e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                )
              }
              placeholder="Enter Passport Number"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] disabled:bg-[#f2f2f2] ${inputBg}`}
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>Aadhaar Number</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              disabled
              placeholder="Enter Aadhaar Number"
              className="h-[38px] w-full cursor-not-allowed border border-[#cccccc] bg-[#e6e6e6] px-3 text-[13.5px] text-[#666666]"
            />
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3. RESIDENTIAL ADDRESS                                                */}
      {/* ===================================================================== */}
      <div className="mt-4 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="inline-flex items-center gap-2 text-[17px] font-normal text-[#111111]">
          <Mail className="h-4 w-4 fill-[#0b1e59] text-white" />
          Residential Address
        </h3>
      </div>

      <div className="mt-2 px-4 py-3">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Country
              <MandatoryDot />
            </label>
            <select
              disabled={isReadOnlyFromPromoter}
              value={form.country}
              onChange={(e) => updateField('country', e.target.value)}
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] ${inputBg}`}
            >
              <option value="India">India</option>
              <option value="United States">United States</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="United Arab Emirates">United Arab Emirates</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>PIN Code</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              maxLength={6}
              value={form.pinCode}
              onChange={(e) =>
                updateField('pinCode', e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              placeholder="Enter PIN Code"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] ${inputBg} ${
                errors.pinCode ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.pinCode && <p className="mt-1 text-xs text-[#d9534f]">{errors.pinCode}</p>}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>State</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <select
              disabled={isReadOnlyFromPromoter}
              value={form.state}
              onChange={(e) => {
                updateField('state', e.target.value);
                updateField('district', '');
              }}
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] ${inputBg} ${
                errors.state ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            >
              <option value="">Enter State Name</option>
              {INDIA_STATES_AND_DISTRICTS.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
            {errors.state && <p className="mt-1 text-xs text-[#d9534f]">{errors.state}</p>}
          </div>
        </div>
      </div>

      <div className="bg-[#f8f8f8] px-4 py-3">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>District</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            {availableDistricts.length > 0 ? (
              <select
                disabled={isReadOnlyFromPromoter}
                value={form.district}
                onChange={(e) => updateField('district', e.target.value)}
                className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] ${inputBg} ${
                  errors.district ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              >
                <option value="">Enter District Name</option>
                {availableDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                readOnly={isReadOnlyFromPromoter}
                value={form.district}
                onChange={(e) => updateField('district', e.target.value)}
                placeholder="Enter District Name"
                className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] ${inputBg} ${
                  errors.district ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              />
            )}
            {errors.district && <p className="mt-1 text-xs text-[#d9534f]">{errors.district}</p>}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>City / Town / Village</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.city}
              onChange={(e) => updateField('city', e.target.value)}
              placeholder="Enter City / Town / Village"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] ${inputBg} ${
                errors.city ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.city && <p className="mt-1 text-xs text-[#d9534f]">{errors.city}</p>}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>Locality/Sub Locality</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.locality}
              onChange={(e) => updateField('locality', e.target.value)}
              placeholder="Enter Locality / Sublocality"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] ${inputBg}`}
            />
          </div>
        </div>
      </div>

      <div className="px-4 py-3">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>Road / Street</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.roadStreet}
              onChange={(e) => updateField('roadStreet', e.target.value)}
              placeholder="Enter Road / Street / Lane"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] ${inputBg} ${
                errors.roadStreet ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.roadStreet && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.roadStreet}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>Name of the Premises / Building</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.premisesName}
              onChange={(e) => updateField('premisesName', e.target.value)}
              placeholder="Enter Name of Premises / Building"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] ${inputBg}`}
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>Building No. / Flat No.</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.buildingNo}
              onChange={(e) => updateField('buildingNo', e.target.value)}
              placeholder="Enter Building No. / Flat No. / Door No."
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] ${inputBg} ${
                errors.buildingNo ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.buildingNo && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.buildingNo}</p>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 py-3">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>Floor No.</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.floorNo}
              onChange={(e) => updateField('floorNo', e.target.value)}
              placeholder="Enter Floor No."
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] ${inputBg}`}
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <span>Nearby Landmark</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              readOnly={isReadOnlyFromPromoter}
              value={form.landmark}
              onChange={(e) => updateField('landmark', e.target.value)}
              placeholder="Enter Nearby Landmark"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] ${inputBg}`}
            />
          </div>
        </div>
      </div>

      {/* RESET ADDRESS strip (muted when read-only from Promoter, matching Image 3 top) */}
      <div className="mt-2 flex justify-center border-y border-[#e6e6e6] bg-[#f4f4f4] py-4">
        <button
          type="button"
          disabled={isReadOnlyFromPromoter}
          onClick={() => {
            updateField('pinCode', '');
            updateField('state', '');
            updateField('district', '');
            updateField('city', '');
            updateField('locality', '');
            updateField('roadStreet', '');
            updateField('premisesName', '');
            updateField('buildingNo', '');
            updateField('floorNo', '');
            updateField('landmark', '');
          }}
          className="inline-flex h-[38px] items-center gap-2 bg-[#23406e] px-6 text-[13px] uppercase tracking-wide text-white hover:bg-[#1a3054] disabled:cursor-not-allowed disabled:bg-[#a9b4c7]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          RESET ADDRESS
        </button>
      </div>

      {/* ===================================================================== */}
      {/* 4. DOCUMENT UPLOAD (matches Image 3)                                  */}
      {/* ===================================================================== */}
      <div className="mt-5 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="inline-flex items-center gap-2 text-[17px] font-normal text-[#111111]">
          <CloudUpload className="h-4 w-4 text-[#0b1e59]" />
          Document Upload
        </h3>
      </div>

      {/* Photograph box */}
      {isReadOnlyFromPromoter && form.photoFileName ? (
        <div className="mt-2 flex items-center justify-between bg-[#f4f4f4] px-8 py-5">
          <div className="flex flex-col items-center gap-1">
            <div className="relative flex h-11 w-9 items-center justify-center rounded-[2px] border border-[#cccccc] bg-white shadow-2xs">
              <FileImage className="h-5 w-5 text-[#1f3b6d]" />
              <span className="absolute bottom-0.5 rounded-[1px] bg-[#1f3b6d] px-1 text-[7px] font-bold text-white">
                JPEG
              </span>
            </div>
            <span className="text-xs font-medium text-[#165996]">Photo</span>
          </div>

          <button
            type="button"
            disabled
            className="inline-flex h-[34px] cursor-not-allowed items-center gap-1.5 rounded-[2px] bg-[#ebc2c2] px-4 text-xs font-medium uppercase text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            DELETE
          </button>
        </div>
      ) : (
        <div className="mt-2 border border-[#e5e5e5] bg-[#f4f4f4] px-5 py-5">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <div className="text-[13.5px] text-[#222222]">
                Upload Photograph (of person whose information has been given above)
                <MandatoryDot />
              </div>
              <div className="flex items-center gap-1.5 text-[12.5px] text-[#222222]">
                <InfoCircle />
                <span>Only JPEG file format is allowed</span>
              </div>
              <div className="flex items-center gap-1.5 text-[12.5px] text-[#222222]">
                <InfoCircle />
                <span>Maximum file size for upload is 100 KB</span>
              </div>
              <div className="pt-1">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept=".jpg,.jpeg,image/jpeg"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="rounded-[2px] border border-[#767676] bg-[#efefef] px-3 py-1 text-[13px] text-[#111111] hover:bg-[#e2e2e2]"
                >
                  Choose file
                </button>
                <span className="ml-2 text-[13px] text-[#222222]">
                  {form.photoFileName || 'No file chosen'}
                </span>
              </div>
              {errors.photo && <p className="text-xs text-[#d9534f]">{errors.photo}</p>}
            </div>

            <div className="flex flex-col items-center justify-center space-y-2">
              <button
                type="button"
                onClick={handleTakeSelfie}
                className="inline-flex h-[38px] items-center gap-2 bg-[#1f3b6d] px-6 text-[13px] uppercase text-white hover:bg-[#162b52]"
              >
                <Camera className="h-4 w-4" />
                TAKE PICTURE
              </button>
              <span className="text-xs text-[#333333]">
                Use device camera / sample JPEG photograph
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Proof of details of authorized signatory (matches Image 3) */}
      <div className="mt-4 px-4 py-3">
        <div className="max-w-[540px] space-y-2.5">
          <label className="block text-[13.5px] text-[#222222]">
            Proof of details of authorized signatory
            <MandatoryDot />
          </label>
          <select
            disabled={isProprietorSelfSignatory}
            value={form.proofType}
            onChange={(e) => updateField('proofType', e.target.value)}
            className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] disabled:cursor-not-allowed disabled:bg-[#efefef] ${
              errors.proofType ? 'border-[#e50000]' : ''
            }`}
          >
            <option value="">Select</option>
            {AUTHORIZED_SIGNATORY_PROOF_TYPES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {errors.proofType && (
            <p className="text-xs text-[#d9534f]">{errors.proofType}</p>
          )}

          <div className="flex items-center gap-1.5 text-[12.5px] text-[#333333]">
            <InfoCircle />
            <span>File with PDF or JPEG format is only allowed.</span>
          </div>
          <div className="flex items-center gap-1.5 text-[12.5px] text-[#333333]">
            <InfoCircle />
            <span>Maximum file size for upload is 1 MB</span>
          </div>

          <div className="pt-1">
            <input
              ref={proofInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
              onChange={handleProofUpload}
              className="sr-only"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isProprietorSelfSignatory}
                onClick={() => proofInputRef.current?.click()}
                className="rounded-[2px] border border-[#999999] bg-[#efefef] px-3 py-1 text-[12.5px] text-[#222222] hover:bg-[#e4e4e4] disabled:cursor-not-allowed disabled:border-[#cccccc] disabled:text-[#999999]"
              >
                Choose file
              </button>
              <span className="text-[12.5px] text-[#222222]">
                {form.proofFileName || 'No file chosen'}
              </span>
              {!isProprietorSelfSignatory && !form.proofFileName && (
                <button
                  type="button"
                  onClick={() => updateField('proofFileName', 'letter_of_authorisation_demo.pdf')}
                  className="ml-2 text-xs text-[#1f5d9c] hover:underline"
                >
                  (Attach sample PDF)
                </button>
              )}
            </div>
            {errors.proof && <p className="mt-1 text-xs text-[#d9534f]">{errors.proof}</p>}
          </div>
        </div>
      </div>

      {/* Exact Red Proprietor Exemption Notice (matches Image 3) */}
      {isProprietorSelfSignatory && (
        <div className="my-4 border-y border-[#dcdcdc] px-4 py-4">
          <p className="text-[12.5px] text-[#b91c1c]">
            Proof of Authorized Signatory is not required for proprietor who is also an authorized
            signatory.
          </p>
        </div>
      )}

      {/* Bottom Action Buttons (matches Image 3) */}
      <div className="mt-7 flex flex-wrap justify-end gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="h-[40px] min-w-[96px] border border-[#666666] bg-white px-6 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
        >
          BACK
        </button>

        <button
          type="button"
          onClick={() => setShowList((prev) => !prev)}
          className="h-[40px] border border-[#888888] bg-white px-5 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
        >
          SHOW LIST
        </button>

        <button
          type="button"
          onClick={handleAddNew}
          className="h-[40px] bg-[#1f3b6d] px-5 text-[13.5px] uppercase text-white hover:bg-[#162b52]"
        >
          ADD NEW
        </button>

        <button
          type="submit"
          className="h-[40px] bg-[#1f3b6d] px-6 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#162b52]"
        >
          SAVE &amp; CONTINUE
        </button>
      </div>
    </form>
  );
}
