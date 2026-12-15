'use client';

import { CheckCircle2, Circle } from 'lucide-react';
import type { PartBTabKey } from './gst-part-b-application';
import type { PromoterPartnersState } from './gst-promoter-partners-tab';
import type { AuthorizedSignatoryState } from './gst-authorized-signatory-tab';
import type { PrincipalPlaceState } from './gst-principal-place-tab';
import { gstTableClass, gstTdClass, gstThClass } from './gst-portal-ui';

interface ChecklistRow {
  document: string;
  formats: string;
  tab: PartBTabKey;
  tabLabel: string;
  required: boolean;
  uploaded: boolean;
}

/**
 * Documents checklist for the new registration application (Form GST REG-01).
 * It reads what the student has uploaded in each Part B tab and lists what is
 * still missing before the application can be submitted.
 */
export function buildDocumentChecklist({
  constitutionOfBusiness,
  constitutionProofFileName,
  promoterPartners,
  authorizedSignatory,
  principalPlace,
}: {
  constitutionOfBusiness: string;
  constitutionProofFileName: string;
  promoterPartners: PromoterPartnersState;
  authorizedSignatory: AuthorizedSignatoryState;
  principalPlace: PrincipalPlaceState;
}): ChecklistRow[] {
  const isProprietorship = constitutionOfBusiness === 'Proprietorship';
  const promoters = promoterPartners.savedList;
  const signatories = authorizedSignatory.savedList;

  return [
    {
      document: 'Proof of Constitution of Business (Partnership Deed / Registration Certificate)',
      formats: 'PDF or JPEG, max 1 MB',
      tab: 'business-details',
      tabLabel: 'Business Details',
      required: Boolean(constitutionOfBusiness) && !isProprietorship,
      uploaded: Boolean(constitutionProofFileName),
    },
    {
      document: 'Photograph of Promoter / Partner(s)',
      formats: 'JPEG, max 100 KB',
      tab: 'promoter-partners',
      tabLabel: 'Promoter / Partners',
      required: true,
      uploaded: promoters.length > 0 && promoters.every((p) => Boolean(p.photoFileName)),
    },
    {
      document: 'Photograph of Authorized Signatory',
      formats: 'JPEG, max 100 KB',
      tab: 'authorized-signatory',
      tabLabel: 'Authorized Signatory',
      required: true,
      uploaded: signatories.length > 0 && signatories.every((s) => Boolean(s.photoFileName)),
    },
    {
      document: 'Proof of appointment of Authorized Signatory (Letter of Authorisation / Board Resolution)',
      formats: 'PDF or JPEG, max 1 MB',
      tab: 'authorized-signatory',
      tabLabel: 'Authorized Signatory',
      required: !isProprietorship,
      uploaded: signatories.length > 0 && signatories.every((s) => Boolean(s.proofFileName)),
    },
    {
      document: 'Proof of Principal Place of Business (Electricity Bill / Rent Agreement / Ownership Deed)',
      formats: 'PDF or JPEG, max 1 MB',
      tab: 'principal-place',
      tabLabel: 'Principal Place of Business',
      required: true,
      uploaded: principalPlace.uploadedDocuments.length > 0,
    },
  ];
}

export function GstDocumentChecklist({
  rows,
  onJumpToTab,
}: {
  rows: ChecklistRow[];
  onJumpToTab: (tab: PartBTabKey) => void;
}) {
  const pending = rows.filter((r) => r.required && !r.uploaded).length;

  return (
    <section className="mb-6 text-[14px] text-[#212121]">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2 border-b border-[#DDDDDD] pb-1.5">
        <h3 className="text-[16px] text-[#0B1E59]">Documents Checklist</h3>
        <span
          className={`text-[13px] font-bold ${pending ? 'text-[#A94442]' : 'text-[#3C763D]'}`}
        >
          {pending
            ? `${pending} mandatory document${pending > 1 ? 's' : ''} pending`
            : 'All mandatory documents uploaded'}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className={gstTableClass}>
          <thead>
            <tr>
              <th className={gstThClass}>Sr. No.</th>
              <th className={`${gstThClass} text-left`}>Document</th>
              <th className={gstThClass}>Format</th>
              <th className={gstThClass}>Requirement</th>
              <th className={gstThClass}>Status</th>
              <th className={gstThClass}>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.document}>
                <td className={`${gstTdClass} text-center`}>{index + 1}</td>
                <td className={gstTdClass}>{row.document}</td>
                <td className={`${gstTdClass} text-center text-[13px]`}>{row.formats}</td>
                <td className={`${gstTdClass} text-center`}>
                  {row.required ? 'Mandatory' : 'Not Applicable'}
                </td>
                <td className={`${gstTdClass} text-center`}>
                  {row.uploaded ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#3C763D]">
                      <CheckCircle2 className="h-4 w-4" /> Uploaded
                    </span>
                  ) : row.required ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#A94442]">
                      <Circle className="h-4 w-4" /> Pending
                    </span>
                  ) : (
                    <span className="text-[#616161]">—</span>
                  )}
                </td>
                <td className={`${gstTdClass} text-center`}>
                  <button
                    type="button"
                    onClick={() => onJumpToTab(row.tab)}
                    className="text-[#337AB7] hover:underline"
                  >
                    {row.uploaded ? 'View' : 'Upload'} in {row.tabLabel}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[12px] text-[#616161]">
        Practice portal: uploads stay in your browser and are not sent anywhere.
      </p>
    </section>
  );
}
