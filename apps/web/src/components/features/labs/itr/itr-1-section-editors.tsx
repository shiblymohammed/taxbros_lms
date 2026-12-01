'use client';

import { useState } from 'react';
import {
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { INDIA_STATES_AND_DISTRICTS } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';
import {
  computeRegimeComparison,
  formatIndianRupee,
  type ItrPortalSessionState,
  type ItrSummarySectionKey,
  type NatureOfEmploymentOption,
  type NormalFilingSectionCode,
  type NoticeFilingSectionCode,
  type ResidentialStatusCode,
} from './itr-types';
import { Itr1GrossTotalIncomeSection } from './itr-1-gross-total-income';
import {
  ItrTaxLiabilitySection,
  ItrTaxPaidSection,
  ItrTotalDeductionsSection,
} from './itr-deductions-tax-editors';

const NATURE_OF_EMPLOYMENT_OPTIONS: Exclude<NatureOfEmploymentOption, ''>[] = [
  'Central Govt.',
  'State Govt.',
  'Public Sector Undertaking',
  'Pensioners - CG',
  'Pensioners - SG',
  'Pensioners - PSU',
  'Pensioners - Others',
  'Others',
  'Not Applicable (e.g. Family Pension etc.)',
];

const NORMAL_FILING_SECTIONS: Array<{
  code: NormalFilingSectionCode;
  desc: string;
  disabled?: boolean;
}> = [
  { code: '139(1)', desc: 'Return filed on or before due date' },
  { code: '139(4)', desc: 'Belated- Return filed after due date' },
  { code: '139(5)', desc: 'Revised- Return revised after filing original return' },
  { code: '119(2)(b)', desc: 'After condonation of delay', disabled: true },
  { code: '139(8A)', desc: 'Updated Return' },
];

const NOTICE_FILING_SECTIONS: Array<{
  code: NoticeFilingSectionCode;
  desc: string;
}> = [
  { code: '139(9)', desc: 'Filed in response to notice u/s 139(9) to rectify the defect' },
  { code: '142(1)', desc: 'Return filed against notice u/s 142(1)' },
  { code: '148', desc: 'Return filed against notice u/s 148 for assessment/reassessment' },
  { code: '153C', desc: 'Return filed against notice u/s 153C' },
];

interface Itr1SectionEditorProps {
  section: ItrSummarySectionKey;
  state: ItrPortalSessionState;
  onChange: (updater: (prev: ItrPortalSessionState) => ItrPortalSessionState) => void;
  onBackToSummary: () => void;
  onEditFilingReason: () => void;
  onConfirmSection: (section: ItrSummarySectionKey) => void;
}

export function Itr1SectionEditor({
  section,
  state,
  onChange,
  onBackToSummary,
  onEditFilingReason,
  onConfirmSection,
}: Itr1SectionEditorProps) {
  const { toast } = useToast();
  const [editingContact, setEditingContact] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [bankAccordionOpen, setBankAccordionOpen] = useState(false);
  const [addingBank, setAddingBank] = useState(false);
  const [newBankDraft, setNewBankDraft] = useState({
    bankName: 'South Indian Bank (Demo — MG Road, Ernakulam)',
    accountNo: '',
    ifsc: 'SIBL0000123',
  });
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [personalErrors, setPersonalErrors] = useState<Record<string, string>>({});

  const p = state.personalInfo;

  if (section === 'personal-info') {
    const comparison = computeRegimeComparison(state);
    const primaryFullAddress = [
      p.addressFlatDoor,
      p.addressPremises,
      p.addressArea,
      p.city,
      p.district,
      p.state,
      'India',
    ]
      .filter(Boolean)
      .join(', ');

    const handleConfirmPersonalInfo = () => {
      const nextErrs: Record<string, string> = {};
      if (!p.secondaryAddressSame) {
        nextErrs.secondaryAddressSame =
          'Please select Yes or No for Secondary Address.';
      }
      if (!p.natureOfEmployment) {
        nextErrs.natureOfEmployment = 'Please select Nature of Employment.';
      }
      if (p.isRepresentativeAssessee && !p.representativeName.trim()) {
        nextErrs.representativeName = 'Please enter Representative Assessee Name.';
      }
      if (!(p.bankAccounts ?? []).some((b) => b.nominateForRefund)) {
        nextErrs.bank = 'Please nominate at least one pre-validated bank account for refund.';
        setBankAccordionOpen(true);
      }

      setPersonalErrors(nextErrs);
      if (Object.keys(nextErrs).length > 0) {
        toast({
          title: 'Mandatory Fields Pending',
          description:
            nextErrs.natureOfEmployment ??
            nextErrs.secondaryAddressSame ??
            nextErrs.bank ??
            'Please complete the highlighted fields in Personal Information.',
          variant: 'destructive',
        });
        return;
      }
      onConfirmSection('personal-info');
    };

    const isNormalFiling = p.filingModeType === 'NORMAL';

    return (
      <div className="space-y-6">
        {/* ================================================================= */}
        {/* 1. PROFILE CARD (Kerala Demo Taxpayer)                            */}
        {/* ================================================================= */}
        <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3.5">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[18px] font-bold text-[#111827]">Profile</h2>
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900">
                Kerala Demo Taxpayer
              </span>
            </div>
            <button
              type="button"
              onClick={() => setEditingProfile((prev) => !prev)}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#213f8f] bg-white px-3.5 text-xs font-semibold text-[#213f8f] hover:bg-blue-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{editingProfile ? 'Done' : 'Edit'}</span>
            </button>
          </div>

          {editingProfile ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  First Name
                </label>
                <input
                  type="text"
                  value={p.firstName}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        firstName: e.target.value.toUpperCase(),
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Middle Name
                </label>
                <input
                  type="text"
                  value={p.middleName}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        middleName: e.target.value.toUpperCase(),
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">Last Name</label>
                <input
                  type="text"
                  value={p.lastName}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        lastName: e.target.value.toUpperCase(),
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  PAN (Demo / Fictional)
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={p.pan}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Date of Birth (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={p.dateOfBirth}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: { ...prev.personalInfo, dateOfBirth: e.target.value },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Father&apos;s Name
                </label>
                <input
                  type="text"
                  value={p.fatherName}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        fatherName: e.target.value.toUpperCase(),
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] px-3 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-y-4 gap-x-6 text-xs sm:grid-cols-3">
              <div>
                <div className="text-[#6b7280]">First Name</div>
                <div className="mt-0.5 text-sm font-semibold text-[#111827]">
                  {p.firstName || '-'}
                </div>
              </div>
              <div>
                <div className="text-[#6b7280]">Middle Name</div>
                <div className="mt-0.5 text-sm font-semibold text-[#111827]">
                  {p.middleName || '-'}
                </div>
              </div>
              <div>
                <div className="text-[#6b7280]">Last Name</div>
                <div className="mt-0.5 text-sm font-semibold text-[#111827]">
                  {p.lastName || '-'}
                </div>
              </div>
              <div>
                <div className="text-[#6b7280]">PAN</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#111827]">{p.pan}</div>
              </div>
              <div>
                <div className="text-[#6b7280]">Date of Birth</div>
                <div className="mt-0.5 text-sm font-semibold text-[#111827]">{p.dateOfBirth}</div>
              </div>
              <div>
                <div className="text-[#6b7280]">Aadhaar Number</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#111827]">
                  {p.aadhaarMasked}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* 2. CONTACT CARD + SECONDARY ADDRESS (Matches Screenshots 1 & 2)   */}
        {/* ================================================================= */}
        <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3.5">
            <h2 className="text-[18px] font-bold text-[#111827]">Contact</h2>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setEditingContact((prev) => !prev)}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#1d4ed8] bg-white px-3.5 text-xs font-semibold text-[#1d4ed8] hover:bg-blue-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{editingContact ? 'Save' : 'Edit'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange((prev) => ({
                    ...prev,
                    personalInfo: {
                      ...prev.personalInfo,
                      secondaryMobile: '',
                    },
                  }));
                  toast({
                    title: 'Secondary Contact Cleared',
                    description: 'Optional secondary mobile number removed.',
                  });
                }}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-[#7f1d1d] bg-white px-3.5 text-xs font-semibold text-[#991b1b] hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>

          <p className="mt-4 text-xs font-semibold text-[#111827]">
            Details to be provided for communication purpose
          </p>

          {editingContact ? (
            <div className="mt-4 grid grid-cols-1 gap-4 rounded border border-[#e5e7eb] bg-[#f8fafc] p-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Primary Mobile No.
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={p.mobile}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Secondary Mobile No.
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={p.secondaryMobile}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        secondaryMobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Primary Email ID
                </label>
                <input
                  type="email"
                  value={p.email}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: { ...prev.personalInfo, email: e.target.value },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Area / Locality
                </label>
                <input
                  type="text"
                  value={p.addressArea}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: { ...prev.personalInfo, addressArea: e.target.value },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Town / City (Kerala)
                </label>
                <input
                  type="text"
                  value={p.city}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: { ...prev.personalInfo, city: e.target.value },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">PIN Code</label>
                <input
                  type="text"
                  maxLength={6}
                  value={p.pinCode}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        pinCode: e.target.value.replace(/\D/g, '').slice(0, 6),
                      },
                    }))
                  }
                  className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-[#6b7280]">Primary Mobile No. (with ISD)</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#111827]">
                    +91 {p.mobile}
                  </div>
                  <div className="text-[11px] text-[#6b7280]">Belongs to Self</div>
                </div>
                <div>
                  <div className="text-[#6b7280]">Secondary Mobile No.</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#111827]">
                    {p.secondaryMobile ? `+91 ${p.secondaryMobile}` : '-'}
                  </div>
                </div>
                <div>
                  <div className="text-[#6b7280]">Primary Email ID (Belongs to Self)</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#111827]">{p.email}</div>
                </div>
              </div>

              <div>
                <div className="text-xs text-[#6b7280]">Primary Address</div>
                <div className="mt-0.5 text-sm font-medium text-[#111827]">
                  {primaryFullAddress} - {p.pinCode}
                </div>
              </div>
            </div>
          )}

          {/* Secondary Address Question (Screenshot 2) */}
          <div className="mt-5 border-t border-[#e5e7eb] pt-4">
            <div className="text-xs font-bold text-[#111827]">
              Is the secondary address same as primary address?{' '}
              <span className="text-[#dc2626]">*</span>
            </div>
            <div className="mt-2.5 flex items-center gap-5 text-xs font-semibold text-[#111827]">
              {(['Yes', 'No'] as const).map((opt) => (
                <label key={opt} className="inline-flex cursor-pointer items-center gap-1.5">
                  <span>{opt}</span>
                  <input
                    type="radio"
                    name="sec-address-same"
                    checked={p.secondaryAddressSame === opt}
                    onChange={() => {
                      onChange((prev) => ({
                        ...prev,
                        personalInfo: { ...prev.personalInfo, secondaryAddressSame: opt },
                      }));
                      setPersonalErrors((prev) => {
                        const next = { ...prev };
                        delete next.secondaryAddressSame;
                        return next;
                      });
                    }}
                    className="h-4 w-4 accent-[#1d4ed8]"
                  />
                </label>
              ))}
            </div>
            {personalErrors.secondaryAddressSame && (
              <p className="mt-1 text-xs text-red-600">{personalErrors.secondaryAddressSame}</p>
            )}

            {/* Expanded Secondary Address Card when "No" is selected (Exact Screenshot 2) */}
            {p.secondaryAddressSame === 'No' && (
              <div className="mt-4 rounded-[4px] border border-[#e5e7eb] bg-white p-5">
                <h3 className="border-b border-[#e5e7eb] pb-2.5 text-[15px] font-bold text-[#111827]">
                  Secondary Address
                </h3>

                <div className="mt-4 grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                      Flat/ Door/ Block No.
                    </label>
                    <input
                      type="text"
                      value={p.secondaryAddress.flatDoorBlock}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              flatDoorBlock: e.target.value,
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[340px] rounded-[4px] border border-[#9ca3af] px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                      Name of Premises / Building / Village
                    </label>
                    <input
                      type="text"
                      value={p.secondaryAddress.premisesBuildingVillage}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              premisesBuildingVillage: e.target.value,
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[340px] rounded-[4px] border border-[#9ca3af] px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                      Road/ Street/Post Office
                    </label>
                    <input
                      type="text"
                      value={p.secondaryAddress.roadStreetPostOffice}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              roadStreetPostOffice: e.target.value,
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[340px] rounded-[4px] border border-[#9ca3af] px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                      Area/ Locality
                    </label>
                    <input
                      type="text"
                      value={p.secondaryAddress.areaLocality}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              areaLocality: e.target.value,
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[340px] rounded-[4px] border border-[#9ca3af] px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                      Town/ City/ District
                    </label>
                    <input
                      type="text"
                      value={p.secondaryAddress.townCityDistrict}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              townCityDistrict: e.target.value,
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[340px] rounded-[4px] border border-[#9ca3af] px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">State</label>
                    <select
                      value={p.secondaryAddress.state}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              state: e.target.value,
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[240px] rounded-[4px] border border-[#9ca3af] bg-white px-3 text-sm"
                    >
                      <option value="">Select</option>
                      {INDIA_STATES_AND_DISTRICTS.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                      Country/Region
                    </label>
                    <select
                      value={p.secondaryAddress.country}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              country: e.target.value,
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[240px] rounded-[4px] border border-[#9ca3af] bg-white px-3 text-sm"
                    >
                      <option value="">Select</option>
                      <option value="India">India</option>
                      <option value="United Arab Emirates">United Arab Emirates</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="United States">United States</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                      PIN Code
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={p.secondaryAddress.pinCode}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              pinCode: e.target.value.replace(/\D/g, '').slice(0, 6),
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[240px] rounded-[4px] border border-[#9ca3af] px-3 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                      ZIP Code
                    </label>
                    <input
                      type="text"
                      disabled={p.secondaryAddress.noZipCode}
                      value={p.secondaryAddress.zipCode}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            secondaryAddress: {
                              ...prev.personalInfo.secondaryAddress,
                              zipCode: e.target.value,
                            },
                          },
                        }))
                      }
                      className="h-[40px] w-full max-w-[240px] rounded-[4px] border border-[#9ca3af] px-3 text-sm disabled:bg-[#f3f4f6]"
                    />
                  </div>

                  <div className="flex items-end justify-end pb-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#111827]">
                      <input
                        type="checkbox"
                        checked={p.secondaryAddress.noZipCode}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            personalInfo: {
                              ...prev.personalInfo,
                              secondaryAddress: {
                                ...prev.personalInfo.secondaryAddress,
                                noZipCode: e.target.checked,
                                zipCode: e.target.checked
                                  ? ''
                                  : prev.personalInfo.secondaryAddress.zipCode,
                              },
                            },
                          }))
                        }
                        className="h-4 w-4 accent-[#1d4ed8]"
                      />
                      <span>No Zip Code</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ================================================================= */}
        {/* 3. NATURE OF EMPLOYMENT * (Matches Screenshot 3)                  */}
        {/* ================================================================= */}
        <div>
          <label
            htmlFor="nature-of-employment"
            className="mb-2 block text-xs font-semibold text-[#111827]"
          >
            Nature of Employment <span className="text-[#dc2626]">*</span>
          </label>
          <select
            id="nature-of-employment"
            value={p.natureOfEmployment}
            onChange={(e) => {
              onChange((prev) => ({
                ...prev,
                personalInfo: {
                  ...prev.personalInfo,
                  natureOfEmployment: e.target.value as NatureOfEmploymentOption,
                },
              }));
              setPersonalErrors((prev) => {
                const next = { ...prev };
                delete next.natureOfEmployment;
                return next;
              });
            }}
            className={`h-[40px] w-full max-w-[235px] rounded-[4px] border bg-white px-3 text-sm text-[#111827] focus:border-[#213f8f] focus:outline-none ${
              personalErrors.natureOfEmployment ? 'border-[#dc2626]' : 'border-[#9ca3af]'
            }`}
          >
            <option value="">Select</option>
            {NATURE_OF_EMPLOYMENT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {personalErrors.natureOfEmployment && (
            <p className="mt-1 text-xs text-red-600">{personalErrors.natureOfEmployment}</p>
          )}
        </div>

        {/* ================================================================= */}
        {/* 4. FILING SECTION + 115BAC(6) REGIME + 7TH PROVISO (Screenshots 3-5)*/}
        {/* ================================================================= */}
        <div className="rounded-[4px] border border-[#e5e7eb] bg-white p-6 shadow-2xs">
          <h2 className="border-b border-[#e5e7eb] pb-3.5 text-[18px] font-bold text-[#111827]">
            Filing Section
          </h2>

          {/* A. Filed u/s Toggle & Radios */}
          <div className="mt-4">
            <div className="flex items-center gap-3">
              <span className="text-[13.5px] font-bold text-[#111827]">Filed u/s</span>
              <button
                type="button"
                role="switch"
                aria-checked={isNormalFiling}
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    personalInfo: {
                      ...prev.personalInfo,
                      filingModeType: isNormalFiling ? 'NOTICE' : 'NORMAL',
                    },
                  }))
                }
                className={`relative inline-flex h-[18px] w-[36px] cursor-pointer items-center rounded-full transition-colors ${
                  isNormalFiling ? 'bg-[#2563eb]' : 'bg-[#9ca3af]'
                }`}
              >
                <span
                  className={`inline-block h-[14px] w-[14px] rounded-full bg-white shadow-2xs transition-transform ${
                    isNormalFiling ? 'translate-x-[19px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>

            <div
              className={`mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 ${
                !isNormalFiling ? 'opacity-45' : ''
              }`}
            >
              {NORMAL_FILING_SECTIONS.map((sec) => {
                const disabled = !isNormalFiling || Boolean(sec.disabled);
                const checked = isNormalFiling && p.normalFilingSection === sec.code;
                return (
                  <label
                    key={sec.code}
                    className={`flex items-start gap-2.5 ${
                      disabled ? 'cursor-not-allowed text-[#9ca3af]' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      name="normal-filing-sec"
                      disabled={disabled}
                      checked={checked}
                      onChange={() =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            normalFilingSection: sec.code,
                          },
                        }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#1d4ed8]"
                    />
                    <div className="leading-snug">
                      <div
                        className={`text-[13.5px] font-bold ${
                          disabled ? 'text-[#9ca3af]' : 'text-[#111827]'
                        }`}
                      >
                        {sec.code}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          disabled ? 'text-[#9ca3af]' : 'text-[#374151]'
                        }`}
                      >
                        {sec.desc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* B. Filed in response to notice u/s Toggle & Radios */}
          <div className="mt-6 border-t border-[#e5e7eb] pt-4">
            <div className="flex items-center gap-3">
              <span className="text-[13.5px] font-bold text-[#111827]">
                Filed in response to notice u/s
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={!isNormalFiling}
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    personalInfo: {
                      ...prev.personalInfo,
                      filingModeType: !isNormalFiling ? 'NORMAL' : 'NOTICE',
                    },
                  }))
                }
                className={`relative inline-flex h-[18px] w-[36px] cursor-pointer items-center rounded-full transition-colors ${
                  !isNormalFiling ? 'bg-[#2563eb]' : 'bg-[#9ca3af]'
                }`}
              >
                <span
                  className={`inline-block h-[14px] w-[14px] rounded-full bg-white shadow-2xs transition-transform ${
                    !isNormalFiling ? 'translate-x-[19px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>

            <div
              className={`mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 ${
                isNormalFiling ? 'opacity-45' : ''
              }`}
            >
              {NOTICE_FILING_SECTIONS.map((sec) => {
                const disabled = isNormalFiling;
                const checked = !isNormalFiling && p.noticeFilingSection === sec.code;
                return (
                  <label
                    key={sec.code}
                    className={`flex items-start gap-2.5 ${
                      disabled ? 'cursor-not-allowed text-[#9ca3af]' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      name="notice-filing-sec"
                      disabled={disabled}
                      checked={checked}
                      onChange={() =>
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            noticeFilingSection: sec.code,
                          },
                        }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#1d4ed8]"
                    />
                    <div className="leading-snug">
                      <div
                        className={`text-[13.5px] font-bold ${
                          disabled ? 'text-[#9ca3af]' : 'text-[#111827]'
                        }`}
                      >
                        {sec.code}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          disabled ? 'text-[#9ca3af]' : 'text-[#374151]'
                        }`}
                      >
                        {sec.desc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* C. Section 115BAC(6) Opt-out of New Tax Regime (Screenshots 3, 4 & 5) */}
          <div className="mt-6 border-t border-[#e5e7eb] pt-5">
            <p className="text-[12.5px] font-semibold leading-relaxed text-[#111827]">
              Do you wish to exercise the option u/s 115BAC(6) of Opting out of new tax regime ?
              (default is &ldquo;No&rdquo;)Note : For opting out , option should be exercised along
              with return of income filed u/s 139(1) <span className="text-[#dc2626]">*</span>{' '}
              <span
                title="New Tax Regime is the default regime under Section 115BAC."
                className="ml-1 inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#374151] font-serif text-[11px] text-[#374151]"
              >
                i
              </span>
            </p>

            <div className="mt-3.5 grid max-w-md grid-cols-1 gap-6 sm:grid-cols-2">
              {/* YES -> OLD TAX REGIME */}
              <div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#111827]">
                  <span>Yes</span>
                  <input
                    type="radio"
                    name="opt-out-115bac"
                    checked={p.optOutNewRegime}
                    onChange={() =>
                      onChange((prev) => ({
                        ...prev,
                        personalInfo: { ...prev.personalInfo, optOutNewRegime: true },
                      }))
                    }
                    className="h-4 w-4 accent-[#1d4ed8]"
                  />
                </label>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#1f2937]">
                  By selecting this option your income and tax computation shall be as per
                  &lsquo;OLD TAX REGIME&rsquo;
                </p>
              </div>

              {/* NO -> NEW TAX REGIME */}
              <div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#111827]">
                  <span>No</span>
                  <input
                    type="radio"
                    name="opt-out-115bac"
                    checked={!p.optOutNewRegime}
                    onChange={() =>
                      onChange((prev) => ({
                        ...prev,
                        personalInfo: { ...prev.personalInfo, optOutNewRegime: false },
                      }))
                    }
                    className="h-4 w-4 accent-[#1d4ed8]"
                  />
                </label>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#1f2937]">
                  By selecting this option your income and tax computation shall be as per
                  &lsquo;NEW TAX REGIME&rsquo;
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs text-[#111827]">
              To estimate your total tax and decide as to which tax regime is beneficial you may use{' '}
              <button
                type="button"
                onClick={() => setCalculatorOpen(true)}
                className="font-bold text-[#1e40af] underline hover:text-[#1e3a8a]"
              >
                Income Tax Calculator
              </button>
            </p>

            {/* Form-specific General Disclosures (ITR-2/3 Residential Status; ITR-3/4 Form 10-IEA & 44AB) */}
            {(state.selectedForm === 'ITR - 2' || state.selectedForm === 'ITR - 3') && (
              <div className="mt-4 rounded border border-[#e5e7eb] bg-[#f8fafc] p-4">
                <label className="mb-1.5 block text-xs font-bold text-[#111827]">
                  Residential Status in India u/s 6 ({state.selectedForm}) *
                </label>
                <select
                  value={p.residentialStatus}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        residentialStatus: e.target.value as ResidentialStatusCode,
                      },
                    }))
                  }
                  className="h-9 w-full max-w-md rounded border border-[#9ca3af] bg-white px-3 text-xs"
                >
                  <option value="ROR">Resident and Ordinarily Resident (ROR)</option>
                  <option value="RNOR">Resident but Not Ordinarily Resident (RNOR)</option>
                  <option value="NR">Non-Resident (NR)</option>
                </select>
              </div>
            )}

            {(state.selectedForm === 'ITR - 3' || state.selectedForm === 'ITR - 4') &&
              p.optOutNewRegime && (
                <div className="mt-4 rounded border border-amber-300 bg-amber-50 p-4 text-xs">
                  <label className="mb-1 block font-bold text-amber-950">
                    Form 10-IEA Acknowledgement Number (Required when opting out of New Regime with
                    Business Income)
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={p.form10IEAAckNo}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        personalInfo: {
                          ...prev.personalInfo,
                          form10IEAAckNo: e.target.value.replace(/\D/g, '').slice(0, 15),
                        },
                      }))
                    }
                    placeholder="109283746501928 (Demo Form 10-IEA Ack No.)"
                    className="h-9 w-full max-w-sm rounded border border-amber-400 bg-white px-3 font-mono text-xs"
                  />
                </div>
              )}

            {state.selectedForm === 'ITR - 3' && (
              <div className="mt-4 grid grid-cols-1 gap-4 rounded border border-[#e5e7eb] bg-[#f8fafc] p-4 text-xs sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[#111827]">
                    Are you liable to maintain accounts as per section 44AA? *
                  </label>
                  <select
                    value={p.maintainBooks44AA}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        personalInfo: {
                          ...prev.personalInfo,
                          maintainBooks44AA: e.target.value as 'Yes' | 'No',
                        },
                      }))
                    }
                    className="h-9 w-full max-w-[180px] rounded border border-[#9ca3af] bg-white px-3 text-xs"
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#111827]">
                    Are you liable for Tax Audit under section 44AB? *
                  </label>
                  <select
                    value={p.liableForAudit44AB}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        personalInfo: {
                          ...prev.personalInfo,
                          liableForAudit44AB: e.target.value as 'No' | 'Yes',
                        },
                      }))
                    }
                    className="h-9 w-full max-w-[180px] rounded border border-[#9ca3af] bg-white px-3 text-xs"
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes (Form 3CB-3CD / 3CA-3CD)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* D. Seventh Proviso Previous Response Banner + Edit Response (Screenshots 4 & 5) */}
          <div className="mt-5 inline-flex flex-wrap items-center gap-2 rounded-[4px] bg-[#eff6ff] px-3.5 py-2.5 text-xs text-[#1f2937]">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#374151] font-serif text-[11px]">
              i
            </span>
            <span>Based on your previous response, please furnish following information OR</span>
            <button
              type="button"
              onClick={onEditFilingReason}
              className="font-bold text-[#1e40af] hover:underline"
            >
              Edit Response
            </button>
          </div>

          <div className="mt-4 flex items-start justify-between gap-4 text-xs text-[#111827]">
            <div className="max-w-xl leading-relaxed font-medium">
              Are you filing return of income under Seventh proviso to section 139(1) but otherwise
              not required to furnish return of income?{' '}
              <span className="ml-1 inline-flex h-[17px] w-[17px] items-center justify-center rounded-full border border-[#374151] font-serif text-[10px]">
                i
              </span>
            </div>
            <div className="font-bold text-[#111827]">
              {state.filingReason === 'SEVENTH_PROVISO' ? 'Yes' : 'No'}
            </div>
          </div>

          {/* E. Representative Assessee (Screenshots 4 & 5) */}
          <div className="mt-5">
            <div className="text-xs font-medium text-[#111827]">
              Whether this return is being filed by a representative assessee?{' '}
              <span className="text-[#dc2626]">*</span>
            </div>
            <div className="mt-2.5 flex items-center gap-5 text-xs font-semibold text-[#111827]">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <span>Yes</span>
                <input
                  type="radio"
                  name="rep-assessee"
                  checked={p.isRepresentativeAssessee}
                  onChange={() =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: { ...prev.personalInfo, isRepresentativeAssessee: true },
                    }))
                  }
                  className="h-4 w-4 accent-[#1d4ed8]"
                />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <span>No</span>
                <input
                  type="radio"
                  name="rep-assessee"
                  checked={!p.isRepresentativeAssessee}
                  onChange={() =>
                    onChange((prev) => ({
                      ...prev,
                      personalInfo: { ...prev.personalInfo, isRepresentativeAssessee: false },
                    }))
                  }
                  className="h-4 w-4 accent-[#1d4ed8]"
                />
              </label>
            </div>

            {p.isRepresentativeAssessee && (
              <div className="mt-3 grid max-w-xl grid-cols-1 gap-4 rounded border border-[#e5e7eb] bg-[#f8fafc] p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Name of Representative *
                  </label>
                  <input
                    type="text"
                    value={p.representativeName}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        personalInfo: {
                          ...prev.personalInfo,
                          representativeName: e.target.value,
                        },
                      }))
                    }
                    placeholder="Enter Representative Name"
                    className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 text-sm"
                  />
                  {personalErrors.representativeName && (
                    <p className="mt-1 text-xs text-red-600">{personalErrors.representativeName}</p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    PAN of Representative (Demo)
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={p.representativePan}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        personalInfo: {
                          ...prev.personalInfo,
                          representativePan: e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, ''),
                        },
                      }))
                    }
                    placeholder="PRACT0001R"
                    className="h-9 w-full rounded border border-[#9ca3af] bg-white px-3 font-mono text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ================================================================= */}
        {/* 5. COLLAPSIBLE > BANK DETAILS ACCORDION (Matches Screenshot 5)    */}
        {/* ================================================================= */}
        <div className="rounded-[4px] border border-[#e5e7eb] bg-white shadow-2xs">
          <button
            type="button"
            onClick={() => setBankAccordionOpen((prev) => !prev)}
            className="flex w-full items-center gap-3 px-6 py-5 text-left hover:bg-gray-50/70"
          >
            {bankAccordionOpen ? (
              <ChevronDown className="h-4 w-4 text-[#374151]" />
            ) : (
              <ChevronRight className="h-4 w-4 text-[#374151]" />
            )}
            <span className="text-[18px] font-bold text-[#111827]">Bank Details</span>
            <span className="ml-auto text-xs font-semibold text-emerald-700">
              {(p.bankAccounts ?? []).filter((b) => b.nominateForRefund).length} Account Nominated
              for Refund
            </span>
          </button>

          {bankAccordionOpen && (
            <div className="border-t border-[#e5e7eb] px-6 py-5 space-y-4">
              <p className="text-xs text-[#4b5563]">
                Select at least one pre-validated Kerala bank account in which you prefer to get
                your Income Tax Refund credited.
              </p>

              {(p.bankAccounts ?? []).map((bank) => (
                <div
                  key={bank.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded border border-[#cbd5e1] bg-[#f8fafc] p-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                      <span>{bank.bankName}</span>
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                        Validated
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#4b5563]">
                      Account No: <span className="font-mono font-semibold">{bank.accountNo}</span>{' '}
                      • IFSC: <span className="font-mono font-semibold">{bank.ifsc}</span> •{' '}
                      {bank.accountType}
                    </div>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#1e3a8a]">
                    <input
                      type="checkbox"
                      checked={bank.nominateForRefund}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            bankAccounts: prev.personalInfo.bankAccounts.map((item) =>
                              item.id === bank.id ? { ...item, nominateForRefund: checked } : item,
                            ),
                          },
                        }));
                      }}
                      className="h-4 w-4 accent-[#1d4ed8]"
                    />
                    <span>Nominate for Refund</span>
                  </label>
                </div>
              ))}

              {personalErrors.bank && (
                <p className="text-xs text-red-600">{personalErrors.bank}</p>
              )}

              {addingBank ? (
                <div className="grid grid-cols-1 gap-3 rounded border border-[#cbd5e1] bg-white p-4 sm:grid-cols-4">
                  <input
                    type="text"
                    value={newBankDraft.bankName}
                    onChange={(e) =>
                      setNewBankDraft((prev) => ({ ...prev, bankName: e.target.value }))
                    }
                    placeholder="Bank Name"
                    className="h-9 rounded border border-[#9ca3af] px-3 text-xs sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={newBankDraft.accountNo}
                    onChange={(e) =>
                      setNewBankDraft((prev) => ({
                        ...prev,
                        accountNo: e.target.value.replace(/\D/g, '').slice(0, 18),
                      }))
                    }
                    placeholder="Account No. (Demo)"
                    className="h-9 rounded border border-[#9ca3af] px-3 font-mono text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newBankDraft.accountNo.trim()) return;
                        onChange((prev) => ({
                          ...prev,
                          personalInfo: {
                            ...prev.personalInfo,
                            bankAccounts: [
                              ...prev.personalInfo.bankAccounts,
                              {
                                id: `bank-${Date.now()}`,
                                bankName: newBankDraft.bankName,
                                accountNo: newBankDraft.accountNo,
                                ifsc: newBankDraft.ifsc,
                                accountType: 'Savings',
                                validated: true,
                                nominateForRefund: false,
                              },
                            ],
                          },
                        }));
                        setNewBankDraft((prev) => ({ ...prev, accountNo: '' }));
                        setAddingBank(false);
                      }}
                      className="h-9 rounded bg-[#213f8f] px-4 text-xs font-semibold text-white"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingBank(false)}
                      className="h-9 rounded border border-[#9ca3af] px-3 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingBank(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded border border-[#213f8f] bg-white px-4 text-xs font-semibold text-[#213f8f] hover:bg-blue-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Another Demo Bank Account
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Action Buttons */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={onBackToSummary}
            className="inline-flex h-[40px] items-center gap-1 rounded-[4px] border border-[#4b5563] bg-white px-5 text-[13.5px] font-semibold text-[#1e3a8a] hover:bg-gray-50"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={handleConfirmPersonalInfo}
            className="inline-flex h-[40px] items-center justify-center rounded-[4px] bg-[#213f8f] px-7 text-[13.5px] font-semibold text-white hover:bg-[#193170]"
          >
            Confirm
          </button>
        </div>

        {/* Old vs New Tax Regime Comparison Calculator Modal */}
        {calculatorOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          >
            <div className="relative w-full max-w-[560px] rounded-md bg-white p-6 shadow-xl">
              <button
                type="button"
                onClick={() => setCalculatorOpen(false)}
                className="absolute top-4 right-4 text-[#4b5563] hover:text-[#111827]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2 text-lg font-bold text-[#111827]">
                <Calculator className="h-5 w-5 text-[#213f8f]" />
                <span>Income Tax Calculator — Old vs New Regime (Demo Estimate)</span>
              </div>

              <div className="mt-4 overflow-x-auto border border-[#e5e7eb] rounded">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#e5e7eb] bg-[#f8fafc] text-[#111827]">
                    <tr>
                      <th className="px-4 py-2.5 font-bold">Particulars</th>
                      <th className="px-4 py-2.5 text-right font-bold text-[#1e3a8a]">
                        New Regime (Default)
                      </th>
                      <th className="px-4 py-2.5 text-right font-bold text-[#374151]">
                        Old Regime
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e7eb]">
                    <tr>
                      <td className="px-4 py-2.5">Gross Total Income</td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {formatIndianRupee(comparison.newRegime.grossTotalIncome)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {formatIndianRupee(comparison.oldRegime.grossTotalIncome)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">Chapter VI-A Deductions</td>
                      <td className="px-4 py-2.5 text-right">
                        {formatIndianRupee(comparison.newRegime.eligibleDeductions)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {formatIndianRupee(comparison.oldRegime.eligibleDeductions)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">Total Taxable Income</td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {formatIndianRupee(comparison.newRegime.totalTaxableIncome)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {formatIndianRupee(comparison.oldRegime.totalTaxableIncome)}
                      </td>
                    </tr>
                    <tr className="bg-[#eef4ff] font-bold text-[#1e3a8a]">
                      <td className="px-4 py-3">Total Tax Liability (incl. Cess)</td>
                      <td className="px-4 py-3 text-right">
                        {formatIndianRupee(comparison.newRegime.totalTaxLiability)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {formatIndianRupee(comparison.oldRegime.totalTaxLiability)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setCalculatorOpen(false)}
                  className="h-9 rounded bg-[#213f8f] px-6 text-xs font-semibold text-white hover:bg-[#193170]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (section === 'gross-total-income') {
    return (
      <Itr1GrossTotalIncomeSection
        state={state}
        onChange={onChange}
        onBackToSummary={onBackToSummary}
        onConfirm={() => onConfirmSection('gross-total-income')}
      />
    );
  }

  if (section === 'total-deductions') {
    return (
      <ItrTotalDeductionsSection
        state={state}
        onChange={onChange}
        onBackToSummary={onBackToSummary}
        onConfirm={() => onConfirmSection('total-deductions')}
      />
    );
  }

  if (section === 'tax-paid') {
    return (
      <ItrTaxPaidSection
        state={state}
        onChange={onChange}
        onBackToSummary={onBackToSummary}
        onConfirm={() => onConfirmSection('tax-paid')}
      />
    );
  }

  return (
    <ItrTaxLiabilitySection
      state={state}
      onChange={onChange}
      onBackToSummary={onBackToSummary}
      onConfirm={() => onConfirmSection('tax-liability')}
    />
  );
}
