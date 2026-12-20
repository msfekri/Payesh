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
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Monitor, 
  Inbox,
  Layers,
  ChevronLeft,
  RotateCcw
} from 'lucide-react';
import { cn, toPersianDigits } from './lib/utils';
import { PlannerPage } from './pages/PlannerPage';
import { TasksPage } from './pages/TasksPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { useAppStore } from './store';
import { PWAReloadPrompt } from './components/PWAReloadPrompt';
import { GlobalCommandPalette } from './components/GlobalCommandPalette';

type Tab = 'planner' | 'tasks' | 'reports' | 'settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('planner');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const globalNavToTasks = useAppStore(state => state.globalNavToTasks);
  const globalNavToPlanner = useAppStore(state => state.globalNavToPlanner);
  const tasks = useAppStore(state => state.tasks);
  const undo = useAppStore(state => state.undo);
  const undoHistory = useAppStore(state => state.undoHistory);
  const undoCount = undoHistory?.length || 0;

  // Keyboard navigation shortcuts for desktop (1: Planner, 2: Tasks, 3: Reports, 4: Settings, Ctrl+K: Search, Ctrl+Z: Undo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Global Ctrl+Z / Cmd+Z undo shortcut
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        const activeEl = document.activeElement;
        const tag = activeEl?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          undo();
          return;
        }
      }

      // Global Ctrl+K / Cmd+K search palette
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

      if (e.key === '1') setActiveTab('planner');
      if (e.key === '2') setActiveTab('tasks');
      if (e.key === '3') setActiveTab('reports');
      if (e.key === '4') setActiveTab('settings');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo]);

  // Listen to external navigation actions
  useEffect(() => {
    if (globalNavToTasks) {
      setActiveTab('tasks');
    }
  }, [globalNavToTasks]);

  useEffect(() => {
    if (globalNavToPlanner) {
      setActiveTab('planner');
    }
  }, [globalNavToPlanner]);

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

  return (
    <div 
      className="h-screen h-[100dvh] w-full max-w-md md:max-w-none mx-auto bg-[#FDFDFD] md:bg-[#F8F9FA] shadow-2xl md:shadow-none relative flex flex-col md:flex-row font-sans text-[#1A1A1A] overflow-hidden" 
      dir="rtl"
    >
      <PWAReloadPrompt />

      {/* ========================================================================= */}
      {/* DESKTOP SIDEBAR (Visible on md: and larger screens, positioned at RTL right) */}
      {/* ========================================================================= */}
      <aside className="hidden md:flex flex-col w-64 lg:w-72 xl:w-80 bg-white border-l border-[#EEEEEE] shrink-0 z-40 select-none shadow-[2px_0_12px_rgba(0,0,0,0.02)] justify-between h-full">
        {/* Scrollable Sidebar Content */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
          {/* Brand Header */}
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center font-bold text-base shadow-sm">
                پ
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-[#1A1A1A] font-serif">پایش</h1>
                <p className="text-[10px] text-gray-500 font-medium">سامانه مدیریت زمان و زندگی</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (undoCount > 0) {
                    undo();
                  }
                }}
                disabled={undoCount === 0}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all border shadow-2xs",
                  undoCount > 0
                    ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600 cursor-pointer"
                    : "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-60"
                )}
                title="بازگرداندن تغییرات (میانبر Ctrl+Z)"
              >
                <RotateCcw className="w-3 h-3" />
                <span>آندو</span>
              </button>

              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-bold" title="پشتیبانی از صفحه گسترده و لنداسکیپ">
                <Monitor className="w-3 h-3" />
                <span>دسکتاپ</span>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 pb-0.5">بخش‌های اصلی</span>
            
            {/* Tab: Planner */}
            <button
              onClick={() => setActiveTab('planner')}
              className={cn(
                "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                activeTab === 'planner'
                  ? "bg-black text-white shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-gray-100/80"
              )}
            >
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4" />
                <span>برنامه‌ریزی و پایش روزانه</span>
              </div>
              <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded", activeTab === 'planner' ? "bg-white/20 text-white" : "bg-gray-100 text-gray-400")}>
                1
              </span>
            </button>

            {/* Tab: Tasks & Projects */}
            <button
              onClick={() => setActiveTab('tasks')}
              className={cn(
                "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                activeTab === 'tasks'
                  ? "bg-black text-white shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-gray-100/80"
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
                <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded", activeTab === 'tasks' ? "bg-white/20 text-white" : "bg-gray-100 text-gray-400")}>
                  2
                </span>
              </div>
            </button>

            {/* Tab: Reports */}
            <button
              onClick={() => setActiveTab('reports')}
              className={cn(
                "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                activeTab === 'reports'
                  ? "bg-black text-white shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-gray-100/80"
              )}
            >
              <div className="flex items-center gap-2.5">
                <BarChart2 className="w-4 h-4" />
                <span>گزارشات و نمودارها</span>
              </div>
              <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded", activeTab === 'reports' ? "bg-white/20 text-white" : "bg-gray-100 text-gray-400")}>
                3
              </span>
            </button>

            {/* Tab: Settings */}
            <button
              onClick={() => setActiveTab('settings')}
              className={cn(
                "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                activeTab === 'settings'
                  ? "bg-black text-white shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-gray-100/80"
              )}
            >
              <div className="flex items-center gap-2.5">
                <Settings className="w-4 h-4" />
                <span>تنظیمات و دسته‌بندی‌ها</span>
              </div>
              <span className={cn("text-[10px] font-mono px-1.5 py-0.5 rounded", activeTab === 'settings' ? "bg-white/20 text-white" : "bg-gray-100 text-gray-400")}>
                4
              </span>
            </button>
          </nav>


          {/* Desktop Summary Cards */}
          <div className="space-y-2 pt-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2">وضعیت کارهای فعال</span>
            
            <div className="grid grid-cols-2 gap-2 text-right">
              <div className="bg-red-50/70 border border-red-100 rounded-xl p-2.5">
                <div className="flex items-center gap-1.5 text-red-700 text-[10px] font-bold mb-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>سررسید امروز</span>
                </div>
                <div className="text-lg font-black text-red-900 font-mono">
                  {toPersianDigits(todayTasksCount)} <span className="text-[9px] font-sans font-normal text-red-700">تسک</span>
                </div>
              </div>

              <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-2.5">
                <div className="flex items-center gap-1.5 text-purple-700 text-[10px] font-bold mb-1">
                  <Inbox className="w-3 h-3 shrink-0" />
                  <span>صندوق آزاد</span>
                </div>
                <div className="text-lg font-black text-purple-900 font-mono">
                  {toPersianDigits(inboxTasksCount)} <span className="text-[9px] font-sans font-normal text-purple-700">تسک</span>
                </div>
              </div>
            </div>

            {highPriorityCount > 0 && (
              <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl px-3 py-2 flex items-center justify-between text-[10px]">
                <span className="text-amber-800 font-bold">کارهای با اولویت ۱ (بالا):</span>
                <span className="font-mono font-black text-amber-900 bg-amber-200/60 px-2 py-0.5 rounded">
                  {toPersianDigits(highPriorityCount)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Sidebar Action Toolbar */}
        <div className="p-4 border-t border-gray-100 bg-gray-50/50 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <button
              onClick={toggleFullscreen}
              className="flex items-center gap-1.5 text-[11px] text-gray-600 hover:text-black transition-colors px-2.5 py-1.5 rounded-lg hover:bg-gray-100 font-medium"
              title="تمام صفحه (Fullscreen)"
            >
              {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه دسکتاپ'}</span>
            </button>

            <span className="text-[9px] text-gray-400 font-mono">PWA Ready</span>
          </div>

          <div className="text-[9px] text-gray-400 leading-tight text-center">
            راهنمای کلیدها: <span className="font-mono font-bold text-gray-600">1</span> تا <span className="font-mono font-bold text-gray-600">4</span> برای ناوبری سریع
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* MAIN CONTENT AREA */}
      {/* ========================================================================= */}
      <main className="flex-1 w-full h-full relative overflow-hidden flex flex-col min-w-0">
        <div 
          className="flex-1 w-full h-full overflow-y-auto pb-[88px] md:pb-0" 
          style={{ display: activeTab === 'planner' ? 'block' : 'none' }}
        >
          <PlannerPage />
        </div>
        
        <div 
          className="flex-1 w-full h-full overflow-y-auto pb-[88px] md:pb-0" 
          style={{ display: activeTab === 'tasks' ? 'block' : 'none' }}
        >
          <TasksPage />
        </div>
        
        <div 
          className="flex-1 w-full h-full overflow-y-auto pb-[88px] md:pb-0" 
          style={{ display: activeTab === 'reports' ? 'block' : 'none' }}
        >
          <ReportsPage />
        </div>
        
        <div 
          className="flex-1 w-full h-full overflow-y-auto pb-[88px] md:pb-0" 
          style={{ display: activeTab === 'settings' ? 'block' : 'none' }}
        >
          <SettingsPage />
        </div>
      </main>

      {/* ========================================================================= */}
      {/* MOBILE BOTTOM NAVIGATION (Hidden on desktop / md: and larger screens) */}
      {/* ========================================================================= */}
      <nav className="fixed md:hidden bottom-0 w-full max-w-md bg-white border-t border-[#EEEEEE] px-4 py-2 flex justify-center gap-4 items-center z-50 shadow-[0_-5px_20px_rgba(0,0,0,0.03)] left-1/2 -translate-x-1/2">
        <button 
          onClick={() => setActiveTab('planner')}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 transition-colors p-2 sm:p-3 rounded-2xl min-w-[64px]",
            activeTab === 'planner' ? "text-black bg-[#FAFAFA]" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
          )}
        >
          <Calendar className={cn("w-5 h-5", activeTab === 'planner' && "text-black")} strokeWidth={activeTab === 'planner' ? 2.5 : 2} />
          <span className="text-[10px] uppercase tracking-widest font-bold">برنامه</span>
        </button>

        <button 
          onClick={() => setActiveTab('tasks')}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 transition-colors p-2 sm:p-3 rounded-2xl min-w-[64px]",
            activeTab === 'tasks' ? "text-black bg-[#FAFAFA]" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
          )}
        >
          <CheckSquare className={cn("w-5 h-5", activeTab === 'tasks' && "text-black")} strokeWidth={activeTab === 'tasks' ? 2.5 : 2} />
          <span className="text-[10px] uppercase tracking-widest font-bold">تسک‌ها</span>
        </button>

        <button 
          onClick={() => setActiveTab('reports')}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 transition-colors p-2 sm:p-3 rounded-2xl min-w-[64px]",
            activeTab === 'reports' ? "text-black bg-[#FAFAFA]" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
          )}
        >
          <BarChart2 className={cn("w-5 h-5", activeTab === 'reports' && "text-black")} strokeWidth={activeTab === 'reports' ? 2.5 : 2} />
          <span className="text-[10px] uppercase tracking-widest font-bold">گزارشات</span>
        </button>

        <button 
          onClick={() => setActiveTab('settings')}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 transition-colors p-2 sm:p-2 sm:p-3 rounded-2xl min-w-[64px]",
            activeTab === 'settings' ? "text-black bg-[#FAFAFA]" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
          )}
        >
          <Settings className={cn("w-5 h-5", activeTab === 'settings' && "text-black")} strokeWidth={activeTab === 'settings' ? 2.5 : 2} />
          <span className="text-[10px] uppercase tracking-widest font-bold">تنظیمات</span>
        </button>
      </nav>

      {/* Global Command Palette (Ctrl+K) */}
      <GlobalCommandPalette 
        isOpen={isCommandPaletteOpen} 
        onClose={() => setIsCommandPaletteOpen(false)} 
        onNavigateTab={setActiveTab} 
      />
    </div>
  );
}
