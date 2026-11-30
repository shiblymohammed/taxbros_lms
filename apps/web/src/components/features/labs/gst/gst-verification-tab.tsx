'use client';

import { useState } from 'react';
import { Check, ThumbsUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { PromoterPartnersState } from './gst-promoter-partners-tab';
import type { AuthorizedSignatoryState } from './gst-authorized-signatory-tab';
import type { PartBTabKey } from './gst-part-b-application';

export interface VerificationFormState {
  declared: boolean;
  signatoryId: string;
  place: string;
  saved: boolean;
}

export const DEFAULT_VERIFICATION_STATE: VerificationFormState = {
  declared: false,
  signatoryId: '',
  place: '',
  saved: false,
};

interface SignatoryOption {
  id: string;
  name: string;
  designation: string;
}

function MandatoryDot() {
  return (
    <span
      aria-hidden="true"
      className="ml-1 inline-block h-[7px] w-[7px] -translate-y-[3px] rounded-full bg-[#e50000]"
    />
  );
}

interface GstVerificationTabProps {
  fallbackLegalName: string;
  currentDate: string;
  promoterPartners: PromoterPartnersState;
  authorizedSignatory: AuthorizedSignatoryState;
  incompleteTabs: Array<{ key: PartBTabKey; label: string }>;
  onJumpToTab: (tab: PartBTabKey) => void;
  state: VerificationFormState;
  onChange: (updater: (prev: VerificationFormState) => VerificationFormState) => void;
  onBack: () => void;
  onApplicationSubmitted: (payload: {
    method: 'EVC' | 'DSC';
    signatoryName: string;
    place: string;
  }) => void;
}

export function GstVerificationTab({
  fallbackLegalName,
  currentDate,
  promoterPartners,
  authorizedSignatory,
  incompleteTabs,
  onJumpToTab,
  state,
  onChange,
  onBack,
  onApplicationSubmitted,
}: GstVerificationTabProps) {
  const { toast } = useToast();
  const [evcModalOpen, setEvcModalOpen] = useState(false);
  const [dscModalOpen, setDscModalOpen] = useState(false);
  const [evcOtp, setEvcOtp] = useState('');
  const [evcError, setEvcError] = useState('');
  const [showDscHelp, setShowDscHelp] = useState(false);

  // Build signatory options from Tab 3 / Tab 2 / Part A fallback
  const signatoryOptions: SignatoryOption[] = (() => {
    const list: SignatoryOption[] = [];

    const sigSources =
      authorizedSignatory.savedList.length > 0
        ? authorizedSignatory.savedList
        : authorizedSignatory.current.firstName.trim()
          ? [authorizedSignatory.current]
          : [];

    for (const s of sigSources) {
      const fullName = [s.firstName, s.middleName, s.lastName]
        .filter(Boolean)
        .join(' ')
        .toUpperCase();
      if (fullName) {
        list.push({
          id: s.id,
          name: fullName,
          designation: (s.designation || 'PROPRIETOR').toUpperCase(),
        });
      }
    }

    if (list.length === 0) {
      const promSources =
        promoterPartners.savedList.length > 0
          ? promoterPartners.savedList
          : promoterPartners.current.firstName.trim()
            ? [promoterPartners.current]
            : [];
      for (const p of promSources) {
        const fullName = [p.firstName, p.middleName, p.lastName]
          .filter(Boolean)
          .join(' ')
          .toUpperCase();
        if (fullName) {
          list.push({
            id: p.id,
            name: fullName,
            designation: (p.designation || 'PROPRIETOR').toUpperCase(),
          });
        }
      }
    }

    if (list.length === 0) {
      list.push({
        id: 'fallback-sig',
        name: (fallbackLegalName || 'RAJA KUMAR').toUpperCase(),
        designation: 'PROPRIETOR',
      });
    }

    return list;
  })();

  const selectedSignatory = signatoryOptions.find((opt) => opt.id === state.signatoryId) ?? null;

  const canSubmit =
    state.declared &&
    Boolean(selectedSignatory) &&
    state.place.trim().length > 0 &&
    incompleteTabs.length === 0;

  const handleOpenEvcModal = () => {
    if (!canSubmit) return;
    setEvcOtp('');
    setEvcError('');
    setEvcModalOpen(true);
  };

  const handleValidateEvcOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(evcOtp.trim())) {
      setEvcError('Please enter the 6-digit OTP (e.g., 123456).');
      return;
    }
    setEvcModalOpen(false);
    onChange((prev) => ({ ...prev, saved: true }));
    onApplicationSubmitted({
      method: 'EVC',
      signatoryName: selectedSignatory?.name ?? 'AUTHORIZED SIGNATORY',
      place: state.place.trim(),
    });
  };

  const handleConfirmDscSign = () => {
    setDscModalOpen(false);
    onChange((prev) => ({ ...prev, saved: true }));
    toast({
      title: 'DSC Signature Verified (Simulated)',
      description: 'Application signed digitally using emSigner token.',
    });
    onApplicationSubmitted({
      method: 'DSC',
      signatoryName: selectedSignatory?.name ?? 'AUTHORIZED SIGNATORY',
      place: state.place.trim(),
    });
  };

  return (
    <div>
      {/* Top right mandatory indicator */}
      <div className="flex justify-end text-[12.5px] text-[#222222]">
        <span className="inline-flex items-center">
          <span className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full bg-[#e50000]" />
          indicates mandatory fields
        </span>
      </div>

      {/* Heading with ThumbsUp icon (Images 7 & 8) */}
      <div className="mt-1 border-b border-[#dcdcdc] pb-2">
        <h2 className="inline-flex items-center gap-2 text-[18px] font-normal text-[#0b1e59]">
          <ThumbsUp className="h-4 w-4 fill-[#0b1e59] text-[#0b1e59]" />
          <span>Verification</span>
        </h2>
      </div>

      {/* Declaration Checkbox Strip (Images 7 & 8) */}
      <div className="mt-3 bg-[#f4f4f4] px-4 py-4">
        <label className="flex cursor-pointer select-none items-start gap-2.5 text-[13.5px] leading-relaxed text-[#111111]">
          <input
            type="checkbox"
            checked={state.declared}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, declared: e.target.checked }))
            }
            className="sr-only"
          />
          <span
            className={`mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[2px] border transition-colors ${
              state.declared
                ? 'border-[#3c8d20] bg-[#4ba629] text-white'
                : 'border-[#bbbbbb] bg-white'
            }`}
          >
            {state.declared && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </span>
          <span>
            I hereby solemnly affirm and declare that the information given herein above is true
            and correct to the best of my knowledge and belief and nothing has been concealed
            therefrom.
          </span>
        </label>
      </div>

      {/* Row 1: Name of Authorized Signatory | Place (Images 7 & 8) */}
      <div className="mt-4 px-4 py-3">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div>
            <label
              htmlFor="verification-signatory"
              className="mb-1.5 block text-[13.5px] text-[#222222]"
            >
              Name of Authorized Signatory
              <MandatoryDot />
            </label>
            <select
              id="verification-signatory"
              value={state.signatoryId}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, signatoryId: e.target.value }))
              }
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none"
            >
              <option value="">Select</option>
              {signatoryOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="verification-place"
              className="mb-1.5 block text-[13.5px] text-[#222222]"
            >
              Place
              <MandatoryDot />
            </label>
            <input
              id="verification-place"
              type="text"
              value={state.place}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, place: e.target.value }))
              }
              placeholder="Enter Place"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Row 2: Designation / Status | Date (Images 7 & 8) */}
      <div className="mt-2 bg-[#f4f4f4] px-4 py-4">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div>
            <div className="text-[13.5px] text-[#222222]">
              Designation / Status
              <MandatoryDot />
            </div>
            <div className="mt-2 min-h-[20px] text-[13.5px] text-[#111111]">
              {selectedSignatory ? selectedSignatory.designation : ''}
            </div>
          </div>

          <div>
            <div className="text-[13.5px] text-[#222222]">
              Date
              <MandatoryDot />
            </div>
            <div className="mt-2 text-[13.5px] text-[#111111]">{currentDate}</div>
          </div>
        </div>
      </div>

      {/* DSC Help Link (Images 7 & 8) */}
      <div className="mt-5 px-2">
        <button
          type="button"
          onClick={() => setShowDscHelp((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-[13px] text-[#165996] hover:underline"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-[15px] w-[15px] items-center justify-center rounded-full bg-[#1a1a1a] font-serif text-[10px] font-bold leading-none text-white"
          >
            i
          </span>
          <span>Facing problem using DSC? Click here for help</span>
        </button>

        {showDscHelp && (
          <div className="mt-2 rounded border border-[#c8d7eb] bg-[#f7fafe] p-3 text-xs text-[#222222]">
            <strong>DSC vs EVC Guide:</strong> Companies and LLPs must sign using{' '}
            <strong>SUBMIT WITH DSC</strong> (Class-3 Digital Signature Certificate with emSigner
            running). Proprietorships, Partnerships, and HUFs can submit directly using{' '}
            <strong>SUBMIT WITH EVC</strong> (6-digit OTP on registered Mobile/Email).
          </div>
        )}
      </div>

      {/* Yellow Notice Strip (shown while disabled in Images 7 & 8) */}
      {!canSubmit && (
        <div className="mt-3 border border-[#f5eed2] bg-[#fcf8e3] px-4 py-3.5 text-[13px] text-[#6d5318]">
          <p>
            Submit buttons will get enabled only after all mandatory fields are filled. Please check
            that you have filled all mandatory fields in the Form.
          </p>
          {incompleteTabs.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold">Pending Mandatory Tabs:</span>
              {incompleteTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onJumpToTab(t.key)}
                  className="rounded border border-[#d6c27a] bg-white px-2.5 py-0.5 font-medium text-[#0b1e59] hover:bg-blue-50 hover:underline"
                >
                  {t.label} →
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom Action Buttons: BACK | SUBMIT WITH DSC | SUBMIT WITH EVC (Images 7, 8, 9) */}
      <div className="mt-10 flex flex-wrap justify-end gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="h-[40px] min-w-[92px] border border-[#888888] bg-white px-5 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
        >
          BACK
        </button>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={() => setDscModalOpen(true)}
          className="h-[40px] bg-[#1f3b6d] px-5 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#162b52] disabled:cursor-not-allowed disabled:bg-[#aeb7c4]"
        >
          SUBMIT WITH DSC
        </button>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleOpenEvcModal}
          className="h-[40px] bg-[#1f3b6d] px-5 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#162b52] disabled:cursor-not-allowed disabled:bg-[#aeb7c4]"
        >
          SUBMIT WITH EVC
        </button>
      </div>

      {/* EVC OTP Verification Modal (matches Image 9) */}
      {evcModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="evc-otp-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
        >
          <form
            onSubmit={handleValidateEvcOtp}
            className="w-full max-w-[555px] rounded-[2px] bg-white px-6 py-6 shadow-xl"
          >
            <h3
              id="evc-otp-modal-title"
              className="text-[18px] font-normal text-[#111111]"
            >
              OTP Verification
            </h3>

            <div className="mt-6">
              <label
                htmlFor="evc-otp-input"
                className="mb-1.5 block text-[13.5px] text-[#222222]"
              >
                Please enter OTP
              </label>
              <input
                id="evc-otp-input"
                type="text"
                inputMode="numeric"
                autoFocus
                maxLength={6}
                value={evcOtp}
                onChange={(e) => {
                  setEvcOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (evcError) setEvcError('');
                }}
                placeholder=""
                className={`h-[40px] w-full border bg-white px-3 text-[14px] text-[#222222] focus:border-[#4b8df8] focus:ring-2 focus:ring-[#4b8df8]/25 focus:outline-none ${
                  evcError ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              />
              {evcError && <p className="mt-1 text-xs text-[#d9534f]">{evcError}</p>}
            </div>

            <div className="mt-4 bg-[#dff0d8] px-4 py-4 text-[13.5px] leading-relaxed text-[#2f6f31]">
              OTP has been sent to your Email and Mobile number registered at the GST portal
              <div className="mt-1 text-xs font-medium text-[#1f5421]">
                (Demo / Practice Mode: Enter any 6-digit OTP, e.g. <strong>123456</strong>, to
                validate)
              </div>
            </div>

            <div className="mt-8 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEvcModalOpen(false)}
                className="h-[40px] min-w-[94px] border border-[#666666] bg-white px-5 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
              >
                CLOSE
              </button>
              <button
                type="submit"
                className="h-[40px] bg-[#1f3b6d] px-6 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#162b52]"
              >
                VALIDATE OTP
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Simulated DSC Token Signing Modal */}
      {dscModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
        >
          <div className="w-full max-w-[500px] rounded-[2px] bg-white px-6 py-6 shadow-xl">
            <h3 className="text-[18px] font-normal text-[#0b1e59]">
              emSigner — Select Digital Signature Certificate
            </h3>
            <p className="mt-2 text-xs text-[#555555]">
              Simulated Class-3 DSC Token detected for Authorized Signatory:
            </p>
            <div className="mt-3 rounded border border-[#cbd5e1] bg-[#f8fafc] p-3 text-xs text-[#222222]">
              <div className="font-semibold text-[#0b1e59]">
                CN = {selectedSignatory?.name} (Class 3 Signing)
              </div>
              <div className="mt-1 text-[#555555]">
                Issuer: eMudhra Sub CA for Class 3 Individual • Status: Valid
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDscModalOpen(false)}
                className="h-[38px] border border-[#666666] bg-white px-5 text-xs uppercase text-[#111111] hover:bg-gray-50"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={handleConfirmDscSign}
                className="h-[38px] bg-[#1f3b6d] px-6 text-xs uppercase text-white hover:bg-[#162b52]"
              >
                SIGN &amp; SUBMIT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
