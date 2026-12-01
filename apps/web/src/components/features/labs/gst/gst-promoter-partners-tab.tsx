'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CloudUpload,
  IdCard,
  Mail,
  Maximize2,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  Smartphone,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { INDIA_STATES_AND_DISTRICTS, getDistrictsForState } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';

export interface PromoterPartnerEntry {
  id: string;
  firstName: string;
  middleName: string;
  lastName: string;
  fatherFirstName: string;
  fatherMiddleName: string;
  fatherLastName: string;
  dateOfBirth: string;
  mobile: string;
  email: string;
  gender: '' | 'Male' | 'Female' | 'Others';
  stdCode: string;
  telephone: string;
  designation: string;
  din: string;
  isIndianCitizen: boolean;
  pan: string;
  passportNumber: string;
  aadhaarNumber: string;
  country: string;
  pinCode: string;
  state: string;
  district: string;
  city: string;
  locality: string;
  roadStreet: string;
  premisesName: string;
  buildingNo: string;
  floorNo: string;
  landmark: string;
  photoFileName: string;
  photoDataUrl: string;
  alsoAuthorizedSignatory: boolean;
}

export interface PromoterPartnersState {
  current: PromoterPartnerEntry;
  savedList: PromoterPartnerEntry[];
  saved: boolean;
}

export function createEmptyPromoter(defaults?: {
  pan?: string;
  mobile?: string;
  email?: string;
  designation?: string;
}): PromoterPartnerEntry {
  return {
    id: 'promoter-1',
    firstName: '',
    middleName: '',
    lastName: '',
    fatherFirstName: '',
    fatherMiddleName: '',
    fatherLastName: '',
    dateOfBirth: '',
    mobile: defaults?.mobile ?? '',
    email: defaults?.email ?? '',
    gender: '',
    stdCode: '',
    telephone: '',
    designation: defaults?.designation ?? '',
    din: '',
    isIndianCitizen: true,
    pan: defaults?.pan ?? '',
    passportNumber: '',
    aadhaarNumber: '',
    country: 'India',
    pinCode: '',
    state: '',
    district: '',
    city: '',
    locality: '',
    roadStreet: '',
    premisesName: '',
    buildingNo: '',
    floorNo: '',
    landmark: '',
    photoFileName: '',
    photoDataUrl: '',
    alsoAuthorizedSignatory: false,
  };
}

export const DEFAULT_PROMOTER_PARTNERS_STATE: PromoterPartnersState = {
  current: createEmptyPromoter(),
  savedList: [],
  saved: false,
};

/** Maps first 2 digits of an Indian PIN code to its State / UT for realistic auto-fill */
function lookupStateByPinPrefix(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) return null;
  const p2 = Number(pin.slice(0, 2));
  const p3 = Number(pin.slice(0, 3));

  if (p2 === 11) return 'Delhi';
  if (p2 >= 12 && p2 <= 13) return 'Haryana';
  if (p2 >= 14 && p2 <= 16) {
    if (p3 === 160) return 'Chandigarh';
    return 'Punjab';
  }
  if (p2 === 17) return 'Himachal Pradesh';
  if (p2 >= 18 && p2 <= 19) {
    if (p3 === 194) return 'Ladakh';
    return 'Jammu and Kashmir';
  }
  if (p2 >= 20 && p2 <= 28) {
    if (p3 >= 244 && p3 <= 249 && (p3 === 248 || p3 === 249 || p3 === 263 || p3 === 262)) {
      return 'Uttarakhand';
    }
    if (p3 >= 261 && p3 <= 263) return 'Uttarakhand';
    return 'Uttar Pradesh';
  }
  if (p2 >= 30 && p2 <= 34) return 'Rajasthan';
  if (p2 >= 36 && p2 <= 39) {
    if (p3 === 396) return 'Dadra and Nagar Haveli and Daman and Diu';
    return 'Gujarat';
  }
  if (p3 === 403) return 'Goa';
  if (p2 >= 40 && p2 <= 44) return 'Maharashtra';
  if (p2 >= 45 && p2 <= 48) return 'Madhya Pradesh';
  if (p2 === 49) return 'Chhattisgarh';
  if (p2 === 50) return 'Telangana';
  if (p2 >= 51 && p2 <= 53) return 'Andhra Pradesh';
  if (p2 >= 56 && p2 <= 59) return 'Karnataka';
  if (p2 >= 60 && p2 <= 64) {
    if (p3 === 605) return 'Puducherry';
    return 'Tamil Nadu';
  }
  if (p3 === 682 && pin === '682555') return 'Lakshadweep';
  if (p2 >= 67 && p2 <= 69) return 'Kerala';
  if (p3 === 737) return 'Sikkim';
  if (p3 === 744) return 'Andaman and Nicobar Islands';
  if (p2 >= 70 && p2 <= 74) return 'West Bengal';
  if (p2 >= 75 && p2 <= 77) return 'Odisha';
  if (p2 === 78) return 'Assam';
  if (p3 === 790 || p3 === 791 || p3 === 792) return 'Arunachal Pradesh';
  if (p3 === 793 || p3 === 794) return 'Meghalaya';
  if (p3 === 795) return 'Manipur';
  if (p3 === 796) return 'Mizoram';
  if (p3 === 797 || p3 === 798) return 'Nagaland';
  if (p3 === 799) return 'Tripura';
  if (p2 >= 80 && p2 <= 85) {
    if (p3 >= 814 && p3 <= 835 && [814, 815, 816, 822, 825, 826, 827, 828, 829, 831, 832, 833, 834, 835].includes(p3)) {
      return 'Jharkhand';
    }
    return 'Bihar';
  }
  return null;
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
      className="ml-1 inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full bg-[#222222] font-serif text-[10px] font-bold leading-none text-white"
    >
      i
    </span>
  );
}

function LabeledToggle({
  id,
  checked,
  onChange,
  activeColor = 'green',
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  activeColor?: 'green' | 'navy';
}) {
  const onBg = activeColor === 'green' ? 'bg-[#4ba629]' : 'bg-[#23406e]';
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative mt-1 inline-flex h-[30px] w-[62px] shrink-0 cursor-pointer items-center rounded-full px-1.5 text-[11px] font-bold text-white transition-colors focus:outline-none ${
        checked ? onBg : 'bg-[#767676]'
      }`}
    >
      {checked && <span className="pl-1.5">Yes</span>}
      <span
        className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'ml-auto' : 'mr-auto'
        }`}
      />
      {!checked && <span className="pr-1.5">No</span>}
    </button>
  );
}

function formatDateInputMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function isValidDdMmYyyyDate(value: string, disallowFuture = false): boolean {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return false;
  const dd = Number(match[1]);
  const mm = Number(match[2]);
  const yyyy = Number(match[3]);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 1900 || yyyy > 2100) return false;
  const dateObj = new Date(yyyy, mm - 1, dd);
  if (
    dateObj.getFullYear() !== yyyy ||
    dateObj.getMonth() !== mm - 1 ||
    dateObj.getDate() !== dd
  ) {
    return false;
  }
  if (disallowFuture && dateObj.getTime() > Date.now()) {
    return false;
  }
  return true;
}

function DobDateInput({
  value,
  onChange,
  hasError,
}: {
  value: string;
  onChange: (val: string) => void;
  hasError?: boolean;
}) {
  const dateRef = useRef<HTMLInputElement | null>(null);
  return (
    <div className="flex">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          onChange(next.length < value.length ? next : formatDateInputMask(next));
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
          if (dateRef.current?.showPicker) {
            dateRef.current.showPicker();
          } else {
            dateRef.current?.focus();
          }
        }}
        title="Pick Date of Birth"
        className="relative inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center border border-l-0 border-[#cccccc] bg-[#eeeeee] text-[#444444] hover:bg-[#e2e2e2]"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        <input
          ref={dateRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            if (!e.target.value) return;
            const [y, m, d] = e.target.value.split('-');
            if (y && m && d) onChange(`${d}/${m}/${y}`);
          }}
          className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
        />
      </button>
    </div>
  );
}

/** Interactive simulated Mappls / MapmyIndia geocoding map matching Image 2 */
function SimulatedGeocodingMap({
  onPickQuery,
}: {
  onPickQuery?: (query: string) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [pinPos, setPinPos] = useState({ x: 52, y: 58 });
  const [showBubble, setShowBubble] = useState(true);
  const [zoom, setZoom] = useState(1);

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.min(90, Math.max(10, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(88, Math.max(15, ((e.clientY - rect.top) / rect.height) * 100));
    setPinPos({ x: xPct, y: yPct });
    setShowBubble(true);
  };

  return (
    <div
      onClick={handleMapClick}
      className="relative h-[285px] w-full cursor-crosshair overflow-hidden border border-[#cbd2da] bg-[#a8d8f0] select-none"
    >
      {/* Map vector canvas */}
      <svg
        viewBox="0 0 900 320"
        preserveAspectRatio="xMidYMid slice"
        style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
        className="h-full w-full transition-transform duration-200"
      >
        {/* Ocean */}
        <rect width="900" height="320" fill="#a5d7f2" />
        {/* Surrounding landmass */}
        <path
          d="M 0 0 L 900 0 L 900 265 L 820 240 L 760 275 L 700 220 L 650 280 L 610 215 L 555 215 L 495 318 L 455 318 L 415 215 L 365 185 L 295 205 L 245 255 L 155 235 L 125 180 L 95 265 L 0 285 Z"
          fill="#eef0e6"
          stroke="#b8c0b4"
          strokeWidth="1"
        />
        {/* Highlighted India green territory */}
        <path
          d="M 435 72 L 478 65 L 500 95 L 485 125 L 535 155 L 585 152 L 620 135 L 642 155 L 615 195 L 575 190 L 550 215 L 512 258 L 482 315 L 458 308 L 432 232 L 402 192 L 388 168 L 412 145 L 415 112 Z"
          fill="#cde6be"
          stroke="#6a8f5e"
          strokeWidth="1.4"
        />
        {/* Subtle internal state borders */}
        <path
          d="M 435 145 L 515 155 M 425 190 L 535 192 M 455 235 L 515 235 M 475 110 L 475 290"
          fill="none"
          stroke="#7fa174"
          strokeWidth="0.8"
          strokeDasharray="3 2"
        />
        {/* Labels */}
        <text x="275" y="198" fontSize="10" fill="#444" fontWeight="600">
          UNITED ARAB EMIRATES
        </text>
        <text x="195" y="232" fontSize="11" fill="#333" fontWeight="600">
          SAUDI ARABIA
        </text>
        <text x="392" y="152" fontSize="10" fill="#333" fontWeight="600">
          PAKISTAN
        </text>
        <text x="515" y="160" fontSize="10" fill="#333" fontWeight="600">
          NEPAL
        </text>
        <text x="655" y="108" fontSize="11" fill="#333" fontWeight="700">
          CHINA
        </text>
        <text x="454" y="162" fontSize="11" fill="#111" fontWeight="700">
          New Delhi
        </text>
        <circle cx="472" cy="150" r="3.5" fill="#111" stroke="#fff" strokeWidth="1" />
        <text x="456" y="222" fontSize="13" fill="#233" fontWeight="700" letterSpacing="4">
          I N D I A
        </text>
        <text x="548" y="208" fontSize="10" fill="#333" fontWeight="600">
          BANGLADESH
        </text>
        {/* Subtle Mappls watermark */}
        <text x="280" y="135" fontSize="18" fill="#8aa899" opacity="0.28" fontWeight="700">
          MAPPLS
        </text>
        <text x="620" y="175" fontSize="18" fill="#8aa899" opacity="0.28" fontWeight="700">
          MAPPLS
        </text>
      </svg>

      {/* Top-left Search Box Overlay */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-3 left-3 flex h-[36px] w-[265px] max-w-[80%] items-center rounded-[2px] border border-[#bbbbbb] bg-white px-2 shadow-sm"
      >
        <Search className="mr-1.5 h-4 w-4 shrink-0 text-[#333333]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (searchQuery.trim() && onPickQuery) {
                onPickQuery(searchQuery.trim());
              }
            }
          }}
          placeholder="Enter Address or Latitude, Longitude"
          className="h-full w-full border border-[#888888] px-1.5 text-[11.5px] text-[#222222] placeholder:text-[#666666] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setSearchQuery('')}
          className="ml-1 text-[#888888] hover:text-[#333333]"
          title="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Top-right Fullscreen icon */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setZoom(1);
        }}
        title="Reset map view"
        className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-[2px] border border-[#cccccc] bg-white text-[#333333] shadow-xs hover:bg-gray-50"
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>

      {/* Movable Pin + Callout Bubble */}
      <div
        style={{ left: `${pinPos.x}%`, top: `${pinPos.y}%` }}
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
      >
        {showBubble && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto relative mb-1.5 rounded-md bg-white px-3.5 py-2 text-[11.5px] whitespace-nowrap text-[#222222] shadow-md"
          >
            <span>drag the marker to your location</span>
            <button
              type="button"
              onClick={() => setShowBubble(false)}
              className="ml-2 text-gray-400 hover:text-gray-700"
            >
              ×
            </button>
            <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white" />
          </div>
        )}
        <div className="flex justify-center">
          <MapPin className="h-8 w-8 fill-[#2d6a31] text-white drop-shadow" />
        </div>
      </div>

      {/* Bottom-right Zoom +/- buttons */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute right-3 bottom-4 flex flex-col overflow-hidden rounded-[2px] border border-[#7c8a99] bg-[#8b9aa8] text-white shadow"
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.2).toFixed(1)))}
          className="flex h-7 w-7 items-center justify-center border-b border-white/30 text-base font-bold hover:bg-[#768696]"
          title="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(1)))}
          className="flex h-7 w-7 items-center justify-center text-base font-bold hover:bg-[#768696]"
          title="Zoom out"
        >
          −
        </button>
      </div>
    </div>
  );
}

interface GstPromoterPartnersTabProps {
  constitutionOfBusiness: string;
  partAPan: string;
  partAMobile: string;
  partAEmail: string;
  partAState: string;
  partADistrict: string;
  state: PromoterPartnersState;
  onChange: (updater: (prev: PromoterPartnersState) => PromoterPartnersState) => void;
  onBack: () => void;
  onSaveAndContinue: () => void;
}

export function GstPromoterPartnersTab({
  constitutionOfBusiness,
  partAPan,
  partAMobile,
  partAEmail,
  partAState,
  partADistrict,
  state,
  onChange,
  onBack,
  onSaveAndContinue,
}: GstPromoterPartnersTabProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showList, setShowList] = useState(false);

  const isProprietorship =
    !constitutionOfBusiness || constitutionOfBusiness === 'Proprietorship';

  const seededPartARef = useRef(false);
  useEffect(() => {
    if (seededPartARef.current) return;
    seededPartARef.current = true;
    onChange((prev) => {
      const cur = prev.current;
      // Only seed defaults when the Promoter entry hasn't been edited yet
      if (cur.firstName || cur.mobile || cur.email || cur.pan) {
        return prev;
      }
      return {
        ...prev,
        current: {
          ...cur,
          mobile: partAMobile || '',
          email: partAEmail || '',
          pan: isProprietorship ? partAPan || '' : '',
          designation: isProprietorship && !cur.designation ? 'Proprietor' : cur.designation,
        },
      };
    });
  }, [isProprietorship, onChange, partAEmail, partAMobile, partAPan]);

  const form = state.current;

  const addressUnlocked = form.country !== 'India' || form.pinCode.trim().length === 6 || Boolean(form.state);
  const availableDistricts = useMemo(
    () => (form.state ? getDistrictsForState(form.state) : []),
    [form.state],
  );

  const updateField = <K extends keyof PromoterPartnerEntry>(
    field: K,
    value: PromoterPartnerEntry[K],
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

  const handlePinCodeChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    const detectedState = lookupStateByPinPrefix(digits);
    onChange((prev) => {
      const nextState = detectedState ?? (digits.length === 6 ? prev.current.state || partAState : prev.current.state);
      const nextDistricts = nextState ? getDistrictsForState(nextState) : [];
      const nextDistrict =
        nextState === partAState && partADistrict
          ? partADistrict
          : nextDistricts.includes(prev.current.district)
            ? prev.current.district
            : nextDistricts[0] ?? '';
      return {
        ...prev,
        current: {
          ...prev.current,
          pinCode: digits,
          state: nextState,
          district: digits.length === 6 ? nextDistrict : prev.current.district,
        },
      };
    });
    if (errors.pinCode || errors.state || errors.district) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.pinCode;
        delete next.state;
        delete next.district;
        return next;
      });
    }
  };

  const handleResetAddress = () => {
    onChange((prev) => ({
      ...prev,
      current: {
        ...prev.current,
        country: 'India',
        pinCode: '',
        state: '',
        district: '',
        city: '',
        locality: '',
        roadStreet: '',
        premisesName: '',
        buildingNo: '',
        floorNo: '',
        landmark: '',
      },
    }));
    toast({ title: 'Address Reset', description: 'Residential address fields cleared.' });
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isJpeg =
      file.type === 'image/jpeg' || /\.(jpe?g)$/i.test(file.name);
    if (!isJpeg) {
      setErrors((prev) => ({
        ...prev,
        photo: 'Only JPEG (.jpg / .jpeg) file format is allowed.',
      }));
      e.target.value = '';
      return;
    }
    if (file.size > 100 * 1024) {
      setErrors((prev) => ({
        ...prev,
        photo: 'File exceeds 100 KB limit. Choose a JPEG under 100 KB or click TAKE PICTURE.',
      }));
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      updateField('photoFileName', file.name);
      updateField('photoDataUrl', typeof reader.result === 'string' ? reader.result : '');
      setErrors((prev) => {
        const next = { ...prev };
        delete next.photo;
        return next;
      });
    };
    reader.readAsDataURL(file);
  };

  const handleTakeSimulatedPicture = () => {
    // Generate a tiny (<3 KB) valid JPEG data URL via <canvas> so students without a webcam or <100KB JPEG can practice seamlessly
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#e8eef7';
      ctx.fillRect(0, 0, 160, 200);
      ctx.fillStyle = '#23406e';
      ctx.beginPath();
      ctx.arc(80, 72, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(80, 175, 55, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#555555';
      ctx.font = '11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('DEMO PHOTO.JPG', 80, 192);
    }
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.8);
    updateField('photoFileName', 'selfie_capture.jpg');
    updateField('photoDataUrl', jpegDataUrl);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.photo;
      return next;
    });
    toast({
      title: 'Photograph Captured (Demo)',
      description: 'Simulated JPEG photograph (< 100 KB) attached.',
    });
  };

  const validateCurrentPromoter = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const mobileVal = form.mobile.trim();
    const emailVal = form.email.trim();
    const panVal = form.pan.trim().toUpperCase();

    if (!form.firstName.trim()) nextErrors.firstName = 'Please enter First Name.';
    if (!form.fatherFirstName.trim()) nextErrors.fatherFirstName = 'Please enter Father First Name.';
    if (!form.dateOfBirth.trim()) {
      nextErrors.dateOfBirth = 'Please enter Date of Birth (DD/MM/YYYY).';
    } else if (!isValidDdMmYyyyDate(form.dateOfBirth, true)) {
      nextErrors.dateOfBirth = 'Enter a valid past Date of Birth in DD/MM/YYYY format.';
    }
    if (!mobileVal || !/^[6-9]\d{9}$/.test(mobileVal)) {
      nextErrors.mobile = 'Please enter a valid 10-digit Mobile Number.';
    }
    if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      nextErrors.email = 'Please enter a valid Email Address.';
    }
    if (!form.gender) nextErrors.gender = 'Please select Gender.';
    if (!form.designation.trim()) nextErrors.designation = 'Please enter Designation / Status.';
    if (form.isIndianCitizen) {
      const validPanFormat =
        /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panVal) ||
        /^(TEST0|DEMO0|TRAIN|LEARN|PRACT|SAMPL)[A-Z0-9]{5}$/.test(panVal);
      if (!panVal || !validPanFormat) {
        nextErrors.pan =
          'Enter valid 10-character PAN (e.g., ABCDE1234X or practice PAN TRAIN1234X).';
      }
    } else if (!form.passportNumber.trim()) {
      nextErrors.passportNumber = 'Please enter Passport Number.';
    }

    if (!form.country) nextErrors.country = 'Please select Country.';
    if (form.country === 'India' && !/^\d{6}$/.test(form.pinCode.trim())) {
      nextErrors.pinCode = 'Please enter a valid 6-digit PIN Code.';
    }
    if (!form.state.trim()) nextErrors.state = 'Please enter State.';
    if (!form.district.trim()) nextErrors.district = 'Please enter District.';
    if (!form.city.trim()) nextErrors.city = 'Please enter City / Town / Village.';
    if (!form.roadStreet.trim()) nextErrors.roadStreet = 'Please enter Road / Street.';
    if (!form.buildingNo.trim()) nextErrors.buildingNo = 'Please enter Building No. / Flat No.';
    if (!form.photoFileName) {
      nextErrors.photo = 'Please upload a JPEG photograph or click TAKE PICTURE.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all mandatory fields marked with red dot.',
        variant: 'destructive',
      });
      return false;
    }
    return true;
  };

  const buildNormalizedEntry = (): PromoterPartnerEntry => ({
    ...form,
    id: form.id || `promoter-${Date.now()}`,
    mobile: form.mobile.trim(),
    email: form.email.trim(),
    pan: form.pan.trim().toUpperCase(),
  });

  const handleAddNewPartner = () => {
    if (isProprietorship) return;
    if (!validateCurrentPromoter()) return;
    const entry = buildNormalizedEntry();
    onChange((prev) => ({
      ...prev,
      savedList: [
        ...prev.savedList.filter((item) => item.id !== entry.id),
        entry,
      ],
      current: {
        ...createEmptyPromoter(),
        id: `promoter-${Date.now()}`,
      },
      saved: true,
    }));
    toast({
      title: 'Promoter / Partner Added',
      description: `${entry.firstName} added. You can now enter the next Partner / Director.`,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateCurrentPromoter()) return;
    const entry = buildNormalizedEntry();
    onChange((prev) => ({
      ...prev,
      current: entry,
      savedList: [
        ...prev.savedList.filter((item) => item.id !== entry.id),
        entry,
      ],
      saved: true,
    }));
    toast({
      title: 'Promoter / Partners Saved',
      description: 'Details saved successfully.',
    });
    onSaveAndContinue();
  };

  const lockedAddressInputClass = !addressUnlocked ? 'bg-[#e8e8e8]' : 'bg-white';

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="flex justify-end text-[12.5px] text-[#222222]">
        <span className="inline-flex items-center">
          <span className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full bg-[#e50000]" />
          indicates mandatory fields
        </span>
      </div>

      {/* Main Heading */}
      <div className="mt-1 border-b border-[#dcdcdc] pb-2">
        <h2 className="text-[18px] font-normal text-[#0b1e59]">
          {isProprietorship ? 'Details of Proprietor' : 'Details of Partners / Promoters'}
        </h2>
      </div>

      {/* Saved List Drawer (when SHOW LIST is clicked) */}
      {showList && (
        <div className="mt-4 rounded border border-[#cbd5e1] bg-[#f8fafc] p-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#0b1e59]">
              Saved {isProprietorship ? 'Proprietor' : 'Promoters / Partners'} ({state.savedList.length})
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
            <p className="text-xs text-[#666666]">No Promoter / Partner saved yet.</p>
          ) : (
            <div className="overflow-x-auto border border-[#dcdcdc] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#dcdcdc] bg-[#eef1f5]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Name</th>
                    <th className="px-3 py-2 font-semibold">Designation</th>
                    <th className="px-3 py-2 font-semibold">PAN / Passport</th>
                    <th className="px-3 py-2 font-semibold">Mobile</th>
                    <th className="px-3 py-2 text-center font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.savedList.map((p) => (
                    <tr key={p.id} className="border-t border-[#eeeeee]">
                      <td className="px-3 py-2">
                        {[p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ')}
                      </td>
                      <td className="px-3 py-2">{p.designation}</td>
                      <td className="px-3 py-2 font-mono">{p.pan || p.passportNumber}</td>
                      <td className="px-3 py-2">{p.mobile}</td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            onChange((prev) => ({
                              ...prev,
                              savedList: prev.savedList.filter((item) => item.id !== p.id),
                            }))
                          }
                          className="inline-flex rounded p-1 text-red-600 hover:bg-red-50"
                          title="Remove"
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
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. PERSONAL INFORMATION                                               */}
      {/* ===================================================================== */}
      <div className="mt-5 border-b border-[#dcdcdc] pb-1.5">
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
              value={form.firstName}
              onChange={(e) => updateField('firstName', e.target.value)}
              placeholder="Enter First Name"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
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
              value={form.middleName}
              onChange={(e) => updateField('middleName', e.target.value)}
              placeholder="Enter Middle Name"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">Last Name</label>
            <input
              type="text"
              value={form.lastName}
              onChange={(e) => updateField('lastName', e.target.value)}
              placeholder="Enter Last Name"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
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
              value={form.fatherFirstName}
              onChange={(e) => updateField('fatherFirstName', e.target.value)}
              placeholder="Enter First Name"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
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
              value={form.fatherMiddleName}
              onChange={(e) => updateField('fatherMiddleName', e.target.value)}
              placeholder="Enter Middle Name"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">Last Name</label>
            <input
              type="text"
              value={form.fatherLastName}
              onChange={(e) => updateField('fatherLastName', e.target.value)}
              placeholder="Enter Last Name"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* DOB, Mobile Number, Email Address */}
      <div className="bg-[#f4f4f4] px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Date of Birth
              <MandatoryDot />
            </label>
            <DobDateInput
              value={form.dateOfBirth}
              hasError={Boolean(errors.dateOfBirth)}
              onChange={(val) => updateField('dateOfBirth', val)}
            />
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
                inputMode="numeric"
                maxLength={10}
                value={form.mobile}
                onChange={(e) =>
                  updateField('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))
                }
                placeholder="Enter Mobile Number"
                className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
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
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="Enter Email Address"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                errors.email ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.email && <p className="mt-1 text-xs text-[#d9534f]">{errors.email}</p>}
          </div>
        </div>
      </div>

      {/* Gender & Telephone Number */}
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
                    className="inline-flex cursor-pointer items-center gap-1.5 text-[13.5px] text-[#222222]"
                  >
                    <input
                      type="radio"
                      name="promoter-gender"
                      checked={selected}
                      onChange={() => updateField('gender', g)}
                      className="sr-only"
                    />
                    <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#cccccc] bg-[#eeeeee]">
                      {selected && (
                        <span className="h-[9px] w-[9px] rounded-full bg-[#3fa63f]" />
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
                inputMode="numeric"
                maxLength={5}
                value={form.stdCode}
                onChange={(e) => updateField('stdCode', e.target.value.replace(/\D/g, ''))}
                placeholder="STD"
                className="h-[38px] w-[82px] shrink-0 border border-r-0 border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={form.telephone}
                onChange={(e) => updateField('telephone', e.target.value.replace(/\D/g, ''))}
                placeholder="Enter Telephone Number"
                className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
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
              value={form.designation}
              onChange={(e) => updateField('designation', e.target.value)}
              placeholder="Enter Designation"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                errors.designation ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.designation && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.designation}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Director Identification Number</span>
              <InfoCircle title="Required for Directors of Companies / Designated Partners of LLPs." />
            </label>
            <input
              type="text"
              maxLength={8}
              value={form.din}
              onChange={(e) =>
                updateField('din', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
              }
              placeholder="Enter DIN Number"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="toggle-citizen"
              className="mb-1 block text-[13px] text-[#222222]"
            >
              Are you a citizen of India?
            </label>
            <LabeledToggle
              id="toggle-citizen"
              checked={form.isIndianCitizen}
              activeColor="green"
              onChange={(next) => updateField('isIndianCitizen', next)}
            />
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
              maxLength={10}
              value={form.pan}
              onChange={(e) =>
                updateField('pan', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
              }
              placeholder="Enter Permanent Account Number (PAN)"
              className={`h-[38px] w-full border bg-white px-3 font-mono text-[13.5px] text-[#333333] placeholder:font-sans placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                errors.pan ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.pan && <p className="mt-1 text-xs text-[#d9534f]">{errors.pan}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Passport Number (In case of Foreigner)
              {!form.isIndianCitizen && <MandatoryDot />}
            </label>
            <input
              type="text"
              maxLength={12}
              disabled={form.isIndianCitizen}
              value={form.passportNumber}
              onChange={(e) =>
                updateField(
                  'passportNumber',
                  e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                )
              }
              placeholder="Enter Passport Number"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none disabled:bg-[#f7f7f7] ${
                errors.passportNumber ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.passportNumber && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.passportNumber}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Aadhaar Number</span>
              <InfoCircle title="Aadhaar authentication is performed under the Aadhaar Authentication tab." />
            </label>
            <input
              type="text"
              disabled
              value={form.aadhaarNumber}
              placeholder="Enter Aadhaar Number"
              className="h-[38px] w-full cursor-not-allowed border border-[#cccccc] bg-[#e6e6e6] px-3 text-[13.5px] text-[#666666] placeholder:text-[#777777]"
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

      {/* Advisory Box */}
      <div className="mt-2 space-y-2 border border-[#f2ead0] bg-[#fdf9e4] px-4 py-3 text-[12.5px] italic leading-relaxed text-[#333333]">
        <p>
          i. Please be aware that the GST system incorporates mandatory address validations for
          accuracy and uniformity. These include front-end validations upon entry and back-end
          cross-checks with GST system geocoding engine.
        </p>
        <p>
          ii. Users must ensure that addresses entered align with these validations and any
          corresponding address proof. Your adherence helps maintain system integrity. Thank you for
          your cooperation.
        </p>
      </div>

      {/* Simulated Mappls Map */}
      <div className="mt-2">
        <SimulatedGeocodingMap
          onPickQuery={(q) => {
            if (/^\d{6}$/.test(q)) {
              handlePinCodeChange(q);
            } else {
              updateField('locality', q);
            }
          }}
        />
      </div>

      {/* Country, PIN Code, State */}
      <div className="mt-3 px-4 py-3">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Country
              <MandatoryDot />
            </label>
            <select
              value={form.country}
              onChange={(e) => updateField('country', e.target.value)}
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none"
            >
              <option value="India">India</option>
              <option value="United States">United States</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="United Arab Emirates">United Arab Emirates</option>
              <option value="Singapore">Singapore</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>PIN Code</span>
              <MandatoryDot />
              <InfoCircle title="Enter 6-digit PIN Code to auto-detect State and unlock address fields." />
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={form.pinCode}
              onChange={(e) => handlePinCodeChange(e.target.value)}
              placeholder="Enter PIN Code"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none ${
                errors.pinCode ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.pinCode && <p className="mt-1 text-xs text-[#d9534f]">{errors.pinCode}</p>}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>State</span>
              <MandatoryDot />
              <InfoCircle title="State corresponding to your residential PIN Code." />
            </label>
            {form.country === 'India' ? (
              <select
                value={form.state}
                onChange={(e) => {
                  const st = e.target.value;
                  updateField('state', st);
                  updateField('district', '');
                }}
                className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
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
            ) : (
              <input
                type="text"
                value={form.state}
                onChange={(e) => updateField('state', e.target.value)}
                placeholder="Enter State Name"
                className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333]"
              />
            )}
            {errors.state && <p className="mt-1 text-xs text-[#d9534f]">{errors.state}</p>}
          </div>
        </div>
      </div>

      {/* District, City / Town / Village, Locality/Sub Locality */}
      <div className="bg-[#f8f8f8] px-4 py-3">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>District</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            {form.country === 'India' && availableDistricts.length > 0 ? (
              <select
                value={form.district}
                onChange={(e) => updateField('district', e.target.value)}
                className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass} ${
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
                value={form.district}
                onChange={(e) => updateField('district', e.target.value)}
                placeholder="Enter District Name"
                className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass} ${
                  errors.district ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              />
            )}
            {errors.district && <p className="mt-1 text-xs text-[#d9534f]">{errors.district}</p>}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>City / Town / Village</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => updateField('city', e.target.value)}
              placeholder="Enter City / Town / Village"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass} ${
                errors.city ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.city && <p className="mt-1 text-xs text-[#d9534f]">{errors.city}</p>}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Locality/Sub Locality</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              value={form.locality}
              onChange={(e) => updateField('locality', e.target.value)}
              placeholder="Enter Locality / Sublocality"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass}`}
            />
          </div>
        </div>
      </div>

      {/* Road / Street, Name of Premises / Building, Building No. / Flat No. */}
      <div className="px-4 py-3">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Road / Street</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              value={form.roadStreet}
              onChange={(e) => updateField('roadStreet', e.target.value)}
              placeholder="Enter Road / Street / Lane"
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass} ${
                errors.roadStreet ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.roadStreet && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.roadStreet}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Name of the Premises / Building</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              value={form.premisesName}
              onChange={(e) => updateField('premisesName', e.target.value)}
              placeholder="Enter Name of Premises / Building"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass}`}
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Building No. / Flat No.</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              value={form.buildingNo}
              onChange={(e) => updateField('buildingNo', e.target.value)}
              placeholder="Enter Building No. / Flat No. / Door No."
              className={`h-[38px] w-full border px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass} ${
                errors.buildingNo ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.buildingNo && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.buildingNo}</p>
            )}
          </div>
        </div>
      </div>

      {/* Floor No. & Nearby Landmark */}
      <div className="px-4 py-3">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Floor No.</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              value={form.floorNo}
              onChange={(e) => updateField('floorNo', e.target.value)}
              placeholder="Enter Floor No."
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass}`}
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Nearby Landmark</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              value={form.landmark}
              onChange={(e) => updateField('landmark', e.target.value)}
              placeholder="Enter Nearby Landmark"
              className={`h-[38px] w-full border border-[#cccccc] px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${lockedAddressInputClass}`}
            />
          </div>
        </div>
      </div>

      {/* RESET ADDRESS button strip */}
      <div className="mt-2 flex justify-center border-y border-[#e6e6e6] bg-[#f4f4f4] py-5">
        <button
          type="button"
          onClick={handleResetAddress}
          className="inline-flex h-[38px] items-center gap-2 bg-[#23406e] px-6 text-[13px] uppercase tracking-wide text-white hover:bg-[#1a3054]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          RESET ADDRESS
        </button>
      </div>

      {/* ===================================================================== */}
      {/* 4. DOCUMENT UPLOAD                                                    */}
      {/* ===================================================================== */}
      <div className="mt-5 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="inline-flex items-center gap-2 text-[17px] font-normal text-[#111111]">
          <CloudUpload className="h-4 w-4 text-[#0b1e59]" />
          Document Upload
        </h3>
      </div>

      <div className="mt-2 border border-[#e5e5e5] bg-[#f4f4f4] px-5 py-5">
        <div className="relative grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Left: Choose JPEG File */}
          <div className="space-y-2.5 md:pr-8">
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
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,image/jpeg"
                onChange={handlePhotoFileChange}
                className="sr-only"
              />
              <div className="inline-flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-[2px] border border-[#767676] bg-[#efefef] px-3 py-1 text-[13px] text-[#111111] hover:bg-[#e2e2e2]"
                >
                  Choose file
                </button>
                <span className="text-[13px] text-[#222222]">
                  {form.photoFileName || 'No file chosen'}
                </span>
              </div>
            </div>

            {form.photoDataUrl && (
              <div className="flex items-center gap-3 pt-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.photoDataUrl}
                  alt="Uploaded promoter photograph preview"
                  className="h-16 w-14 rounded border border-[#cccccc] object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    updateField('photoFileName', '');
                    updateField('photoDataUrl', '');
                  }}
                  className="text-xs text-red-600 hover:underline"
                >
                  Remove Photo
                </button>
              </div>
            )}

            {errors.photo && <p className="text-xs text-[#d9534f]">{errors.photo}</p>}
          </div>

          {/* Center vertical divider + OR badge on desktop */}
          <div className="hidden md:absolute md:inset-y-0 md:left-1/2 md:flex md:-translate-x-1/2 md:items-center">
            <div className="h-full w-px bg-[#cccccc]" />
            <span className="absolute left-1/2 -translate-x-1/2 bg-white px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#888888]">
              OR
            </span>
          </div>

          {/* Right: TAKE PICTURE */}
          <div className="flex flex-col items-center justify-center space-y-3 md:pl-8">
            <button
              type="button"
              onClick={handleTakeSimulatedPicture}
              className="inline-flex h-[38px] items-center gap-2 bg-[#1f3b6d] px-6 text-[13px] uppercase tracking-wide text-white hover:bg-[#162b52]"
            >
              <Camera className="h-4 w-4" />
              TAKE PICTURE
            </button>
            <div className="flex items-center gap-1.5 text-center font-serif text-[13px] text-[#111111]">
              <InfoCircle />
              <span>You can use your device camera to take selfie photograph.</span>
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 5. OTHER INFORMATION                                                  */}
      {/* ===================================================================== */}
      <div className="mt-5 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="text-[17px] font-normal text-[#111111]">Other Information</h3>
      </div>

      <div className="mt-2 bg-[#f4f4f4] px-4 py-4">
        <label
          htmlFor="toggle-also-signatory"
          className="mb-1 block text-[13px] text-[#222222]"
        >
          Also Authorized Signatory
        </label>
        <LabeledToggle
          id="toggle-also-signatory"
          checked={form.alsoAuthorizedSignatory}
          activeColor="green"
          onChange={(next) => updateField('alsoAuthorizedSignatory', next)}
        />
      </div>

      {/* ===================================================================== */}
      {/* BOTTOM ACTION BAR: BACK | SHOW LIST | ADD NEW | SAVE & CONTINUE       */}
      {/* ===================================================================== */}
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
          disabled={isProprietorship}
          onClick={handleAddNewPartner}
          title={
            isProprietorship
              ? 'Disabled for Proprietorship (only one Proprietor allowed).'
              : 'Save current Partner/Director and add another'
          }
          className="h-[40px] bg-[#23406e] px-5 text-[13.5px] uppercase text-white hover:bg-[#1a3054] disabled:cursor-not-allowed disabled:bg-[#aeb8c8]"
        >
          ADD NEW
        </button>

        <button
          type="submit"
          className="h-[40px] bg-[#23406e] px-6 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#1a3054]"
        >
          SAVE &amp; CONTINUE
        </button>
      </div>
    </form>
  );
}
