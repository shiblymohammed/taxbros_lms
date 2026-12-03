'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { INDIA_STATES_AND_DISTRICTS } from '@/lib/india-states-districts';
import { validateEmail, validateFictionalDin } from '@/lib/lab-validation';
import { useToast } from '@/hooks/use-toast';
import {
  checkCompanyNameAvailability,
  computeMcaSpiceFees,
  formatMcaRupee,
  getRocForState,
  NIC_2008_DIVISIONS,
  type McaCompanyClass,
  type McaDirectorSubscriber,
  type McaPortalSessionState,
} from './mca-types';

let dirSeq = 40;
function nextDirId(): string {
  dirSeq += 1;
  return `dir-${dirSeq}`;
}

function parseNum(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

// =============================================================================
// 1. SPICe+ PART A — NAME RESERVATION (`spice-part-a`)
// =============================================================================
export function McaSpicePartAView({
  state,
  onChange,
  onReserveNameOnly,
  onProceedToPartB,
}: {
  state: McaPortalSessionState;
  onChange: (updater: (prev: McaPortalSessionState) => McaPortalSessionState) => void;
  onReserveNameOnly: () => void;
  onProceedToPartB: () => void;
}) {
  const { toast } = useToast();
  const a = state.partA;

  const updateA = (patch: Partial<typeof a>) => {
    onChange((prev) => ({
      ...prev,
      partA: { ...prev.partA, ...patch },
    }));
  };

  const handleAutoCheck = () => {
    const res = checkCompanyNameAvailability(
      a.proposedName1,
      a.companyClass,
      state.masterCompanies,
    );
    updateA({
      autoCheckStatus: res.ok ? 'AVAILABLE' : 'CONFLICT',
      autoCheckMessage: res.message,
      approvedName: res.ok ? a.proposedName1.trim().toUpperCase() : '',
    });
    toast({
      title: res.ok ? 'Auto-Check Passed' : 'Name Conflict / Rule Issue',
      description: res.message,
      variant: res.ok ? 'default' : 'destructive',
    });
  };

  const handleProceed = (mode: 'RESERVE' | 'PART_B') => {
    const res = checkCompanyNameAvailability(
      a.proposedName1,
      a.companyClass,
      state.masterCompanies,
    );
    if (!res.ok) {
      updateA({
        autoCheckStatus: 'CONFLICT',
        autoCheckMessage: res.message,
      });
      toast({
        title: 'Fix Proposed Name First',
        description: res.message,
        variant: 'destructive',
      });
      return;
    }
    updateA({
      autoCheckStatus: 'AVAILABLE',
      autoCheckMessage: res.message,
      approvedName: a.proposedName1.trim().toUpperCase(),
    });
    if (mode === 'RESERVE') {
      onReserveNameOnly();
    } else {
      onProceedToPartB();
    }
  };

  return (
    <div className="border border-[#d0d7e2] bg-white text-[13px] text-[#222222]">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#003c71] px-4 py-2.5 text-white">
        <h1 className="text-[14px] font-semibold">
          SPICe+ (INC-32) — Part A : Application for Reservation of Name
        </h1>
        <span className="text-[13px] text-white/90">* Indicates mandatory fields</span>
      </div>

      <div className="space-y-4 p-5">
        <div className="grid grid-cols-1 gap-4 text-[14px] sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold">
              1. Type of Company <span className="text-[#cc0000]">*</span>
            </label>
            <select
              value={a.companyType}
              onChange={(e) => updateA({ companyType: e.target.value })}
              className="h-[40px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
            >
              <option value="New Company (Others)">New Company (Others)</option>
              <option value="Section 8 Company">Section 8 Company (Non-Profit)</option>
              <option value="Producer Company">Producer Company</option>
              <option value="IFSC Company">IFSC Company</option>
              <option value="Nidhi Company">Nidhi Company</option>
              <option value="Part I Company">Part I Company (Chapter XXI)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block font-semibold">
              2. Class of Company <span className="text-[#cc0000]">*</span>
            </label>
            <select
              value={a.companyClass}
              onChange={(e) =>
                updateA({
                  companyClass: e.target.value as McaCompanyClass,
                  autoCheckStatus: '',
                  autoCheckMessage: '',
                })
              }
              className="h-[40px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
            >
              <option value="Private">Private</option>
              <option value="Public">Public</option>
              <option value="One Person Company (OPC)">One Person Company (OPC)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block font-semibold">
              3. Category of Company <span className="text-[#cc0000]">*</span>
            </label>
            <select
              value={a.companyCategory}
              onChange={(e) => updateA({ companyCategory: e.target.value })}
              className="h-[40px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
            >
              <option value="Company limited by shares">Company limited by shares</option>
              <option value="Company limited by guarantee">Company limited by guarantee</option>
              <option value="Unlimited Company">Unlimited Company</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block font-semibold">
              4. Sub-Category of Company <span className="text-[#cc0000]">*</span>
            </label>
            <select
              value={a.companySubCategory}
              onChange={(e) => updateA({ companySubCategory: e.target.value })}
              className="h-[40px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
            >
              <option value="Non-government company">Non-government company</option>
              <option value="Union Government company">Union Government company</option>
              <option value="State Government company">State Government company</option>
              <option value="Subsidiary of company incorporated outside India">
                Subsidiary of company incorporated outside India
              </option>
              <option value="Guarantee and Association company">
                Guarantee and Association company
              </option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold">
              5. Main Division of Industrial Activity of the Company (NIC-2008){' '}
              <span className="text-[#cc0000]">*</span>
            </label>
            <select
              value={a.nicCode}
              onChange={(e) => updateA({ nicCode: e.target.value })}
              className="h-[40px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
            >
              {NIC_2008_DIVISIONS.map((n) => (
                <option key={n.code} value={n.code}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-semibold">
              6(a). Particulars of Proposed Name 1 <span className="text-[#cc0000]">*</span>
            </label>
            <input
              type="text"
              value={a.proposedName1}
              onChange={(e) =>
                updateA({
                  proposedName1: e.target.value.toUpperCase(),
                  autoCheckStatus: '',
                  autoCheckMessage: '',
                })
              }
              placeholder="e.g. MALABAR CLOUD VENTURES PRIVATE LIMITED"
              className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3 uppercase"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold">
              6(b). Particulars of Proposed Name 2 (Optional)
            </label>
            <input
              type="text"
              value={a.proposedName2}
              onChange={(e) => updateA({ proposedName2: e.target.value.toUpperCase() })}
              placeholder="Optional alternative name"
              className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3 uppercase"
            />
          </div>
        </div>

        {a.autoCheckMessage && (
          <div
            className={`border px-3.5 py-2.5 text-[14px] ${
              a.autoCheckStatus === 'AVAILABLE'
                ? 'border-[#d6e9c6] bg-[#dff0d8] text-[#3c763d]'
                : 'border-[#ebccd1] bg-[#f2dede] text-[#a94442]'
            }`}
          >
            {a.autoCheckMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e5e5] pt-4">
          <button
            type="button"
            onClick={handleAutoCheck}
            className="h-[40px] rounded-[2px] border border-[#003c71] bg-white px-4 text-[14px] font-semibold uppercase text-[#003c71] hover:bg-[#eef4fa]"
          >
            AUTO-CHECK
          </button>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleProceed('RESERVE')}
              className="h-[40px] rounded-[2px] border border-[#003c71] bg-white px-4 text-[14px] font-semibold uppercase text-[#003c71] hover:bg-[#eef4fa]"
            >
              SUBMIT FOR NAME RESERVATION (₹1,000)
            </button>
            <button
              type="button"
              onClick={() => handleProceed('PART_B')}
              className="h-[40px] rounded-[2px] bg-[#003c71] px-5 text-[14px] font-semibold uppercase text-white hover:bg-[#002b52]"
            >
              PROCEED FOR INCORPORATION (PART B)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 2. SPICe+ PART B — COMPANY INCORPORATION FORM (`spice-part-b`)
// =============================================================================
export function McaSpicePartBView({
  state,
  onChange,
  onBackToPartA,
  onProceedToLinkedForms,
}: {
  state: McaPortalSessionState;
  onChange: (updater: (prev: McaPortalSessionState) => McaPortalSessionState) => void;
  onBackToPartA: () => void;
  onProceedToLinkedForms: () => void;
}) {
  const { toast } = useToast();
  const [stepTab, setStepTab] = useState<'capital' | 'office' | 'directors' | 'fees'>('capital');
  const b = state.partB;
  const companyName = state.partA.approvedName || state.partA.proposedName1 || 'PROPOSED COMPANY';
  const rocName = getRocForState(b.state || 'Kerala');
  const fees = computeMcaSpiceFees(b.authorizedCapital, b.state || 'Kerala');

  const updateB = (patch: Partial<typeof b>) => {
    onChange((prev) => ({
      ...prev,
      partB: { ...prev.partB, ...patch },
    }));
  };

  const updateDir = (idx: number, patch: Partial<McaDirectorSubscriber>) => {
    onChange((prev) => ({
      ...prev,
      partB: {
        ...prev.partB,
        directors: prev.partB.directors.map((d, i) => (i === idx ? { ...d, ...patch } : d)),
      },
    }));
  };

  const handleValidateAndContinue = () => {
    if (b.authorizedCapital <= 0 || b.paidUpCapital > b.authorizedCapital) {
      setStepTab('capital');
      toast({
        title: 'Capital Validation Error',
        description: 'Authorised Capital must be > 0 and Paid-up Capital cannot exceed Authorised Capital.',
        variant: 'destructive',
      });
      return;
    }
    if (!b.addressLine1.trim() || !b.city.trim() || !/^\d{6}$/.test(b.pinCode.trim())) {
      setStepTab('office');
      toast({
        title: 'Registered Office Incomplete',
        description: 'Enter Registered Office Address, City, and 6-digit PIN Code.',
        variant: 'destructive',
      });
      return;
    }
    const minDirs =
      state.partA.companyClass === 'One Person Company (OPC)'
        ? 1
        : state.partA.companyClass === 'Public'
          ? 3
          : 2;
    if (b.directors.length < minDirs) {
      setStepTab('directors');
      toast({
        title: `Minimum ${minDirs} Director(s) Required`,
        description: `${state.partA.companyClass} company requires at least ${minDirs} director(s).`,
        variant: 'destructive',
      });
      return;
    }

    const seenDins = new Set<string>();
    for (let i = 0; i < b.directors.length; i++) {
      const d = b.directors[i];
      if (!d.fullName.trim()) {
        setStepTab('directors');
        toast({
          title: `Director ${i + 1} Name Required`,
          description: 'Enter Full Name for every Director / Subscriber.',
          variant: 'destructive',
        });
        return;
      }
      const dinErr = validateFictionalDin(d.din);
      if (dinErr) {
        setStepTab('directors');
        toast({
          title: `Director ${i + 1} DIN Invalid`,
          description: dinErr,
          variant: 'destructive',
        });
        return;
      }
      const cleanDin = d.din.trim().toUpperCase();
      if (seenDins.has(cleanDin)) {
        setStepTab('directors');
        toast({
          title: 'Duplicate DIN',
          description: 'Each director must have a distinct fictional DIN (e.g. TEST0001, TEST0002).',
          variant: 'destructive',
        });
        return;
      }
      seenDins.add(cleanDin);
      const emailErr = validateEmail(d.email);
      if (emailErr) {
        setStepTab('directors');
        toast({
          title: `Director ${i + 1} Email Invalid`,
          description: emailErr,
          variant: 'destructive',
        });
        return;
      }
    }

    onProceedToLinkedForms();
  };

  return (
    <div className="border border-[#d0d7e2] bg-white text-[13px] text-[#222222]">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#003c71] px-4 py-2.5 text-white">
        <div className="text-[14px] font-semibold">
          SPICe+ (INC-32) — Part B : Application for Incorporation of Company
        </div>
        <div className="text-[11.5px] font-semibold text-amber-200">{companyName}</div>
      </div>

      {/* Classic MCA V3 Step Tabs */}
      <div className="flex flex-wrap border-b border-[#cccccc] bg-[#f2f5f9]">
        {[
          { key: 'capital' as const, label: '1. Capital Structure' },
          { key: 'office' as const, label: '2. Registered Office (RoC)' },
          { key: 'directors' as const, label: `3. Subscribers & Directors (${b.directors.length})` },
          { key: 'fees' as const, label: '4. Stamp Duty & PAN/TAN' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStepTab(t.key)}
            className={`border-r border-[#d0d7e2] px-4 py-2.5 text-[14px] font-semibold ${
              stepTab === t.key
                ? 'bg-[#003c71] text-white'
                : 'text-[#333333] hover:bg-[#e5ecf5]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 p-5 text-[14px]">
        {stepTab === 'capital' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold">
                Authorised Share Capital (₹) <span className="text-[#cc0000]">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={b.authorizedCapital || ''}
                onChange={(e) => updateB({ authorizedCapital: parseNum(e.target.value) })}
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3 text-right"
              />
              <p className="mt-1 text-[13px] text-[#555555]">
                ₹0 MCA filing fee for Authorised Capital up to ₹15,00,000.
              </p>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Nominal / Face Value per Share (₹)</label>
              <input
                type="text"
                inputMode="numeric"
                value={b.faceValuePerShare || ''}
                onChange={(e) =>
                  updateB({ faceValuePerShare: Math.max(1, parseNum(e.target.value)) })
                }
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3 text-right"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                Subscribed / Paid-up Share Capital (₹) <span className="text-[#cc0000]">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={b.paidUpCapital || ''}
                onChange={(e) => updateB({ paidUpCapital: parseNum(e.target.value) })}
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3 text-right"
              />
            </div>
          </div>
        )}

        {stepTab === 'office' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">
                Address Line 1 (Door / Building) <span className="text-[#cc0000]">*</span>
              </label>
              <input
                type="text"
                value={b.addressLine1}
                onChange={(e) => updateB({ addressLine1: e.target.value })}
                placeholder="Door No. 14/320, Skyline Lotus"
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Address Line 2 (Road / Locality)</label>
              <input
                type="text"
                value={b.addressLine2}
                onChange={(e) => updateB({ addressLine2: e.target.value })}
                placeholder="Panampilly Nagar"
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                City / Town <span className="text-[#cc0000]">*</span>
              </label>
              <input
                type="text"
                value={b.city}
                onChange={(e) => updateB({ city: e.target.value })}
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                State / UT <span className="text-[#cc0000]">*</span>
              </label>
              <select
                value={b.state}
                onChange={(e) => updateB({ state: e.target.value })}
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
              >
                {INDIA_STATES_AND_DISTRICTS.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                PIN Code (6 digits) <span className="text-[#cc0000]">*</span>
              </label>
              <input
                type="text"
                maxLength={6}
                value={b.pinCode}
                onChange={(e) => updateB({ pinCode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                placeholder="682036"
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                Jurisdiction Registrar of Companies (RoC)
              </label>
              <input
                type="text"
                readOnly
                value={rocName}
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] bg-[#eeeeee] px-3 font-semibold text-[#003c71]"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Company Email ID (Demo)</label>
              <input
                type="email"
                value={b.companyEmail}
                onChange={(e) => updateB({ companyEmail: e.target.value })}
                placeholder="roc.demo@company.test"
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Jurisdiction of Police Station</label>
              <input
                type="text"
                value={b.policeStation}
                onChange={(e) => updateB({ policeStation: e.target.value })}
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] px-3"
              />
            </div>
          </div>
        )}

        {stepTab === 'directors' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#003c71]">
                Particulars of First Subscribers &amp; Directors (Use fictional DINs: TEST0001,
                TEST0002)
              </span>
              <button
                type="button"
                onClick={() =>
                  updateB({
                    directors: [
                      ...b.directors,
                      {
                        id: nextDirId(),
                        fullName: '',
                        din: '',
                        email: '',
                        designation: 'Director',
                        sharesSubscribed: 1000,
                        address: '',
                      },
                    ],
                  })
                }
                className="h-[38px] rounded-[2px] border border-[#003c71] bg-white px-3 font-semibold uppercase text-[#003c71] hover:bg-[#eef4fa]"
              >
                + ADD DIRECTOR
              </button>
            </div>

            {b.directors.map((d, idx) => (
              <div
                key={d.id}
                className="border border-[#d0d7e2] bg-[#f8fafc] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#e0e0e0] pb-1.5">
                  <span className="font-semibold text-[#003c71]">
                    Subscriber / Director {idx + 1}
                  </span>
                  {b.directors.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateB({ directors: b.directors.filter((_, i) => i !== idx) })
                      }
                      aria-label={`Remove Director ${idx + 1}`}
                      className="inline-flex border border-[#cc0000] p-1 text-[#cc0000] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-semibold">Full Name *</label>
                    <input
                      type="text"
                      value={d.fullName}
                      onChange={(e) => updateDir(idx, { fullName: e.target.value.toUpperCase() })}
                      placeholder="ARJUN NAIR"
                      className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Fictional DIN (8 chars) *</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={d.din}
                      onChange={(e) =>
                        updateDir(idx, {
                          din: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                        })
                      }
                      placeholder="TEST0001"
                      className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Email ID *</label>
                    <input
                      type="email"
                      value={d.email}
                      onChange={(e) => updateDir(idx, { email: e.target.value })}
                      placeholder="director@taxbros.test"
                      className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Designation</label>
                    <select
                      value={d.designation}
                      onChange={(e) =>
                        updateDir(idx, {
                          designation: e.target.value as McaDirectorSubscriber['designation'],
                        })
                      }
                      className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2"
                    >
                      <option value="Managing Director">Managing Director</option>
                      <option value="Director">Director</option>
                      <option value="Nominee Director">Nominee Director</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Equity Shares Subscribed</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={d.sharesSubscribed || ''}
                      onChange={(e) =>
                        updateDir(idx, { sharesSubscribed: parseNum(e.target.value) })
                      }
                      className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5 text-right"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Residential Address</label>
                    <input
                      type="text"
                      value={d.address}
                      onChange={(e) => updateDir(idx, { address: e.target.value })}
                      placeholder="Kochi, Kerala"
                      className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {stepTab === 'fees' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 border border-[#d0d7e2] bg-[#f8fafc] p-3.5 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-semibold">PAN/TAN Area Code</label>
                <input
                  type="text"
                  value={b.aoAreaCode}
                  onChange={(e) => updateB({ aoAreaCode: e.target.value.toUpperCase() })}
                  className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">AO Type</label>
                <input
                  type="text"
                  value={b.aoType}
                  onChange={(e) => updateB({ aoType: e.target.value.toUpperCase() })}
                  className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Range Code</label>
                <input
                  type="text"
                  value={b.aoRangeCode}
                  onChange={(e) => updateB({ aoRangeCode: e.target.value })}
                  className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">AO Number</label>
                <input
                  type="text"
                  value={b.aoNumber}
                  onChange={(e) => updateB({ aoNumber: e.target.value })}
                  className="h-[38px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2 font-mono"
                />
              </div>
            </div>

            <table className="w-full border-collapse border border-[#d6d6d6]">
              <thead>
                <tr className="bg-[#f2f4f8]">
                  <th className="border border-[#d6d6d6] px-3 py-2 text-left">
                    Statutory Fee / Stamp Duty Head ({b.state || 'Kerala'})
                  </th>
                  <th className="border border-[#d6d6d6] px-3 py-2 text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#d6d6d6] px-3 py-1.5">
                    MCA SPICe+ (INC-32) Filing Fee (₹0 up to ₹15 Lakh Capital)
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                    {formatMcaRupee(fees.mcaFilingFee)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#d6d6d6] px-3 py-1.5">
                    State Stamp Duty — e-MOA (INC-33)
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                    {formatMcaRupee(fees.moaStampDuty)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#d6d6d6] px-3 py-1.5">
                    State Stamp Duty — e-AOA (INC-34)
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                    {formatMcaRupee(fees.aoaStampDuty)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#d6d6d6] px-3 py-1.5">
                    State Stamp Duty — Form INC-32 &amp; PAN/TAN Allotment Fee
                  </td>
                  <td className="border border-[#d6d6d6] px-3 py-1.5 text-right">
                    {formatMcaRupee(fees.inc32StampDuty + fees.panTanFee)}
                  </td>
                </tr>
                <tr className="bg-[#edf4fc] font-bold">
                  <td className="border border-[#d6d6d6] px-3 py-2">Total SRN Fee Payable</td>
                  <td className="border border-[#d6d6d6] px-3 py-2 text-right text-[#003c71]">
                    {formatMcaRupee(fees.totalPayable)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e5e5] pt-4">
          <button
            type="button"
            onClick={onBackToPartA}
            className="h-[40px] rounded-[2px] border border-[#999999] bg-white px-5 font-semibold uppercase text-[#333333]"
          >
            BACK TO PART A
          </button>

          <button
            type="button"
            onClick={handleValidateAndContinue}
            className="h-[40px] rounded-[2px] bg-[#003c71] px-6 font-semibold uppercase text-white hover:bg-[#002b52]"
          >
            SAVE &amp; PROCEED TO LINKED FORMS
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 3. LINKED FORMS: e-MOA (INC-33), e-AOA (INC-34), AGILE-PRO-S (INC-35), INC-9
// =============================================================================
export function McaLinkedFormsView({
  state,
  onChange,
  submitting,
  onBackToPartB,
  onFinalSubmitIncorporation,
}: {
  state: McaPortalSessionState;
  onChange: (updater: (prev: McaPortalSessionState) => McaPortalSessionState) => void;
  submitting: boolean;
  onBackToPartB: () => void;
  onFinalSubmitIncorporation: () => void;
}) {
  const { toast } = useToast();
  const [dscPin, setDscPin] = useState('');
  const lf = state.linkedForms;
  const fees = computeMcaSpiceFees(state.partB.authorizedCapital, state.partB.state || 'Kerala');

  const updateLf = (patch: Partial<typeof lf>) => {
    onChange((prev) => ({
      ...prev,
      linkedForms: { ...prev.linkedForms, ...patch },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lf.inc9DeclarationAccepted) {
      toast({
        title: 'Form INC-9 Declaration Required',
        description: 'Tick the e-Declaration checkbox under Form INC-9 before affixing DSC.',
        variant: 'destructive',
      });
      return;
    }
    if (!/^\d{6}$/.test(dscPin.trim())) {
      toast({
        title: 'Demo DSC Token PIN Required',
        description: 'Enter any 6-digit Demo DSC PIN (e.g., 123456) to digitally sign & submit.',
        variant: 'destructive',
      });
      return;
    }
    setDscPin('');
    onFinalSubmitIncorporation();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-[12.5px] text-[#222222]">
      {/* Form INC-33 (e-MOA) & INC-34 (e-AOA) */}
      <div className="border border-[#d0d7e2] bg-white">
        <div className="bg-[#003c71] px-4 py-2.5 text-[13.5px] font-semibold text-white">
          Linked Forms — e-MOA (INC-33), e-AOA (INC-34), AGILE-PRO-S (INC-35) &amp; INC-9
        </div>

        <div className="space-y-4 p-5">
          {/* INC-33 */}
          <div className="border border-[#d6d6d6] p-3.5 space-y-2">
            <div className="font-semibold text-[#003c71]">
              1. Form INC-33 (e-MOA — Table A) : Main Objects Clause 3(a)
            </div>
            <textarea
              rows={3}
              value={lf.mainObjectsClause3a}
              onChange={(e) => updateLf({ mainObjectsClause3a: e.target.value })}
              className="w-full rounded-[2px] border border-[#cccccc] p-2.5 text-[14px]"
            />
          </div>

          {/* INC-34 */}
          <div className="border border-[#d6d6d6] p-3.5">
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#003c71]">
              <input
                type="checkbox"
                checked={lf.adoptTableFAoa}
                onChange={(e) => updateLf({ adoptTableFAoa: e.target.checked })}
                className="h-4 w-4 accent-[#003c71]"
              />
              <span>
                2. Form INC-34 (e-AOA — Table F) : Adopt standard Articles of Association under
                Schedule I of the Companies Act, 2013
              </span>
            </label>
          </div>

          {/* INC-35 AGILE-PRO-S */}
          <div className="border border-[#d6d6d6] p-3.5 space-y-3">
            <div className="font-semibold text-[#003c71]">
              3. Form INC-35 (AGILE-PRO-S) : Integrated GSTIN, EPFO, ESIC &amp; Bank Account
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={lf.applyGstinAgile}
                  onChange={(e) => updateLf({ applyGstinAgile: e.target.checked })}
                  className="h-4 w-4 accent-[#003c71]"
                />
                <span>Apply for GSTIN Registration simultaneously</span>
              </label>
              <label className="flex items-center gap-2 text-[#444444]">
                <input type="checkbox" checked readOnly className="h-4 w-4 accent-[#003c71]" />
                <span>EPFO &amp; ESIC Registration (Mandatory via AGILE-PRO-S)</span>
              </label>
            </div>
            <div className="max-w-sm">
              <label className="mb-1 block font-semibold">
                Bank Account Opening Selection (Mandatory)
              </label>
              <select
                value={lf.preferredBankAgile}
                onChange={(e) => updateLf({ preferredBankAgile: e.target.value })}
                className="h-[40px] w-full rounded-[2px] border border-[#cccccc] bg-white px-2.5 text-[14px]"
              >
                <option value="Federal Bank (Kochi)">Federal Bank (Kochi)</option>
                <option value="State Bank of India">State Bank of India</option>
                <option value="Punjab National Bank">Punjab National Bank</option>
                <option value="Bank of Baroda">Bank of Baroda</option>
                <option value="Union Bank of India">Union Bank of India</option>
                <option value="Canara Bank">Canara Bank</option>
                <option value="South Indian Bank">South Indian Bank</option>
                <option value="HDFC Bank">HDFC Bank</option>
                <option value="ICICI Bank">ICICI Bank</option>
                <option value="Axis Bank">Axis Bank</option>
                <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                <option value="IndusInd Bank">IndusInd Bank</option>
              </select>
            </div>
          </div>

          {/* INC-9 Declaration + DSC PIN */}
          <div className="border border-[#d6e9c6] bg-[#f4fbf1] p-4 space-y-3">
            <label className="flex cursor-pointer items-start gap-2.5 text-[14px] text-[#2b542c]">
              <input
                type="checkbox"
                checked={lf.inc9DeclarationAccepted}
                onChange={(e) => updateLf({ inc9DeclarationAccepted: e.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#003c71]"
              />
              <span>
                <strong>4. Form INC-9 Declaration:</strong> All Subscribers and First Directors
                hereby declare that they have not been convicted of any offence in connection with
                the promotion, formation or management of any company and all documents filed with{' '}
                <strong>{getRocForState(state.partB.state || 'Kerala')}</strong> are true and
                correct.
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="font-semibold text-[#14315d]">
                Affix Demo DSC Token PIN (6 digits, e.g. 123456) *
              </label>
              <input
                type="text"
                maxLength={6}
                inputMode="numeric"
                value={dscPin}
                onChange={(e) => setDscPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="h-[40px] w-36 rounded-[2px] border border-[#88b988] bg-white px-3 font-mono text-[13px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e5e5] pt-3">
            <button
              type="button"
              onClick={onBackToPartB}
              className="h-[36px] rounded-[2px] border border-[#999999] bg-white px-5 text-[14px] font-semibold uppercase text-[#333333]"
            >
              BACK TO PART B
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-[36px] rounded-[2px] bg-[#003c71] px-6 text-[14px] font-semibold uppercase text-white hover:bg-[#002b52] disabled:opacity-60"
            >
              {submitting
                ? 'SUBMITTING SPICe+...'
                : `SUBMIT & PAY SRN FEES (${formatMcaRupee(fees.totalPayable)})`}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
