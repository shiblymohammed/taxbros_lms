'use client';

import { useState } from 'react';
import { Mail, Phone, Search, Smartphone } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export const AUTHORIZED_REPRESENTATIVE_TYPES = [
  'Advocate',
  'Chartered Accountant',
  'Company Secretary',
  'Cost Accountant',
  'Retired Government Officer',
  'Sales Tax Practitioner',
  'Tax Return Preparer',
] as const;

export interface AuthorizedRepresentativeState {
  hasRepresentative: boolean;
  category: 'GST_PRACTITIONER' | 'OTHER';
  enrolmentId: string;
  otherType: string;
  firstName: string;
  middleName: string;
  lastName: string;
  designation: string;
  mobile: string;
  email: string;
  pan: string;
  stdCode: string;
  telephone: string;
  saved: boolean;
}

export const DEFAULT_AUTHORIZED_REPRESENTATIVE_STATE: AuthorizedRepresentativeState = {
  hasRepresentative: false,
  category: 'GST_PRACTITIONER',
  enrolmentId: '',
  otherType: '',
  firstName: '',
  middleName: '',
  lastName: '',
  designation: '',
  mobile: '',
  email: '',
  pan: '',
  stdCode: '',
  telephone: '',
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

interface GstAuthorizedRepresentativeTabProps {
  state: AuthorizedRepresentativeState;
  onChange: (
    updater: (prev: AuthorizedRepresentativeState) => AuthorizedRepresentativeState,
  ) => void;
  onBack: () => void;
  onSaveAndContinue: () => void;
}

export function GstAuthorizedRepresentativeTab({
  state,
  onChange,
  onBack,
  onSaveAndContinue,
}: GstAuthorizedRepresentativeTabProps) {
  const { toast } = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof AuthorizedRepresentativeState>(
    field: K,
    value: AuthorizedRepresentativeState[K],
  ) => {
    onChange((prev) => ({ ...prev, [field]: value }));
    if (errors[field as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  const handleSearchGstp = () => {
    const clean = state.enrolmentId.trim().toUpperCase();
    if (clean.length < 10) {
      setErrors({ enrolmentId: 'Enter a valid GST Practitioner Enrolment ID (e.g., 322600001234GPZ).' });
      return;
    }
    onChange((prev) => ({
      ...prev,
      enrolmentId: clean,
      firstName: prev.firstName || 'ANITA',
      lastName: prev.lastName || 'MENON',
      designation: 'GST Practitioner',
      mobile: prev.mobile || '9876543210',
      email: prev.email || 'gstp.demo@taxbros.test',
      pan: prev.pan || 'TRAIN1234P',
    }));
    toast({
      title: 'GST Practitioner Found (Simulated)',
      description: 'Details fetched for Enrolment ID ' + clean,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (state.hasRepresentative) {
      if (state.category === 'GST_PRACTITIONER') {
        if (!state.enrolmentId.trim()) {
          nextErrors.enrolmentId = 'Please enter Enrolment ID.';
        }
      } else {
        if (!state.otherType) nextErrors.otherType = 'Please select Type of Authorised Representative.';
        if (!state.firstName.trim()) nextErrors.firstName = 'Please enter First Name.';
        if (!state.designation.trim()) nextErrors.designation = 'Please enter Designation / Status.';
        if (!/^[6-9]\d{9}$/.test(state.mobile.trim())) {
          nextErrors.mobile = 'Please enter a valid 10-digit Mobile Number.';
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim())) {
          nextErrors.email = 'Please enter a valid Email Address.';
        }
        if (state.pan.trim().length !== 10) {
          nextErrors.pan = 'Please enter 10-character PAN.';
        }
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast({
        title: 'Validation Error',
        description: 'Please complete the required Authorized Representative fields.',
        variant: 'destructive',
      });
      return;
    }

    onChange((prev) => ({ ...prev, saved: true }));
    toast({
      title: 'Authorized Representative Saved',
      description: 'Proceeding to Principal Place of Business.',
    });
    onSaveAndContinue();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {state.hasRepresentative && (
        <div className="flex justify-end text-[12.5px] text-[#222222]">
          <span className="inline-flex items-center">
            <span className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full bg-[#e50000]" />
            indicates mandatory fields
          </span>
        </div>
      )}

      {/* Heading (matches Image 4) */}
      <div className="mt-1 border-b border-[#dcdcdc] pb-2">
        <h2 className="text-[18px] font-normal text-[#0b1e59]">
          Details of Authorized Representative
        </h2>
      </div>

      {/* Main Toggle Strip (matches Image 4) */}
      <div className="mt-3 bg-[#f4f4f4] px-5 py-5">
        <label
          htmlFor="toggle-auth-rep"
          className="block text-[13.5px] text-[#222222]"
        >
          Do you have any Authorized Representative?
        </label>
        <button
          id="toggle-auth-rep"
          type="button"
          role="switch"
          aria-checked={state.hasRepresentative}
          onClick={() => updateField('hasRepresentative', !state.hasRepresentative)}
          className={`relative mt-2 inline-flex h-[30px] w-[58px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors focus:outline-none ${
            state.hasRepresentative ? 'bg-[#4ba629]' : 'bg-[#767676]'
          }`}
        >
          <span
            className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
              state.hasRepresentative ? 'translate-x-[28px]' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Conditional Representative Form when toggled ON */}
      {state.hasRepresentative && (
        <div className="mt-4 space-y-5 border border-[#e5e5e5] bg-white p-5">
          <div className="flex flex-wrap items-center gap-6">
            {(
              [
                { value: 'GST_PRACTITIONER', label: 'GST Practitioner' },
                { value: 'OTHER', label: 'Other' },
              ] as const
            ).map((opt) => {
              const selected = state.category === opt.value;
              return (
                <label
                  key={opt.value}
                  className="inline-flex cursor-pointer items-center gap-2 text-[13.5px] text-[#222222]"
                >
                  <input
                    type="radio"
                    name="rep-category"
                    checked={selected}
                    onChange={() => updateField('category', opt.value)}
                    className="sr-only"
                  />
                  <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#bbbbbb] bg-white">
                    {selected && (
                      <span className="h-[9px] w-[9px] rounded-full bg-[#3fa63f]" />
                    )}
                  </span>
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>

          {state.category === 'GST_PRACTITIONER' ? (
            <div className="bg-[#f4f4f4] p-4">
              <label className="mb-1.5 block text-[13px] text-[#222222]">
                Enrolment ID
                <MandatoryDot />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  maxLength={15}
                  value={state.enrolmentId}
                  onChange={(e) =>
                    updateField(
                      'enrolmentId',
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                    )
                  }
                  placeholder="Enter 15-character Enrolment ID"
                  className={`h-[38px] w-full max-w-[340px] border bg-white px-3 font-mono text-[13.5px] text-[#333333] placeholder:font-sans placeholder:text-[#999999] focus:outline-none ${
                    errors.enrolmentId ? 'border-[#e50000]' : 'border-[#cccccc]'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleSearchGstp}
                  className="inline-flex h-[38px] items-center gap-1.5 bg-[#1f3b6d] px-5 text-xs font-medium uppercase text-white hover:bg-[#162b52]"
                >
                  <Search className="h-3.5 w-3.5" />
                  SEARCH
                </button>
              </div>
              {errors.enrolmentId && (
                <p className="mt-1 text-xs text-[#d9534f]">{errors.enrolmentId}</p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="max-w-sm">
                <label className="mb-1.5 block text-[13px] text-[#222222]">
                  Type of Authorised Representative
                  <MandatoryDot />
                </label>
                <select
                  value={state.otherType}
                  onChange={(e) => updateField('otherType', e.target.value)}
                  className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] ${
                    errors.otherType ? 'border-[#e50000]' : 'border-[#cccccc]'
                  }`}
                >
                  <option value="">Select</option>
                  {AUTHORIZED_REPRESENTATIVE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {errors.otherType && (
                  <p className="mt-1 text-xs text-[#d9534f]">{errors.otherType}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 bg-[#f4f4f4] p-4 md:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-[13px] text-[#222222]">
                    First Name
                    <MandatoryDot />
                  </label>
                  <input
                    type="text"
                    value={state.firstName}
                    onChange={(e) => updateField('firstName', e.target.value)}
                    placeholder="Enter First Name"
                    className={`h-[38px] w-full border bg-white px-3 text-[13.5px] ${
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
                    value={state.middleName}
                    onChange={(e) => updateField('middleName', e.target.value)}
                    placeholder="Enter Middle Name"
                    className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] text-[#222222]">Last Name</label>
                  <input
                    type="text"
                    value={state.lastName}
                    onChange={(e) => updateField('lastName', e.target.value)}
                    placeholder="Enter Last Name"
                    className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-[13px] text-[#222222]">
                    Designation / Status
                    <MandatoryDot />
                  </label>
                  <input
                    type="text"
                    value={state.designation}
                    onChange={(e) => updateField('designation', e.target.value)}
                    placeholder="Enter Designation"
                    className={`h-[38px] w-full border bg-white px-3 text-[13.5px] ${
                      errors.designation ? 'border-[#e50000]' : 'border-[#cccccc]'
                    }`}
                  />
                  {errors.designation && (
                    <p className="mt-1 text-xs text-[#d9534f]">{errors.designation}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Mobile Number</span>
                    <MandatoryDot />
                  </label>
                  <div className="flex">
                    <span className="inline-flex h-[38px] items-center border border-r-0 border-[#cccccc] bg-[#eeeeee] px-3 text-[13.5px]">
                      +91
                    </span>
                    <input
                      type="tel"
                      maxLength={10}
                      value={state.mobile}
                      onChange={(e) =>
                        updateField('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))
                      }
                      placeholder="Enter Mobile Number"
                      className={`h-[38px] w-full border bg-white px-3 text-[13.5px] ${
                        errors.mobile ? 'border-[#e50000]' : 'border-[#cccccc]'
                      }`}
                    />
                  </div>
                  {errors.mobile && (
                    <p className="mt-1 text-xs text-[#d9534f]">{errors.mobile}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
                    <Mail className="h-3.5 w-3.5" />
                    <span>Email Address</span>
                    <MandatoryDot />
                  </label>
                  <input
                    type="email"
                    value={state.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="Enter Email Address"
                    className={`h-[38px] w-full border bg-white px-3 text-[13.5px] ${
                      errors.email ? 'border-[#e50000]' : 'border-[#cccccc]'
                    }`}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-[#d9534f]">{errors.email}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 bg-[#f4f4f4] p-4 md:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-[13px] text-[#222222]">
                    Permanent Account Number (PAN)
                    <MandatoryDot />
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={state.pan}
                    onChange={(e) =>
                      updateField(
                        'pan',
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                      )
                    }
                    placeholder="Enter PAN"
                    className={`h-[38px] w-full border bg-white px-3 font-mono text-[13.5px] placeholder:font-sans ${
                      errors.pan ? 'border-[#e50000]' : 'border-[#cccccc]'
                    }`}
                  />
                  {errors.pan && <p className="mt-1 text-xs text-[#d9534f]">{errors.pan}</p>}
                </div>

                <div>
                  <label className="mb-1.5 block text-[13px] text-[#222222]">
                    Aadhaar Number
                  </label>
                  <input
                    type="text"
                    disabled
                    placeholder="Enter Aadhaar Number"
                    className="h-[38px] w-full cursor-not-allowed border border-[#cccccc] bg-[#e6e6e6] px-3 text-[13.5px]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
                    <Phone className="h-3.5 w-3.5" />
                    <span>Telephone / Fax Number (with STD Code)</span>
                  </label>
                  <div className="flex">
                    <input
                      type="text"
                      maxLength={5}
                      value={state.stdCode}
                      onChange={(e) => updateField('stdCode', e.target.value.replace(/\D/g, ''))}
                      placeholder="STD"
                      className="h-[38px] w-[78px] shrink-0 border border-r-0 border-[#cccccc] bg-white px-2.5 text-[13.5px]"
                    />
                    <input
                      type="text"
                      maxLength={10}
                      value={state.telephone}
                      onChange={(e) => updateField('telephone', e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter Number"
                      className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="mt-8 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="h-[40px] min-w-[96px] border border-[#666666] bg-white px-6 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
        >
          BACK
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
