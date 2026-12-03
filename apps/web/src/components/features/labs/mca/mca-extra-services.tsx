'use client';

import { useState } from 'react';
import { Calculator, CheckCircle2, Search, ShieldCheck } from 'lucide-react';
import { validateEmail, validateFictionalDin } from '@/lib/lab-validation';
import { useToast } from '@/hooks/use-toast';
import {
  checkCompanyNameAvailability,
  computeMcaSpiceFees,
  formatMcaRupee,
  getRocForState,
  NIC_2008_DIVISIONS,
  type McaCompanyClass,
  type McaMasterCompanyRecord,
} from './mca-types';

// =============================================================================
// 1. CHECK COMPANY NAME (`check-name`) — Authentic MCA V3 Public Name Search
// =============================================================================
export function McaCheckCompanyNameView({
  companies,
  onUseNameInSpice,
}: {
  companies: McaMasterCompanyRecord[];
  onUseNameInSpice: (name: string, companyClass: McaCompanyClass) => void;
}) {
  const [companyClass, setCompanyClass] = useState<McaCompanyClass>('Private');
  const [proposedName, setProposedName] = useState('');
  const [checkResult, setCheckResult] = useState<{ ok: boolean; message: string } | null>(null);

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const res = checkCompanyNameAvailability(proposedName, companyClass, companies);
    setCheckResult(res);
  };

  return (
    <div className="border border-[#d8e0ea] bg-white">
      <div className="border-b border-[#d8e0ea] bg-[#003c71] px-4 py-2.5 text-[14px] font-semibold text-white">
        MCA Services &mdash; Check Company Name Availability
      </div>
      <div className="space-y-4 p-4 text-[14px]">
        <p className="text-[#475569]">
          Verify whether a proposed company name conflicts with existing entities in the MCA V3
          registry or violates Companies (Incorporation) Rules, 2014 before filing SPICe+ Part A.
        </p>

        <form onSubmit={handleCheck} className="grid grid-cols-1 gap-3 border border-[#e2e8f0] bg-[#f8fafc] p-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block font-semibold text-[#1e293b]">Class of Company</label>
            <select
              value={companyClass}
              onChange={(e) => setCompanyClass(e.target.value as McaCompanyClass)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 text-[14px]"
            >
              <option value="Private">Private</option>
              <option value="Public">Public</option>
              <option value="One Person Company (OPC)">One Person Company (OPC)</option>
            </select>
          </div>
          <div className="md:col-span-6">
            <label className="mb-1 block font-semibold text-[#1e293b]">
              Proposed Company Name <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={proposedName}
              onChange={(e) => setProposedName(e.target.value.toUpperCase())}
              placeholder="e.g. COCHIN CLOUD LABS PRIVATE LIMITED"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 uppercase"
            />
          </div>
          <div className="flex items-end md:col-span-3">
            <button
              type="submit"
              className="inline-flex h-[40px] w-full items-center justify-center gap-1.5 rounded-[2px] bg-[#003c71] px-4 text-[14px] font-semibold uppercase text-white hover:bg-[#002b52]"
            >
              <Search className="h-3.5 w-3.5" />
              SEARCH NAME
            </button>
          </div>
        </form>

        {checkResult ? (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border p-3 ${
              checkResult.ok
                ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]'
                : 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]'
            }`}
          >
            <div>
              <strong>{checkResult.ok ? 'Name Available:' : 'Name Not Available:'}</strong>{' '}
              {checkResult.message}
            </div>
            {checkResult.ok ? (
              <button
                type="button"
                onClick={() => onUseNameInSpice(proposedName.trim().toUpperCase(), companyClass)}
                className="h-[30px] rounded-[2px] bg-[#003c71] px-3 text-[13px] font-semibold uppercase text-white hover:bg-[#002b52]"
              >
                USE IN SPICe+ PART A &rarr;
              </button>
            ) : null}
          </div>
        ) : null}

        <div>
          <div className="mb-1.5 font-semibold text-[#003c71]">
            Existing Companies in Demo Registry ({companies.length})
          </div>
          <table className="w-full border-collapse border border-[#d8e0ea]">
            <thead>
              <tr className="bg-[#f1f5f9]">
                <th className="border border-[#d8e0ea] px-3 py-1.5 text-left">CIN / LLPIN</th>
                <th className="border border-[#d8e0ea] px-3 py-1.5 text-left">Company / LLP Name</th>
                <th className="border border-[#d8e0ea] px-3 py-1.5 text-left">RoC</th>
                <th className="border border-[#d8e0ea] px-3 py-1.5 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.cin}>
                  <td className="border border-[#d8e0ea] px-3 py-1.5 font-mono text-[#003c71]">
                    {c.cin}
                  </td>
                  <td className="border border-[#d8e0ea] px-3 py-1.5 font-semibold">
                    {c.companyName}
                  </td>
                  <td className="border border-[#d8e0ea] px-3 py-1.5">{c.rocCode}</td>
                  <td className="border border-[#d8e0ea] px-3 py-1.5 font-semibold text-[#15803d]">
                    {c.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 2. FORM INC-20A — DECLARATION FOR COMMENCEMENT OF BUSINESS (`inc-20a`)
// =============================================================================
export function McaInc20AView({
  companies,
  onSubmitInc20A,
}: {
  companies: McaMasterCompanyRecord[];
  onSubmitInc20A: (payload: {
    cin: string;
    companyName: string;
    bankName: string;
    accountNo: string;
    paidUpAmount: number;
  }) => string;
}) {
  const { toast } = useToast();
  const [cin, setCin] = useState(companies[0]?.cin ?? '');
  const [bankName, setBankName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [paidUpAmount, setPaidUpAmount] = useState('100000');
  const [bankProofAttached, setBankProofAttached] = useState(false);
  const [dscPin, setDscPin] = useState('');
  const [lastSrn, setLastSrn] = useState<string | null>(null);

  const matched = companies.find((c) => c.cin.toUpperCase() === cin.trim().toUpperCase());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cin.trim()) {
      toast({ title: 'CIN Required', description: 'Select or enter Company CIN.', variant: 'destructive' });
      return;
    }
    if (!bankName.trim() || !accountNo.trim()) {
      toast({ title: 'Bank Details Required', description: 'Enter Bank Name and Demo Account Number.', variant: 'destructive' });
      return;
    }
    if (!bankProofAttached) {
      toast({
        title: 'Attachment Required',
        description: 'Confirm dummy Bank Statement attachment showing receipt of subscription money.',
        variant: 'destructive',
      });
      return;
    }
    if (dscPin.trim() !== '123456') {
      toast({ title: 'Invalid Demo DSC PIN', description: 'Enter 123456 to affix Director DSC.', variant: 'destructive' });
      return;
    }

    const srn = onSubmitInc20A({
      cin: cin.trim().toUpperCase(),
      companyName: matched?.companyName || cin.trim().toUpperCase(),
      bankName: bankName.trim(),
      accountNo: accountNo.trim(),
      paidUpAmount: Number(paidUpAmount) || 100000,
    });
    setLastSrn(srn);

    // Auto-clear form fields
    setBankName('');
    setBranchName('');
    setAccountNo('');
    setPaidUpAmount('');
    setBankProofAttached(false);
    setDscPin('');
  };

  return (
    <div className="border border-[#d8e0ea] bg-white">
      <div className="border-b border-[#d8e0ea] bg-[#003c71] px-4 py-2.5 text-[14px] font-semibold text-white">
        Company e-Filing &mdash; Form INC-20A (Declaration for Commencement of Business)
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 p-4 text-[14px]">
        <div className="border border-[#c5d7f2] bg-[#f4f8fd] p-3 text-[#1e3a5f]">
          <strong>Section 10A Compliance:</strong> Every company incorporated with share capital must
          file <strong>Form INC-20A</strong> within <strong>180 days</strong> of incorporation
          confirming that every subscriber has paid the value of shares agreed to be taken.
        </div>

        {lastSrn ? (
          <div className="border border-[#bbf7d0] bg-[#f0fdf4] p-3 text-[#15803d]">
            <strong>Form INC-20A Approved (STP Mode)!</strong> Generated SRN:{' '}
            <span className="font-mono font-bold">{lastSrn}</span>. Form fields have been cleared
            automatically.
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold">
              1. Corporate Identity Number (CIN) <span className="text-[#c62828]">*</span>
            </label>
            <select
              value={cin}
              onChange={(e) => setCin(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 font-mono text-[14px]"
            >
              {companies.map((c) => (
                <option key={c.cin} value={c.cin}>
                  {c.cin} — {c.companyName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">2. Company Name (Pre-filled)</label>
            <input
              type="text"
              readOnly
              value={matched?.companyName || ''}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-[#f1f5f9] px-2.5 font-semibold"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              3. Bank Name (Current Account) <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="e.g. Federal Bank Ltd"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">4. Branch &amp; City</label>
            <input
              type="text"
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="e.g. Panampilly Nagar, Kochi"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              5. Demo Bank Account Number <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={accountNo}
              onChange={(e) => setAccountNo(e.target.value)}
              placeholder="e.g. 10290200048192"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              6. Subscription Money Received (₹) <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={paidUpAmount}
              onChange={(e) => setPaidUpAmount(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="100000"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
        </div>

        <label className="flex items-start gap-2 border border-[#e2e8f0] bg-[#f8fafc] p-3">
          <input
            type="checkbox"
            checked={bankProofAttached}
            onChange={(e) => setBankProofAttached(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            Attach dummy <strong>Bank Account Statement</strong> confirming deposit of paid-up share
            capital by all subscribers &amp; certified by Practicing CA/CS/CMA (Demo).
          </span>
        </label>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#e2e8f0] pt-3">
          <div className="w-[220px]">
            <label className="mb-1 block font-semibold">
              Director Demo DSC PIN (123456) <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="password"
              value={dscPin}
              onChange={(e) => setDscPin(e.target.value)}
              placeholder="123456"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setBankName('Federal Bank Ltd');
                setBranchName('Panampilly Nagar, Kochi');
                setAccountNo('10290200048192');
                setPaidUpAmount('100000');
                setBankProofAttached(true);
                setDscPin('123456');
              }}
              className="h-[40px] rounded-[2px] border border-[#94a3b8] bg-white px-4 font-semibold uppercase text-[#334155]"
            >
              FILL DEMO INC-20A
            </button>
            <button
              type="submit"
              className="h-[40px] rounded-[2px] bg-[#003c71] px-5 font-semibold uppercase text-white hover:bg-[#002b52]"
            >
              SUBMIT FORM INC-20A (₹500)
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

// =============================================================================
// 3. FiLLiP — LLP INCORPORATION (`fillip-llp`)
// =============================================================================
export function McaFillipLlpView({
  onSubmitLlp,
}: {
  onSubmitLlp: (payload: {
    llpName: string;
    nicCode: string;
    state: string;
    address: string;
    contribution: number;
    partners: Array<{ name: string; dpin: string; email: string }>;
  }) => { srn: string; llpin: string };
}) {
  const { toast } = useToast();
  const [llpName, setLlpName] = useState('');
  const [nicCode, setNicCode] = useState('62');
  const [state, setState] = useState('Kerala');
  const [address, setAddress] = useState('');
  const [contribution, setContribution] = useState('100000');
  const [p1Name, setP1Name] = useState('');
  const [p1Dpin, setP1Dpin] = useState('');
  const [p1Email, setP1Email] = useState('');
  const [p2Name, setP2Name] = useState('');
  const [p2Dpin, setP2Dpin] = useState('');
  const [p2Email, setP2Email] = useState('');
  const [dscPin, setDscPin] = useState('');
  const [created, setCreated] = useState<{ srn: string; llpin: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = llpName.trim().toUpperCase();
    if (!cleanName.endsWith('LLP') && !cleanName.endsWith('LIMITED LIABILITY PARTNERSHIP')) {
      toast({
        title: 'Invalid LLP Name',
        description: 'Proposed LLP name must end with "LLP" or "LIMITED LIABILITY PARTNERSHIP".',
        variant: 'destructive',
      });
      return;
    }
    const d1Err = validateFictionalDin(p1Dpin);
    const d2Err = validateFictionalDin(p2Dpin);
    if (d1Err || d2Err) {
      toast({
        title: 'Invalid Fictional DPIN',
        description: d1Err || d2Err || 'Use fictional 8-char alphanumeric DPINs like TEST0001.',
        variant: 'destructive',
      });
      return;
    }
    const e1Err = validateEmail(p1Email);
    const e2Err = validateEmail(p2Email);
    if (e1Err || e2Err) {
      toast({ title: 'Invalid Partner Email', description: e1Err || e2Err || '', variant: 'destructive' });
      return;
    }
    if (dscPin.trim() !== '123456') {
      toast({ title: 'Invalid Demo DSC PIN', description: 'Enter 123456 to submit FiLLiP.', variant: 'destructive' });
      return;
    }

    const res = onSubmitLlp({
      llpName: cleanName,
      nicCode,
      state,
      address: address.trim() || 'Kakkanad, Ernakulam, Kerala - 682030',
      contribution: Number(contribution) || 100000,
      partners: [
        { name: p1Name.trim().toUpperCase(), dpin: p1Dpin.trim().toUpperCase(), email: p1Email.trim() },
        { name: p2Name.trim().toUpperCase(), dpin: p2Dpin.trim().toUpperCase(), email: p2Email.trim() },
      ],
    });
    setCreated(res);

    // Auto-clear form inputs
    setLlpName('');
    setAddress('');
    setContribution('100000');
    setP1Name('');
    setP1Dpin('');
    setP1Email('');
    setP2Name('');
    setP2Dpin('');
    setP2Email('');
    setDscPin('');
  };

  return (
    <div className="border border-[#d8e0ea] bg-white">
      <div className="border-b border-[#d8e0ea] bg-[#003c71] px-4 py-2.5 text-[14px] font-semibold text-white">
        LLP e-Filing &mdash; Form FiLLiP (Form for Incorporation of Limited Liability Partnership)
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 p-4 text-[14px]">
        {created ? (
          <div className="border border-[#bbf7d0] bg-[#f0fdf4] p-3 text-[#15803d]">
            <strong>LLP Incorporated (Form 16 Issued)!</strong> Allotted LLPIN:{' '}
            <span className="font-mono font-bold">{created.llpin}</span> | SRN:{' '}
            <span className="font-mono font-bold">{created.srn}</span>. Added to{' '}
            <strong>Master Data</strong> &amp; <strong>Application History</strong>, and inputs
            cleared.
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold">
              1. Proposed LLP Name (must end with LLP) <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="text"
              value={llpName}
              onChange={(e) => setLlpName(e.target.value.toUpperCase())}
              placeholder="e.g. KERALA TAX ADVISORY LLP"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">2. NIC 2008 Main Activity</label>
            <select
              value={nicCode}
              onChange={(e) => setNicCode(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
            >
              {NIC_2008_DIVISIONS.map((n) => (
                <option key={n.code} value={n.code}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">3. State / RoC Jurisdiction</label>
            <input
              type="text"
              value={`${state} (${getRocForState(state)})`}
              onChange={(e) => setState(e.target.value.split(' (')[0] || 'Kerala')}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-[#f8fafc] px-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">4. Total Monetary Contribution (₹)</label>
            <input
              type="text"
              value={contribution}
              onChange={(e) => setContribution(e.target.value.replace(/[^0-9]/g, ''))}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-semibold">5. Registered Office Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 2nd Floor, MG Road, Ernakulam, Kochi, Kerala - 682016"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border border-[#e2e8f0] bg-[#f8fafc] p-3 md:grid-cols-2">
          <div className="space-y-2">
            <div className="font-bold text-[#003c71]">Designated Partner 1</div>
            <input
              type="text"
              value={p1Name}
              onChange={(e) => setP1Name(e.target.value)}
              placeholder="Full Name (e.g. ARJUN NAIR)"
              className="h-[38px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 uppercase"
            />
            <input
              type="text"
              value={p1Dpin}
              onChange={(e) => setP1Dpin(e.target.value.toUpperCase())}
              placeholder="Fictional DPIN (e.g. TEST0001)"
              maxLength={8}
              className="h-[38px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 font-mono uppercase"
            />
            <input
              type="email"
              value={p1Email}
              onChange={(e) => setP1Email(e.target.value)}
              placeholder="Email (e.g. arjun.nair.demo@taxbros.test)"
              className="h-[38px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
            />
          </div>
          <div className="space-y-2">
            <div className="font-bold text-[#003c71]">Designated Partner 2</div>
            <input
              type="text"
              value={p2Name}
              onChange={(e) => setP2Name(e.target.value)}
              placeholder="Full Name (e.g. MEERA MENON)"
              className="h-[38px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 uppercase"
            />
            <input
              type="text"
              value={p2Dpin}
              onChange={(e) => setP2Dpin(e.target.value.toUpperCase())}
              placeholder="Fictional DPIN (e.g. TEST0002)"
              maxLength={8}
              className="h-[38px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 font-mono uppercase"
            />
            <input
              type="email"
              value={p2Email}
              onChange={(e) => setP2Email(e.target.value)}
              placeholder="Email (e.g. meera.menon.demo@taxbros.test)"
              className="h-[38px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#e2e8f0] pt-3">
          <div className="w-[220px]">
            <label className="mb-1 block font-semibold">
              Demo DSC Token PIN (123456) <span className="text-[#c62828]">*</span>
            </label>
            <input
              type="password"
              value={dscPin}
              onChange={(e) => setDscPin(e.target.value)}
              placeholder="123456"
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] px-2.5 font-mono"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setLlpName('KERALA TAX ADVISORY LLP');
                setAddress('2nd Floor, MG Road, Ernakulam, Kochi, Kerala - 682016');
                setContribution('100000');
                setP1Name('ARJUN NAIR');
                setP1Dpin('TEST0001');
                setP1Email('arjun.nair.demo@taxbros.test');
                setP2Name('MEERA MENON');
                setP2Dpin('TEST0002');
                setP2Email('meera.menon.demo@taxbros.test');
                setDscPin('123456');
              }}
              className="h-[40px] rounded-[2px] border border-[#94a3b8] bg-white px-4 font-semibold uppercase text-[#334155]"
            >
              FILL DEMO LLP DATA
            </button>
            <button
              type="submit"
              className="h-[40px] rounded-[2px] bg-[#003c71] px-5 font-semibold uppercase text-white hover:bg-[#002b52]"
            >
              SUBMIT FORM FiLLiP (₹500)
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

// =============================================================================
// 4. ENQUIRE FEES — MCA V3 FEE & STAMP DUTY CALCULATOR (`fee-calculator`)
// =============================================================================
export function McaFeeCalculatorView() {
  const [formType, setFormType] = useState<'SPICE' | 'FILLIP' | 'INC20A' | 'DIR3KYC'>('SPICE');
  const [state, setState] = useState('Kerala');
  const [capital, setCapital] = useState(1000000);

  const spiceFees = computeMcaSpiceFees(capital, state);

  return (
    <div className="border border-[#d8e0ea] bg-white">
      <div className="flex items-center gap-2 border-b border-[#d8e0ea] bg-[#003c71] px-4 py-2.5 text-[14px] font-semibold text-white">
        <Calculator className="h-4 w-4" />
        Fee and Payment Services &mdash; Enquire Fees (MCA V3 Calculator)
      </div>
      <div className="space-y-4 p-4 text-[14px]">
        <div className="grid grid-cols-1 gap-4 border border-[#e2e8f0] bg-[#f8fafc] p-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block font-semibold">Select Form / Service</label>
            <select
              value={formType}
              onChange={(e) => setFormType(e.target.value as typeof formType)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
            >
              <option value="SPICE">SPICe+ (INC-32) — New Company Incorporation</option>
              <option value="FILLIP">FiLLiP — New LLP Incorporation</option>
              <option value="INC20A">Form INC-20A — Commencement of Business</option>
              <option value="DIR3KYC">Form DIR-3 KYC Web (On-time Filing)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">State of Registered Office</label>
            <select
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5"
            >
              <option value="Kerala">Kerala (RoC-Ernakulam)</option>
              <option value="Karnataka">Karnataka (RoC-Bangalore)</option>
              <option value="Tamil Nadu">Tamil Nadu (RoC-Chennai)</option>
              <option value="Maharashtra">Maharashtra (RoC-Mumbai)</option>
              <option value="Delhi">Delhi (RoC-Delhi)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Authorised Capital / Contribution (₹)</label>
            <input
              type="number"
              min={100000}
              step={100000}
              value={capital}
              onChange={(e) => setCapital(Number(e.target.value) || 0)}
              className="h-[40px] w-full rounded-[2px] border border-[#cbd5e1] bg-white px-2.5 font-mono"
            />
          </div>
        </div>

        <table className="w-full border-collapse border border-[#d8e0ea]">
          <thead>
            <tr className="bg-[#f1f5f9]">
              <th className="border border-[#d8e0ea] px-3 py-2 text-left">Fee / Stamp Duty Component</th>
              <th className="border border-[#d8e0ea] px-3 py-2 text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {formType === 'SPICE' ? (
              <>
                <tr>
                  <td className="border border-[#d8e0ea] px-3 py-2">
                    MCA Filing Fee (₹0 up to ₹15,00,000 Authorised Capital)
                  </td>
                  <td className="border border-[#d8e0ea] px-3 py-2 text-right font-mono">
                    {formatMcaRupee(spiceFees.mcaFilingFee)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#d8e0ea] px-3 py-2">
                    State Stamp Duty &mdash; e-MOA (INC-33) ({state})
                  </td>
                  <td className="border border-[#d8e0ea] px-3 py-2 text-right font-mono">
                    {formatMcaRupee(spiceFees.moaStampDuty)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#d8e0ea] px-3 py-2">
                    State Stamp Duty &mdash; e-AOA (INC-34) ({state})
                  </td>
                  <td className="border border-[#d8e0ea] px-3 py-2 text-right font-mono">
                    {formatMcaRupee(spiceFees.aoaStampDuty)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#d8e0ea] px-3 py-2">
                    Stamp Duty (INC-32) + PAN &amp; TAN Allotment Fee
                  </td>
                  <td className="border border-[#d8e0ea] px-3 py-2 text-right font-mono">
                    {formatMcaRupee(spiceFees.inc32StampDuty + spiceFees.panTanFee)}
                  </td>
                </tr>
                <tr className="bg-[#eef4fb] font-bold text-[#003c71]">
                  <td className="border border-[#d8e0ea] px-3 py-2">Total Payable</td>
                  <td className="border border-[#d8e0ea] px-3 py-2 text-right font-mono">
                    {formatMcaRupee(spiceFees.totalPayable)}
                  </td>
                </tr>
              </>
            ) : formType === 'FILLIP' ? (
              <tr className="bg-[#eef4fb] font-bold text-[#003c71]">
                <td className="border border-[#d8e0ea] px-3 py-2">
                  LLP Incorporation Fee (Contribution {formatMcaRupee(capital)})
                </td>
                <td className="border border-[#d8e0ea] px-3 py-2 text-right font-mono">
                  {formatMcaRupee(capital <= 100000 ? 500 : capital <= 500000 ? 2000 : 4000)}
                </td>
              </tr>
            ) : formType === 'INC20A' ? (
              <tr className="bg-[#eef4fb] font-bold text-[#003c71]">
                <td className="border border-[#d8e0ea] px-3 py-2">
                  Form INC-20A Normal Filing Fee (within 180 days)
                </td>
                <td className="border border-[#d8e0ea] px-3 py-2 text-right font-mono">
                  {formatMcaRupee(capital < 100000 ? 200 : capital < 500000 ? 300 : capital < 2500000 ? 400 : 500)}
                </td>
              </tr>
            ) : (
              <tr className="bg-[#eef4fb] font-bold text-[#15803d]">
                <td className="border border-[#d8e0ea] px-3 py-2">
                  Form DIR-3 KYC Web (Filed on or before 30th September)
                </td>
                <td className="border border-[#d8e0ea] px-3 py-2 text-right font-mono">₹0</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =============================================================================
// 5. ABOUT MCA & ACTS & RULES REFERENCE VIEWS (`about-mca`, `acts-rules`)
// =============================================================================
export function McaStaticReferenceView({ mode }: { mode: 'about-mca' | 'acts-rules' }) {
  return (
    <div className="border border-[#d8e0ea] bg-white">
      <div className="flex items-center gap-2 border-b border-[#d8e0ea] bg-[#003c71] px-4 py-2.5 text-[14px] font-semibold text-white">
        <ShieldCheck className="h-4 w-4" />
        {mode === 'about-mca'
          ? 'About Ministry of Corporate Affairs (MCA21 V3)'
          : 'Acts, Rules & E-Book Reference (Companies Act, 2013 & LLP Act, 2008)'}
      </div>
      <div className="space-y-3 p-5 text-[14px] leading-relaxed text-[#334155]">
        {mode === 'about-mca' ? (
          <>
            <p>
              The <strong>Ministry of Corporate Affairs (MCA)</strong> is primarily concerned with
              administration of the <strong>Companies Act, 2013</strong>, the{' '}
              <strong>Limited Liability Partnership Act, 2008</strong>, and the{' '}
              <strong>Insolvency and Bankruptcy Code, 2016</strong>.
            </p>
            <p>
              Under <strong>MCA21 Version 3.0</strong>, all major incorporation and compliance forms
              (SPICe+, e-MOA, e-AOA, AGILE-PRO-S, FiLLiP, INC-20A, DIR-3 KYC) are web-based with
              real-time pre-scrutiny and centralised tracking under <strong>My Application</strong>.
            </p>
          </>
        ) : (
          <ul className="space-y-2">
            {[
              'Companies Act, 2013 — Section 7 (Incorporation of Company) & Section 10A (Commencement of Business — INC-20A)',
              'Companies (Incorporation) Rules, 2014 — Rule 8 (Name Availability), Rule 18 (Form INC-11 COI), Rule 38 (SPICe+)',
              'Companies (Appointment and Qualification of Directors) Rules, 2014 — Rule 12A (DIR-3 KYC Web)',
              'Limited Liability Partnership Act, 2008 — Form FiLLiP & Form 16 Certificate of Incorporation',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#003c71]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
