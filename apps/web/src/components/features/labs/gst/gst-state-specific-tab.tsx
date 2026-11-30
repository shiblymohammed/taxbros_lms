'use client';

import { useToast } from '@/hooks/use-toast';

export interface StateSpecificInfoState {
  ptEmployeeCode: string;
  ptRegistrationCertNo: string;
  stateExciseLicenseNo: string;
  exciseLicenseHolderName: string;
  saved: boolean;
}

export const DEFAULT_STATE_SPECIFIC_STATE: StateSpecificInfoState = {
  ptEmployeeCode: '',
  ptRegistrationCertNo: '',
  stateExciseLicenseNo: '',
  exciseLicenseHolderName: '',
  saved: false,
};

interface GstStateSpecificTabProps {
  state: StateSpecificInfoState;
  onChange: (updater: (prev: StateSpecificInfoState) => StateSpecificInfoState) => void;
  onBack: () => void;
  onSaveAndContinue: () => void;
}

export function GstStateSpecificTab({
  state,
  onChange,
  onBack,
  onSaveAndContinue,
}: GstStateSpecificTabProps) {
  const { toast } = useToast();

  const updateField = <K extends keyof StateSpecificInfoState>(
    field: K,
    value: StateSpecificInfoState[K],
  ) => {
    onChange((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChange((prev) => ({ ...prev, saved: true }));
    toast({
      title: 'State Specific Information Saved',
      description: 'Proceeding to Aadhaar Authentication.',
    });
    onSaveAndContinue();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* Heading (matches Image 4) */}
      <div className="border-b border-[#dcdcdc] pb-2">
        <h2 className="text-[18px] font-normal text-[#0b1e59]">State Specific Information</h2>
      </div>

      {/* Row 1: Professional Tax EC & RC Numbers (Image 4) */}
      <div className="mt-4 px-4 py-3">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label
              htmlFor="pt-ec-no"
              className="mb-1.5 block text-[13.5px] text-[#222222]"
            >
              Professional Tax Employee Code (EC) No.
            </label>
            <input
              id="pt-ec-no"
              type="text"
              value={state.ptEmployeeCode}
              onChange={(e) => updateField('ptEmployeeCode', e.target.value)}
              placeholder="Enter Professions Tax E.C Number"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="pt-rc-no"
              className="mb-1.5 block text-[13.5px] text-[#222222]"
            >
              Professional Tax Registration Certificate (RC) No.
            </label>
            <input
              id="pt-rc-no"
              type="text"
              value={state.ptRegistrationCertNo}
              onChange={(e) => updateField('ptRegistrationCertNo', e.target.value)}
              placeholder="Enter Professions Tax R.C Number"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Row 2: State Excise License No. & Holder Name (Image 4) */}
      <div className="mt-2 bg-[#f4f4f4] px-4 py-5">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label
              htmlFor="excise-license-no"
              className="mb-1.5 block text-[13.5px] text-[#222222]"
            >
              State Excise License No.
            </label>
            <input
              id="excise-license-no"
              type="text"
              value={state.stateExciseLicenseNo}
              onChange={(e) => updateField('stateExciseLicenseNo', e.target.value)}
              placeholder="Enter State Excise License Number"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="excise-holder-name"
              className="mb-1.5 block text-[13.5px] text-[#222222]"
            >
              Name of the person in whose name Excise Licence is held
            </label>
            <input
              id="excise-holder-name"
              type="text"
              value={state.exciseLicenseHolderName}
              onChange={(e) => updateField('exciseLicenseHolderName', e.target.value)}
              placeholder="Enter Name of the Person in whose name Excise License is held"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Bottom Action Buttons (Image 4) */}
      <div className="mt-8 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="h-[40px] min-w-[96px] border border-[#888888] bg-white px-6 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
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
