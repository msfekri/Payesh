/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  CheckSquare, 
  BarChart2, 
  Settings, 
  Maximize, 
  Minimize, 
  AlertCircle, 
  Monitor, 
  Inbox,
  RotateCcw,
  Wallet,
  Mic,
  Sun,
  Moon,
  User,
  Cloud,
  CloudUpload,
  WifiOff,
  Sparkles
} from 'lucide-react';
import { cn, toPersianDigits } from './lib/utils';
import { PlannerPage } from './pages/PlannerPage';
import { TasksPage } from './pages/TasksPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { FinancePage } from './pages/FinancePage';
import { useAppStore } from './store';
import { useAuthStore } from './authStore';
import { useFinanceStore } from './financeStore';
import { PWAReloadPrompt } from './components/PWAReloadPrompt';
import { GlobalCommandPalette } from './components/GlobalCommandPalette';
import { AuthGateModal } from './components/AuthGateModal';
import { VoiceAssistantModal } from './components/VoiceAssistantModal';

type Tab = 'planner' | 'tasks' | 'reports' | 'settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('planner');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isVoiceAssistantOpen, setIsVoiceAssistantOpen] = useState(false);

  const globalNavToTasks = useAppStore(state => state.globalNavToTasks);
  const globalNavToPlanner = useAppStore(state => state.globalNavToPlanner);
  const tasks = useAppStore(state => state.tasks);
  const undo = useAppStore(state => state.undo);
  const undoHistory = useAppStore(state => state.undoHistory);
  const undoCount = undoHistory?.length || 0;

  const {
    initialize,
    status: authStatus,
    profile,
    isOnline,
    pendingSyncCount,
    lastModule,
    setLastModule,
    theme,
    toggleTheme,
    openAuthModal,
    refreshOnlineStatus,
    maybeRunHourlyAutoBackup,
  } = useAuthStore();
  const loadFinanceFromCloud = useFinanceStore(state => state.loadFromCloud);

  // Initialize auth & offline resume once
  useEffect(() => {
    void initialize();
  }, [initialize]);

  // Apply theme class to root HTML element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Listen to online/offline transitions (flushes Finance queue) and trigger hourly auto-backup when app resumes
  useEffect(() => {
    const handleNetworkChange = () => {
      refreshOnlineStatus();
      if (navigator.onLine && profile) {
        void maybeRunHourlyAutoBackup();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && profile) {
        void maybeRunHourlyAutoBackup();
      }
    };
    window.addEventListener('online', handleNetworkChange);
    window.addEventListener('offline', handleNetworkChange);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleNetworkChange);
      window.removeEventListener('offline', handleNetworkChange);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshOnlineStatus, maybeRunHourlyAutoBackup, profile]);

  // Load finance data from Supabase when authenticated
  useEffect(() => {
    if (authStatus === 'authenticated' && profile) {
      void loadFinanceFromCloud();
    }
  }, [authStatus, profile, loadFinanceFromCloud]);

  // Keyboard navigation shortcuts for desktop (1: Planner, 2: Tasks, 3: Reports, 4: Settings, Ctrl+K: Search, Ctrl+Z: Undo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        const activeEl = document.activeElement;
        const tag = activeEl?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          undo();
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
        return;
      }

      const activeEl = document.activeElement;
      const tag = activeEl?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (activeEl as HTMLElement)?.isContentEditable) {
        return;
      }

      if (lastModule === 'payesh') {
        if (e.key === '1') setActiveTab('planner');
        if (e.key === '2') setActiveTab('tasks');
        if (e.key === '3') setActiveTab('reports');
        if (e.key === '4') setActiveTab('settings');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, lastModule]);

  // Listen to external navigation actions
  useEffect(() => {
    if (globalNavToTasks) {
      setLastModule('payesh');
      setActiveTab('tasks');
    }
  }, [globalNavToTasks, setLastModule]);

  useEffect(() => {
    if (globalNavToPlanner) {
      setLastModule('payesh');
      setActiveTab('planner');
    }
  }, [globalNavToPlanner, setLastModule]);

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
      }
    }
  };

  // Quick stats for desktop sidebar
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());

  const todayTasksCount = tasks.filter(t => t.targetDate === todayStr && !t.isArchived && t.status === 'todo').length;
  const inboxTasksCount = tasks.filter(t => !t.isArchived && t.categoryId === null && t.parentId === null && t.targetDate === null && t.status === 'todo').length;
  const highPriorityCount = tasks.filter(t => !t.isArchived && t.priority === 'high' && t.status === 'todo').length;

  const isFinance = lastModule === 'finance';

  return (
    <div 
      className="h-screen h-[100dvh] w-full max-w-md md:max-w-none mx-auto bg-[#FDFDFD] md:bg-[#F8F9FA] dark:bg-slate-950 shadow-2xl md:shadow-none relative flex flex-col md:flex-row font-sans text-[#1A1A1A] dark:text-slate-100 overflow-hidden" 
      dir="rtl"
    >
      <PWAReloadPrompt />

      {/* ========================================================================= */}
      {/* DESKTOP SIDEBAR (Visible on md: and larger screens, positioned at RTL right) */}
      {/* ========================================================================= */}
      <aside className="hidden md:flex flex-col w-64 lg:w-72 xl:w-80 bg-white dark:bg-slate-900 border-l border-[#EEEEEE] dark:border-slate-800 shrink-0 z-40 select-none shadow-[2px_0_12px_rgba(0,0,0,0.02)] justify-between h-full">
        {/* Scrollable Sidebar Content */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
          {/* Brand Header */}
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-black dark:bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-sm">
                پ
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-[#1A1A1A] dark:text-white font-serif">
                  {isFinance ? 'خرج‌ها' : 'پایش'}
                </h1>
                <p className="text-[10px] text-gray-500 dark:text-slate-400 font-medium">
                  {isFinance ? 'مدیریت مالی و کیف پول مشترک' : 'سامانه مدیریت زمان و زندگی'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleTheme}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-amber-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              {!isFinance && (
                <button
                  type="button"
                  onClick={() => {
                    if (undoCount > 0) undo();
                  }}
                  disabled={undoCount === 0}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all border shadow-2xs",
                    undoCount > 0
                      ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600 cursor-pointer"
                      : "bg-gray-100 dark:bg-slate-800 text-gray-400 border-gray-200 dark:border-slate-700 cursor-not-allowed opacity-60"
                  )}
                  title="بازگرداندن تغییرات (میانبر Ctrl+Z)"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>آندو</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Module Switcher: پایش ⇄ خرج‌ها */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-gray-100 dark:bg-slate-800 border border-gray-200/80 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setLastModule('payesh')}
              className={cn(
                "flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer",
                !isFinance
                  ? "bg-white dark:bg-slate-900 text-black dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-slate-400 hover:text-black dark:hover:text-white"
              )}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>پایش</span>
            </button>
            <button
              type="button"
              onClick={() => setLastModule('finance')}
              className={cn(
                "flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer",
                isFinance
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-gray-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400"
              )}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>خرج‌ها</span>
            </button>
          </div>

          {/* AI Voice & Text Assistant CTA */}
          <button
            type="button"
            onClick={() => setIsVoiceAssistantOpen(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>دستیار صوتی و متنی</span>
          </button>

          {/* Navigation Links (for Payesh) */}
          {!isFinance ? (
            <nav className="flex flex-col space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 pb-0.5">بخش‌های اصلی</span>
              
              <button
                onClick={() => setActiveTab('planner')}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                  activeTab === 'planner'
                    ? "bg-black dark:bg-indigo-600 text-white shadow-sm"
                    : "text-gray-600 dark:text-slate-300 hover:text-black dark:hover:text-white hover:bg-gray-100/80 dark:hover:bg-slate-800"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4" />
                  <span>برنامه‌ریزی و پایش روزانه</span>
                </div>
                <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded", activeTab === 'planner' ? "bg-white/20 text-white" : "bg-gray-100 dark:bg-slate-800 text-gray-400")}>
                  1
                </span>
              </button>

              <button
                onClick={() => setActiveTab('tasks')}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                  activeTab === 'tasks'
                    ? "bg-black dark:bg-indigo-600 text-white shadow-sm"
                    : "text-gray-600 dark:text-slate-300 hover:text-black dark:hover:text-white hover:bg-gray-100/80 dark:hover:bg-slate-800"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <CheckSquare className="w-4 h-4" />
                  <span>پروژه‌ها و تسک‌ها</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {todayTasksCount > 0 && (
                    <span className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded-full", activeTab === 'tasks' ? "bg-red-500 text-white" : "bg-red-100 text-red-700")}>
                      {toPersianDigits(todayTasksCount)}
                    </span>
                  )}
                  <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded", activeTab === 'tasks' ? "bg-white/20 text-white" : "bg-gray-100 dark:bg-slate-800 text-gray-400")}>
                    2
                  </span>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('reports')}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                  activeTab === 'reports'
                    ? "bg-black dark:bg-indigo-600 text-white shadow-sm"
                    : "text-gray-600 dark:text-slate-300 hover:text-black dark:hover:text-white hover:bg-gray-100/80 dark:hover:bg-slate-800"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <BarChart2 className="w-4 h-4" />
                  <span>گزارشات و نمودارها</span>
                </div>
                <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded", activeTab === 'reports' ? "bg-white/20 text-white" : "bg-gray-100 dark:bg-slate-800 text-gray-400")}>
                  3
                </span>
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                  activeTab === 'settings'
                    ? "bg-black dark:bg-indigo-600 text-white shadow-sm"
                    : "text-gray-600 dark:text-slate-300 hover:text-black dark:hover:text-white hover:bg-gray-100/80 dark:hover:bg-slate-800"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Settings className="w-4 h-4" />
                  <span>تنظیمات و دسته‌بندی‌ها</span>
                </div>
                <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded", activeTab === 'settings' ? "bg-white/20 text-white" : "bg-gray-100 dark:bg-slate-800 text-gray-400")}>
                  4
                </span>
              </button>
            </nav>
          ) : (
            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 p-3 text-xs text-emerald-900 dark:text-emerald-200 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-emerald-600" />
                <span>بخش مالی و خرج‌های روزمره</span>
              </div>
              <p className="text-[11px] leading-relaxed opacity-85">
                ثبت سریع خرج‌ها، نرخ دلار ماهانه، اولویت‌بندی، بودجه سالانه و اشتراک‌گذاری کیف پول با یوزرنیم.
              </p>
            </div>
          )}

          {/* Desktop Summary Cards (in Payesh mode) */}
          {!isFinance && (
            <div className="space-y-2 pt-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2">وضعیت کارهای فعال</span>
              
              <div className="grid grid-cols-2 gap-2 text-right">
                <div className="bg-red-50/70 dark:bg-red-950/30 border border-red-100 dark:border-red-900/40 rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-red-700 dark:text-red-300 text-[10px] font-bold mb-1">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>سررسید امروز</span>
                  </div>
                  <div className="text-lg font-black text-red-900 dark:text-red-200 font-mono">
                    {toPersianDigits(todayTasksCount)} <span className="text-[9px] font-sans font-normal text-red-700 dark:text-red-300">تسک</span>
                  </div>
                </div>

                <div className="bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-purple-700 dark:text-purple-300 text-[10px] font-bold mb-1">
                    <Inbox className="w-3 h-3 shrink-0" />
                    <span>صندوق آزاد</span>
                  </div>
                  <div className="text-lg font-black text-purple-900 dark:text-purple-200 font-mono">
                    {toPersianDigits(inboxTasksCount)} <span className="text-[9px] font-sans font-normal text-purple-700 dark:text-purple-300">تسک</span>
                  </div>
                </div>
              </div>

              {highPriorityCount > 0 && (
                <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/40 rounded-xl px-3 py-2 flex items-center justify-between text-[10px]">
                  <span className="text-amber-800 dark:text-amber-300 font-bold">کارهای با اولویت ۱ (بالا):</span>
                  <span className="font-mono font-black text-amber-900 dark:text-amber-200 bg-amber-200/60 dark:bg-amber-900/60 px-2 py-0.5 rounded">
                    {toPersianDigits(highPriorityCount)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Sidebar Action Toolbar */}
        <div className="p-4 border-t border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-900 flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="flex-1 min-w-0 flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:border-indigo-300 transition-colors text-xs cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center shrink-0",
                  profile ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300" : "bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-slate-300"
                )}>
                  <User className="w-3.5 h-3.5" />
                </div>
                <span className="font-bold text-gray-800 dark:text-slate-100 truncate">
                  {profile ? (profile.display_name || `@${profile.username}`) : 'ورود / حساب'}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!isOnline ? (
                  <span title="آفلاین"><WifiOff className="w-3.5 h-3.5 text-amber-500" /></span>
                ) : profile ? (
                  <span title="متصل به ابر"><Cloud className="w-3.5 h-3.5 text-emerald-600" /></span>
                ) : null}
                {pendingSyncCount > 0 && (
                  <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full">
                    {toPersianDigits(pendingSyncCount)}
                  </span>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openAuthModal({ tab: 'manual', quick: true })}
              className="shrink-0 flex items-center gap-1 px-2.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition-colors shadow-2xs cursor-pointer"
              title="گرفتن بک‌آپ سریع دستی"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>بک‌آپ</span>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <button
              onClick={toggleFullscreen}
              className="flex items-center gap-1.5 text-[11px] text-gray-600 dark:text-slate-400 hover:text-black dark:hover:text-white transition-colors px-2 py-1 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 font-medium"
              title="تمام صفحه (Fullscreen)"
            >
              {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}</span>
            </button>

            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
              <Monitor className="w-3 h-3" />
              <span>دسکتاپ</span>
            </div>
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* MOBILE TOP SWITCHER BAR (Hidden on md:+) */}
      {/* ========================================================================= */}
      <div className="md:hidden shrink-0 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2 z-30">
        <div className="flex items-center p-0.5 rounded-lg bg-gray-100 dark:bg-slate-800 border border-gray-200/80 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setLastModule('payesh')}
            className={cn(
              "px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1",
              !isFinance ? "bg-white dark:bg-slate-900 text-black dark:text-white shadow-2xs" : "text-gray-500 dark:text-slate-400"
            )}
          >
            <Calendar className="w-3 h-3" />
            <span>پایش</span>
          </button>
          <button
            type="button"
            onClick={() => setLastModule('finance')}
            className={cn(
              "px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1",
              isFinance ? "bg-emerald-600 text-white shadow-2xs" : "text-gray-500 dark:text-slate-400"
            )}
          >
            <Wallet className="w-3 h-3" />
            <span>خرج‌ها</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsVoiceAssistantOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold shadow-2xs"
            title="دستیار صوتی و متنی"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>دستیار</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-amber-300"
            title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => openAuthModal({ tab: 'manual', quick: true })}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shadow-2xs"
            title="بک‌آپ سریع دستی"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>بک‌آپ</span>
          </button>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="relative p-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300"
            title="حساب کاربری"
          >
            <User className="w-3.5 h-3.5" />
            {profile && (
              <span className={cn(
                "w-2 h-2 rounded-full absolute -top-0.5 -right-0.5",
                isOnline ? "bg-emerald-500" : "bg-amber-500"
              )} />
            )}
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MAIN CONTENT AREA */}
      {/* ========================================================================= */}
      <main className="flex-1 w-full h-full relative overflow-hidden flex flex-col min-w-0">
        {isFinance ? (
          <div className="flex-1 w-full h-full overflow-y-auto pb-[24px] md:pb-0">
            <FinancePage />
          </div>
        ) : (
          <div className="flex-1 w-full h-full overflow-y-auto pb-[88px] md:pb-0">
            {activeTab === 'planner' && <PlannerPage />}
            {activeTab === 'tasks' && <TasksPage />}
            {activeTab === 'reports' && <ReportsPage />}
            {activeTab === 'settings' && <SettingsPage />}
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* MOBILE BOTTOM NAVIGATION (Hidden on desktop / md:+ or in Finance mode) */}
      {/* ========================================================================= */}
      {!isFinance && (
        <nav className="fixed md:hidden bottom-0 w-full max-w-md bg-white dark:bg-slate-900 border-t border-[#EEEEEE] dark:border-slate-800 px-4 py-2 flex justify-center gap-4 items-center z-50 shadow-[0_-5px_20px_rgba(0,0,0,0.03)] left-1/2 -translate-x-1/2">
          <button 
            onClick={() => setActiveTab('planner')}
            className={cn(
              "flex flex-col items-center justify-center gap-1.5 transition-colors p-2 sm:p-3 rounded-2xl min-w-[64px]",
              activeTab === 'planner' ? "text-black dark:text-white bg-[#FAFAFA] dark:bg-slate-800" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
            )}
          >
            <Calendar className={cn("w-5 h-5", activeTab === 'planner' && "text-black dark:text-white")} strokeWidth={activeTab === 'planner' ? 2.5 : 2} />
            <span className="text-[10px] uppercase tracking-widest font-bold">برنامه</span>
          </button>

          <button 
            onClick={() => setActiveTab('tasks')}
            className={cn(
              "flex flex-col items-center justify-center gap-1.5 transition-colors p-2 sm:p-3 rounded-2xl min-w-[64px]",
              activeTab === 'tasks' ? "text-black dark:text-white bg-[#FAFAFA] dark:bg-slate-800" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
            )}
          >
            <CheckSquare className={cn("w-5 h-5", activeTab === 'tasks' && "text-black dark:text-white")} strokeWidth={activeTab === 'tasks' ? 2.5 : 2} />
            <span className="text-[10px] uppercase tracking-widest font-bold">تسک‌ها</span>
          </button>

          <button 
            onClick={() => setActiveTab('reports')}
            className={cn(
              "flex flex-col items-center justify-center gap-1.5 transition-colors p-2 sm:p-3 rounded-2xl min-w-[64px]",
              activeTab === 'reports' ? "text-black dark:text-white bg-[#FAFAFA] dark:bg-slate-800" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
            )}
          >
            <BarChart2 className={cn("w-5 h-5", activeTab === 'reports' && "text-black dark:text-white")} strokeWidth={activeTab === 'reports' ? 2.5 : 2} />
            <span className="text-[10px] uppercase tracking-widest font-bold">گزارشات</span>
          </button>

          <button 
            onClick={() => setActiveTab('settings')}
            className={cn(
              "flex flex-col items-center justify-center gap-1.5 transition-colors p-2 sm:p-3 rounded-2xl min-w-[64px]",
              activeTab === 'settings' ? "text-black dark:text-white bg-[#FAFAFA] dark:bg-slate-800" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
            )}
          >
            <Settings className={cn("w-5 h-5", activeTab === 'settings' && "text-black dark:text-white")} strokeWidth={activeTab === 'settings' ? 2.5 : 2} />
            <span className="text-[10px] uppercase tracking-widest font-bold">تنظیمات</span>
          </button>
        </nav>
      )}

      {/* Global Command Palette (Ctrl+K) */}
      <GlobalCommandPalette 
        isOpen={isCommandPaletteOpen} 
        onClose={() => setIsCommandPaletteOpen(false)} 
        onNavigateTab={(tab) => {
          setLastModule('payesh');
          setActiveTab(tab);
        }} 
      />

      {/* Auth / Cloud Sync Modal */}
      <AuthGateModal />

      {/* Voice & Text AI Assistant Modal */}
      <VoiceAssistantModal
        isOpen={isVoiceAssistantOpen}
        onClose={() => setIsVoiceAssistantOpen(false)}
      />
    </div>
  );
}
