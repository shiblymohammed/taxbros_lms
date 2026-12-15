'use client';

/**
 * Header, menu bar and footer of the GST practice portal.
 *
 * Layout, colours and sizes follow the public pages of the real GST portal
 * (header #0B1E59, menu bar #2C4E86 with #17C4BB active item, two-row Services
 * menu, footer #14315D), but the page is always labelled as a practice portal
 * and carries no government emblem or GSTN branding.
 */

import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Landmark, LogOut } from 'lucide-react';

export type GstChromeTarget =
  | 'portal-home'
  | 'taxpayer-dashboard'
  | 'returns-dashboard'
  | 'gstr-1'
  | 'gstr-2b'
  | 'gstr-3b'
  | 'create-challan'
  | 'challan-history'
  | 'taxpayer-profile'
  | 'ledgers'
  | 'eway-bill'
  | 'e-invoice'
  | 'reg-services'
  | 'track-status'
  | 'search-taxpayer'
  | 'new-registration'
  | 'saved-applications';

interface MenuLink {
  label: string;
  /** Screen to open. Without one the item is not part of the practice portal. */
  target?: GstChromeTarget;
  /** Runs instead of navigating, e.g. to refresh the captcha first. */
  onSelect?: () => void;
}

interface MenuCategory {
  label: string;
  /** Opens a screen directly, as e-Way Bill System and Track Application Status do. */
  target?: GstChromeTarget;
  links?: MenuLink[];
}

type DropdownKey = 'services' | 'search' | 'downloads';

const SERVICES_GROUP_VIEWS = new Set<string>([
  'new-registration',
  'verify-otp',
  'trn-generated',
  'trn-login',
  'trn-otp',
  'returns-dashboard',
  'gstr-1',
  'gstr-2b',
  'gstr-3b',
  'create-challan',
  'challan-history',
  'ledgers',
  'eway-bill',
  'reg-services',
  'track-status',
]);

const MENU_ITEM =
  'flex items-center whitespace-nowrap border-r border-[#475F82] py-[15px] pl-5 pr-[18px] text-[14px] transition-colors';
const MENU_ITEM_IDLE = 'text-white hover:bg-[#17C4BB] hover:text-[#0B1E59]';
const MENU_ITEM_ACTIVE = 'bg-[#17C4BB] text-[#0B1E59]';

function Caret() {
  return (
    <svg aria-hidden="true" viewBox="0 0 8 4" className="ml-1.5 h-1 w-2 fill-current">
      <path d="M0 0h8L4 4z" />
    </svg>
  );
}

export function GstPortalHeader({
  currentView,
  isLoggedIn,
  isTrnSession,
  profileName,
  profileGstin,
  hasSavedApplications,
  servicesOpen,
  onServicesOpenChange,
  onNavigate,
  onLogin,
  onTrnLogin,
  onLogout,
  onUnavailable,
  onTextSize,
}: {
  currentView: string;
  isLoggedIn: boolean;
  isTrnSession: boolean;
  profileName: string;
  profileGstin: string;
  hasSavedApplications: boolean;
  servicesOpen: boolean;
  onServicesOpenChange: (open: boolean) => void;
  onNavigate: (target: GstChromeTarget) => void;
  onLogin: () => void;
  onTrnLogin: () => void;
  onLogout: () => void;
  onUnavailable: (feature: string) => void;
  onTextSize: (step: -1 | 0 | 1) => void;
}) {
  const navRef = useRef<HTMLElement | null>(null);
  const [otherOpen, setOtherOpen] = useState<Exclude<DropdownKey, 'services'> | null>(null);
  const [activeCategory, setActiveCategory] = useState(0);
  const openDropdown: DropdownKey | null = servicesOpen ? 'services' : otherOpen;

  const closeAll = () => {
    onServicesOpenChange(false);
    setOtherOpen(null);
  };

  const toggleDropdown = (key: DropdownKey) => {
    const next = openDropdown === key ? null : key;
    onServicesOpenChange(next === 'services');
    setOtherOpen(next === 'search' || next === 'downloads' ? next : null);
    setActiveCategory(0);
  };

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        onServicesOpenChange(false);
        setOtherOpen(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [onServicesOpenChange]);

  const servicesCategories: MenuCategory[] = [
    {
      label: 'Registration',
      links: [
        { label: 'New Registration', target: 'new-registration' },
        { label: 'Temporary Reference Number (TRN) Login', onSelect: onTrnLogin },
        { label: 'Track Application Status', target: 'track-status' },
        { label: 'Amendment of Registration Core Fields', target: 'reg-services' },
        { label: 'Amendment of Registration Non - Core Fields', target: 'reg-services' },
        { label: 'Application for Cancellation of Registration', target: 'reg-services' },
        ...(hasSavedApplications
          ? [{ label: 'My Saved Applications', target: 'saved-applications' as const }]
          : []),
      ],
    },
    {
      label: 'Ledgers',
      links: [
        { label: 'Electronic Cash Ledger', target: 'ledgers' },
        { label: 'Electronic Credit Ledger', target: 'ledgers' },
        { label: 'Electronic Liability Register', target: 'ledgers' },
      ],
    },
    {
      label: 'Returns',
      links: [
        { label: 'Returns Dashboard', target: 'returns-dashboard' },
        { label: 'GSTR-1 (Details of Outward Supplies)', target: 'gstr-1' },
        { label: 'GSTR-2B (Auto-drafted ITC Statement)', target: 'gstr-2b' },
        { label: 'GSTR-3B (Monthly Return)', target: 'gstr-3b' },
      ],
    },
    {
      label: 'Payments',
      links: [
        { label: 'Create Challan', target: 'create-challan' },
        { label: 'Challan History', target: 'challan-history' },
      ],
    },
    {
      label: 'User Services',
      links: [
        ...(hasSavedApplications
          ? [{ label: 'My Saved Applications', target: 'saved-applications' as const }]
          : []),
        { label: 'View Profile', target: 'taxpayer-profile' },
        { label: 'Furnish Letter of Undertaking (LUT)', target: 'reg-services' },
        { label: 'Search Taxpayer by GSTIN/UIN', target: 'search-taxpayer' },
      ],
    },
    { label: 'e-Way Bill System', target: 'eway-bill' },
    { label: 'Track Application Status', target: 'track-status' },
  ];

  const searchCategories: MenuCategory[] = [
    { label: 'Search by GSTIN/UIN', target: 'search-taxpayer' },
    { label: 'Search by PAN' },
    { label: 'Search Temporary ID' },
    { label: 'Search Composition Taxpayer' },
  ];

  const downloadCategories: MenuCategory[] = [
    { label: 'Offline Tools' },
    { label: 'GST Statistics' },
  ];

  const categories =
    openDropdown === 'services'
      ? servicesCategories
      : openDropdown === 'search'
        ? searchCategories
        : openDropdown === 'downloads'
          ? downloadCategories
          : [];
  const shownCategory = categories[activeCategory];

  const choose = (item: MenuLink | MenuCategory) => {
    closeAll();
    if ('onSelect' in item && item.onSelect) {
      item.onSelect();
    } else if (item.target) {
      onNavigate(item.target);
    } else {
      onUnavailable(item.label);
    }
  };

  const homeActive = currentView === 'portal-home';
  const dashboardActive =
    currentView === 'taxpayer-dashboard' ||
    currentView === 'saved-applications' ||
    currentView === 'part-b' ||
    currentView === 'acknowledgement';
  const servicesActive = openDropdown === 'services' || SERVICES_GROUP_VIEWS.has(currentView);
  const showDashboard = isLoggedIn || isTrnSession;

  return (
    <header className="bg-[#0B1E59] text-white">
      {/* Accessibility strip, as on the real portal */}
      <div className="mx-auto flex w-full max-w-[1170px] items-center justify-end gap-3 px-[15px] pt-1.5 text-[11px] text-white">
        <a href="#gst-portal-content" className="hover:underline">
          Skip to Main Content
        </a>
        <span className="flex items-center gap-2">
          <button type="button" onClick={() => onTextSize(1)} title="Increase text size">
            A<sup>+</sup>
          </button>
          <button type="button" onClick={() => onTextSize(0)} title="Normal text size">
            A
          </button>
          <button type="button" onClick={() => onTextSize(-1)} title="Decrease text size">
            A<sup>-</sup>
          </button>
        </span>
      </div>

      {/* Branding and Register / Login */}
      <div className="mx-auto flex w-full max-w-[1170px] flex-wrap items-center justify-between gap-4 px-[15px] pb-3 pt-1">
        <button
          type="button"
          onClick={() => onNavigate('portal-home')}
          className="flex items-center gap-4 text-left focus:outline-none"
          aria-label="GST Practice Portal home"
        >
          <span className="flex h-[64px] w-[48px] shrink-0 flex-col items-center justify-center">
            <Landmark className="h-9 w-9 stroke-[1.5]" />
            <span className="mt-0.5 text-[7px] font-bold tracking-wider text-[#f5c26b]">
              PRACTICE
            </span>
          </span>
          <span>
            <span className="flex flex-wrap items-center gap-2.5">
              <span
                className="text-[24px] font-medium leading-tight sm:text-[32px]"
                style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}
              >
                Goods and Services Tax
              </span>
              <span className="rounded-[3px] border border-[#f5c26b]/80 bg-[#f5c26b]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f5c26b]">
                Practice Portal
              </span>
            </span>
            <span className="mt-0.5 block text-[14px] font-medium sm:text-[20px]">
              Government of India, States and Union Territories
            </span>
          </span>
        </button>

        {showDashboard ? (
          <div className="flex items-center gap-3">
            {!isTrnSession && (
              <button
                type="button"
                onClick={() => onNavigate('taxpayer-profile')}
                title="My Profile"
                className="hidden text-right text-[12px] leading-tight hover:underline sm:block"
              >
                <span className="block font-bold">{profileName}</span>
                <span className="block font-mono text-[11px] text-[#bed2dd]">{profileGstin}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] border border-white bg-white px-[15px] text-[14px] font-bold uppercase text-[#2C4E86] hover:bg-gray-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('new-registration')}
              className="inline-flex h-[34px] items-center rounded-[4px] border border-white bg-white px-[15px] text-[14px] font-bold uppercase text-[#2C4E86] hover:bg-gray-100"
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => onUnavailable('Multi-State Registration')}
              className="hidden h-[34px] items-center rounded-[4px] border border-white bg-white px-[15px] text-[14px] font-bold uppercase text-[#2C4E86] hover:bg-gray-100 md:inline-flex"
            >
              Multi-State Registration
            </button>
            <button
              type="button"
              onClick={onLogin}
              className="inline-flex h-[34px] items-center rounded-[4px] border border-white bg-white px-[15px] text-[14px] font-bold uppercase text-[#2C4E86] hover:bg-gray-100"
            >
              Login
            </button>
          </div>
        )}
      </div>

      {/* Menu bar */}
      <nav
        ref={navRef}
        aria-label="GST Portal menu"
        className="relative border-y border-[#243F6D] bg-[#2C4E86]"
      >
        <div className="mx-auto flex w-full max-w-[1170px] items-stretch overflow-x-auto px-[15px]">
          {showDashboard ? (
            <button
              type="button"
              onClick={() => {
                closeAll();
                onNavigate(isTrnSession ? 'saved-applications' : 'taxpayer-dashboard');
              }}
              className={`${MENU_ITEM} ${dashboardActive ? MENU_ITEM_ACTIVE : MENU_ITEM_IDLE}`}
            >
              Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                closeAll();
                onNavigate('portal-home');
              }}
              className={`${MENU_ITEM} ${homeActive ? MENU_ITEM_ACTIVE : MENU_ITEM_IDLE}`}
            >
              Home
            </button>
          )}
          <button
            type="button"
            aria-expanded={openDropdown === 'services'}
            onClick={() => toggleDropdown('services')}
            className={`${MENU_ITEM} ${servicesActive ? MENU_ITEM_ACTIVE : MENU_ITEM_IDLE}`}
          >
            Services
            <Caret />
          </button>
          <button
            type="button"
            onClick={() => {
              closeAll();
              onUnavailable('GST Law');
            }}
            className={`${MENU_ITEM} ${MENU_ITEM_IDLE}`}
          >
            GST Law
          </button>
          <button
            type="button"
            aria-expanded={openDropdown === 'downloads'}
            onClick={() => toggleDropdown('downloads')}
            className={`${MENU_ITEM} ${openDropdown === 'downloads' ? MENU_ITEM_ACTIVE : MENU_ITEM_IDLE}`}
          >
            Downloads
            <Caret />
          </button>
          <button
            type="button"
            aria-expanded={openDropdown === 'search'}
            onClick={() => toggleDropdown('search')}
            className={`${MENU_ITEM} ${
              openDropdown === 'search' || currentView === 'search-taxpayer'
                ? MENU_ITEM_ACTIVE
                : MENU_ITEM_IDLE
            }`}
          >
            Search Taxpayer
            <Caret />
          </button>
          <button
            type="button"
            onClick={() => {
              closeAll();
              onUnavailable('Help and Taxpayer Facilities');
            }}
            className={`${MENU_ITEM} ${MENU_ITEM_IDLE}`}
          >
            Help and Taxpayer Facilities
          </button>
          <button
            type="button"
            onClick={() => {
              closeAll();
              onNavigate('e-invoice');
            }}
            className={`${MENU_ITEM} ${
              currentView === 'e-invoice' ? MENU_ITEM_ACTIVE : MENU_ITEM_IDLE
            }`}
          >
            e-Invoice
          </button>
          <button
            type="button"
            onClick={() => {
              closeAll();
              onUnavailable('News and Updates');
            }}
            className={`${MENU_ITEM} ${MENU_ITEM_IDLE}`}
          >
            News and Updates
          </button>
        </div>

        {/* Dropdown: a light second row of categories, then a white panel of links */}
        {openDropdown && (
          <div className="absolute inset-x-0 top-full z-40">
            <div className="mx-auto w-full max-w-[1170px] px-[15px]">
              <ul className="flex flex-wrap border border-black/15 bg-[#EBF0F2] text-[14px]">
                {categories.map((category, index) => {
                  const selected = index === activeCategory && Boolean(category.links);
                  return (
                    <li key={category.label}>
                      <button
                        type="button"
                        onMouseEnter={() => category.links && setActiveCategory(index)}
                        onFocus={() => category.links && setActiveCategory(index)}
                        onClick={() =>
                          category.links ? setActiveCategory(index) : choose(category)
                        }
                        className={`px-[15px] py-[10px] text-[#0B1E59] hover:bg-[#f5f5f5] ${
                          selected ? 'bg-[#f5f5f5]' : ''
                        }`}
                      >
                        {category.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {shownCategory?.links && (
                <ul className="grid grid-cols-1 bg-white py-1 text-[14px] shadow-[0_6px_10px_0_#888888] sm:grid-cols-2">
                  {shownCategory.links.map((link) => (
                    <li key={link.label} className="py-[3px]">
                      <button
                        type="button"
                        onClick={() => choose(link)}
                        className="px-[15px] py-[6px] text-left text-[#0B1E59] hover:underline"
                      >
                        {link.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}

export function GstPortalBreadcrumbs({
  crumbs,
}: {
  crumbs: { label: string; onClick?: () => void }[];
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1170px] items-center justify-between px-[15px] py-2 text-[14px]">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[#212121]">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1">
              {crumb.onClick && !isLast ? (
                <button
                  type="button"
                  onClick={crumb.onClick}
                  className="text-[#337ab7] hover:underline focus:underline focus:outline-none"
                >
                  {crumb.label}
                </button>
              ) : (
                <span className={isLast ? 'text-[#212121]' : 'text-[#337ab7]'}>{crumb.label}</span>
              )}
              {!isLast && <ChevronRight className="h-3 w-3 text-[#999999]" />}
            </span>
          );
        })}
      </nav>
      <span className="inline-flex items-center gap-1 text-[14px] text-[#212121]">
        <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 fill-[#212121]">
          <path d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0Zm5.9 7.2h-2.4a12 12 0 0 0-1-4.6 6.4 6.4 0 0 1 3.4 4.6ZM8 1.6c.7.9 1.6 2.8 1.8 5.6H6.2C6.4 4.4 7.3 2.5 8 1.6ZM5.5 2.6a12 12 0 0 0-1 4.6H2.1a6.4 6.4 0 0 1 3.4-4.6ZM2.1 8.8h2.4a12 12 0 0 0 1 4.6 6.4 6.4 0 0 1-3.4-4.6ZM8 14.4c-.7-.9-1.6-2.8-1.8-5.6h3.6c-.2 2.8-1.1 4.7-1.8 5.6Zm2.5-1a12 12 0 0 0 1-4.6h2.4a6.4 6.4 0 0 1-3.4 4.6Z" />
        </svg>
        English
      </span>
    </div>
  );
}

const FOOTER_COLUMNS: { heading: string; items: string[] }[] = [
  { heading: 'About GST', items: ['GST Council Structure', 'GST History'] },
  {
    heading: 'Website Policies',
    items: ['Website Policy', 'Terms and Conditions', 'Hyperlink Policy', 'Disclaimer'],
  },
  {
    heading: 'Related Sites',
    items: ['Central Board of Indirect Taxes and Customs', 'State Tax Websites', 'National Portal'],
  },
  {
    heading: 'Help and Taxpayer Facilities',
    items: ['System Requirements', 'GST Knowledge Portal', 'GST Media', 'Site Map'],
  },
];

export function GstPortalFooter() {
  return (
    <footer className="mt-auto bg-[#14315D]">
      <div className="mx-auto grid w-full max-w-[1170px] grid-cols-2 gap-x-6 gap-y-2 px-[15px] pb-4 pt-3 sm:grid-cols-3 lg:grid-cols-5">
        {FOOTER_COLUMNS.map((column) => (
          <div key={column.heading}>
            <div className="py-[10px] text-[14px] font-semibold text-[#56CAF0]">
              {column.heading}
            </div>
            <ul className="space-y-[11px] text-[13px] text-[#BED2DD]">
              {column.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <div className="py-[10px] text-[14px] font-semibold text-[#56CAF0]">Practice Help</div>
          <ul className="space-y-[11px] text-[13px] text-[#BED2DD]">
            <li>
              Demo OTP / EVC:
              <br />
              <span className="font-mono">123456</span>
            </li>
            <li>For help with this lab, ask your TaxBros trainer.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-[1170px] flex-wrap items-center justify-between gap-x-6 px-[15px] py-[15px] text-[13px] text-[#8BA8BA]">
          <p>© 2026-27 TaxBros LMS · GST Practice Portal for student training</p>
          <p>
            This is not the official GST portal and is not connected to GSTN. All data is
            fictional.
          </p>
        </div>
      </div>
    </footer>
  );
}
