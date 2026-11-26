import React from 'react';
import {
  ClipboardCheck,
  Grid3X3,
  Users,
  FileBarChart2,
  BookOpen,
  LogOut,
  RotateCcw,
  Settings,
  WifiOff,
  CloudCheck,
  FlaskConical,
} from 'lucide-react';
import type { AppTab } from '../types';
import { useAppData } from '../context/AppDataContext';
import { formatArabicShortDate, getMostRecentFriday } from '../utils/dateUtils';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenGuide: () => void;
  children: React.ReactNode;
}

const DAILY_NAV: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'weekly',
    label: 'المتابعة الأسبوعية',
    shortLabel: 'المتابعة',
    icon: ClipboardCheck,
  },
  {
    id: 'matrix',
    label: 'شبكة المتابعة الكلية',
    shortLabel: 'الشبكة',
    icon: Grid3X3,
  },
];

const ADMIN_NAV: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'directory',
    label: 'الفصول والخدام',
    shortLabel: 'الفصول',
    icon: Users,
  },
  {
    id: 'reports',
    label: 'التقارير والطباعة',
    shortLabel: 'التقارير',
    icon: FileBarChart2,
  },
];

const ALL_NAV = [...DAILY_NAV, ...ADMIN_NAV];

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenGuide,
  children,
}: AppShellProps) {
  const {
    user,
    classes,
    servants,
    isDemoMode,
    isOnline,
    logout,
    resetDemoData,
  } = useAppData();

  const currentNav = ALL_NAV.find((item) => item.id === activeTab) ?? ALL_NAV[0];
  const activeServantsCount = servants.filter((s) => s.active).length;
  const fridayLabel = formatArabicShortDate(getMostRecentFriday());

  const renderSidebarNavItem = (item: (typeof ALL_NAV)[number]) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectTab(item.id)}
        className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
          isActive
            ? 'bg-teal-50 text-[#0f766e]'
            : 'text-slate-600 hover:bg-slate-100 hover:text-[#1e293b]'
        }`}
      >
        <span className="flex items-center gap-3">
          <Icon
            className={`w-5 h-5 shrink-0 ${
              isActive ? 'text-[#0f766e]' : 'text-slate-400'
            }`}
          />
          <span>{item.label}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] flex flex-col lg:flex-row">
      {/* Desktop Fixed Right Sidebar (RTL) */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:right-0 bg-white border-l border-[#e2e8f0] z-30">
        {/* Brand Zone */}
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[#e2e8f0]">
          <div className="w-9 h-9 rounded-xl bg-[#0f766e] text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-[#1e293b] whitespace-nowrap truncate">
            متابعة رابعة ابتدائي
          </span>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto" aria-label="التنقل الرئيسي">
          <div className="space-y-1.5">
            <p className="px-3.5 text-[11px] font-semibold text-slate-400">
              المتابعة اليومية
            </p>
            {DAILY_NAV.map(renderSidebarNavItem)}
          </div>

          <div className="space-y-1.5">
            <p className="px-3.5 text-[11px] font-semibold text-slate-400">
              الإدارة والتقارير
            </p>
            {ADMIN_NAV.map(renderSidebarNavItem)}
          </div>
        </nav>

        {/* Bottom Utility Zone */}
        <div className="p-4 border-t border-[#e2e8f0] space-y-2">
          <PWAInstallButton />

          <div className="px-3 py-1.5 text-xs text-slate-500 truncate">
            {isDemoMode ? 'وضع المعاينة التجريبي' : (user?.email ?? 'أمين الخدمة')}
          </div>

          {isDemoMode && (
            <button
              type="button"
              onClick={resetDemoData}
              className="w-full min-h-[40px] px-3 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-[#1e293b] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>إعادة البيانات التجريبية</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenGuide}
            className="w-full min-h-[40px] px-3 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-[#1e293b] flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>إعدادات Firebase</span>
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            className="w-full min-h-[40px] px-3 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{isDemoMode ? 'شاشة تسجيل الدخول' : 'تسجيل الخروج'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Fixed Header with iPhone Notch Safe-Area */}
      <header className="no-print lg:hidden fixed top-0 left-0 right-0 z-30 pt-safe bg-white/95 backdrop-blur-md border-b border-[#e2e8f0]">
        <div className="h-14 px-3.5 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0f766e] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <span className="text-[15px] font-bold text-[#1e293b] truncate">
              {currentNav.label}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!isOnline && (
              <span
                title="وضع عدم الاتصال"
                className="min-h-[44px] min-w-[36px] inline-flex items-center justify-center text-amber-700"
              >
                <WifiOff className="w-4 h-4" />
              </span>
            )}
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="تسجيل الخروج"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 lg:pr-64 flex flex-col min-w-0 w-full max-w-full pt-[calc(3.5rem+env(safe-area-inset-top,0px))] lg:pt-0">
        {/* Desktop Executive Top Header Bar */}
        <header className="no-print hidden lg:flex sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-md border-b border-[#e2e8f0] px-8 items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-bold text-[#1e293b] whitespace-nowrap">
              {currentNav.label}
            </h2>
            <span aria-hidden="true" className="text-slate-300">
              /
            </span>
            <span className="text-xs text-slate-500 whitespace-nowrap truncate tabular-nums">
              جمعة {fridayLabel} · {classes.length} فصول · {activeServantsCount} خادم نشط
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
              {!isOnline ? (
                <span className="inline-flex items-center gap-1.5 text-amber-700">
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span>وضع عدم الاتصال — الحفظ محلي</span>
                </span>
              ) : isDemoMode ? (
                <span className="inline-flex items-center gap-1.5 text-teal-800">
                  <FlaskConical className="w-4 h-4 shrink-0" />
                  <span>وضع المعاينة المحلي</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <CloudCheck className="w-4 h-4 shrink-0" />
                  <span>متصل ومتزامن</span>
                </span>
              )}
            </div>

            <span aria-hidden="true" className="h-4 w-px bg-slate-200" />

            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-rose-700 hover:bg-rose-50 hover:border-rose-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{isDemoMode ? 'شاشة الدخول' : 'تسجيل الخروج'}</span>
            </button>
          </div>
        </header>

        {/* Demo Mode Quiet Bar */}
        {isDemoMode && (
          <div className="no-print bg-teal-50/80 border-b border-teal-100 px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900">
            <span>
              أنت تستعرض <strong>خدمة رابعة ابتدائي (٥ فصول)</strong> في الوضع التجريبي المحلي — اضغط على اسم أي خادم لعرض ملفه وملاحظاته الخاصة.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenGuide}
                className="font-semibold underline underline-offset-4 hover:text-teal-700 cursor-pointer"
              >
                إعداد حساب Firebase
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="font-semibold text-[#0f766e] hover:text-teal-900 cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 min-w-0 w-full max-w-full pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-10">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 min-w-0">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar with Home Indicator Safe-Area */}
      <nav
        aria-label="التنقل السفلي"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#e2e8f0] pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {ALL_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  isActive ? 'text-[#0f766e] font-bold' : 'text-slate-500 font-medium'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
