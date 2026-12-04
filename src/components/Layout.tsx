import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronLeft,
  ClipboardList,
  FileText,
  Fuel,
  HardHat,
  IndianRupee,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { ScreenId } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';

interface LayoutProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  companyName: string;
  lang: LanguageCode;
  onToggleLang: () => void;
  onOpenBackupModal: () => void;
  onClearData: () => void;
  children: React.ReactNode;
}

const SCREEN_TITLES: Record<ScreenId, string> = {
  dashboard: 'Dashboard',
  machines: 'Machines & Rates',
  parties: 'Parties & Receivables',
  worklogs: 'Work Logs & GST',
  payments: 'Client Payments',
  diesel: 'Diesel & Fuel Log',
  expenses: 'Fleet Maintenance & Spares',
  drivers: 'Driver Hisab',
  khatabook: 'Khatabook Ledger',
  reports: 'Reports & Master P&L Audit',
};

export function Layout({
  activeScreen,
  onNavigate,
  companyName,
  lang,
  onToggleLang,
  onOpenBackupModal,
  onClearData,
  children,
}: LayoutProps) {
  const isHome = activeScreen === 'dashboard';
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const BOTTOM_TABS: { id: ScreenId; label: string; icon: React.ComponentType<{ className?: string }>; matchScreens: ScreenId[] }[] = [
    { id: 'dashboard', label: getTranslation(lang, 'tabHome'), icon: LayoutDashboard, matchScreens: ['dashboard'] },
    { id: 'worklogs', label: getTranslation(lang, 'tabWork'), icon: ClipboardList, matchScreens: ['worklogs', 'machines'] },
    { id: 'parties', label: getTranslation(lang, 'tabParties'), icon: Users, matchScreens: ['parties', 'payments'] },
    { id: 'diesel', label: getTranslation(lang, 'tabFleet'), icon: Fuel, matchScreens: ['diesel', 'expenses', 'drivers', 'khatabook'] },
    { id: 'reports', label: getTranslation(lang, 'tabReports'), icon: BarChart3, matchScreens: ['reports'] },
  ];

  const SIDEBAR_NAV_ITEMS: { id: ScreenId; labelHi: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', labelHi: 'होम (Dashboard)', labelEn: 'Home (Dashboard)', icon: LayoutDashboard },
    { id: 'machines', labelHi: 'मशीनें और दरें (Machines)', labelEn: 'Machines & Rates', icon: Truck },
    { id: 'parties', labelHi: 'पार्टियां और बकाया (Parties)', labelEn: 'Parties & Receivables', icon: Users },
    { id: 'worklogs', labelHi: 'काम लॉग और जीएसटी (Work Logs)', labelEn: 'Work Logs & GST', icon: ClipboardList },
    { id: 'payments', labelHi: 'ग्राहक भुगतान (Payments)', labelEn: 'Client Payments', icon: IndianRupee },
    { id: 'diesel', labelHi: 'डीजल और ईंधन (Diesel)', labelEn: 'Diesel & Fuel Log', icon: Fuel },
    { id: 'expenses', labelHi: 'मरम्मत और स्पेयर (Expenses)', labelEn: 'Fleet Maintenance & Spares', icon: Wrench },
    { id: 'drivers', labelHi: 'ड्राइवर हिसाब (Driver Hisab)', labelEn: 'Driver Hisab', icon: HardHat },
    { id: 'khatabook', labelHi: 'खाताबुक (Khatabook)', labelEn: 'Khatabook Ledger', icon: BookOpen },
    { id: 'reports', labelHi: 'रिपोर्ट और P&L (Reports)', labelEn: 'Reports & P&L Audit', icon: BarChart3 },
  ];

  const handleSidebarNavigate = (screen: ScreenId) => {
    onNavigate(screen);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-200 flex items-center justify-center p-0 sm:py-4">
      <div className="w-full max-w-[480px] h-dvh sm:h-[92vh] sm:max-h-[92vh] bg-slate-100 text-slate-900 flex flex-col relative sm:rounded-3xl sm:shadow-2xl overflow-hidden border border-slate-300/60">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-navy-900 text-white h-[52px] flex items-center px-4 shrink-0 shadow-md">
          <div className="w-full flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu drawer"
                className="min-h-[40px] min-w-[40px] -ml-2 rounded-xl flex items-center justify-center text-amber-300 hover:bg-white/10 transition-colors shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              {!isHome && (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  aria-label="Back to Dashboard"
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-200 hover:bg-white/10 transition-colors shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              <div className="min-w-0">
                <h1 className="text-base font-extrabold tracking-tight truncate">
                  {isHome ? companyName : SCREEN_TITLES[activeScreen]}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleLang}
                title="Switch Language (हिंदी / EN)"
                className="min-h-[36px] px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-300 font-bold text-xs inline-flex items-center gap-1 transition-colors"
              >
                <span>{lang === 'hi' ? 'हिंदी / EN' : 'EN / हिंदी'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenBackupModal}
                aria-label="Backup & Data Export"
                title="Backup & Data Export"
                className="min-h-[36px] min-w-[36px] p-2 rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors inline-flex items-center justify-center"
              >
                <ShieldCheck className="w-4 h-4 text-amber-400" />
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Screen Body */}
        <main className="flex-1 w-full p-3 sm:p-4 pb-24 overflow-y-auto">
          {children}
        </main>

        {/* Fixed Mobile Bottom Navigation Bar (5 tabs) */}
        <nav
          aria-label="Bottom navigation"
          className="absolute bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe shadow-lg"
        >
          <div className="grid grid-cols-5 h-[60px] max-w-[480px] mx-auto">
            {BOTTOM_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.matchScreens.includes(activeScreen);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                    isActive ? 'text-navy-900' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span
                    className={`w-9 h-7 rounded-lg flex items-center justify-center transition-colors ${
                      isActive ? 'bg-navy-900 text-white' : 'bg-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className={`text-[11px] leading-none mt-1 whitespace-nowrap ${isActive ? 'font-bold' : 'font-medium'}`}>
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Slide-out Side Menu Drawer */}
        {sidebarOpen && (
          <div className="absolute inset-0 z-50 flex">
            {/* Backdrop */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Close drawer"
              onClick={() => setSidebarOpen(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setSidebarOpen(false);
                }
              }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity cursor-pointer"
            />

            {/* Drawer Panel */}
            <div className="relative w-4/5 max-w-[320px] h-full bg-white text-slate-900 shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200">
              {/* Drawer Header */}
              <div className="p-4 bg-navy-900 text-white flex items-center justify-between shrink-0">
                <div>
                  <h2 className="text-base font-extrabold tracking-tight truncate">{companyName}</h2>
                  <p className="text-[11px] text-amber-300 font-medium">{getTranslation(lang, 'subtitle')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close menu"
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Nav Items */}
              <div className="flex-1 overflow-y-auto p-3 space-y-1 divide-y divide-slate-100">
                <div className="space-y-1 pb-3">
                  <p className="px-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    {lang === 'hi' ? 'मॉड्यूल और नेविगेशन' : 'Modules & Navigation'}
                  </p>
                  {SIDEBAR_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeScreen === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSidebarNavigate(item.id)}
                        className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors ${
                          isActive
                            ? 'bg-navy-900 text-white font-bold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isActive ? 'bg-amber-400 text-navy-950' : 'bg-slate-100 text-slate-700'}`}>
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="truncate">{lang === 'hi' ? item.labelHi : item.labelEn}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Settings & Actions */}
                <div className="pt-3 space-y-2">
                  <p className="px-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    {lang === 'hi' ? 'सेटिंग्स और टूल्स' : 'Settings & Tools'}
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleLang();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-3 transition-colors"
                  >
                    <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 font-bold text-xs">
                      HI
                    </span>
                    <span>{lang === 'hi' ? 'भाषा बदलें: हिंदी / EN' : 'Switch Language: EN / हिंदी'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(false);
                      onOpenBackupModal();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-3 transition-colors"
                  >
                    <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                    <span>{lang === 'hi' ? 'डेटा बैकअप (JSON Backup)' : 'Backup & Data Export'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(false);
                      onClearData();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                  >
                    <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </span>
                    <span>{lang === 'hi' ? 'सभी डेटा साफ़ करें (Clear Data)' : 'Clear All Data'}</span>
                  </button>
                </div>
              </div>

              {/* Drawer Footer Copyright */}
              <div className="p-3 bg-slate-50 border-t border-slate-200 text-center text-[10px] text-slate-500 font-mono shrink-0">
                {getTranslation(lang, 'footerCopyright')}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
