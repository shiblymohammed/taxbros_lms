'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import type { PromoterPartnersState } from './gst-promoter-partners-tab';
import type { AuthorizedSignatoryState } from './gst-authorized-signatory-tab';

export interface AadhaarAuthState {
  optForAadhaar: boolean;
  selectedPersonIds: string[];
  saved: boolean;
}

export const DEFAULT_AADHAAR_AUTH_STATE: AadhaarAuthState = {
  optForAadhaar: true,
  selectedPersonIds: [],
  saved: false,
};

interface AadhaarPersonRow {
  id: string;
  name: string;
  isCitizen: boolean;
  isPromoter: boolean;
  isPrimarySignatory: boolean;
  designation: string;
  email: string;
  mobile: string;
  lockedSelected: boolean;
}

function MandatoryDot() {
  return (
    <span
      aria-hidden="true"
      className="ml-1 inline-block h-[7px] w-[7px] -translate-y-[3px] rounded-full bg-[#e50000]"
    />
  );
}

interface GstAadhaarAuthTabProps {
  fallbackLegalName: string;
  fallbackEmail: string;
  fallbackMobile: string;
  promoterPartners: PromoterPartnersState;
  authorizedSignatory: AuthorizedSignatoryState;
  state: AadhaarAuthState;
  onChange: (updater: (prev: AadhaarAuthState) => AadhaarAuthState) => void;
  onBack: () => void;
  onSaveAndContinue: () => void;
}

export function GstAadhaarAuthTab({
  fallbackLegalName,
  fallbackEmail,
  fallbackMobile,
  promoterPartners,
  authorizedSignatory,
  state,
  onChange,
  onBack,
  onSaveAndContinue,
}: GstAadhaarAuthTabProps) {
  const [showWarningModal, setShowWarningModal] = useState(false);

  // Build unified list of Promoters/Partners + Primary Authorized Signatory (matches Image 6)
  const personRows: AadhaarPersonRow[] = (() => {
    const rows: AadhaarPersonRow[] = [];

    const promoters =
      promoterPartners.savedList.length > 0
        ? promoterPartners.savedList
        : promoterPartners.current.firstName.trim()
          ? [promoterPartners.current]
          : [];

    const signatories =
      authorizedSignatory.savedList.length > 0
        ? authorizedSignatory.savedList
        : authorizedSignatory.current.firstName.trim()
          ? [authorizedSignatory.current]
          : [];

    const primarySig = signatories.find((s) => s.isPrimary) ?? signatories[0] ?? null;

    for (const p of promoters) {
      const fullName = [p.firstName, p.middleName, p.lastName]
        .filter(Boolean)
        .join(' ')
        .toUpperCase();
      const matchesPrimary =
        Boolean(primarySig) &&
        (primarySig?.fromPromoter ||
          [primarySig?.firstName, primarySig?.middleName, primarySig?.lastName]
            .filter(Boolean)
            .join(' ')
            .toUpperCase() === fullName);

      rows.push({
        id: p.id,
        name: fullName || 'APPLICANT',
        isCitizen: p.isIndianCitizen,
        isPromoter: true,
        isPrimarySignatory: matchesPrimary || p.alsoAuthorizedSignatory,
        designation: (p.designation || 'PROPRIETOR').toUpperCase(),
        email: p.email || fallbackEmail || 'applicant@taxbros.test',
        mobile: p.mobile || fallbackMobile || '9876543210',
        lockedSelected: matchesPrimary || promoters.length === 1,
      });
    }

    if (primarySig && !primarySig.fromPromoter) {
      const sigName = [primarySig.firstName, primarySig.middleName, primarySig.lastName]
        .filter(Boolean)
        .join(' ')
        .toUpperCase();
      const alreadyIncluded = rows.some((r) => r.name === sigName);
      if (!alreadyIncluded && sigName) {
        rows.push({
          id: primarySig.id,
          name: sigName,
          isCitizen: primarySig.isIndianCitizen,
          isPromoter: false,
          isPrimarySignatory: true,
          designation: (primarySig.designation || 'AUTHORIZED SIGNATORY').toUpperCase(),
          email: primarySig.email || fallbackEmail || 'signatory@taxbros.test',
          mobile: primarySig.mobile || fallbackMobile || '9876543210',
          lockedSelected: true,
        });
      }
    }

    if (rows.length === 0) {
      rows.push({
        id: 'default-proprietor',
        name: (fallbackLegalName || 'RAJA KUMAR').toUpperCase(),
        isCitizen: true,
        isPromoter: true,
        isPrimarySignatory: true,
        designation: 'PROPRIETOR',
        email: fallbackEmail || 'demo@taxbros.test',
        mobile: fallbackMobile || '9876543210',
        lockedSelected: true,
      });
    }

    return rows;
  })();

  const isRowChecked = (row: AadhaarPersonRow): boolean => {
    if (row.lockedSelected) return true;
    return state.selectedPersonIds.includes(row.id);
  };

  const toggleRow = (row: AadhaarPersonRow) => {
    if (row.lockedSelected) return;
    onChange((prev) => {
      const exists = prev.selectedPersonIds.includes(row.id);
      return {
        ...prev,
        selectedPersonIds: exists
          ? prev.selectedPersonIds.filter((id) => id !== row.id)
          : [...prev.selectedPersonIds, row.id],
      };
    });
  };

  const handleConfirmWarning = () => {
    setShowWarningModal(false);
    onChange((prev) => ({ ...prev, saved: true }));
    onSaveAndContinue();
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

      {/* Heading (Image 5) */}
      <div className="mt-1 border-b border-[#dcdcdc] pb-2">
        <h2 className="text-[18px] font-normal text-[#0b1e59]">Aadhaar Authentication</h2>
      </div>

      {/* Opt-in Toggle Strip (Image 5) */}
      <div className="mt-3 bg-[#f4f4f4] px-5 py-4">
        <label
          htmlFor="toggle-aadhaar-opt"
          className="block text-[13.5px] text-[#222222]"
        >
          Do you want to opt for Aadhaar Authentication of Promoters/Partners, Primary Authorized
          Signatory details added by you?
          <MandatoryDot />
        </label>
        <button
          id="toggle-aadhaar-opt"
          type="button"
          role="switch"
          aria-checked={state.optForAadhaar}
          onClick={() =>
            onChange((prev) => ({ ...prev, optForAadhaar: !prev.optForAadhaar }))
          }
          className={`relative mt-2 inline-flex h-[30px] w-[62px] shrink-0 cursor-pointer items-center rounded-full px-1.5 text-[11.5px] font-bold text-white transition-colors focus:outline-none ${
            state.optForAadhaar ? 'bg-[#4ba629]' : 'bg-[#767676]'
          }`}
        >
          {state.optForAadhaar && <span className="pl-1.5">Yes</span>}
          <span
            className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
              state.optForAadhaar ? 'ml-auto' : 'mr-auto'
            }`}
          />
          {!state.optForAadhaar && <span className="pr-1.5">No</span>}
        </button>
      </div>

      {/* Numbered Instructions (Image 6) */}
      <ol className="mt-4 list-decimal space-y-1.5 pl-8 pr-3 text-[13px] leading-relaxed text-[#111111]">
        <li>
          Authentication request shall be shared on mobile number, email upon submission of
          application of Promotor/Partner, and Primary Authorized Signatory which are selected.
        </li>
        <li>
          ARN would be generated once Aadhaar Authentication exercise is completed for all
          applicable persons whose name are selected in this table.
        </li>
        <li>Kindly select one person from Promotor/Partner for Aadhaar Authentication.</li>
      </ol>

      {/* Promoters / Primary Authorized Signatory Table (Image 6) */}
      <div className="mt-5 bg-[#f7f7f7] p-4 sm:p-5">
        <div className="overflow-x-auto pb-2">
          <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#dcdcdc] text-[#111111]">
                <th className="px-2.5 py-2.5 font-bold">Select</th>
                <th className="px-2.5 py-2.5 font-bold">
                  Sl
                  <br />
                  No
                </th>
                <th className="px-3 py-2.5 font-bold">Name</th>
                <th className="px-3 py-2.5 font-bold">
                  Citizen/
                  <br />
                  Resident
                  <br />
                  of India
                </th>
                <th className="px-3 py-2.5 font-bold">
                  Promoter/
                  <br />
                  Partner
                </th>
                <th className="px-3 py-2.5 font-bold">
                  Primary
                  <br />
                  Authorized
                  <br />
                  Signatory
                </th>
                <th className="px-3 py-2.5 font-bold">Designation</th>
                <th className="px-3 py-2.5 font-bold">Email Address</th>
                <th className="px-3 py-2.5 font-bold">
                  Mobile
                  <br />
                  Number
                </th>
                <th className="px-3 py-2.5 font-bold">Status</th>
              </tr>
            </thead>
            <tbody>
              {personRows.map((row, idx) => {
                const checked = isRowChecked(row);
                return (
                  <tr key={row.id} className="border-b border-[#eaeaea] bg-white text-[#222222]">
                    <td className="px-2.5 py-4">
                      <button
                        type="button"
                        disabled={row.lockedSelected}
                        onClick={() => toggleRow(row)}
                        aria-label={`Select ${row.name}`}
                        className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-[2px] border ${
                          row.lockedSelected
                            ? 'cursor-not-allowed border-[#cccccc] bg-[#cccccc] text-white'
                            : checked
                              ? 'border-[#3c8d20] bg-[#4ba629] text-white'
                              : 'border-[#bbbbbb] bg-white'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </button>
                    </td>
                    <td className="px-2.5 py-4">{idx + 1}</td>
                    <td className="max-w-[130px] px-3 py-4 font-normal">{row.name}</td>
                    <td className="px-3 py-4">{row.isCitizen ? 'Yes' : 'No'}</td>
                    <td className="px-3 py-4">{row.isPromoter ? 'Yes' : 'No'}</td>
                    <td className="px-3 py-4">{row.isPrimarySignatory ? 'Yes' : 'No'}</td>
                    <td className="px-3 py-4">{row.designation}</td>
                    <td className="px-3 py-4">{row.email}</td>
                    <td className="px-3 py-4 font-mono">{row.mobile}</td>
                    <td className="px-3 py-4">
                      {state.optForAadhaar
                        ? 'Authentication Required'
                        : 'E-KYC / GSK Verification Required'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Simulated horizontal scrollbar track matching Image 6 */}
        <div className="mt-1 h-[9px] w-full rounded-full bg-[#cccccc]" />

        <p className="mt-5 text-[13px] leading-relaxed text-[#111111]">
          Note: Please make sure that Email ID and Mobile Number of Promoter/Partners, Primary
          Authorized Signatory provided by you are correct. The Aadhaar validation link/intimation
          for Biometric shall be forwarded on the Email ID/Mobile Number provided by you.
        </p>
      </div>

      {/* Bottom Action Buttons (Image 6) */}
      <div className="mt-6 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="h-[40px] min-w-[96px] border border-[#888888] bg-white px-6 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
        >
          BACK
        </button>
        <button
          type="button"
          onClick={() => setShowWarningModal(true)}
          className="h-[40px] bg-[#1f3b6d] px-6 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#162b52]"
        >
          SAVE &amp; CONTINUE
        </button>
      </div>

      {/* Warning Modal Overlay (matches Image 5) */}
      {showWarningModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="aadhaar-warning-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
        >
          <div className="w-full max-w-[560px] rounded-[2px] bg-white px-7 py-7 shadow-xl">
            {/* Peach Exclamation Circle */}
            <div className="mx-auto flex h-[78px] w-[78px] items-center justify-center rounded-full border-[3.5px] border-[#ebb88d] text-[#ebb88d]">
              <span className="text-[44px] leading-none font-normal">!</span>
            </div>

            <h3
              id="aadhaar-warning-title"
              className="mt-4 text-center text-[27px] font-bold text-[#444444]"
            >
              Warning
            </h3>

            {state.optForAadhaar ? (
              <div className="mt-4 space-y-3 text-justify text-[13.5px] leading-[1.6] text-[#222222]">
                <p>
                  You have opted &apos;Yes&apos;. Kindly make sure that Aadhaar Authentication is
                  completed through the link provided on Mobile/Email of Promoter/Partners, Primary
                  Authorized Signatory or through visiting GST Suvidha Kendra as applicable, so that
                  registration process may be completed.
                </p>
                <p>
                  <strong>Please Note:</strong> ARN will not be generated if you have not visited
                  the GSK within expiry date (15 days from date of submission of Part B of Form REG
                  01) or if you have visited GSK but Biometric Authentication/Document Verification
                  is failed or not completed or if you have availed option under Rule 14A and
                  Aadhaar Authentication is failed or not completed within expiry date.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-justify text-[13.5px] leading-[1.6] text-[#222222]">
                <p>
                  You have opted &apos;No&apos; for Aadhaar Authentication. Application will be
                  marked for mandatory physical / biometric verification and document verification
                  at the designated GST Suvidha Kendra (GSK) before ARN generation.
                </p>
              </div>
            )}

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={handleConfirmWarning}
                className="h-[40px] min-w-[74px] rounded-[2px] bg-[#2c4a7a] px-6 text-[13.5px] font-medium uppercase text-white hover:bg-[#1f375d]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
