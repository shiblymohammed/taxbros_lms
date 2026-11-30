'use client';

import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export interface HsnOrSacItem {
  code: string;
  description: string;
}

export interface GoodsAndServicesState {
  activeSubTab: 'goods' | 'services';
  goods: HsnOrSacItem[];
  services: HsnOrSacItem[];
  saved: boolean;
}

export const DEFAULT_GOODS_SERVICES_STATE: GoodsAndServicesState = {
  activeSubTab: 'goods',
  goods: [],
  services: [],
  saved: false,
};

export const HSN_COMMODITIES_CATALOG: HsnOrSacItem[] = [
  { code: '0901', description: 'Coffee, whether or not roasted or decaffeinated' },
  { code: '0902', description: 'Tea, whether or not flavoured' },
  { code: '0904', description: 'Pepper, dried or crushed Capsicum / Spices' },
  { code: '1006', description: 'Rice' },
  { code: '1101', description: 'Wheat or meslin flour' },
  { code: '1513', description: 'Coconut (copra), palm kernel or babassu oil' },
  { code: '1701', description: 'Cane or beet sugar' },
  { code: '1905', description: 'Bread, pastry, cakes, biscuits and other bakers wares' },
  { code: '2106', description: 'Food preparations not elsewhere specified' },
  { code: '2523', description: 'Portland cement, aluminous cement, slag cement' },
  { code: '2710', description: 'Petroleum oils and lubricating preparations' },
  { code: '3004', description: 'Medicaments (Pharmaceutical products) for retail sale' },
  { code: '3304', description: 'Beauty or make-up preparations and skin-care preparations' },
  { code: '3401', description: 'Soap and organic surface-active products' },
  { code: '3923', description: 'Plastic articles for the conveyance or packing of goods' },
  { code: '3926', description: 'Other articles of plastics' },
  { code: '4011', description: 'New pneumatic tyres, of rubber' },
  { code: '4202', description: 'Trunks, suit-cases, handbags, wallets and bags' },
  { code: '4819', description: 'Cartons, boxes, cases, bags of paper or paperboard' },
  { code: '4901', description: 'Printed books, brochures, leaflets' },
  { code: '5208', description: 'Woven fabrics of cotton' },
  { code: '6109', description: 'T-shirts, singlets and other vests, knitted or crocheted' },
  { code: '6203', description: 'Mens or boys suits, jackets, blazers, trousers' },
  { code: '6204', description: 'Womens or girls suits, dresses, skirts, trousers' },
  { code: '6403', description: 'Footwear with outer soles of rubber, plastics or leather' },
  { code: '6907', description: 'Ceramic flags and paving, hearth or wall tiles' },
  { code: '7113', description: 'Articles of jewellery of precious metal' },
  { code: '7214', description: 'Other bars and rods of iron or non-alloy steel' },
  { code: '7308', description: 'Structures and parts of structures of iron or steel' },
  { code: '7323', description: 'Table, kitchen or other household articles of iron or steel' },
  { code: '8415', description: 'Air conditioning machines' },
  { code: '8443', description: 'Printers, copying machines and facsimile machines' },
  { code: '8471', description: 'Automatic data processing machines (Computers & Laptops)' },
  { code: '8504', description: 'Electrical transformers, static converters (UPS / Chargers)' },
  { code: '8517', description: 'Telephone sets, smartphones and network equipment' },
  { code: '8528', description: 'Monitors and projectors; television receivers' },
  { code: '8544', description: 'Insulated wire, cable and other insulated electric conductors' },
  { code: '8708', description: 'Parts and accessories of motor vehicles' },
  { code: '9018', description: 'Instruments and appliances used in medical/surgical sciences' },
  { code: '9403', description: 'Other furniture and parts thereof' },
];

export const SAC_SERVICES_CATALOG: HsnOrSacItem[] = [
  { code: '995411', description: 'Construction services of single dwelling or multi-dwelling residential buildings' },
  { code: '995413', description: 'Construction services of industrial buildings' },
  { code: '995461', description: 'Electrical installation services' },
  { code: '996111', description: 'Services provided for a fee or commission on wholesale trade' },
  { code: '996211', description: 'Services provided for a fee or commission on retail trade' },
  { code: '996311', description: 'Room or unit accommodation services provided by Hotels, Inn, Guest House' },
  { code: '996331', description: 'Services provided by restaurants, cafes and similar eating facilities' },
  { code: '996511', description: 'Road transport services of Goods including letters, parcels (GTA)' },
  { code: '996729', description: 'Other storage and warehousing services' },
  { code: '996812', description: 'Courier services' },
  { code: '997119', description: 'Other financial services' },
  { code: '997212', description: 'Rental or leasing services involving own or leased non-residential property' },
  { code: '997314', description: 'Leasing or rental services concerning computers without operator' },
  { code: '998211', description: 'Legal advisory and representation services' },
  { code: '998221', description: 'Financial auditing services' },
  { code: '998222', description: 'Accounting and bookkeeping services' },
  { code: '998231', description: 'Corporate tax consulting and preparation services' },
  { code: '998311', description: 'Management consulting and management services' },
  { code: '998312', description: 'Business consulting services including public relations services' },
  { code: '998313', description: 'Information technology (IT) consulting and support services' },
  { code: '998314', description: 'Information technology (IT) design and development services' },
  { code: '998315', description: 'Hosting and information technology (IT) infrastructure provisioning services' },
  { code: '998321', description: 'Architectural advisory and design services' },
  { code: '998331', description: 'Engineering advisory services' },
  { code: '998361', description: 'Advertising Services' },
  { code: '998362', description: 'Purchase or sale of advertising space or time, on commission' },
  { code: '998381', description: 'Portrait photography and videography services' },
  { code: '998399', description: 'Other professional, technical and business services' },
  { code: '998513', description: 'Contract staffing / manpower supply services' },
  { code: '998533', description: 'General cleaning services' },
  { code: '998552', description: 'Reservation services for accommodation, tour operator services' },
  { code: '998599', description: 'Other support services n.e.c.' },
  { code: '998717', description: 'Maintenance and repair services of computers and peripheral equipment' },
  { code: '999293', description: 'Commercial training and coaching services' },
  { code: '999612', description: 'Motion picture, video and television programme production services' },
];

interface GstGoodsServicesTabProps {
  state: GoodsAndServicesState;
  onChange: (updater: (prev: GoodsAndServicesState) => GoodsAndServicesState) => void;
  onBack: () => void;
  onSaveAndContinue: () => void;
}

export function GstGoodsServicesTab({
  state,
  onChange,
  onBack,
  onSaveAndContinue,
}: GstGoodsServicesTabProps) {
  const { toast } = useToast();
  const [goodsQuery, setGoodsQuery] = useState('');
  const [servicesQuery, setServicesQuery] = useState('');
  const [goodsDropdownOpen, setGoodsDropdownOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);

  const isGoods = state.activeSubTab === 'goods';

  const filteredGoods = useMemo(() => {
    const q = goodsQuery.trim().toLowerCase();
    const available = HSN_COMMODITIES_CATALOG.filter(
      (item) => !state.goods.some((g) => g.code === item.code),
    );
    if (!q) return available.slice(0, 10);
    return available
      .filter(
        (item) =>
          item.code.toLowerCase().includes(q) || item.description.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [goodsQuery, state.goods]);

  const filteredServices = useMemo(() => {
    const q = servicesQuery.trim().toLowerCase();
    const available = SAC_SERVICES_CATALOG.filter(
      (item) => !state.services.some((s) => s.code === item.code),
    );
    if (!q) return available.slice(0, 10);
    return available
      .filter(
        (item) =>
          item.code.toLowerCase().includes(q) || item.description.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [servicesQuery, state.services]);

  const addGoodsItem = (item: HsnOrSacItem) => {
    if (state.goods.length >= 5) {
      toast({
        title: 'Maximum 5 Commodities',
        description: 'You can specify up to top 5 Goods / Commodities.',
        variant: 'destructive',
      });
      return;
    }
    onChange((prev) => ({
      ...prev,
      goods: [...prev.goods, item],
    }));
    setGoodsQuery('');
    setGoodsDropdownOpen(false);
  };

  const addServiceItem = (item: HsnOrSacItem) => {
    if (state.services.length >= 5) {
      toast({
        title: 'Maximum 5 Services',
        description: 'You can specify up to top 5 Services.',
        variant: 'destructive',
      });
      return;
    }
    onChange((prev) => ({
      ...prev,
      services: [...prev.services, item],
    }));
    setServicesQuery('');
    setServicesDropdownOpen(false);
  };

  const handleSaveAndContinue = () => {
    onChange((prev) => ({ ...prev, saved: true }));
    toast({
      title: 'Goods and Services Saved',
      description: 'Proceeding to State Specific Information.',
    });
    onSaveAndContinue();
  };

  return (
    <div>
      {/* Goods | Services Sub-Tabs (matches Images 1, 2, 3) */}
      <div className="flex border-b border-[#e2e2e2]">
        <button
          type="button"
          onClick={() => onChange((prev) => ({ ...prev, activeSubTab: 'goods' }))}
          className={`px-6 py-2.5 text-[14px] transition-colors ${
            isGoods
              ? 'border-b-[2.5px] border-[#1aa89c] font-normal text-[#222222]'
              : 'text-[#165996] hover:bg-[#f4f4f4]'
          }`}
        >
          Goods
        </button>
        <button
          type="button"
          onClick={() => onChange((prev) => ({ ...prev, activeSubTab: 'services' }))}
          className={`px-6 py-2.5 text-[14px] transition-colors ${
            !isGoods
              ? 'border-b-[2.5px] border-[#1aa89c] font-normal text-[#222222]'
              : 'text-[#165996] hover:bg-[#f4f4f4]'
          }`}
        >
          Services
        </button>
      </div>

      {isGoods ? (
        /* ================================================================= */
        /* GOODS SUB-TAB (Image 1)                                           */
        /* ================================================================= */
        <div className="mt-4">
          <div className="border-b border-[#dcdcdc] pb-2">
            <h2 className="text-[18px] font-normal text-[#0b1e59]">
              Details of Goods / Commodities supplied by the business
            </h2>
          </div>

          <div className="border-b border-[#dcdcdc] py-3 text-[13.5px] text-[#111111]">
            Please specify top 5 Commodities
          </div>

          <div className="relative mt-6 max-w-[465px]">
            <label
              htmlFor="hsn-search-input"
              className="mb-2 block text-[13.5px] text-[#222222]"
            >
              Search HSN Chapter by Name or Code
            </label>
            <input
              id="hsn-search-input"
              type="text"
              value={goodsQuery}
              onFocus={() => setGoodsDropdownOpen(true)}
              onBlur={() => setTimeout(() => setGoodsDropdownOpen(false), 180)}
              onChange={(e) => {
                setGoodsQuery(e.target.value);
                setGoodsDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filteredGoods.length > 0) {
                    addGoodsItem(filteredGoods[0]);
                  } else if (/^\d{2,8}$/.test(goodsQuery.trim())) {
                    addGoodsItem({
                      code: goodsQuery.trim(),
                      description: `HSN Commodity (${goodsQuery.trim()})`,
                    });
                  }
                }
              }}
              placeholder="Search HSN Chapter"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
            />

            {goodsDropdownOpen && (filteredGoods.length > 0 || /^\d{2,8}$/.test(goodsQuery.trim())) && (
              <ul className="absolute z-20 mt-0.5 max-h-60 w-full overflow-y-auto border border-[#cccccc] bg-white shadow-md">
                {filteredGoods.map((item) => (
                  <li key={item.code}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        addGoodsItem(item);
                      }}
                      className="flex w-full items-start gap-2 border-b border-[#f0f0f0] px-3 py-2 text-left text-[13px] text-[#222222] hover:bg-[#eef4fb]"
                    >
                      <span className="shrink-0 font-mono font-semibold text-[#0b1e59]">
                        {item.code}
                      </span>
                      <span>— {item.description}</span>
                    </button>
                  </li>
                ))}
                {filteredGoods.length === 0 && /^\d{2,8}$/.test(goodsQuery.trim()) && (
                  <li>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        addGoodsItem({
                          code: goodsQuery.trim(),
                          description: `Custom HSN Commodity (${goodsQuery.trim()})`,
                        });
                      }}
                      className="w-full px-3 py-2 text-left text-[13px] text-[#165996] hover:bg-[#eef4fb]"
                    >
                      Add HSN Code <strong>{goodsQuery.trim()}</strong>
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>

          {state.goods.length > 0 && (
            <div className="mt-7">
              <h3 className="mb-2 text-[17px] font-normal text-[#0b1e59]">
                List of Goods / Commodities
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#cccccc] text-[#111111]">
                      <th className="py-3 pr-4 pl-2 font-bold">Sl No</th>
                      <th className="px-4 py-3 font-bold">HSN Code</th>
                      <th className="px-4 py-3 font-bold">Description of Goods</th>
                      <th className="px-4 py-3 font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.goods.map((item, idx) => (
                      <tr key={item.code} className="border-b border-[#eeeeee] text-[#222222]">
                        <td className="py-3.5 pr-4 pl-2">{idx + 1}</td>
                        <td className="px-4 py-3.5">{item.code}</td>
                        <td className="px-4 py-3.5">{item.description}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                goods: prev.goods.filter((g) => g.code !== item.code),
                              }))
                            }
                            className="inline-flex h-[32px] items-center gap-1.5 rounded-[2px] bg-[#d93732] px-3 text-xs font-medium uppercase text-white hover:bg-[#be2c27]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            DELETE
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ================================================================= */
        /* SERVICES SUB-TAB (Images 2 & 3)                                   */
        /* ================================================================= */
        <div className="mt-4">
          <div className="border-b border-[#dcdcdc] pb-2">
            <h2 className="text-[18px] font-normal text-[#0b1e59]">
              Details of Services offered by the Business
            </h2>
          </div>

          <div className="border-b border-[#dcdcdc] py-3 text-[13.5px] text-[#111111]">
            Please specify top 5 Services
          </div>

          <div className="relative mt-6 max-w-[465px]">
            <label
              htmlFor="sac-search-input"
              className="mb-2 block text-[13.5px] text-[#222222]"
            >
              Search by Name or Code
            </label>
            <input
              id="sac-search-input"
              type="text"
              value={servicesQuery}
              onFocus={() => setServicesDropdownOpen(true)}
              onBlur={() => setTimeout(() => setServicesDropdownOpen(false), 180)}
              onChange={(e) => {
                setServicesQuery(e.target.value);
                setServicesDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filteredServices.length > 0) {
                    addServiceItem(filteredServices[0]);
                  } else if (/^99\d{2,4}$/.test(servicesQuery.trim())) {
                    addServiceItem({
                      code: servicesQuery.trim(),
                      description: `Service Classification (${servicesQuery.trim()})`,
                    });
                  }
                }
              }}
              placeholder="Search Service Classification Code"
              className="h-[38px] w-full border border-[#cccccc] bg-white px-3 text-[13.5px] text-[#333333] placeholder:text-[#999999] focus:border-[#66afe9] focus:outline-none"
            />

            {servicesDropdownOpen &&
              (filteredServices.length > 0 || /^99\d{2,4}$/.test(servicesQuery.trim())) && (
                <ul className="absolute z-20 mt-0.5 max-h-60 w-full overflow-y-auto border border-[#cccccc] bg-white shadow-md">
                  {filteredServices.map((item) => (
                    <li key={item.code}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addServiceItem(item);
                        }}
                        className="flex w-full items-start gap-2 border-b border-[#f0f0f0] px-3 py-2 text-left text-[13px] text-[#222222] hover:bg-[#eef4fb]"
                      >
                        <span className="shrink-0 font-mono font-semibold text-[#0b1e59]">
                          {item.code}
                        </span>
                        <span>— {item.description}</span>
                      </button>
                    </li>
                  ))}
                  {filteredServices.length === 0 && /^99\d{2,4}$/.test(servicesQuery.trim()) && (
                    <li>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addServiceItem({
                            code: servicesQuery.trim(),
                            description: `Service Classification (${servicesQuery.trim()})`,
                          });
                        }}
                        className="w-full px-3 py-2 text-left text-[13px] text-[#165996] hover:bg-[#eef4fb]"
                      >
                        Add SAC Code <strong>{servicesQuery.trim()}</strong>
                      </button>
                    </li>
                  )}
                </ul>
              )}
          </div>

          {state.services.length > 0 && (
            <div className="mt-7">
              <h3 className="mb-2 text-[17px] font-normal text-[#0b1e59]">List of Services</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#cccccc] text-[#111111]">
                      <th className="py-3 pr-4 pl-2 font-bold">Sl No</th>
                      <th className="px-4 py-3 font-bold">Service Classification Code</th>
                      <th className="px-4 py-3 font-bold">Description of Services</th>
                      <th className="px-4 py-3 font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.services.map((item, idx) => (
                      <tr key={item.code} className="border-b border-[#eeeeee] text-[#222222]">
                        <td className="py-3.5 pr-4 pl-2">{idx + 1}</td>
                        <td className="px-4 py-3.5">{item.code}</td>
                        <td className="px-4 py-3.5">{item.description}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                services: prev.services.filter((s) => s.code !== item.code),
                              }))
                            }
                            className="inline-flex h-[32px] items-center gap-1.5 rounded-[2px] bg-[#d93732] px-3 text-xs font-medium uppercase text-white hover:bg-[#be2c27]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            DELETE
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Action Buttons (Images 1 & 2) */}
      <div className="mt-12 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="h-[40px] min-w-[96px] border border-[#888888] bg-white px-6 text-[13.5px] uppercase text-[#111111] hover:bg-gray-50"
        >
          BACK
        </button>
        <button
          type="button"
          onClick={handleSaveAndContinue}
          className="h-[40px] bg-[#1f3b6d] px-6 text-[13.5px] uppercase tracking-wide text-white hover:bg-[#162b52]"
        >
          SAVE &amp; CONTINUE
        </button>
      </div>
    </div>
  );
}
