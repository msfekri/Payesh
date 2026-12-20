import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, CheckCircle2, Clock, Sparkles, ChevronDown, ListFilter } from 'lucide-react';
import { useAppStore } from '../store';
import { cn, toPersianDigits, formatJalaali } from '../lib/utils';
import { format } from 'date-fns';

export function DesktopFocusTimer() {
  const { tasks, updateSlot, addSlot, dayPlans, getOrCreateDayPlan } = useAppStore();
  
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isTaskDropdownOpen, setIsTaskDropdownOpen] = useState<boolean>(false);
  const [showLogSuccess, setShowLogSuccess] = useState<boolean>(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Active non-archived tasks (prioritizing today's tasks and high priority)
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const activeTasks = tasks.filter(t => !t.isArchived && t.status !== 'completed');
  
  const todayTasks = activeTasks.filter(t => t.targetDate === todayStr);
  const otherTasks = activeTasks.filter(t => t.targetDate !== todayStr);
  const sortedTasks = [...todayTasks, ...otherTasks];

  const currentTask = tasks.find(t => t.id === selectedTaskId);

  // If no task selected, default to first today's task if available
  useEffect(() => {
    if (!selectedTaskId && sortedTasks.length > 0) {
      setSelectedTaskId(sortedTasks[0].id);
    }
  }, [sortedTasks, selectedTaskId]);

  // Interval timer tick
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning]);

  const toggleTimer = () => {
    setIsRunning(prev => !prev);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setElapsedSeconds(0);
  };

  // Format time mm:ss or hh:mm:ss
  const formatTime = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    const pad = (n: number) => n.toString().padStart(2, '0');
    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  };

  // Log elapsed time to current hour slot
  const handleLogToCurrentSlot = () => {
    if (!selectedTaskId) return;
    
    // Minutes rounded to at least 15 or nearest 5
    const trackedMins = Math.max(15, Math.round(elapsedSeconds / 60 / 5) * 5);
    
    const now = new Date();
    const currentHour = now.getHours();
    const secIdx = Math.floor(currentHour / 6);
    const computedSectionId = `sec-${secIdx}`;

    // Ensure day plan exists
    getOrCreateDayPlan(todayStr);

    const plan = useAppStore.getState().dayPlans[todayStr];
    const section = plan?.sections.find(s => s.id === computedSectionId);
    
    if (section) {
      const hourSlots = section.slots.filter(s => s.hour === currentHour);
      // Find empty slot or slot without executedTaskId
      const availableSlot = hourSlots.find(s => !s.executedTaskId) || hourSlots[0];
      
      if (availableSlot) {
        updateSlot(todayStr, computedSectionId, availableSlot.id, {
          executedTaskId: selectedTaskId,
          timeSpentMinutes: trackedMins,
          isCompleted: true
        });
      } else {
        // Add new slot in this hour
        addSlot(todayStr, computedSectionId, currentHour);
        setTimeout(() => {
          const freshPlan = useAppStore.getState().dayPlans[todayStr];
          const freshSec = freshPlan?.sections.find(s => s.id === computedSectionId);
          const freshSlots = freshSec?.slots.filter(s => s.hour === currentHour) || [];
          const lastSlot = freshSlots[freshSlots.length - 1];
          if (lastSlot) {
            updateSlot(todayStr, computedSectionId, lastSlot.id, {
              executedTaskId: selectedTaskId,
              timeSpentMinutes: trackedMins,
              isCompleted: true
            });
          }
        }, 50);
      }
    }

    setShowLogSuccess(true);
    setTimeout(() => setShowLogSuccess(false), 2500);
    resetTimer();
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-gray-900 to-black text-white rounded-2xl p-3.5 shadow-md border border-gray-800">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-gray-300">
          <Clock className="w-3.5 h-3.5 text-indigo-400" />
          <span>تایمر تمرکز دسکتاپ</span>
        </div>
        <span className={cn(
          "w-2 h-2 rounded-full",
          isRunning ? "bg-emerald-400 animate-pulse" : "bg-gray-600"
        )} />
      </div>

      {/* Task Selector Dropdown */}
      <div className="relative mb-3">
        <button
          type="button"
          onClick={() => setIsTaskDropdownOpen(prev => !prev)}
          className="w-full flex items-center justify-between bg-white/10 hover:bg-white/15 px-2.5 py-1.5 rounded-lg text-xs text-right border border-white/10 transition-colors"
        >
          <span className="truncate flex-1 font-medium pl-2">
            {currentTask ? currentTask.title : 'انتخاب تسک برای شروع...'}
          </span>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 text-gray-400" />
        </button>

        {isTaskDropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-gray-900 border border-gray-700 rounded-xl shadow-2xl z-50 p-1 divide-y divide-gray-800">
            {sortedTasks.length === 0 ? (
              <div className="p-2 text-[10px] text-gray-400 text-center">هیچ تسک فعالی وجود ندارد</div>
            ) : (
              sortedTasks.map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTaskId(t.id);
                    setIsTaskDropdownOpen(false);
                  }}
                  className={cn(
                    "w-full text-right p-2 rounded-lg text-xs transition-colors flex items-center justify-between",
                    t.id === selectedTaskId ? "bg-indigo-600/40 text-white font-bold" : "text-gray-300 hover:bg-white/5"
                  )}
                >
                  <span className="truncate flex-1">{t.title}</span>
                  {t.targetDate === todayStr && (
                    <span className="text-[9px] bg-red-500/30 text-red-300 px-1.5 py-0.5 rounded mr-1 shrink-0 font-medium">امروز</span>
                  )}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Time Display */}
      <div className="flex items-center justify-between bg-black/40 rounded-xl p-2.5 border border-white/5 mb-3">
        <div className="flex flex-col">
          <span className="text-[9px] text-gray-400">زمان سپری‌شده</span>
          <span className="font-mono text-2xl font-black text-white tracking-wider">
            {toPersianDigits(formatTime(elapsedSeconds))}
          </span>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTimer}
            className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center transition-transform active:scale-95 shadow-sm font-bold",
              isRunning ? "bg-amber-500 text-black hover:bg-amber-400" : "bg-emerald-500 text-white hover:bg-emerald-400"
            )}
            title={isRunning ? "توقف موقت" : "شروع"}
          >
            {isRunning ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={resetTimer}
            disabled={elapsedSeconds === 0}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/10 hover:bg-white/20 text-gray-400 hover:text-white transition-colors disabled:opacity-30 disabled:pointer-events-none"
            title="ریست"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Log Action Button */}
      {elapsedSeconds >= 60 && (
        <button
          type="button"
          onClick={handleLogToCurrentSlot}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-sm active:scale-98"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>ثبت در اسلات ساعت جاری ({toPersianDigits(Math.max(15, Math.round(elapsedSeconds / 60)))} دقیقه)</span>
        </button>
      )}

      {showLogSuccess && (
        <div className="mt-2 text-center text-[10px] text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-800/80 rounded-md py-1 animate-fade-in">
          با موفقیت در اسلات ساعت ثبت شد!
        </div>
      )}
    </div>
  );
}
