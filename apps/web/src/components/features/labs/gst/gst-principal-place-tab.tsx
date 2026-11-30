'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  CloudUpload,
  Contact,
  ExternalLink,
  FileText,
  Mail,
  Maximize2,
  Phone,
  Printer,
  RotateCcw,
  Search,
  Smartphone,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { getDistrictsForState } from '@/lib/india-states-districts';
import { useToast } from '@/hooks/use-toast';

export const NATURE_OF_POSSESSION_OPTIONS = [
  'Consent',
  'Leased',
  'Others',
  'Own',
  'Rented',
  'Shared',
] as const;

export const PRINCIPAL_PLACE_PROOF_OPTIONS = [
  'Electricity Bill',
  'Legal ownership document',
  'Municipal Khata Copy',
  'Property Tax Receipt',
  'Rent / Lease agreement',
  'Rent receipt with NOC (In case of no/expired agreement)',
  'Consent Letter',
] as const;

/** Exact 3-column row-major order shown on the official GST Portal (Images 6 & 8) */
export const NATURE_OF_BUSINESS_ACTIVITIES = [
  'Bonded Warehouse',
  'EOU / STP / EHTP',
  'Export',
  'Factory / Manufacturing',
  'Import',
  'Supplier of Services',
  'Leasing Business',
  'Office / Sale Office',
  'Recipient of Goods or Services',
  'Retail Business',
  'Warehouse / Depot',
  'Wholesale Business',
  'Works Contract',
  'Others (Please Specify)',
] as const;

export interface UploadedPlaceDocument {
  id: string;
  proofType: string;
  fileName: string;
}

export interface PrincipalPlaceState {
  pinCode: string;
  district: string;
  city: string;
  locality: string;
  roadStreet: string;
  premisesName: string;
  buildingNo: string;
  floorNo: string;
  landmark: string;
  latitude: string;
  longitude: string;
  sectorCircleWard: string;
  commissionerate: string;
  division: string;
  range: string;
  officeEmail: string;
  officeStdCode: string;
  officeTelephone: string;
  mobile: string;
  faxStdCode: string;
  faxNumber: string;
  natureOfPossession: string;
  selectedProofType: string;
  uploadedDocuments: UploadedPlaceDocument[];
  businessActivities: string[];
  otherActivitySpecify: string;
  haveAdditionalPlace: boolean;
  saved: boolean;
}

export const DEFAULT_PRINCIPAL_PLACE_STATE: PrincipalPlaceState = {
  pinCode: '',
  district: '',
  city: '',
  locality: '',
  roadStreet: '',
  premisesName: '',
  buildingNo: '',
  floorNo: '',
  landmark: '',
  latitude: '',
  longitude: '',
  sectorCircleWard: '',
  commissionerate: '',
  division: '',
  range: '',
  officeEmail: '',
  officeStdCode: '',
  officeTelephone: '',
  mobile: '',
  faxStdCode: '',
  faxNumber: '',
  natureOfPossession: '',
  selectedProofType: '',
  uploadedDocuments: [],
  businessActivities: [],
  otherActivitySpecify: '',
  haveAdditionalPlace: false,
  saved: false,
};

const STATE_BASE_COORDS: Record<string, [number, number]> = {
  Punjab: [30.848971, 75.888755],
  Kerala: [9.981636, 76.299884],
  Maharashtra: [19.075984, 72.877656],
  Karnataka: [12.971599, 77.594563],
  'Tamil Nadu': [13.08268, 80.270718],
  Delhi: [28.613939, 77.209021],
  Gujarat: [23.022505, 72.571362],
  Rajasthan: [26.912434, 75.787271],
  'Uttar Pradesh': [26.846694, 80.946166],
  'West Bengal': [22.572646, 88.363895],
  Telangana: [17.385044, 78.486671],
  'Andhra Pradesh': [16.506174, 80.648015],
  Haryana: [28.459497, 77.026638],
  'Madhya Pradesh': [23.259933, 77.412615],
  Bihar: [25.594095, 85.137565],
};

function getBaseCoordsForState(stateName: string): [number, number] {
  return STATE_BASE_COORDS[stateName] ?? [21.1458, 79.088155];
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
      className="ml-1 inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full bg-[#1a1a1a] font-serif text-[10px] font-bold leading-none text-white"
    >
      i
    </span>
  );
}

/** Interactive Mappls | MapmyIndia Geocoding Map matching Image 1 */
function PrincipalPlaceMapplsWidget({
  stateName,
  onLocationPicked,
  onSearchSubmit,
}: {
  stateName: string;
  onLocationPicked: (lat: string, lng: string) => void;
  onSearchSubmit: (query: string) => void;
}) {
  const [searchText, setSearchText] = useState('');
  const [markerPos, setMarkerPos] = useState({ x: 49.5, y: 55 });
  const [showTooltip, setShowTooltip] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(88, Math.max(12, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(85, Math.max(18, ((e.clientY - rect.top) / rect.height) * 100));
    setMarkerPos({ x, y });
    setShowTooltip(true);

    const [baseLat, baseLng] = getBaseCoordsForState(stateName);
    const latOffset = ((50 - y) * 0.0042) / zoomLevel;
    const lngOffset = ((x - 50) * 0.0048) / zoomLevel;
    const computedLat = `${(baseLat + latOffset).toFixed(6)}00000001`;
    const computedLng = `${(baseLng + lngOffset).toFixed(6)}00000001`;
    onLocationPicked(computedLat, computedLng);
  };

  const scaleLabel = zoomLevel >= 3 ? '500 m' : zoomLevel === 2 ? '10 km' : '100 km';

  return (
    <div
      onClick={handleMapClick}
      className="relative h-[285px] w-full cursor-crosshair overflow-hidden border border-[#cfcfcf] bg-[#d9d9d9] select-none"
    >
      {/* Subtle vector road & parcel grid when zoomed in */}
      <svg
        viewBox="0 0 900 300"
        preserveAspectRatio="xMidYMid slice"
        style={{ transform: `scale(${1 + (zoomLevel - 1) * 0.2})`, transformOrigin: 'center' }}
        className="h-full w-full transition-transform duration-200"
      >
        <rect width="900" height="300" fill="#d9d9d9" />
        {zoomLevel > 1 && (
          <g opacity="0.45">
            <path
              d="M 0 95 L 900 135 M 0 210 L 900 185 M 210 0 L 250 300 M 460 0 L 445 300 M 690 0 L 720 300"
              stroke="#ffffff"
              strokeWidth="4"
              fill="none"
            />
            <path
              d="M 120 0 L 140 300 M 340 0 L 355 300 M 580 0 L 565 300 M 0 155 L 900 155"
              stroke="#ededed"
              strokeWidth="1.5"
              fill="none"
            />
          </g>
        )}
      </svg>

      {/* Top-left search bar (matches Image 1) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-2.5 left-2.5 flex h-[38px] w-[262px] max-w-[78%] items-center rounded-[3px] border border-[#cccccc] bg-white px-2 shadow-xs"
      >
        <Search className="mr-1.5 h-4 w-4 shrink-0 stroke-[2.2] text-[#222222]" />
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (searchText.trim()) {
                onSearchSubmit(searchText.trim());
                setZoomLevel(3);
              }
            }
          }}
          placeholder="Enter Address or Latitude, Longitude"
          className="h-[26px] w-full rounded-[2px] border border-[#767676] px-1.5 text-[11.5px] text-[#222222] placeholder:text-[#555555] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setSearchText('')}
          className="ml-1.5 text-[#999999] hover:text-[#333333]"
          title="Clear"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Top-right expand button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setZoomLevel(1);
        }}
        title="Full view"
        className="absolute top-2.5 right-2.5 flex h-[26px] w-[26px] items-center justify-center rounded-[2px] border border-[#cccccc] bg-white text-[#333333] shadow-2xs hover:bg-gray-50"
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>

      {/* Center Marker + Speech Bubble (matches Image 1) */}
      <div
        style={{ left: `${markerPos.x}%`, top: `${markerPos.y}%` }}
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
      >
        {showTooltip && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto relative mb-2 w-[205px] rounded-[8px] bg-white px-4 py-3 text-center text-[11.5px] text-[#333333] shadow-md"
          >
            <button
              type="button"
              onClick={() => setShowTooltip(false)}
              className="absolute top-1 right-2 text-sm leading-none font-bold text-[#999999] hover:text-[#444444]"
              aria-label="Close marker tip"
            >
              ×
            </button>
            <span>drag the marker to your location</span>
            <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white" />
          </div>
        )}

        {/* Green Map Pin */}
        <div className="mx-auto flex flex-col items-center">
          <svg viewBox="0 0 28 38" className="h-8 w-6 drop-shadow-xs">
            <path
              d="M14 1C7.37 1 2 6.37 2 13c0 8.8 12 23.5 12 23.5S26 21.8 26 13C26 6.37 20.63 1 14 1z"
              fill="#2b5818"
              stroke="#1f4210"
              strokeWidth="1"
            />
            <circle cx="14" cy="12.5" r="4.5" fill="#ffffff" />
          </svg>
        </div>
      </div>

      {/* Right-side Zoom + / - Controls */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute right-2.5 bottom-14 flex flex-col overflow-hidden rounded-[2px] border border-[#ffffff] bg-[#8e9aa8] text-white shadow-sm"
      >
        <button
          type="button"
          onClick={() => setZoomLevel((z) => Math.min(4, z + 1))}
          className="flex h-[32px] w-[32px] items-center justify-center border-b border-white/60 text-lg leading-none font-bold hover:bg-[#7b8796]"
          title="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setZoomLevel((z) => Math.max(1, z - 1))}
          className="flex h-[32px] w-[32px] items-center justify-center text-lg leading-none font-bold hover:bg-[#7b8796]"
          title="Zoom out"
        >
          −
        </button>
      </div>

      {/* Bottom-left Scale Bar */}
      <div className="pointer-events-none absolute bottom-2 left-2 border border-t-0 border-[#333333] bg-white/85 px-2 py-0.5 text-[10px] text-[#111111]">
        {scaleLabel}
      </div>

      {/* Bottom-right MAPPLS | MapmyIndia Attribution */}
      <div className="pointer-events-none absolute right-0 bottom-0 flex flex-col items-end">
        <div className="mb-1 pr-2.5 text-[13px] font-extrabold tracking-wider">
          <span className="text-[#199b8a]">MAPPLS</span>{' '}
          <span className="font-normal text-[#666666]">|</span>{' '}
          <span className="font-serif italic text-[#df7b1d]">MapmyIndia</span>
        </div>
        <div className="bg-white/90 px-2 py-0.5 text-[10px] text-[#222222]">
          Map data ©2025 MapmyIndia
        </div>
      </div>
    </div>
  );
}

interface GstPrincipalPlaceTabProps {
  stateUt: string;
  defaultDistrict: string;
  defaultEmail: string;
  defaultMobile: string;
  state: PrincipalPlaceState;
  onChange: (updater: (prev: PrincipalPlaceState) => PrincipalPlaceState) => void;
  onBack: () => void;
  onSaveAndContinue: () => void;
}

export function GstPrincipalPlaceTab({
  stateUt,
  defaultDistrict,
  defaultEmail,
  defaultMobile,
  state,
  onChange,
  onBack,
  onSaveAndContinue,
}: GstPrincipalPlaceTabProps) {
  const { toast } = useToast();
  const proofInputRef = useRef<HTMLInputElement | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showCbicHelper, setShowCbicHelper] = useState(false);

  const effectiveState = stateUt || 'Kerala';
  const stateDistricts = useMemo(() => getDistrictsForState(effectiveState), [effectiveState]);
  const activeDistrict = state.district || defaultDistrict || stateDistricts[0] || 'Central';

  // Seed default District, Contact Email & Mobile from Part A / Business Details if blank
  useEffect(() => {
    onChange((prev) => {
      const nextDistrict = prev.district || defaultDistrict || '';
      const nextEmail = prev.officeEmail || defaultEmail || '';
      const nextMobile = prev.mobile || defaultMobile || '';
      if (
        nextDistrict === prev.district &&
        nextEmail === prev.officeEmail &&
        nextMobile === prev.mobile
      ) {
        return prev;
      }
      return {
        ...prev,
        district: nextDistrict,
        officeEmail: nextEmail,
        mobile: nextMobile,
      };
    });
  }, [defaultDistrict, defaultEmail, defaultMobile, onChange]);

  const clearError = (key: string) => {
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const updateField = <K extends keyof PrincipalPlaceState>(
    field: K,
    value: PrincipalPlaceState[K],
  ) => {
    onChange((prev) => ({ ...prev, [field]: value }));
    clearError(field as string);
  };

  // Dynamic State Jurisdiction Ward options based on selected District (matches Image 4)
  const wardOptions = useMemo(() => {
    const label = activeDistrict || effectiveState;
    return [
      `${label} 1 - Ward No.8`,
      `${label} 1 - Ward No.12`,
      `${label} 1 - Ward No.13`,
      `${label} 2 - Ward No.1`,
      `${label} 2 - Circle 1`,
    ];
  }, [activeDistrict, effectiveState]);

  // Dynamic Center Jurisdiction options (Commissionerate -> Division -> Range)
  const commissionerateOptions = useMemo(() => {
    const label = activeDistrict || effectiveState;
    return [
      `${label.toUpperCase()}`,
      `${effectiveState.toUpperCase()} CENTRAL - I`,
      `${effectiveState.toUpperCase()} CENTRAL - II`,
    ];
  }, [activeDistrict, effectiveState]);

  const divisionOptions = useMemo(() => {
    if (!state.commissionerate) return [];
    const label = activeDistrict || effectiveState;
    return [
      `DIVISION - I (${label.toUpperCase()})`,
      `DIVISION - II (${label.toUpperCase()})`,
      `DIVISION - III (${label.toUpperCase()})`,
    ];
  }, [activeDistrict, effectiveState, state.commissionerate]);

  const rangeOptions = useMemo(() => {
    if (!state.division) return [];
    return ['RANGE - I', 'RANGE - II', 'RANGE - III', 'RANGE - IV', 'RANGE - V'];
  }, [state.division]);

  const handlePinCodeChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 6);
    onChange((prev) => {
      const updates: Partial<PrincipalPlaceState> = { pinCode: clean };
      if (clean.length === 6) {
        const [baseLat, baseLng] = getBaseCoordsForState(effectiveState);
        const pinNum = Number(clean.slice(-3)) || 100;
        updates.latitude = `${(baseLat + (pinNum % 25) * 0.0012).toFixed(6)}00000001`;
        updates.longitude = `${(baseLng + (pinNum % 31) * 0.0014).toFixed(6)}00000001`;
        if (!prev.district && (defaultDistrict || stateDistricts[0])) {
          updates.district = defaultDistrict || stateDistricts[0];
        }
        if (!prev.city && (prev.district || defaultDistrict || stateDistricts[0])) {
          updates.city = prev.district || defaultDistrict || stateDistricts[0];
        }
      }
      return { ...prev, ...updates };
    });
    clearError('pinCode');
  };

  const handleResetAddress = () => {
    onChange((prev) => ({
      ...prev,
      pinCode: '',
      district: '',
      city: '',
      locality: '',
      roadStreet: '',
      premisesName: '',
      buildingNo: '',
      floorNo: '',
      landmark: '',
      latitude: '',
      longitude: '',
    }));
  };

  const attachProofFile = (fileName: string) => {
    const proofType = state.selectedProofType || 'Electricity Bill';
    onChange((prev) => ({
      ...prev,
      selectedProofType: proofType,
      uploadedDocuments: [
        ...prev.uploadedDocuments,
        {
          id: `doc-${Date.now()}`,
          proofType,
          fileName,
        },
      ],
    }));
    clearError('uploadedDocuments');
    clearError('selectedProofType');
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!state.selectedProofType) {
      setErrors((prev) => ({
        ...prev,
        selectedProofType: 'Please select Proof of Principal Place of Business first.',
      }));
      e.target.value = '';
      return;
    }
    const isValidType =
      file.type === 'application/pdf' ||
      file.type === 'image/jpeg' ||
      /\.(pdf|jpe?g)$/i.test(file.name);
    if (!isValidType) {
      setErrors((prev) => ({
        ...prev,
        uploadedDocuments: 'File with PDF or JPEG format is only allowed.',
      }));
      e.target.value = '';
      return;
    }
    if (file.size > 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        uploadedDocuments: 'Maximum file size for upload is 1 MB.',
      }));
      e.target.value = '';
      return;
    }
    attachProofFile(file.name);
    e.target.value = '';
  };

  const toggleActivity = (activity: string) => {
    onChange((prev) => {
      const exists = prev.businessActivities.includes(activity);
      const nextList = exists
        ? prev.businessActivities.filter((a) => a !== activity)
        : [...prev.businessActivities, activity];
      return {
        ...prev,
        businessActivities: nextList,
      };
    });
    clearError('businessActivities');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!/^\d{6}$/.test(state.pinCode.trim())) {
      nextErrors.pinCode = 'Please enter 6-digit PIN Code.';
    }
    if (!state.district.trim()) {
      nextErrors.district = 'Please select or enter District.';
    }
    if (!state.city.trim()) {
      nextErrors.city = 'Please enter City / Town / Village.';
    }
    if (!state.roadStreet.trim()) {
      nextErrors.roadStreet = 'Please enter Road / Street.';
    }
    if (!state.buildingNo.trim()) {
      nextErrors.buildingNo = 'Please enter Building No. / Flat No.';
    }
    if (!state.sectorCircleWard) {
      nextErrors.sectorCircleWard = 'Please select Sector / Circle / Ward / Charge / Unit.';
    }
    if (!state.commissionerate) {
      nextErrors.commissionerate = 'Please select Commissionerate.';
    }
    if (!state.division) {
      nextErrors.division = 'Please select Division.';
    }
    if (!state.range) {
      nextErrors.range = 'Please select Range.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.officeEmail.trim())) {
      nextErrors.officeEmail = 'Please enter a valid Office Email Address.';
    }
    if (!/^[6-9]\d{9}$/.test(state.mobile.trim())) {
      nextErrors.mobile = 'Please enter a valid 10-digit Mobile Number.';
    }
    if (!state.natureOfPossession) {
      nextErrors.natureOfPossession = 'Please select Nature of possession of premises.';
    }
    if (state.uploadedDocuments.length === 0) {
      nextErrors.uploadedDocuments = 'Attach the Proof of Principal Place of Business';
    }
    if (state.businessActivities.length === 0) {
      nextErrors.businessActivities = 'Please select at least one Nature of Business Activity.';
    }
    if (
      state.businessActivities.includes('Others (Please Specify)') &&
      !state.otherActivitySpecify.trim()
    ) {
      nextErrors.otherActivitySpecify = 'Please specify other nature of business activity.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast({
        title: 'Validation Error',
        description:
          nextErrors.uploadedDocuments ??
          'Please complete all mandatory fields marked with red dot.',
        variant: 'destructive',
      });
      return;
    }

    onChange((prev) => ({ ...prev, saved: true }));
    toast({
      title: 'Principal Place of Business Saved',
      description: 'Details of Principal Place of Business saved successfully.',
    });
    onSaveAndContinue();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* Top right mandatory indicator */}
      <div className="flex justify-end text-[12.5px] text-[#222222]">
        <span className="inline-flex items-center">
          <span className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full bg-[#e50000]" />
          indicates mandatory fields
        </span>
      </div>

      {/* Main Heading (Image 1) */}
      <div className="mt-1 border-b border-[#dcdcdc] pb-2">
        <h2 className="text-[18px] font-normal text-[#0b1e59]">
          Details of Principal Place of Business
        </h2>
      </div>

      {/* Geocoding Advisory Box (Image 1) */}
      <div className="mt-3 space-y-2.5 bg-[#fdf8e2] px-4 py-3.5 text-[12.5px] italic leading-relaxed text-[#5c4813]">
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

      {/* =================================================================== */}
      {/* 1. ADDRESS & MAPPLS GEOCODING MAP (Images 1 & 2)                    */}
      {/* =================================================================== */}
      <div className="mt-4 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="inline-flex items-center gap-2 text-[17px] font-normal text-[#111111]">
          <Mail className="h-4 w-4 fill-[#0b1e59] text-white" />
          Address
        </h3>
      </div>

      <div className="mt-2">
        <PrincipalPlaceMapplsWidget
          stateName={effectiveState}
          onLocationPicked={(lat, lng) => {
            onChange((prev) => ({ ...prev, latitude: lat, longitude: lng }));
          }}
          onSearchSubmit={(query) => {
            if (/^\d{6}$/.test(query)) {
              handlePinCodeChange(query);
            } else {
              const [baseLat, baseLng] = getBaseCoordsForState(effectiveState);
              onChange((prev) => ({
                ...prev,
                locality: prev.locality || query,
                roadStreet: prev.roadStreet || 'Main Market Road',
                city: prev.city || activeDistrict,
                district: prev.district || activeDistrict,
                latitude: `${baseLat.toFixed(6)}00000001`,
                longitude: `${baseLng.toFixed(6)}00000001`,
              }));
            }
          }}
        />
      </div>

      {/* Row 1: PIN Code | State | District */}
      <div className="bg-[#f4f4f4] px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>PIN Code</span>
              <MandatoryDot />
              <InfoCircle title="Enter 6-digit PIN Code of your Principal Place of Business." />
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={state.pinCode}
              onChange={(e) => handlePinCodeChange(e.target.value)}
              placeholder="Enter PIN Code"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${
                errors.pinCode ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.pinCode && <p className="mt-1 text-xs text-[#d9534f]">{errors.pinCode}</p>}
          </div>

          <div>
            <div className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>State</span>
              <InfoCircle title="State selected in Part A of the Registration Application." />
            </div>
            <div className="pt-1.5 text-[14px] text-[#111111]">{effectiveState}</div>
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>District</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            {stateDistricts.length > 0 ? (
              <select
                value={state.district}
                onChange={(e) => {
                  const d = e.target.value;
                  onChange((prev) => ({
                    ...prev,
                    district: d,
                    city: prev.city || d,
                    sectorCircleWard: '',
                  }));
                  clearError('district');
                }}
                className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                  errors.district ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              >
                <option value="">Enter District Name</option>
                {stateDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={state.district}
                onChange={(e) => updateField('district', e.target.value)}
                placeholder="Enter District Name"
                className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:outline-none ${
                  errors.district ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              />
            )}
            {errors.district && <p className="mt-1 text-xs text-[#d9534f]">{errors.district}</p>}
          </div>
        </div>
      </div>

      {/* Row 2: City / Town / Village | Locality/Sub Locality | Road / Street */}
      <div className="px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>City / Town / Village</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              value={state.city}
              onChange={(e) => updateField('city', e.target.value)}
              placeholder="Enter City / Town / Village"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${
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
              value={state.locality}
              onChange={(e) => updateField('locality', e.target.value)}
              placeholder="Enter Locality / Sublocality"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Road / Street</span>
              <MandatoryDot />
              <InfoCircle />
            </label>
            <input
              type="text"
              value={state.roadStreet}
              onChange={(e) => updateField('roadStreet', e.target.value)}
              placeholder="Enter Road / Street / Lane"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${
                errors.roadStreet ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.roadStreet && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.roadStreet}</p>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Name of Premises / Building | Building No. / Flat No. | Floor No. */}
      <div className="bg-[#f4f4f4] px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Name of the Premises / Building</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              value={state.premisesName}
              onChange={(e) => updateField('premisesName', e.target.value)}
              placeholder="Enter Name of Premises / Building"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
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
              value={state.buildingNo}
              onChange={(e) => updateField('buildingNo', e.target.value)}
              placeholder="Enter Building No. / Flat No. / Door No."
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${
                errors.buildingNo ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.buildingNo && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.buildingNo}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Floor No.</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              value={state.floorNo}
              onChange={(e) => updateField('floorNo', e.target.value)}
              placeholder="Enter Floor No."
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Row 4: Nearby Landmark | Latitude | Longitude (Image 2) */}
      <div className="px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Nearby Landmark</span>
              <InfoCircle />
            </label>
            <input
              type="text"
              value={state.landmark}
              onChange={(e) => updateField('landmark', e.target.value)}
              placeholder="Enter Nearby Landmark"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">Latitude</label>
            <input
              type="text"
              readOnly
              value={state.latitude}
              placeholder="Auto-filled via PIN / Map"
              className="h-[38px] w-full cursor-not-allowed border border-[#cccccc] bg-[#e6e6e6] px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">Longitude</label>
            <input
              type="text"
              readOnly
              value={state.longitude}
              placeholder="Auto-filled via PIN / Map"
              className="h-[38px] w-full cursor-not-allowed border border-[#cccccc] bg-[#e6e6e6] px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* RESET ADDRESS Strip (Image 2) */}
      <div className="mt-1 flex justify-center bg-[#f4f4f4] py-4">
        <button
          type="button"
          onClick={handleResetAddress}
          className="inline-flex h-[38px] items-center gap-2 bg-[#1f3b6d] px-6 text-[13px] uppercase tracking-wide text-white hover:bg-[#162b52]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          RESET ADDRESS
        </button>
      </div>

      {/* =================================================================== */}
      {/* 2. STATE & CENTER JURISDICTION (Images 2, 3, 4)                     */}
      {/* =================================================================== */}
      <div className="px-4 py-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <div className="text-[13px] text-[#222222]">State Jurisdiction</div>
            <div className="mt-2 text-[13.5px] text-[#111111]">ward</div>
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center text-[13px] text-[#222222]">
              <span>Sector / Circle / Ward /Charge / Unit</span>
              <InfoCircle title="Select the State GST Ward/Circle covering your business PIN code." />
              <MandatoryDot />
            </label>
            <select
              value={state.sectorCircleWard}
              onChange={(e) => updateField('sectorCircleWard', e.target.value)}
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                errors.sectorCircleWard ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            >
              <option value="">Select</option>
              {wardOptions.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
            {errors.sectorCircleWard && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.sectorCircleWard}</p>
            )}
          </div>
        </div>
      </div>

      {/* Center Jurisdiction Box (Image 3) */}
      <div className="border-b border-[#dcdcdc] bg-[#f4f4f4] px-4 py-4">
        <div className="text-[13px] text-[#222222]">
          Center Jurisdiction ({' '}
          <InfoCircle title="Verify CBIC CGST Commissionerate, Division and Range." /> Refer the{' '}
          <button
            type="button"
            onClick={() => setShowCbicHelper((prev) => !prev)}
            className="inline-flex items-center gap-0.5 font-medium text-[#165996] hover:underline"
          >
            <span>link</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>{' '}
          for Center Jurisdiction )
        </div>

        {showCbicHelper && (
          <div className="mt-3 rounded border border-[#c5d6ea] bg-white p-3 text-xs text-[#222222]">
            <div className="flex items-center justify-between font-semibold text-[#0b1e59]">
              <span>
                CBIC Know Your Jurisdiction Reference — {effectiveState} ({activeDistrict})
              </span>
              <button
                type="button"
                onClick={() => setShowCbicHelper(false)}
                className="text-[#666666] hover:text-[#111111]"
              >
                Close
              </button>
            </div>
            <p className="mt-1 text-[#444444]">
              Suggested Jurisdiction for <strong>{activeDistrict}</strong>: Commissionerate{' '}
              <strong>{commissionerateOptions[0]}</strong> → Division{' '}
              <strong>DIVISION - I ({activeDistrict.toUpperCase()})</strong> → Range{' '}
              <strong>RANGE - I</strong>.
            </p>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Commissionerate
              <MandatoryDot />
            </label>
            <select
              value={state.commissionerate}
              onChange={(e) => {
                const val = e.target.value;
                onChange((prev) => ({
                  ...prev,
                  commissionerate: val,
                  division: '',
                  range: '',
                }));
                clearError('commissionerate');
              }}
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                errors.commissionerate ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            >
              <option value="">Select</option>
              {commissionerateOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.commissionerate && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.commissionerate}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Division
              <MandatoryDot />
            </label>
            <select
              disabled={!state.commissionerate}
              value={state.division}
              onChange={(e) => {
                const val = e.target.value;
                onChange((prev) => ({ ...prev, division: val, range: '' }));
                clearError('division');
              }}
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none disabled:bg-[#ececec] ${
                errors.division ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            >
              <option value="">Select</option>
              {divisionOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            {errors.division && <p className="mt-1 text-xs text-[#d9534f]">{errors.division}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] text-[#222222]">
              Range
              <MandatoryDot />
            </label>
            <select
              disabled={!state.division}
              value={state.range}
              onChange={(e) => updateField('range', e.target.value)}
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none disabled:bg-[#ececec] ${
                errors.range ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            >
              <option value="">Select</option>
              {rangeOptions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {errors.range && <p className="mt-1 text-xs text-[#d9534f]">{errors.range}</p>}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 3. CONTACT INFORMATION (Images 3 & 5)                               */}
      {/* =================================================================== */}
      <div className="mt-5 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="inline-flex items-center gap-2 text-[17px] font-normal text-[#111111]">
          <Contact className="h-4 w-4 text-[#0b1e59]" />
          Contact Information
        </h3>
      </div>

      <div className="mt-2 bg-[#f4f4f4] px-4 py-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <Mail className="h-3.5 w-3.5 text-[#222222]" />
              <span>Office Email Address</span>
              <MandatoryDot />
            </label>
            <input
              type="email"
              value={state.officeEmail}
              onChange={(e) => updateField('officeEmail', e.target.value)}
              placeholder="Enter Office Email Address"
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${
                errors.officeEmail ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.officeEmail && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.officeEmail}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1 text-[13px] text-[#222222]">
              <Phone className="h-3.5 w-3.5 fill-[#222222] text-[#222222]" />
              <span>Office Telephone Number (with STD Code)</span>
            </label>
            <div className="flex">
              <input
                type="text"
                maxLength={5}
                value={state.officeStdCode}
                onChange={(e) =>
                  updateField('officeStdCode', e.target.value.replace(/\D/g, ''))
                }
                placeholder="STD"
                className="h-[38px] w-[80px] shrink-0 border border-r-0 border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:outline-none"
              />
              <input
                type="text"
                maxLength={10}
                value={state.officeTelephone}
                onChange={(e) =>
                  updateField('officeTelephone', e.target.value.replace(/\D/g, ''))
                }
                placeholder="Enter Telephone Number"
                className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:outline-none"
              />
            </div>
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
                maxLength={10}
                value={state.mobile}
                onChange={(e) =>
                  updateField('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))
                }
                placeholder="Enter Mobile Number"
                className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:border-[#66afe9] focus:outline-none ${
                  errors.mobile ? 'border-[#e50000]' : 'border-[#cccccc]'
                }`}
              />
            </div>
            {errors.mobile && <p className="mt-1 text-xs text-[#d9534f]">{errors.mobile}</p>}
          </div>
        </div>
      </div>

      <div className="px-4 py-4">
        <div className="max-w-[330px]">
          <label className="mb-1.5 inline-flex items-center gap-1.5 text-[13px] text-[#222222]">
            <Printer className="h-3.5 w-3.5 text-[#222222]" />
            <span>Office FAX Number (with STD Code)</span>
          </label>
          <div className="flex">
            <input
              type="text"
              maxLength={5}
              value={state.faxStdCode}
              onChange={(e) => updateField('faxStdCode', e.target.value.replace(/\D/g, ''))}
              placeholder="STD"
              className="h-[38px] w-[80px] shrink-0 border border-r-0 border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:outline-none"
            />
            <input
              type="text"
              maxLength={10}
              value={state.faxNumber}
              onChange={(e) => updateField('faxNumber', e.target.value.replace(/\D/g, ''))}
              placeholder="Enter Fax Number"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#888888] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 4. NATURE OF POSSESSION & DOCUMENT UPLOAD (Images 5, 7, 9)          */}
      {/* =================================================================== */}
      <div className="mt-2 border-t border-[#cccccc] bg-[#f4f4f4] px-4 pt-2 pb-6">
        <div className="mb-3">
          <InfoCircle title="Select nature of possession and upload matching address proof (e.g., Electricity Bill / Rent Agreement)." />
        </div>

        <div className="grid grid-cols-1 gap-8 px-2 md:grid-cols-2">
          {/* Left: Nature of possession of premises */}
          <div>
            <h4 className="inline-flex items-center gap-1.5 text-[16px] font-normal text-[#111111]">
              <Building2 className="h-4 w-4 text-[#0b1e59]" />
              <span>Nature of possession of premises</span>
              <MandatoryDot />
            </h4>

            <label className="mt-3 mb-1.5 block text-[13px] text-[#222222]">
              Please Select
            </label>
            <select
              value={state.natureOfPossession}
              onChange={(e) => updateField('natureOfPossession', e.target.value)}
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                errors.natureOfPossession ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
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

          {/* Right: Document Upload */}
          <div>
            <h4 className="inline-flex items-center gap-1.5 text-[16px] font-normal text-[#111111]">
              <CloudUpload className="h-4 w-4 text-[#0b1e59]" />
              <span>Document Upload</span>
              <MandatoryDot />
            </h4>

            <label className="mt-3 mb-1.5 block text-[13px] text-[#222222]">
              Proof of Principal Place of Business
              <MandatoryDot />
            </label>
            <select
              value={state.selectedProofType}
              onChange={(e) => updateField('selectedProofType', e.target.value)}
              className={`h-[38px] w-full border bg-white px-3 text-[13.5px] text-[#333333] focus:border-[#66afe9] focus:outline-none ${
                errors.selectedProofType ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            >
              <option value="">Select</option>
              {PRINCIPAL_PLACE_PROOF_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            {errors.selectedProofType && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.selectedProofType}</p>
            )}

            <div className="mt-2.5 space-y-1.5 text-[12px] text-[#222222]">
              <div className="flex items-center gap-1.5">
                <InfoCircle />
                <span>File with PDF or JPEG format is only allowed.</span>
              </div>
              <div className="flex items-center gap-1.5">
                <InfoCircle />
                <span>Maximum file size for upload is 1 MB</span>
              </div>
            </div>

            <div className="mt-2.5">
              <input
                ref={proofInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                onChange={handleProofFileChange}
                className="sr-only"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => proofInputRef.current?.click()}
                  className="rounded-[2px] border border-[#767676] bg-[#efefef] px-3 py-1 text-[12.5px] text-[#111111] hover:bg-[#e2e2e2]"
                >
                  Choose file
                </button>
                <span className="text-[12.5px] text-[#222222]">
                  {state.uploadedDocuments.length > 0
                    ? state.uploadedDocuments[state.uploadedDocuments.length - 1].fileName
                    : 'No file chosen'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    attachProofFile(
                      `${(state.selectedProofType || 'electricity_bill')
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '_')}_sample.pdf`,
                    )
                  }
                  className="ml-1 text-xs text-[#165996] hover:underline"
                >
                  (Attach sample PDF)
                </button>
              </div>
            </div>

            {errors.uploadedDocuments && (
              <p className="mt-2 text-[12.5px] text-[#a91b1b]">{errors.uploadedDocuments}</p>
            )}

            {state.uploadedDocuments.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {state.uploadedDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded-[2px] border border-[#d6dde6] bg-white px-3 py-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-2 text-[#165996]">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        <strong>{doc.proofType}:</strong> {doc.fileName}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          uploadedDocuments: prev.uploadedDocuments.filter(
                            (d) => d.id !== doc.id,
                          ),
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded bg-[#d9534f] px-2.5 py-1 text-[11px] font-medium uppercase text-white hover:bg-[#c9302c]"
                    >
                      <Trash2 className="h-3 w-3" />
                      DELETE
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 5. NATURE OF BUSINESS ACTIVITY & ADDITIONAL PLACE TOGGLE (Images 6,8)*/}
      {/* =================================================================== */}
      <div className="mt-5 border-b border-[#dcdcdc] pb-1.5">
        <h3 className="inline-flex items-center gap-2 text-[16.5px] font-normal text-[#111111]">
          <Truck className="h-4 w-4 fill-[#0b1e59] text-[#0b1e59]" />
          <span>Nature of Business Activity being carried out at above mentioned premises</span>
          <MandatoryDot />
        </h3>
      </div>

      <div className="mt-2 bg-[#f4f4f4]">
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2 md:grid-cols-3">
          {NATURE_OF_BUSINESS_ACTIVITIES.map((activity) => {
            const checked = state.businessActivities.includes(activity);
            return (
              <label
                key={activity}
                className="inline-flex cursor-pointer select-none items-center gap-2.5 text-[13.5px] text-[#222222]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleActivity(activity)}
                  className="sr-only"
                />
                <span
                  className={`inline-flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-[2px] border transition-colors ${
                    checked
                      ? 'border-[#3c8d20] bg-[#4ba629] text-white'
                      : 'border-[#cccccc] bg-white'
                  }`}
                >
                  {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
                <span>{activity}</span>
              </label>
            );
          })}
        </div>

        {state.businessActivities.includes('Others (Please Specify)') && (
          <div className="px-5 pb-4">
            <label className="mb-1 block text-[13px] text-[#222222]">
              Specify Other Nature of Business Activity
              <MandatoryDot />
            </label>
            <input
              type="text"
              value={state.otherActivitySpecify}
              onChange={(e) => updateField('otherActivitySpecify', e.target.value)}
              placeholder="Please specify"
              className={`h-[38px] w-full max-w-md border bg-white px-3 text-[13.5px] ${
                errors.otherActivitySpecify ? 'border-[#e50000]' : 'border-[#cccccc]'
              }`}
            />
            {errors.otherActivitySpecify && (
              <p className="mt-1 text-xs text-[#d9534f]">{errors.otherActivitySpecify}</p>
            )}
          </div>
        )}

        {errors.businessActivities && (
          <p className="px-5 pb-3 text-xs text-[#d9534f]">{errors.businessActivities}</p>
        )}

        {/* Have Additional Place of Business Toggle (Images 6 & 8) */}
        <div className="border-t border-[#cccccc] px-5 py-4">
          <label
            htmlFor="toggle-additional-place"
            className="block text-[13.5px] text-[#222222]"
          >
            Have Additional Place of Business
          </label>
          <button
            id="toggle-additional-place"
            type="button"
            role="switch"
            aria-checked={state.haveAdditionalPlace}
            onClick={() => updateField('haveAdditionalPlace', !state.haveAdditionalPlace)}
            className={`relative mt-2 inline-flex h-[30px] w-[58px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors focus:outline-none ${
              state.haveAdditionalPlace ? 'bg-[#4ba629]' : 'bg-[#767676]'
            }`}
          >
            <span
              className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-xs transition-transform ${
                state.haveAdditionalPlace ? 'translate-x-[28px]' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Bottom Action Buttons (Image 6) */}
      <div className="mt-6 flex justify-end gap-2.5">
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
