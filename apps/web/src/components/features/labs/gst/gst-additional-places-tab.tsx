'use client';

import { useMemo, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { getDistrictsForState } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';
import {
  NATURE_OF_BUSINESS_ACTIVITIES,
  NATURE_OF_POSSESSION_OPTIONS,
} from './gst-principal-place-tab';

export interface AdditionalPlaceEntry {
  id: string;
  pinCode: string;
  district: string;
  city: string;
  roadStreet: string;
  buildingNo: string;
  officeEmail: string;
  mobile: string;
  natureOfPossession: string;
  proofFileName: string;
  businessActivities: string[];
}

export interface AdditionalPlacesState {
  places: AdditionalPlaceEntry[];
  saved: boolean;
}

export const DEFAULT_ADDITIONAL_PLACES_STATE: AdditionalPlacesState = {
  places: [],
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

interface GstAdditionalPlacesTabProps {
  stateUt: string;
  haveAdditionalPlace: boolean;
  state: AdditionalPlacesState;
  onChange: (updater: (prev: AdditionalPlacesState) => AdditionalPlacesState) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function GstAdditionalPlacesTab({
  stateUt,
  haveAdditionalPlace,
  state,
  onChange,
  onBack,
  onContinue,
}: GstAdditionalPlacesTabProps) {
  const { toast } = useToast();
  const [addingNew, setAddingNew] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const effectiveState = stateUt || 'Kerala';
  const districts = useMemo(() => getDistrictsForState(effectiveState), [effectiveState]);

  const [draft, setDraft] = useState<Omit<AdditionalPlaceEntry, 'id'>>({
    pinCode: '',
    district: '',
    city: '',
    roadStreet: '',
    buildingNo: '',
    officeEmail: '',
    mobile: '',
    natureOfPossession: '',
    proofFileName: '',
    businessActivities: [],
  });

  const handleSaveAdditionalPlace = () => {
    const nextErrors: Record<string, string> = {};
    if (!/^\d{6}$/.test(draft.pinCode.trim())) nextErrors.pinCode = 'Enter 6-digit PIN Code.';
    if (!draft.district) nextErrors.district = 'Select District.';
    if (!draft.city.trim()) nextErrors.city = 'Enter City / Town / Village.';
    if (!draft.roadStreet.trim()) nextErrors.roadStreet = 'Enter Road / Street.';
    if (!draft.buildingNo.trim()) nextErrors.buildingNo = 'Enter Building No. / Flat No.';
    if (!draft.natureOfPossession) nextErrors.natureOfPossession = 'Select Nature of possession.';
    if (draft.businessActivities.length === 0) {
      nextErrors.businessActivities = 'Select at least one business activity.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onChange((prev) => ({
      ...prev,
      places: [
        ...prev.places,
        {
          ...draft,
          id: `add-place-${Date.now()}`,
          proofFileName: draft.proofFileName || 'additional_place_proof.pdf',
        },
      ],
      saved: true,
    }));
    setDraft({
      pinCode: '',
      district: '',
      city: '',
      roadStreet: '',
      buildingNo: '',
      officeEmail: '',
      mobile: '',
      natureOfPossession: '',
      proofFileName: '',
      businessActivities: [],
    });
    setAddingNew(false);
    toast({
      title: 'Additional Place Added',
      description: 'Additional Place of Business saved to list.',
    });
  };

  const handleContinueClick = () => {
    if (haveAdditionalPlace && state.places.length === 0) {
      toast({
        title: 'Add Additional Place or Disable Toggle',
        description:
          'You selected Yes for Have Additional Place of Business. Click ADD NEW to add at least one place, or switch it Off in Principal Place of Business.',
        variant: 'destructive',
      });
      return;
    }
    if (haveAdditionalPlace && state.places.length > 0) {
      onChange((prev) => ({ ...prev, saved: true }));
    }
    onContinue();
  };

  return (
    <div>
      {/* Main Heading (matches Image 10) */}
      <div className="border-b border-[#dcdcdc] pb-2">
        <h2 className="text-[18px] font-normal text-[#0b1e59]">
          Details of Additional Places of your Business
        </h2>
      </div>

      {!haveAdditionalPlace ? (
        /* Exact Disabled Notice Box when Have Additional Place of Business = No (Image 10) */
        <div className="mt-4 border border-[#f5eed2] bg-[#fcf8e3] px-5 py-4 text-[13px] leading-[1.7] text-[#6d5318]">
          <div className="flex items-center gap-1.5 font-bold">
            <span
              aria-hidden="true"
              className="inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full bg-[#6d5318] font-serif text-[10px] font-bold leading-none text-[#fcf8e3]"
            >
              i
            </span>
            <span>Important! If you need to add details on additional places of business:</span>
          </div>
          <p className="mt-0.5">
            1. Go to <strong>Principal Place of Business tab.</strong>
          </p>
          <p>
            2. Select <strong>Yes</strong> for <strong>Have Additional Places of Business</strong>
          </p>
        </div>
      ) : (
        /* Interactive Additional Places Manager when Have Additional Place of Business = Yes */
        <div className="mt-4 space-y-4">
          {state.places.length > 0 && (
            <div className="overflow-x-auto border border-[#dcdcdc] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#dcdcdc] bg-[#eef1f5] text-[#222222]">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Building / Road</th>
                    <th className="px-3 py-2.5 font-semibold">City &amp; District</th>
                    <th className="px-3 py-2.5 font-semibold">PIN Code</th>
                    <th className="px-3 py-2.5 font-semibold">Possession</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.places.map((p) => (
                    <tr key={p.id} className="border-t border-[#eeeeee]">
                      <td className="px-3 py-2.5">
                        {p.buildingNo}, {p.roadStreet}
                      </td>
                      <td className="px-3 py-2.5">
                        {p.city}, {p.district} ({effectiveState})
                      </td>
                      <td className="px-3 py-2.5 font-mono">{p.pinCode}</td>
                      <td className="px-3 py-2.5">{p.natureOfPossession}</td>
                      <td className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            onChange((prev) => ({
                              ...prev,
                              places: prev.places.filter((item) => item.id !== p.id),
                            }))
                          }
                          className="inline-flex rounded p-1 text-red-600 hover:bg-red-50"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!addingNew && state.places.length === 0 && (
            <div className="border border-[#d8e2ef] bg-[#f7fafe] px-5 py-4 text-[13px] text-[#1f3b6d]">
              Click <strong>ADD NEW</strong> below to enter details of your Additional Place of
              Business in <strong>{effectiveState}</strong>.
            </div>
          )}

          {addingNew && (
            <div className="space-y-4 border border-[#d8dde5] bg-[#f8f8f8] p-5">
              <div className="flex items-center justify-between border-b border-[#dcdcdc] pb-2">
                <h3 className="text-[15px] font-medium text-[#0b1e59]">
                  Add Additional Place of Business ({effectiveState})
                </h3>
                <button
                  type="button"
                  onClick={() => setAddingNew(false)}
                  className="text-xs text-[#666666] hover:underline"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[13px] text-[#222222]">
                    PIN Code
                    <MandatoryDot />
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={draft.pinCode}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        pinCode: e.target.value.replace(/\D/g, '').slice(0, 6),
                      }))
                    }
                    placeholder="Enter PIN Code"
                    className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                  />
                  {errors.pinCode && <p className="mt-1 text-xs text-[#d9534f]">{errors.pinCode}</p>}
                </div>

                <div>
                  <label className="mb-1 block text-[13px] text-[#222222]">
                    District
                    <MandatoryDot />
                  </label>
                  <select
                    value={draft.district}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        district: e.target.value,
                        city: prev.city || e.target.value,
                      }))
                    }
                    className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                  >
                    <option value="">Select</option>
                    {districts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  {errors.district && (
                    <p className="mt-1 text-xs text-[#d9534f]">{errors.district}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-[13px] text-[#222222]">
                    City / Town / Village
                    <MandatoryDot />
                  </label>
                  <input
                    type="text"
                    value={draft.city}
                    onChange={(e) => setDraft((prev) => ({ ...prev, city: e.target.value }))}
                    placeholder="Enter City / Town / Village"
                    className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                  />
                  {errors.city && <p className="mt-1 text-xs text-[#d9534f]">{errors.city}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[13px] text-[#222222]">
                    Road / Street
                    <MandatoryDot />
                  </label>
                  <input
                    type="text"
                    value={draft.roadStreet}
                    onChange={(e) => setDraft((prev) => ({ ...prev, roadStreet: e.target.value }))}
                    placeholder="Enter Road / Street"
                    className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                  />
                  {errors.roadStreet && (
                    <p className="mt-1 text-xs text-[#d9534f]">{errors.roadStreet}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-[13px] text-[#222222]">
                    Building No. / Flat No.
                    <MandatoryDot />
                  </label>
                  <input
                    type="text"
                    value={draft.buildingNo}
                    onChange={(e) => setDraft((prev) => ({ ...prev, buildingNo: e.target.value }))}
                    placeholder="Enter Building No. / Flat No."
                    className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                  />
                  {errors.buildingNo && (
                    <p className="mt-1 text-xs text-[#d9534f]">{errors.buildingNo}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-[13px] text-[#222222]">
                    Nature of possession of premises
                    <MandatoryDot />
                  </label>
                  <select
                    value={draft.natureOfPossession}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, natureOfPossession: e.target.value }))
                    }
                    className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px]"
                  >
                    <option value="">Select</option>
                    {NATURE_OF_POSSESSION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  {errors.natureOfPossession && (
                    <p className="mt-1 text-xs text-[#d9534f]">{errors.natureOfPossession}</p>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[13px] text-[#222222]">
                  Nature of Business Activity
                  <MandatoryDot />
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {NATURE_OF_BUSINESS_ACTIVITIES.slice(0, 9).map((act) => {
                    const checked = draft.businessActivities.includes(act);
                    return (
                      <label
                        key={act}
                        className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#222222]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setDraft((prev) => ({
                              ...prev,
                              businessActivities: checked
                                ? prev.businessActivities.filter((a) => a !== act)
                                : [...prev.businessActivities, act],
                            }))
                          }
                          className="sr-only"
                        />
                        <span
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-[2px] border ${
                            checked
                              ? 'border-[#3c8d20] bg-[#4ba629] text-white'
                              : 'border-[#cccccc] bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span>{act}</span>
                      </label>
                    );
                  })}
                </div>
                {errors.businessActivities && (
                  <p className="mt-1 text-xs text-[#d9534f]">{errors.businessActivities}</p>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveAdditionalPlace}
                  className="h-[36px] bg-[#1f3b6d] px-5 text-xs uppercase text-white hover:bg-[#162b52]"
                >
                  SAVE PLACE
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Action Bar (matches Image 10: BACK | ADD NEW | CONTINUE) */}
      <div className="mt-14 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onBack}
          className="h-[40px] min-w-[92px] border border-[#999999] bg-white px-5 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
        >
          BACK
        </button>

        <button
          type="button"
          disabled={!haveAdditionalPlace}
          onClick={() => setAddingNew(true)}
          className="h-[40px] min-w-[116px] bg-[#1f3b6d] px-5 text-[13.5px] uppercase text-white hover:bg-[#162b52] disabled:cursor-not-allowed disabled:bg-[#b5becb]"
        >
          ADD NEW
        </button>

        <button
          type="button"
          onClick={handleContinueClick}
          className="h-[40px] min-w-[122px] bg-[#1f3b6d] px-6 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#162b52]"
        >
          CONTINUE
        </button>
      </div>
    </div>
  );
}
