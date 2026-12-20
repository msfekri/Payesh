import React, { useState, useEffect, useMemo, useRef } from 'react';
import ReactDOM from 'react-dom';
import { useAppStore, generateEmptySections, DEFAULT_WORK_DOMAINS, DEFAULT_DOMAIN_WRAPPERS, PlannerColorMode, TimeSegment } from '../store';
import { format, addDays, subDays } from 'date-fns';
import { ChevronRight, ChevronLeft, Plus, Brain, Feather, Timer, Inbox, Send, CheckCircle2, Clock, Check, MoreHorizontal, Trash2, X, AlertCircle, Layers, Pencil, ListTodo, ChevronDown, Briefcase, User, Zap, CircleAlert, Flame, CircleDashed, TriangleAlert, CalendarDays, Maximize, Minimize, Save, Download, Hourglass, FolderTree, FileText, Columns, PanelRightOpen, PanelRightClose, LayoutGrid, Sparkles, Tag, Edit3, Palette, RotateCcw, TrendingUp, Repeat, ArrowRightLeft } from 'lucide-react';
import { TaskSelectModal, TimeSelectModal, PlannedTimeSelectModal, QualitySelectModal, DatePickerModal, TaskDescriptionModal } from '../components/Modals';
import { SegmentModal } from '../components/SegmentModal';
import { RoutinePickerModal } from '../components/RoutinePickerModal';
import { TaskExecutionHistoryModal } from '../components/TaskExecutionHistoryModal';
import { RecurrenceConfigModal } from '../components/RecurrenceConfigModal';
import { doesDateMatchRecurrence, formatRecurrenceRule } from '../lib/recurrence';
import { 
  resolveSegmentVisuals, 
  formatSegmentRange, 
  getSegmentDurationMinutes, 
  computeSegmentLanes, 
  formatDurationHours,
  isSegmentInHour,
  getSegmentHourOverlap,
  isSegmentMatchingDateOrDay,
  getHourSegmentsLayout
} from '../lib/segments';
import { MoveTaskModal } from './TasksPage';
import { cn, formatJalaali, toPersianDigits, formatHoursMinutesPersian } from '../lib/utils';
import { getAdjustedDayMins } from '../lib/effectiveTime';
import { resolveColorHex, getContrastTextColor, getColorTheme, resolveTaskColor } from '../lib/colors';
import { addDaysToDateStr } from '../lib/annualWeeks';

// Helpers for Tehran Time
const getTehranDate = () => {
  const str = new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' });
  return new Date(str);
};

const getJalaliParts = (date: Date) => {
  return {
    weekday: new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', weekday: 'long' }).format(date),
    day: new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', day: 'numeric' }).format(date),
    month: new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', month: 'long' }).format(date),
    year: new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', year: 'numeric' }).format(date),
  };
};

const formatEstTime = (mins: number) => {
  if (!mins) return '0 د';
  if (mins < 60) return `${mins} د`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return `${h} س`;
  return `${h} س و ${m} د`;
};

const estimationOptions = (() => {
  const opts = [];
  for (let i = 5; i <= 60; i += 5) opts.push(i);
  for (let i = 90; i <= 240; i += 30) opts.push(i);
  for (let i = 300; i <= 6000; i += 60) opts.push(i);
  return opts;
})();

export const getSlotDisplayPlannedMinutes = (
  slotsInHour: { id: string; plannedTaskId?: string; plannedMinutes?: number }[], 
  currentSlot: { id: string; plannedTaskId?: string; plannedMinutes?: number }
): number => {
  if (!currentSlot.plannedTaskId) return 0;
  if (currentSlot.plannedMinutes && currentSlot.plannedMinutes > 0) {
    return currentSlot.plannedMinutes;
  }
  
  const plannedSlots = slotsInHour.filter(s => !!s.plannedTaskId);
  const count = plannedSlots.length;
  if (count <= 1) return 60;
  
  const slotIdx = plannedSlots.findIndex(s => s.id === currentSlot.id);
  const idx = slotIdx >= 0 ? slotIdx : 0;
  
  // Check if other slots in this hour have explicit custom plannedMinutes
  const explicitCustomMins = plannedSlots.reduce((sum, s) => sum + (s.plannedMinutes || 0), 0);
  const unassignedCount = plannedSlots.filter(s => !s.plannedMinutes).length;
  
  if (explicitCustomMins > 0 && explicitCustomMins < 60 && unassignedCount === 1) {
    return 60 - explicitCustomMins;
  }

  // Default display algorithm
  if (count === 2) {
    return idx === 0 ? 40 : 20;
  }
  if (count === 3) {
    return idx === 0 ? 30 : 15;
  }
  if (idx === 0) return 24;
  if (idx === 1) return 12;
  const remCount = Math.max(1, count - 2);
  return Math.max(1, Math.round(24 / remCount));
};

function WeeklyHourDetailModal({ 
  isOpen, 
  onClose, 
  dateStr, 
  sectionId, 
  hour,
  setTaskModal,
  setTimeModal,
  setQualityModal,
  setPlannedTimeModal
}: {
  isOpen: boolean;
  onClose: () => void;
  dateStr?: string;
  sectionId?: string;
  hour?: number;
  setTaskModal: (v: any) => void;
  setTimeModal: (v: any) => void;
  setQualityModal: (v: any) => void;
  setPlannedTimeModal: (v: any) => void;
}) {
  const { 
    dayPlans, 
    tasks, 
    categories, 
    addSlot, 
    removeSlot, 
    clearSlot, 
    updateSlot, 
    isEffectiveTimeMode,
    plannerColorMode,
    workDomains: storeDomains,
    domainWrappers: storeWrappers
  } = useAppStore();
  
  const workDomains = storeDomains && storeDomains.length > 0 ? storeDomains : DEFAULT_WORK_DOMAINS;
  const domainWrappers = storeWrappers && storeWrappers.length > 0 ? storeWrappers : DEFAULT_DOMAIN_WRAPPERS;
  const getTask = (id?: string) => tasks.find(t => t.id === id);
  
  const dayPlan = dateStr ? (dayPlans[dateStr] || { date: dateStr, sections: generateEmptySections() }) : null;
  const { slotAdjustments } = React.useMemo(() => 
    dayPlan ? getAdjustedDayMins(dayPlan, tasks, categories) : { slotAdjustments: {} }, 
  [dayPlan, tasks, categories]);

  if (!isOpen || !dateStr || !sectionId || hour === undefined || !dayPlan) return null;

  const section = dayPlan.sections.find(s => s.id === sectionId);
  const slots = section ? section.slots.filter(s => s.hour === hour) : [];
  
  const totalTracked = slots.reduce((sum, slot) => sum + (isEffectiveTimeMode && slot.executedTaskId && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0))), 0);

  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPressTriggeredRef = useRef(false);

  const handlePlannedSlotPointerDown = (slotId: string, currentMins: number, isCustom: boolean) => {
    isLongPressTriggeredRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      isLongPressTriggeredRef.current = true;
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(40); } catch (e) {}
      }
      setPlannedTimeModal({
        isOpen: true,
        dateStr,
        sectionId,
        slotId,
        currentMinutes: currentMins,
        isCustomSet: isCustom
      });
    }, 450);
  };

  const handlePlannedSlotPointerUp = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePlannedSlotClick = (e: React.MouseEvent, slotId: string) => {
    if (isLongPressTriggeredRef.current) {
      e.preventDefault();
      e.stopPropagation();
      isLongPressTriggeredRef.current = false;
      return;
    }
    setTaskModal({ isOpen: true, dateStr, sectionId, slotId, type: 'planned' });
  };

  const handlePlannedSlotContextMenu = (e: React.MouseEvent, slotId: string, currentMins: number, isCustom: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setPlannedTimeModal({
      isOpen: true,
      dateStr,
      sectionId,
      slotId,
      currentMinutes: currentMins,
      isCustomSet: isCustom
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[150] flex flex-col items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-3 border-b border-[#EEEEEE] bg-[#FAFAFA]">
          <h3 className="font-bold text-sm text-[#1A1A1A]">برنامه‌ریزی ساعت {hour.toString().padStart(2, '0')}:00</h3>
          <button onClick={onClose} className="p-1 hover:bg-[#E5E5E5] rounded transition-colors">
            <X className="w-4 h-4 text-[#888]" />
          </button>
        </div>
        
        <div className="p-4 overflow-y-auto bg-white flex flex-col">
          <div className="flex bg-[#FDFDFD] border border-[#EEEEEE] rounded p-2 mb-4 relative">
             <div className="flex flex-col items-center justify-center w-12 border-l border-[#EEEEEE] pl-2 mr-2">
                <span className="text-xl font-bold font-mono text-[#1A1A1A]">{hour.toString().padStart(2, '0')}</span>
                <span className="text-[10px] font-bold text-[#888]">
                   {hour < 12 ? 'AM' : 'PM'}
                </span>
                
                <div className="mt-2 flex flex-col items-center gap-1">
                  {totalTracked > 0 && totalTracked < 60 && (
                    <span className="text-[9px] font-bold text-orange-700 bg-orange-100 px-1 py-0.5 rounded border border-orange-200" title="کسری پایش">-{60 - totalTracked}</span>
                  )}
                  {totalTracked === 60 && (
                    <CheckCircle2 className="w-4 h-4 text-green-500" title="پایش کامل" />
                  )}
                  {totalTracked > 60 && (
                    <span className="text-[9px] font-bold text-red-700 bg-red-100 px-1 py-0.5 rounded border border-red-200" title="بیش از ۶۰ دقیقه!">+{totalTracked - 60}</span>
                  )}
                </div>
                
                {slots.length < 10 && (
                  <button
                    onClick={() => addSlot(dateStr, sectionId, hour)}
                    className="p-1 mt-2 hover:bg-black/5 transition-colors rounded border border-dashed border-gray-300"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#888]" />
                  </button>
                )}
             </div>
             
             <div className="flex-1 flex flex-col divide-y divide-[#F0F0F0]">
                {slots.map((slot, index) => {
                  const plannedTask = getTask(slot.plannedTaskId);
                  const executedTask = getTask(slot.executedTaskId);
                  const plannedColor = plannedTask ? resolveTaskColor(plannedTask.id, tasks, categories, workDomains, domainWrappers, plannerColorMode) : null;
                  const executedColor = executedTask ? resolveTaskColor(executedTask.id, tasks, categories, workDomains, domainWrappers, plannerColorMode) : null;
                  const isTaller = index < 2;
                  
                  return (
                    <div key={slot.id} className={cn(
                      "grid grid-cols-[16px_1fr_1fr_32px_32px] gap-1 p-1 items-center hover:bg-black/5 transition-colors",
                      isTaller ? "min-h-[36px]" : "min-h-[28px]"
                    )}>
                      {/* Action */}
                      <div className="flex items-center justify-center">
                        {(!plannedTask && !executedTask) ? (
                          slots.length > 2 && (
                            <button 
                              onClick={() => removeSlot(dateStr, sectionId, slot.id)}
                              className="text-red-300 hover:text-red-500 transition-colors p-1"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )
                        ) : (
                          <button 
                            onClick={() => clearSlot(dateStr, sectionId, slot.id)}
                            className="text-[#CCC] hover:text-[#888] transition-colors p-1"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      
                      {/* Planned */}
                      {(() => {
                        const displayPlannedMins = getSlotDisplayPlannedMinutes(slots, slot);
                        return (
                          <button 
                            onPointerDown={() => handlePlannedSlotPointerDown(slot.id, displayPlannedMins, !!slot.plannedMinutes)}
                            onPointerUp={handlePlannedSlotPointerUp}
                            onPointerLeave={handlePlannedSlotPointerUp}
                            onPointerCancel={handlePlannedSlotPointerUp}
                            onContextMenu={(e) => handlePlannedSlotContextMenu(e, slot.id, displayPlannedMins, !!slot.plannedMinutes)}
                            onClick={(e) => handlePlannedSlotClick(e, slot.id)}
                            className={cn(
                              "h-full rounded border flex items-center justify-between px-1 text-[9px] font-medium leading-tight relative overflow-hidden select-none",
                              plannedTask 
                                 ? "bg-[#FAFAFA] border-[#EEEEEE] text-[#444]"
                                 : "border-dashed border-[#CCC] text-[#AAA] hover:bg-[#FDFDFD]"
                            )}
                            style={plannedColor ? {
                              borderRight: `3px solid ${plannedColor}`,
                              borderColor: plannedColor + '40',
                              backgroundColor: plannedColor + '08'
                            } : undefined}
                            title={plannedTask ? `${plannedTask.title} (مدت برنامه‌ریزی: ${displayPlannedMins} دقیقه - برای تغییر نگه دارید)` : "انتخاب تسک برنامه‌ریزی"}
                          >
                            {plannedTask ? (
                              <>
                                <span className="line-clamp-2 text-right flex-1 min-w-0 pr-0.5">{plannedTask.title}</span>
                                <span 
                                  className={cn(
                                    "text-[8px] font-mono shrink-0 pl-0.5 text-left leading-none transition-colors",
                                    slot.plannedMinutes ? "text-gray-500 font-bold" : "text-gray-400/70 font-normal"
                                  )}
                                >
                                  {toPersianDigits(displayPlannedMins)}
                                </span>
                              </>
                            ) : ""}
                          </button>
                        );
                      })()}
                      
                      {/* Executed */}
                      <div className="h-full flex flex-col relative min-w-0">
                        <button 
                          onClick={() => setTaskModal({ isOpen: true, dateStr, sectionId, slotId: slot.id, type: 'executed' })}
                          className={cn(
                            "flex-1 rounded border flex items-center justify-center px-1 text-[9px] font-bold leading-tight",
                            executedTask 
                               ? "bg-white border-[#E5E5E5] text-[#1A1A1A] shadow-sm"
                               : "border-dashed border-[#CCC] text-[#AAA] hover:bg-[#FDFDFD]"
                          )}
                          style={executedColor ? {
                            borderRight: `3px solid ${executedColor}`,
                            borderColor: executedColor + '50',
                            backgroundColor: executedColor + '15'
                          } : undefined}
                        >
                          {executedTask ? <span className="line-clamp-2 w-full text-right">{executedTask.title}</span> : ""}
                        </button>
                        {!executedTask && plannedTask && (
                           <button 
                             onClick={() => updateSlot(dateStr, sectionId, slot.id, { executedTaskId: plannedTask.id })}
                             className="absolute -bottom-1 -left-1 bg-black text-white text-[7px] font-bold px-1 rounded shadow z-10 opacity-80 hover:opacity-100"
                           >
                             همان
                           </button>
                        )}
                      </div>
                      
                      {/* Time */}
                      <div className="relative h-full flex items-stretch">
                        <button
                          onClick={() => executedTask && setTimeModal({ isOpen: true, sectionId, slotId: slot.id })}
                          disabled={!executedTask}
                          className={cn(
                            "w-full h-full rounded border flex items-center justify-center text-[9px] font-mono relative",
                            slot.timeSpentMinutes 
                               ? "bg-green-50 border-green-200 text-green-700 font-bold"
                               : executedTask ? "bg-white border-[#E5E5E5] text-[#888] hover:bg-[#FAFAFA]" : "bg-transparent border-transparent text-transparent"
                          )}
                        >
                          {slot.timeSpentMinutes ? slot.timeSpentMinutes : executedTask ? '--' : ''}
                        </button>
                        {isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined && slotAdjustments[slot.id] !== (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0)) && (() => {
                          const rawMins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
                          const adjMins = slotAdjustments[slot.id];
                          const badgeColor = adjMins > rawMins ? 'bg-green-700' : 'bg-rose-800';
                          return (
                            <div className={`absolute -top-1 -right-1.5 ${badgeColor} text-white text-[7px] leading-none px-1 py-0.5 rounded shadow-sm z-10 font-bold`}>
                              {adjMins}
                            </div>
                          );
                        })()}
                      </div>
                      
                      {/* Quality */}
                      <button
                        onClick={() => executedTask && setQualityModal({ isOpen: true, sectionId, slotId: slot.id })}
                        disabled={!executedTask}
                        className={cn(
                          "h-full rounded border flex items-center justify-center text-[9px] font-bold",
                          slot.quality === 'good' ? "bg-green-50 border-green-200 text-green-700" :
                          slot.quality === 'medium' ? "bg-yellow-50 border-yellow-200 text-yellow-700" :
                          slot.quality === 'bad' ? "bg-red-50 border-red-200 text-red-700" :
                          executedTask ? "bg-white border-[#E5E5E5] text-[#888] hover:bg-[#FAFAFA]" : "bg-transparent border-transparent text-transparent"
                        )}
                      >
                        {slot.quality === 'good' ? 'خ' :
                         slot.quality === 'medium' ? 'م' :
                         slot.quality === 'bad' ? 'ب' :
                         executedTask ? '--' : ''}
                      </button>
                    </div>
                  );
                })}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PlannerPage() {
  const [expandedPlannerTasks, setExpandedPlannerTasks] = useState<Record<string, boolean>>({});
  const [editingInboxTaskId, setEditingInboxTaskId] = useState<string | null>(null);
  const [editingInboxTaskTitle, setEditingInboxTaskTitle] = useState<string>('');
  const [nowTehran, setNowTehran] = useState(getTehranDate());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTehran(getTehranDate());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const { 
    dayPlans, 
    getOrCreateDayPlan, 
    updateSlot, 
    addSlot, 
    tasks, 
    categories, 
    removeSlot, 
    clearSlot, 
    plannerDate, 
    plannerSection, 
    setPlannerState, 
    isEffectiveTimeMode, 
    updateTask, 
    setGlobalNavToTasks, 
    globalNavToPlanner, 
    setGlobalNavToPlanner, 
    addTask, 
    reorderTask, 
    addWeeklyRoutine, 
    weeklyRoutines,
    applyWeeklyRoutineToDates,
    plannerColorMode,
    setPlannerColorMode,
    workDomains: storeDomains,
    domainWrappers: storeWrappers,
    segments,
    addSegment,
    updateSegment,
    deleteSegment,
    undo,
    undoHistory,
    addRoutineInstance,
    removeRoutineInstance,
    dismissRoutine,
    toggleRoutineInstance,
    updateRoutineInstance,
    moveRoutineInstanceDate,
    clearWeekSchedule
  } = useAppStore();

  const undoCount = undoHistory?.length || 0;
  const [undoToast, setUndoToast] = useState(false);
  const [clearWeekConfirmOpen, setClearWeekConfirmOpen] = useState(false);
  const [dueViewType, setDueViewType] = useState<'tasks' | 'routines'>('tasks');
  const [dueSortMode, setDueSortMode] = useState<'default' | 'priority' | 'effort'>('default');
  const [routinePickerOpen, setRoutinePickerOpen] = useState(false);
  const [historyModalTaskId, setHistoryModalTaskId] = useState<string | null>(null);
  const [recurrenceModalTaskId, setRecurrenceModalTaskId] = useState<string | null>(null);
  const [routineDatePickerItem, setRoutineDatePickerItem] = useState<{ id: string; date: string; taskId: string; isAutoSpawned: boolean } | null>(null);
  const [routinePropPopoverItem, setRoutinePropPopoverItem] = useState<any | null>(null);
  const [routineEstPopoverItem, setRoutineEstPopoverItem] = useState<any | null>(null);
  const [routineDatePopoverItem, setRoutineDatePopoverItem] = useState<any | null>(null);

  const workDomains = storeDomains && storeDomains.length > 0 ? storeDomains : DEFAULT_WORK_DOMAINS;
  const domainWrappers = storeWrappers && storeWrappers.length > 0 ? storeWrappers : DEFAULT_DOMAIN_WRAPPERS;

  useEffect(() => {
    if (globalNavToPlanner?.showTodayTasks) {
      setShowTodayTasks(true);
      setGlobalNavToPlanner(null);
    }
  }, [globalNavToPlanner]);
  
  const todayStr = format(nowTehran, 'yyyy-MM-dd');
  const dateStr = plannerDate || todayStr;
  const currentDate = useMemo(() => {
    const [gy, gm, gd] = dateStr.split('-').map(Number);
    return new Date(gy, gm - 1, gd, 12, 0, 0);
  }, [dateStr]);
  
  const setCurrentDate = (d: Date) => {
     setPlannerState(format(d, 'yyyy-MM-dd'), plannerSection || activeSection);
  };

  const dayPlan = dayPlans[dateStr] || { date: dateStr, sections: generateEmptySections() };
  const { slotAdjustments } = useMemo(() => getAdjustedDayMins(dayPlan, tasks, categories), [dayPlan, tasks, categories]);

  const todayDeadlineTasks = useMemo(() => {
    return tasks.filter(t => !t.isArchived && t.targetDate === dateStr);
  }, [tasks, dateStr]);

  const activeDayRoutines = useMemo(() => {
    const instances = dayPlan.routineInstances || [];
    const dismissedIds = new Set(dayPlan.dismissedRoutineTaskIds || []);
    const matchingTasks = tasks.filter(t => t.isRoutine && !t.isArchived && doesDateMatchRecurrence(dateStr, t.recurrence));
    
    const result: {
      id: string;
      taskId: string;
      date: string;
      isCompleted: boolean;
      timeSpentMinutes?: number;
      task: any;
      isAutoSpawned: boolean;
      estimatedMinutes?: number;
      priority?: any;
      effortType?: any;
    }[] = [];

    instances.forEach(inst => {
      const task = tasks.find(t => t.id === inst.taskId);
      if (task) {
        result.push({
          ...inst,
          task,
          isAutoSpawned: false,
          estimatedMinutes: inst.estimatedMinutes !== undefined ? inst.estimatedMinutes : task.estimatedMinutes,
          priority: inst.priority !== undefined ? inst.priority : task.priority,
          effortType: inst.effortType !== undefined ? inst.effortType : task.effortType,
        });
      }
    });

    matchingTasks.forEach(mt => {
      if (!dismissedIds.has(mt.id) && !result.some(r => r.taskId === mt.id)) {
        result.push({
          id: `auto-${mt.id}-${dateStr}`,
          taskId: mt.id,
          date: dateStr,
          isCompleted: false,
          task: mt,
          isAutoSpawned: true,
          estimatedMinutes: mt.estimatedMinutes,
          priority: mt.priority,
          effortType: mt.effortType,
        });
      }
    });

    return result;
  }, [dayPlan, dateStr, tasks]);

  const taskStats = useMemo(() => {
    const stats: Record<string, { scheduledMins: number; scheduledSlots: number; executedMins: number; executedSlots: number }> = {};
    dayPlan.sections.forEach(sec => {
      const hourSlotsMap: Record<number, typeof sec.slots> = {};
      sec.slots.forEach(slot => {
        const h = slot.hour ?? 0;
        if (!hourSlotsMap[h]) hourSlotsMap[h] = [];
        hourSlotsMap[h].push(slot);
      });

      sec.slots.forEach(slot => {
        if (slot.plannedTaskId) {
          if (!stats[slot.plannedTaskId]) stats[slot.plannedTaskId] = { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
          const h = slot.hour ?? 0;
          const hourSlots = hourSlotsMap[h] || [slot];
          const pm = getSlotDisplayPlannedMinutes(hourSlots, slot);
          stats[slot.plannedTaskId].scheduledMins += pm;
          stats[slot.plannedTaskId].scheduledSlots += 1;
        }
        if (slot.executedTaskId) {
          if (!stats[slot.executedTaskId]) stats[slot.executedTaskId] = { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
          const mins = isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || 15);
          stats[slot.executedTaskId].executedMins += mins;
          stats[slot.executedTaskId].executedSlots += 1;
        }
      });
    });
    return stats;
  }, [dayPlan, isEffectiveTimeMode, slotAdjustments]);

  useEffect(() => {
    if (!dayPlans[dateStr]) {
      getOrCreateDayPlan(dateStr);
    }
  }, [dateStr, dayPlans, getOrCreateDayPlan]);

  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [showTodayTasks, setShowTodayTasks] = useState(false);
  const [showInboxTasks, setShowInboxTasks] = useState(false);
  const [inboxInput, setInboxInput] = useState('');
  const [completedInSession, setCompletedInSession] = useState<Set<string>>(new Set());
  const [categorizedInSession, setCategorizedInSession] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!showInboxTasks) {
      setCompletedInSession(new Set());
      setCategorizedInSession(new Set());
    }
  }, [showInboxTasks]);
  const [draggedInboxTask, setDraggedInboxTask] = useState<string | null>(null);
  const [replyingToTask, setReplyingToTask] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [dropTargetInbox, setDropTargetInbox] = useState<{ id: string | null; position: 'before' | 'after' | 'inside' } | null>(null);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [filterPriority, setFilterPriority] = useState<string | null>(null);
  const [filterEffort, setFilterEffort] = useState<string | null>(null);
  const [filterCategoryType, setFilterCategoryType] = useState<string | null>(null);

  const [propPopoverTaskId, setPropPopoverTaskId] = useState<string | null>(null);
  const [estPopoverTaskId, setEstPopoverTaskId] = useState<string | null>(null);
  const [deadlinePopoverTaskId, setDeadlinePopoverTaskId] = useState<string | null>(null);
  const [popoverAnchorRect, setPopoverAnchorRect] = useState<DOMRect | null>(null);
  const [datePickerTaskId, setDatePickerTaskId] = useState<string | null>(null);
  const [moveModalTaskId, setMoveModalTaskId] = useState<string | null>(null);
  const [descModalTaskId, setDescModalTaskId] = useState<string | null>(null);

  const inboxTasks = useMemo(() => {
    const eligible = tasks.filter(t => {
      if (t.isArchived) return false;
      const isTodoOrCompleted = t.status === 'todo' || completedInSession.has(t.id);
      if (!isTodoOrCompleted) return false;
      if (categorizedInSession.has(t.id)) return true;
      return t.categoryId === null && t.parentId === null && t.targetDate === null;
    });

    return eligible.filter(t => {
      if (!t.parentId) return true;
      const parentInInbox = eligible.some(p => p.id === t.parentId);
      return !parentInInbox;
    });
  }, [tasks, completedInSession, categorizedInSession]);

  const handleAddInboxTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inboxInput.trim()) return;
    addTask({
      title: inboxInput.trim(),
      categoryId: null,
      parentId: null,
      isRoutine: false,
      isDetailed: false,
      effortType: 'none',
      status: 'todo',
      priority: 'none',
      description: '',
      targetDate: null,
      isHardDeadline: false,
      estimatedMinutes: 0
    });
    setInboxInput('');
  };

  const [todayInput, setTodayInput] = useState('');

  const handleAddTodayTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todayInput.trim()) return;
    addTask({
      title: todayInput.trim(),
      categoryId: null,
      parentId: null,
      isRoutine: false,
      isDetailed: false,
      effortType: 'none',
      status: 'todo',
      priority: 'none',
      description: '',
      targetDate: dateStr,
      isHardDeadline: false,
      estimatedMinutes: 0
    });
    setTodayInput('');
  };
  const [taskModal, setTaskModal] = useState<{isOpen: boolean, dateStr?: string, sectionId?: string, slotId?: string, hour?: number, type?: 'planned'|'executed'}>({ isOpen: false });
  const [timeModal, setTimeModal] = useState<{isOpen: boolean, sectionId?: string, slotId?: string}>({ isOpen: false });
  const [qualityModal, setQualityModal] = useState<{isOpen: boolean, sectionId?: string, slotId?: string}>({ isOpen: false });
  const [plannedTimeModal, setPlannedTimeModal] = useState<{
    isOpen: boolean;
    dateStr?: string;
    sectionId?: string;
    slotId?: string;
    currentMinutes?: number;
    isCustomSet?: boolean;
  }>({ isOpen: false });

  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPressTriggeredRef = useRef(false);

  const handlePlannedSlotPointerDown = (slotId: string, sectionId: string, targetDate: string, currentMins: number, isCustom: boolean) => {
    isLongPressTriggeredRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      isLongPressTriggeredRef.current = true;
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(40); } catch (e) {}
      }
      setPlannedTimeModal({
        isOpen: true,
        dateStr: targetDate,
        sectionId,
        slotId,
        currentMinutes: currentMins,
        isCustomSet: isCustom
      });
    }, 450);
  };

  const handlePlannedSlotPointerUp = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePlannedSlotClick = (e: React.MouseEvent, slotId: string, sectionId: string, targetDate?: string) => {
    if (isLongPressTriggeredRef.current) {
      e.preventDefault();
      e.stopPropagation();
      isLongPressTriggeredRef.current = false;
      return;
    }
    setTaskModal({ isOpen: true, dateStr: targetDate, sectionId, slotId, type: 'planned' });
  };

  const handlePlannedSlotContextMenu = (e: React.MouseEvent, slotId: string, sectionId: string, targetDate: string, currentMins: number, isCustom: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setPlannedTimeModal({
      isOpen: true,
      dateStr: targetDate,
      sectionId,
      slotId,
      currentMinutes: currentMins,
      isCustomSet: isCustom
    });
  };

  const [routineModalOpen, setRoutineModalOpen] = useState(false);
  const [saveRoutineModalOpen, setSaveRoutineModalOpen] = useState(false);
  const [weeklyHourModal, setWeeklyHourModal] = useState<{isOpen: boolean, dateStr?: string, sectionId?: string, hour?: number}>({ isOpen: false });
  const [routineNameInput, setRoutineNameInput] = useState('');
  const [birdseyeView, setBirdseyeView] = useState<'all_day' | 'glance' | 'weekly'>('all_day');
  const [showSegmentsInGlance, setShowSegmentsInGlance] = useState(false);
  const [isSegmentModalOpen, setIsSegmentModalOpen] = useState(false);
  const [editingSegment, setEditingSegment] = useState<TimeSegment | null>(null);
  const [segmentModalDefaultDay, setSegmentModalDefaultDay] = useState(0);
  const [segmentModalDefaultHour, setSegmentModalDefaultHour] = useState(9);
  const [segmentModalDefaultDate, setSegmentModalDefaultDate] = useState(dateStr);
  const [showSegmentBannerOnHours, setShowSegmentBannerOnHours] = useState(true);

  const segmentLongPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isSegmentLongPressTriggeredRef = useRef(false);
  const segmentTouchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const [pressingCellKey, setPressingCellKey] = useState<string | null>(null);

  const handleCellPointerDown = (targetDate: string, hour: number, e: React.PointerEvent) => {
    isSegmentLongPressTriggeredRef.current = false;
    if (segmentLongPressTimerRef.current) {
      clearTimeout(segmentLongPressTimerRef.current);
      segmentLongPressTimerRef.current = null;
    }
    if (!showSegmentsInGlance || glanceMode !== 'planned') return;

    segmentTouchStartPosRef.current = { x: e.clientX, y: e.clientY };
    const cellKey = `${targetDate}-${hour}`;
    setPressingCellKey(cellKey);

    segmentLongPressTimerRef.current = setTimeout(() => {
      isSegmentLongPressTriggeredRef.current = true;
      setPressingCellKey(null);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(40); } catch (err) {}
      }
      const [gy, gm, gd] = targetDate.split('-').map(Number);
      const dayOfWeekIdx = (new Date(gy, gm - 1, gd, 12, 0, 0).getDay() + 1) % 7;
      const existingSeg = (segments || []).find(s => isSegmentMatchingDateOrDay(s, targetDate, dayOfWeekIdx) && isSegmentInHour(s, hour));
      if (existingSeg) {
        setEditingSegment(existingSeg);
      } else {
        setEditingSegment(null);
      }
      setSegmentModalDefaultDate(targetDate);
      setSegmentModalDefaultHour(hour);
      setIsSegmentModalOpen(true);
    }, 450);
  };

  const handleCellPointerMove = (e: React.PointerEvent) => {
    if (segmentTouchStartPosRef.current && segmentLongPressTimerRef.current) {
      const dx = Math.abs(e.clientX - segmentTouchStartPosRef.current.x);
      const dy = Math.abs(e.clientY - segmentTouchStartPosRef.current.y);
      if (dx > 12 || dy > 12) {
        clearTimeout(segmentLongPressTimerRef.current);
        segmentLongPressTimerRef.current = null;
        setPressingCellKey(null);
      }
    }
  };

  const handleCellPointerUp = () => {
    if (segmentLongPressTimerRef.current) {
      clearTimeout(segmentLongPressTimerRef.current);
      segmentLongPressTimerRef.current = null;
    }
    setPressingCellKey(null);
  };

  const handleCellContextMenu = (targetDate: string, hour: number, e: React.MouseEvent) => {
    if (showSegmentsInGlance && glanceMode === 'planned') {
      e.preventDefault();
      e.stopPropagation();
      if (segmentLongPressTimerRef.current) {
        clearTimeout(segmentLongPressTimerRef.current);
        segmentLongPressTimerRef.current = null;
      }
      setPressingCellKey(null);
      const [gy, gm, gd] = targetDate.split('-').map(Number);
      const dayOfWeekIdx = (new Date(gy, gm - 1, gd, 12, 0, 0).getDay() + 1) % 7;
      const existingSeg = (segments || []).find(s => isSegmentMatchingDateOrDay(s, targetDate, dayOfWeekIdx) && isSegmentInHour(s, hour));
      if (existingSeg) {
        setEditingSegment(existingSeg);
      } else {
        setEditingSegment(null);
      }
      setSegmentModalDefaultDate(targetDate);
      setSegmentModalDefaultHour(hour);
      setIsSegmentModalOpen(true);
    }
  };

  const [weeklyTooltip, setWeeklyTooltip] = useState<{ x: number, y: number, text: string } | null>(null);
  const [isWeeklyFullScreen, setIsWeeklyFullScreen] = useState(false);
  const [glanceMode, setGlanceMode] = useState<'executed' | 'planned' | 'segments_only'>('executed');
  const [glanceDetail, setGlanceDetail] = useState<'dominant' | 'proportional'>('dominant');
  const [showTaskNames, setShowTaskNames] = useState(false);
  const [isDesktopDockOpen, setIsDesktopDockOpen] = useState(true);
  const [desktopDockTab, setDesktopDockTab] = useState<'today' | 'inbox' | 'all'>('today');
  const [isTwoColumnDaily, setIsTwoColumnDaily] = useState(true);
  const activeSection = plannerSection || dayPlan.sections[0].id;
  const setActiveSection = (sec) => {
     setPlannerState(dateStr, sec);
  };

  const isWeeklyMode = activeSection === 'all' && birdseyeView === 'weekly';

  const handlePrev = () => {
    if (isWeeklyMode) {
      setPlannerState(addDaysToDateStr(dateStr, -7), plannerSection || activeSection);
    } else {
      setPlannerState(addDaysToDateStr(dateStr, -1), plannerSection || activeSection);
    }
  };

  const handleNext = () => {
    if (isWeeklyMode) {
      setPlannerState(addDaysToDateStr(dateStr, 7), plannerSection || activeSection);
    } else {
      setPlannerState(addDaysToDateStr(dateStr, 1), plannerSection || activeSection);
    }
  };

  const handlePrevDay = handlePrev;
  const handleNextDay = handleNext;
  
  const currentHour = nowTehran.getHours();
  let currentSectionIdx = 0;
  if (currentHour >= 0 && currentHour < 6) currentSectionIdx = 0;
  else if (currentHour >= 6 && currentHour < 12) currentSectionIdx = 1;
  else if (currentHour >= 12 && currentHour < 18) currentSectionIdx = 2;
  else currentSectionIdx = 3;

  const weekDays = useMemo(() => {
    const [gy, gm, gd] = dateStr.split('-').map(Number);
    const noonDate = new Date(gy, gm - 1, gd, 12, 0, 0);
    // In Iran, week starts on Saturday (JS getDay(): Saturday = 6, Sunday = 0, ..., Friday = 5)
    const daysSinceSaturday = (noonDate.getDay() + 1) % 7;
    const saturdayDateStr = addDaysToDateStr(dateStr, -daysSinceSaturday);

    return Array.from({ length: 7 }).map((_, i) => {
      const dayDateStr = addDaysToDateStr(saturdayDateStr, i);
      const [y, m, d] = dayDateStr.split('-').map(Number);
      return new Date(y, m - 1, d, 12, 0, 0);
    });
  }, [dateStr]);

  const handleSaveRoutine = () => {
    setSaveRoutineModalOpen(true);
  };
  
  const executeSaveRoutine = (name: string) => {
    const routineDays: Record<number, { hour: number, slots: { plannedTaskId?: string }[] }[]> = {};
    const routineSegments: TimeSegment[] = [];

    weekDays.forEach((d, i) => {
      const dStr = format(d, 'yyyy-MM-dd');
      const plan = dayPlans[dStr];
      const hoursData = [];
      for(let h=0; h<24; h++) {
        if (plan) {
          const secIdx = Math.floor(h / 6);
          const section = plan.sections[secIdx];
          if (section) {
            const slots = section.slots.filter(s => s.hour === h).map(s => ({ plannedTaskId: s.plannedTaskId, plannedMinutes: s.plannedMinutes }));
            hoursData.push({ hour: h, slots });
          }
        }
      }
      routineDays[i] = hoursData;

      // Extract this day's segments into the routine segments
      const daySegs = (segments || []).filter(s => isSegmentMatchingDateOrDay(s, dStr, i));
      daySegs.forEach(ds => {
        routineSegments.push({
          ...ds,
          id: `seg-r-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          dayOfWeek: i,
          date: undefined
        });
      });
    });

    addWeeklyRoutine({ name, days: routineDays, segments: routineSegments });
    setSaveRoutineModalOpen(false);
    setRoutineNameInput('');
  };

  const handleToday = () => {
    const tehranNow = getTehranDate();
    const tStr = format(tehranNow, 'yyyy-MM-dd');
    if (activeSection === 'all') {
      setPlannerState(tStr, 'all');
    } else {
      setPlannerState(tStr, `sec-${currentSectionIdx}`);
    }
  };

  // Only set to today initially if not set
  useEffect(() => {
    if (!plannerDate || !plannerSection) {
       handleToday();
    }
  }, []);

  const getTask = (id?: string) => tasks.find(t => t.id === id);

  const getParentPath = (taskId: string) => {
    let path: string[] = [];
    let current = tasks.find(t => t.id === taskId);
    let visited = new Set<string>();
    
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      
      if (current.parentId) {
        const parent = tasks.find(t => t.id === current.parentId);
        if (parent) {
          path.unshift(parent.title);
          current = parent;
        } else {
          if (current.categoryId) {
            const cat = categories.find(c => c.id === current.categoryId);
            if (cat) {
              path.unshift(`[${cat.name}]`);
            }
          }
          break;
        }
      } else {
        if (current.categoryId) {
          const cat = categories.find(c => c.id === current.categoryId);
          if (cat) {
            path.unshift(`[${cat.name}]`);
          }
        }
        break;
      }
    }
    return path.join(' ‹ ');
  };

  const getRootCategoryType = (taskId?: string) => {
    if (!taskId) return undefined;
    let currentTask = getTask(taskId);
    let visited = new Set<string>();
    while (currentTask && currentTask.parentId && !visited.has(currentTask.id)) {
      visited.add(currentTask.id);
      currentTask = getTask(currentTask.parentId);
    }
    if (currentTask && currentTask.categoryId) {
      const cat = categories.find(c => c.id === currentTask.categoryId);
      return cat?.type;
    }
    return undefined;
  };

  const getTaskResolvedColor = (taskId?: string | null) => {
    return resolveTaskColor(taskId, tasks, categories, workDomains, domainWrappers, plannerColorMode);
  };

  const getTaskVisuals = (tid: string) => {
    let title = "";
    let bgColor = "transparent";
    let textColor = "#AAA";
    const task = getTask(tid);
    if (task) {
      title = task.title;
      const hex = getTaskResolvedColor(task.id);
      if (hex) {
        bgColor = hex;
        textColor = getContrastTextColor(hex);
      }
    }
    return { title, bgColor, textColor };
  };

  const filteredTodayDeadlineTasks = useMemo(() => {
    return todayDeadlineTasks.filter(t => {
      if (hideCompleted && t.status === 'completed') return false;
      if (filterPriority && t.priority !== filterPriority) return false;
      if (filterEffort && t.effortType !== filterEffort) return false;
      
      if (filterCategoryType) {
        const type = getRootCategoryType(t.id);
        if (!type) return false;
        const matchedWrapper = domainWrappers.find(w => w.id === filterCategoryType);
        if (matchedWrapper) {
          if (!matchedWrapper.domainIds.includes(type)) return false;
        } else {
          if (type !== filterCategoryType) return false;
        }
      }
      return true;
    });
  }, [todayDeadlineTasks, hideCompleted, filterPriority, filterEffort, filterCategoryType, categories, tasks, domainWrappers]);

  const sortedTodayDeadlineTasks = useMemo(() => {
    const list = [...filteredTodayDeadlineTasks];
    if (dueSortMode === 'priority') {
      const pWeights: Record<string, number> = { high: 1, medium: 2, low: 3, none: 4 };
      list.sort((a, b) => (pWeights[a.priority || 'none'] || 4) - (pWeights[b.priority || 'none'] || 4));
    } else if (dueSortMode === 'effort') {
      const eWeights: Record<string, number> = { focused: 1, light: 2, short: 3, none: 4 };
      list.sort((a, b) => (eWeights[a.effortType || 'none'] || 4) - (eWeights[b.effortType || 'none'] || 4));
    }
    return list;
  }, [filteredTodayDeadlineTasks, dueSortMode]);

  const filteredAndSortedRoutines = useMemo(() => {
    let list = activeDayRoutines.filter(item => {
      const { task, isCompleted } = item;
      if (hideCompleted && isCompleted) return false;
      const effectivePriority = item.priority !== undefined ? item.priority : task.priority;
      const effectiveEffort = item.effortType !== undefined ? item.effortType : task.effortType;
      if (filterPriority && effectivePriority !== filterPriority) return false;
      if (filterEffort && effectiveEffort !== filterEffort) return false;

      if (filterCategoryType) {
        const type = getRootCategoryType(task.id);
        if (!type) return false;
        const matchedWrapper = domainWrappers.find(w => w.id === filterCategoryType);
        if (matchedWrapper) {
          if (!matchedWrapper.domainIds.includes(type)) return false;
        } else {
          if (type !== filterCategoryType) return false;
        }
      }
      return true;
    });

    if (dueSortMode === 'priority') {
      const pWeights: Record<string, number> = { high: 1, medium: 2, low: 3, none: 4 };
      list.sort((a, b) => {
        const pa = a.priority !== undefined ? a.priority : a.task.priority;
        const pb = b.priority !== undefined ? b.priority : b.task.priority;
        return (pWeights[pa || 'none'] || 4) - (pWeights[pb || 'none'] || 4);
      });
    } else if (dueSortMode === 'effort') {
      const eWeights: Record<string, number> = { focused: 1, light: 2, short: 3, none: 4 };
      list.sort((a, b) => {
        const ea = a.effortType !== undefined ? a.effortType : a.task.effortType;
        const eb = b.effortType !== undefined ? b.effortType : b.task.effortType;
        return (eWeights[ea || 'none'] || 4) - (eWeights[eb || 'none'] || 4);
      });
    }

    return list;
  }, [activeDayRoutines, hideCompleted, filterPriority, filterEffort, filterCategoryType, dueSortMode, domainWrappers, categories, tasks]);

  const summaryStats = useMemo(() => {
    let totalEstimated = 0;
    let totalExecuted = 0;

    if (dueViewType === 'routines') {
      filteredAndSortedRoutines.forEach(item => {
        const est = item.estimatedMinutes !== undefined ? item.estimatedMinutes : (item.task.estimatedMinutes || 0);
        totalEstimated += est;
        totalExecuted += (taskStats[item.task.id]?.executedMins || 0);
      });
    } else {
      sortedTodayDeadlineTasks.forEach(t => {
        totalEstimated += (t.estimatedMinutes || 0);
        totalExecuted += (taskStats[t.id]?.executedMins || 0);
      });
    }

    let freeMinsLeft = 0;
    const currentHour = nowTehran.getHours();
    const currentMinute = nowTehran.getMinutes();

    dayPlan.sections.forEach(sec => {
      let slotIndexInHour = 0;
      let lastHour = -1;
      sec.slots.forEach((slot) => {
        const slotHour = slot.hour ?? 0;
        if (slotHour !== lastHour) {
          slotIndexInHour = 0;
          lastHour = slotHour;
        } else {
          slotIndexInHour++;
        }
        const slotMinute = slotIndexInHour * 30;
        
        if (dateStr === todayStr) {
           if (slotHour > currentHour || (slotHour === currentHour && currentMinute < slotMinute + 30)) {
             if (!slot.plannedTaskId && !slot.executedTaskId) freeMinsLeft += 30;
           }
        } else if (dateStr > todayStr) {
           if (!slot.plannedTaskId && !slot.executedTaskId) freeMinsLeft += 30;
        }
      });
    });

    return { totalEstimated, totalExecuted, freeMinsLeft };
  }, [dueViewType, sortedTodayDeadlineTasks, filteredAndSortedRoutines, taskStats, dayPlan, dateStr, todayStr, nowTehran]);

  const getHourColorStyle = (slots: any[]) => {
    const colorMins: Record<string, number> = {};
    
    slots.forEach(slot => {
      const targetId = slot.executedTaskId || slot.plannedTaskId;
      if (targetId) {
        const hex = getTaskResolvedColor(targetId);
        if (hex) {
          const mins = slot.executedTaskId 
            ? (isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || 15))
            : 15;
          colorMins[hex] = (colorMins[hex] || 0) + mins;
        }
      }
    });

    let maxHex = '';
    let maxMins = 0;
    Object.entries(colorMins).forEach(([hex, mins]) => {
      if (mins > maxMins) {
        maxMins = mins;
        maxHex = hex;
      }
    });

    if (maxMins === 0 || !maxHex) return { backgroundColor: '#ffffff', borderColor: '#E0E0E0' };
    
    return {
      backgroundColor: maxHex + '12',
      borderColor: maxHex + '40'
    };
  };

  const dateStatus = dateStr < todayStr ? 'past' : dateStr > todayStr ? 'future' : 'today';

  const jalaliDateParts = useMemo(() => getJalaliParts(currentDate), [currentDate]);

  const weekInfo = useMemo(() => {
    if (!weekDays || weekDays.length < 7) return null;
    const startParts = getJalaliParts(weekDays[0]);
    const endParts = getJalaliParts(weekDays[6]);
    const isCurrentWeek = weekDays.some(d => format(d, 'yyyy-MM-dd') === todayStr);
    
    let text = '';
    if (startParts.year === endParts.year) {
      if (startParts.month === endParts.month) {
        text = `${startParts.day} تا ${endParts.day} ${endParts.month} ${endParts.year}`;
      } else {
        text = `${startParts.day} ${startParts.month} تا ${endParts.day} ${endParts.month} ${endParts.year}`;
      }
    } else {
      text = `${startParts.day} ${startParts.month} ${startParts.year} تا ${endParts.day} ${endParts.month} ${endParts.year}`;
    }

    return {
      text,
      isCurrentWeek
    };
  }, [weekDays, todayStr]);

  const activeDateStatus = useMemo(() => {
    if (isWeeklyMode) {
      const startStr = format(weekDays[0], 'yyyy-MM-dd');
      const endStr = format(weekDays[6], 'yyyy-MM-dd');
      if (todayStr >= startStr && todayStr <= endStr) return 'today';
      if (endStr < todayStr) return 'past';
      return 'future';
    }
    return dateStatus;
  }, [isWeeklyMode, weekDays, todayStr, dateStatus]);

    const activeSections = activeSection === 'all' ? dayPlan.sections : dayPlan.sections.filter(s => s.id === activeSection);
  const slotsByHour = activeSections.reduce((acc, sec) => {
    sec.slots.forEach(slot => {
      const h = slot.hour ?? 0;
      if (!acc[h]) acc[h] = [];
      acc[h].push(slot);
    });
    return acc;
  }, {} as Record<number, typeof dayPlan.sections[0]['slots']>);

  const toggleStatus = (task: any) => {
    const nextStatus = task.status === 'completed' ? 'expired' : task.status === 'expired' ? 'todo' : 'completed';
    updateTask(task.id, { status: nextStatus });
  };

  const priorityLabels: any = { high: 'اولویت بالا', medium: 'اولویت متوسط', low: 'اولویت پایین' };
  const effortLabels: any = { focused: 'عمیق', light: 'سبک', short: 'کوتاه' };

  const renderInboxTask = (task: any, depth = 0) => {
    const children = tasks.filter(t => t.parentId === task.id && !t.isArchived && (t.status === 'todo' || completedInSession.has(t.id)));
    const isExpanded = expandedPlannerTasks[task.id] !== undefined ? expandedPlannerTasks[task.id] : true;
    
    const isDragged = draggedInboxTask === task.id;
    const isDropTarget = dropTargetInbox?.id === task.id;
    const dropPosition = dropTargetInbox?.position;

    const isPropOpen = propPopoverTaskId === task.id;
    const isEstOpen = estPopoverTaskId === task.id;
    const isDeadlineOpen = deadlinePopoverTaskId === task.id;
    const isAnyPopoverOpen = isPropOpen || isEstOpen || isDeadlineOpen;
    const isCompleted = task.status === 'completed';
    const isExpired = task.status === 'expired';
    const isHard = task.isHardDeadline;
    const parentPath = depth === 0 ? getParentPath(task.id) : null;
    const taskColor = getTaskResolvedColor(task.id);

    const handleDragStart = (e: React.DragEvent) => {
      e.stopPropagation();
      setDraggedInboxTask(task.id);
      e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!draggedInboxTask || draggedInboxTask === task.id) {
        setDropTargetInbox(null);
        return;
      }
      
      const isDescendant = (taskId: string, targetId: string) => {
        let current = tasks.find(x => x.id === targetId);
        let visited = new Set();
        while (current && current.parentId && !visited.has(current.id)) {
           visited.add(current.id);
           if (current.parentId === taskId) return true;
           current = tasks.find(x => x.id === current.parentId);
        }
        return false;
      };
      
      if (isDescendant(draggedInboxTask, task.id)) {
        setDropTargetInbox(null);
        return;
      }

      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const y = e.clientY - rect.top;
      let position: 'before' | 'after' | 'inside' = 'inside';
      if (y < rect.height * 0.25) position = 'before';
      else if (y > rect.height * 0.75) position = 'after';
      
      setDropTargetInbox({ id: task.id, position });
    };

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (draggedInboxTask && dropTargetInbox && dropTargetInbox.id === task.id) {
        const dragged = tasks.find(t => t.id === draggedInboxTask);
        const target = tasks.find(t => t.id === task.id);
        if (dragged && target) {
          if (dropTargetInbox.position === 'inside') {
            if (depth >= 3) {
              const siblings = tasks.filter(t => t.parentId === target.parentId && !t.isArchived && (t.status === 'todo' || completedInSession.has(t.id)));
              const targetIndex = siblings.findIndex(t => t.id === task.id);
              reorderTask(draggedInboxTask, target.parentId, targetIndex + 1);
            } else {
              reorderTask(draggedInboxTask, task.id, 0);
            }
          } else {
            const siblings = tasks.filter(t => t.parentId === target.parentId && !t.isArchived && (t.status === 'todo' || completedInSession.has(t.id)));
            const targetIndex = siblings.findIndex(t => t.id === task.id);
            reorderTask(draggedInboxTask, target.parentId, dropTargetInbox.position === 'before' ? targetIndex : targetIndex + 1);
          }
        }
      }
      setDraggedInboxTask(null);
      setDropTargetInbox(null);
    };

    return (
      <div key={task.id} className="flex flex-col w-full relative">
        {isDropTarget && dropPosition === 'before' && (
          <div className="absolute -top-1 left-0 right-0 h-0.5 bg-purple-500 z-10" />
        )}
        <div 
          draggable
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onDragEnd={() => { setDraggedInboxTask(null); setDropTargetInbox(null); }}
          className={cn(
            "flex flex-col text-[10px] border rounded p-1.5 transition-all group relative mb-1.5 cursor-grab active:cursor-grabbing",
            isAnyPopoverOpen ? "z-50" : "z-10",
            isDragged ? "opacity-40 scale-[0.98]" : "opacity-100",
            isDropTarget && dropPosition === 'inside' ? "border-purple-500 bg-purple-50" : 
            isCompleted ? "border-gray-200 opacity-60 bg-gray-50" : 
            isExpired ? "border-red-200/60 opacity-80 bg-red-50/40" : 
            "bg-white shadow-sm hover:border-[#CCC]"
          )}
          style={{ 
            marginRight: depth > 0 ? `${depth * 14}px` : '0',
            backgroundColor: (!isCompleted && !isExpired && taskColor && !(isDropTarget && dropPosition === 'inside')) ? taskColor + '0e' : undefined,
            borderColor: (!isCompleted && !isExpired && taskColor && !(isDropTarget && dropPosition === 'inside')) ? taskColor + '40' : undefined
          }}
        >
          <div className="flex items-start justify-between gap-1 w-full">
            <div className="flex items-start gap-1.5 flex-1 min-w-0">
              {/* Priority and Effort Column (Interactive Trigger) */}
              <div 
                className="flex flex-col items-center justify-center gap-1 shrink-0 mt-0.5 cursor-pointer relative z-30"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isPropOpen) {
                    setPropPopoverTaskId(null);
                    setPopoverAnchorRect(null);
                  } else {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setPopoverAnchorRect(rect);
                    setPropPopoverTaskId(task.id);
                    setEstPopoverTaskId(null);
                    setDeadlinePopoverTaskId(null);
                    setDatePickerTaskId(null);
                  }
                }}
                title="تغییر اولویت و جنس کار"
              >
                {task.priority && task.priority !== 'none' ? (
                  <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", 
                    task.priority === 'high' ? "bg-red-200 text-red-800" : 
                    task.priority === 'medium' ? "bg-orange-200 text-orange-800" : 
                    "bg-blue-200 text-blue-800"
                  )} title={priorityLabels[task.priority]}>
                    {task.priority === 'high' ? '۱' : task.priority === 'medium' ? '۲' : '۳'}
                  </div>
                ) : (
                  <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-[#CCC] text-[#AAA] hover:border-[#888] transition-colors bg-white/50" title="انتخاب اولویت">
                    <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>
                  </div>
                )}
                
                {task.effortType && task.effortType !== 'none' ? (
                  <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px]", 
                    task.effortType === 'focused' ? "bg-purple-200 text-purple-800" : 
                    task.effortType === 'light' ? "bg-emerald-200 text-emerald-800" : 
                    "bg-amber-200 text-amber-800"
                  )} title={effortLabels[task.effortType]}>
                    {task.effortType === 'focused' ? <Brain className="w-2.5 h-2.5" /> : 
                     task.effortType === 'light' ? <Feather className="w-2.5 h-2.5" /> : 
                     <Timer className="w-2.5 h-2.5" />}
                  </div>
                ) : (
                  <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-[#CCC] text-[#AAA] hover:border-[#888] transition-colors bg-white/50" title="انتخاب جنس کار">
                    <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>
                  </div>
                )}
              </div>

              {/* Checkbox */}
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  const nextStatus = task.status === 'completed' ? 'expired' : task.status === 'expired' ? 'todo' : 'completed';
                  if (nextStatus !== 'todo') {
                    setCompletedInSession(prev => new Set(prev).add(task.id));
                  }
                  toggleStatus(task);
                }}
                className={cn("w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors mt-0.5", 
                  isCompleted ? "bg-green-500 border-green-500 text-white" : 
                  isExpired ? "bg-red-500 border-red-500 text-white" : 
                  "border-gray-300 bg-gray-50 hover:border-gray-400"
                )}
              >
                {isCompleted && <Check className="w-3 h-3" />}
                {isExpired && <X className="w-3 h-3" />}
              </button>
              
              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* Deadline / Calendar Trigger */}
                  <div className="relative inline-flex items-center shrink-0">
                    {isHard && !isCompleted && !isExpired ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDeadlineOpen) {
                            setDeadlinePopoverTaskId(null);
                            setPopoverAnchorRect(null);
                          } else {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setPopoverAnchorRect(rect);
                            setDeadlinePopoverTaskId(task.id);
                            setPropPopoverTaskId(null);
                            setEstPopoverTaskId(null);
                          }
                        }}
                        className="shrink-0 p-0.5 rounded hover:bg-red-50 transition-colors"
                        title="ددلاین قطعی (کلیک برای تغییر موعد)"
                      >
                        <TriangleAlert className="w-3.5 h-3.5 text-red-500" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDeadlineOpen) {
                            setDeadlinePopoverTaskId(null);
                            setPopoverAnchorRect(null);
                          } else {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setPopoverAnchorRect(rect);
                            setDeadlinePopoverTaskId(task.id);
                            setPropPopoverTaskId(null);
                            setEstPopoverTaskId(null);
                          }
                        }}
                        className={cn(
                          "shrink-0 p-0.5 rounded transition-colors",
                          task.targetDate ? "text-amber-600 bg-amber-50/70 hover:bg-amber-100" : "text-gray-400 hover:text-gray-600 hover:bg-black/5 border border-dashed border-gray-300"
                        )}
                        title={task.targetDate ? `موعد: ${formatJalaali(task.targetDate)}` : 'انتخاب موعد / تقویم'}
                      >
                        <CalendarDays className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Task Description / Details Trigger Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDescModalTaskId(task.id);
                      setPropPopoverTaskId(null);
                      setEstPopoverTaskId(null);
                      setDeadlinePopoverTaskId(null);
                      setPopoverAnchorRect(null);
                    }}
                    className={cn(
                      "shrink-0 p-0.5 rounded transition-colors",
                      task.description?.trim() 
                        ? "text-blue-600 hover:bg-blue-50 bg-blue-50/70 border border-blue-200" 
                        : "text-gray-400 hover:text-gray-600 hover:bg-black/5 border border-dashed border-gray-300"
                    )}
                    title={task.description?.trim() ? 'مشاهده توضیحات تسک' : 'توضیحات تسک (توضیحات ندارد)'}
                  >
                    <FileText className="w-3.5 h-3.5" />
                  </button>

                  {editingInboxTaskId === task.id ? (
                    <input
                      type="text"
                      value={editingInboxTaskTitle}
                      onChange={(e) => setEditingInboxTaskTitle(e.target.value)}
                      autoFocus
                      onBlur={() => {
                        if (editingInboxTaskTitle.trim()) {
                          updateTask(task.id, { title: editingInboxTaskTitle.trim() });
                        }
                        setEditingInboxTaskId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (editingInboxTaskTitle.trim()) {
                            updateTask(task.id, { title: editingInboxTaskTitle.trim() });
                          }
                          setEditingInboxTaskId(null);
                        } else if (e.key === 'Escape') {
                          setEditingInboxTaskId(null);
                        }
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="border border-purple-400 bg-white rounded px-1.5 py-0.5 text-[10px] font-bold text-gray-900 outline-none w-full max-w-[180px]"
                    />
                  ) : (
                    <span 
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingInboxTaskId(task.id);
                        setEditingInboxTaskTitle(task.title);
                      }}
                      className={cn("truncate font-bold transition-all max-w-[150px] cursor-text hover:text-purple-700 hover:underline", 
                        isCompleted ? "text-gray-400 line-through" : 
                        isExpired ? "text-red-700 line-through" : 
                        "text-[#1A1A1A]"
                      )}
                      title="برای ویرایش نام تسک کلیک کنید"
                    >
                      {task.title}
                    </span>
                  )}
                </div>
                
                <div className="flex items-center gap-1 text-[8px] text-[#717171] mt-1.5 leading-none flex-wrap">
                  {/* Category Display */}
                  <button 
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMoveModalTaskId(task.id);
                      setPropPopoverTaskId(null);
                      setEstPopoverTaskId(null);
                      setDeadlinePopoverTaskId(null);
                      setPopoverAnchorRect(null);
                    }}
                    className={cn(
                      "truncate max-w-[140px] cursor-pointer text-right transition-colors inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-medium",
                      parentPath 
                        ? "text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100" 
                        : "text-gray-500 bg-white hover:bg-gray-50 border border-dashed border-gray-300 hover:border-gray-400"
                    )}
                    title={parentPath ? `تغییر دسته‌بندی: ${parentPath}` : 'انتخاب دسته‌بندی یا پروژه مادر'}
                  >
                    <FolderTree className="w-2.5 h-2.5 opacity-70 shrink-0" />
                    <span>{parentPath || '+ انتخاب دسته‌بندی'}</span>
                  </button>
                  <span>•</span>

                  {/* Estimate Display Trigger */}
                  <div className="relative inline-flex items-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isEstOpen) {
                          setEstPopoverTaskId(null);
                          setPopoverAnchorRect(null);
                        } else {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setPopoverAnchorRect(rect);
                          setEstPopoverTaskId(task.id);
                          setPropPopoverTaskId(null);
                          setDeadlinePopoverTaskId(null);
                          setDatePickerTaskId(null);
                        }
                      }}
                      className={cn(
                        "flex items-center gap-0.5 hover:text-black cursor-pointer transition-colors px-1 py-0.5 rounded hover:bg-black/5",
                        isCompleted && "line-through opacity-70"
                      )}
                      title="تغییر تخمین زمانی"
                    >
                      <Clock className="w-2 h-2 inline-block ml-0.5" />
                      {task.estimatedMinutes ? `${task.estimatedMinutes} دقیقه` : 'بدون زمان'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col items-end gap-1 shrink-0 pl-1 justify-between h-full">
              <div className="flex items-center gap-1 w-full justify-end">
                {children.length > 0 && (
                  <button 
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedPlannerTasks(prev => ({
                        ...prev,
                        [task.id]: prev[task.id] !== undefined ? !prev[task.id] : false
                      }));
                    }}
                    className="p-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors"
                    title={isExpanded ? "جمع کردن زیرتسک‌ها" : "نمایش زیرتسک‌ها"}
                  >
                    <ChevronDown className={cn("w-3 h-3 transition-transform", isExpanded ? "rotate-0" : "-rotate-90")} />
                  </button>
                )}
                {depth < 3 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setReplyingToTask(task.id); setReplyInput(''); }}
                    className="p-1 rounded text-gray-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                    title="افزودن زیرتسک"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                )}
                <button 
                  onClick={() => setGlobalNavToTasks({ editTaskId: task.id, returnToPlanner: true, plannerDate: dateStr })}
                  className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
                  title="ویرایش تسک"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
        {isDropTarget && dropPosition === 'after' && (
          <div className="absolute -bottom-0.5 left-0 right-0 h-0.5 bg-purple-500 z-10" />
        )}
        
        {((isExpanded && children.length > 0) || replyingToTask === task.id) && (
          <div className="flex flex-col relative w-full">
            <div className="absolute right-[14px] top-[-6px] bottom-0 w-px bg-gray-200" />
            {isExpanded && children.map(child => renderInboxTask(child, depth + 1))}
            {replyingToTask === task.id && (
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyInput.trim()) return;
                  addTask({
                    title: replyInput.trim(),
                    categoryId: null,
                    parentId: task.id,
                    isRoutine: false,
                    isDetailed: false,
                    effortType: 'none',
                    status: 'todo',
                    priority: 'none',
                    description: '',
                    targetDate: null,
                    isHardDeadline: false,
                    estimatedMinutes: 0
                  });
                  setReplyInput('');
                }}
                className="flex gap-1 mb-1.5 relative z-10"
                style={{ marginRight: `${(depth + 1) * 16}px` }}
              >
                <div className="absolute right-[-14px] top-[14px] w-[14px] h-px bg-gray-200" />
                <input 
                  autoFocus
                  type="text" 
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Escape') setReplyingToTask(null); }}
                  onBlur={() => { if(!replyInput.trim()) setReplyingToTask(null); }}
                  placeholder="تسک زیرمجموعه (Enter برای ثبت)..." 
                  className="flex-1 bg-white border border-purple-300 rounded p-1.5 text-[10px] focus:outline-none focus:border-purple-500 shadow-sm"
                />
              </form>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderRoutineInstanceItem = (item: typeof activeDayRoutines[0]) => {
    const { task, isCompleted } = item;
    const stats = taskStats[task.id] || { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
    const taskColor = getTaskResolvedColor(task.id);
    const category = task.categoryId ? categories.find(c => c.id === task.categoryId) : null;
    const isScheduled = stats.scheduledMins > 0;
    const effectivePriority = item.priority !== undefined ? item.priority : task.priority;
    const effectiveEffort = item.effortType !== undefined ? item.effortType : task.effortType;
    const effectiveEst = item.estimatedMinutes !== undefined ? item.estimatedMinutes : task.estimatedMinutes;

    const isPropOpen = routinePropPopoverItem?.id === item.id;
    const isEstOpen = routineEstPopoverItem?.id === item.id;
    const isDateOpen = routineDatePopoverItem?.id === item.id;
    const isAnyPopoverOpen = isPropOpen || isEstOpen || isDateOpen;

    return (
      <div 
        key={item.id}
        className={cn(
          "flex items-center justify-between gap-2 p-2 rounded-xl border text-xs transition-all relative group",
          isAnyPopoverOpen ? "z-50" : "z-10",
          isCompleted 
            ? "bg-gray-50/80 border-gray-200 opacity-60" 
            : "bg-white border-purple-200/80 hover:border-purple-300 shadow-2xs"
        )}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {/* Priority & Effort column trigger */}
          <div 
            className="flex flex-col items-center justify-center gap-1 shrink-0 cursor-pointer relative z-30"
            onClick={(e) => {
              e.stopPropagation();
              if (isPropOpen) {
                setRoutinePropPopoverItem(null);
                setPopoverAnchorRect(null);
              } else {
                const rect = e.currentTarget.getBoundingClientRect();
                setPopoverAnchorRect(rect);
                setRoutinePropPopoverItem(item);
                setRoutineEstPopoverItem(null);
                setRoutineDatePopoverItem(null);
                setPropPopoverTaskId(null);
                setEstPopoverTaskId(null);
                setDeadlinePopoverTaskId(null);
              }
            }}
            title="تغییر اولویت و جنس کار این روتین"
          >
            {effectivePriority && effectivePriority !== 'none' ? (
              <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", 
                effectivePriority === 'high' ? "bg-red-200 text-red-800" : 
                effectivePriority === 'medium' ? "bg-orange-200 text-orange-800" : 
                "bg-blue-200 text-blue-800"
              )} title={priorityLabels[effectivePriority]}>
                {effectivePriority === 'high' ? '۱' : effectivePriority === 'medium' ? '۲' : '۳'}
              </div>
            ) : (
              <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-[#CCC] text-[#AAA] hover:border-[#888] transition-colors bg-white/50" title="انتخاب اولویت">
                <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>
              </div>
            )}
            
            {effectiveEffort && effectiveEffort !== 'none' ? (
              <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px]", 
                effectiveEffort === 'focused' ? "bg-purple-200 text-purple-800" : 
                effectiveEffort === 'light' ? "bg-emerald-200 text-emerald-800" : 
                "bg-amber-200 text-amber-800"
              )} title={effortLabels[effectiveEffort]}>
                {effectiveEffort === 'focused' ? <Brain className="w-2.5 h-2.5" /> : 
                 effectiveEffort === 'light' ? <Feather className="w-2.5 h-2.5" /> : 
                 <Timer className="w-2.5 h-2.5" />}
              </div>
            ) : (
              <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-[#CCC] text-[#AAA] hover:border-[#888] transition-colors bg-white/50" title="انتخاب جنس کار">
                <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>
              </div>
            )}
          </div>

          {/* Checkbox (Single-click toggle, no double click needed) */}
          <button
            type="button"
            onClick={() => {
              if (item.isAutoSpawned) {
                addRoutineInstance(dateStr, task.id, {
                  isCompleted: true,
                  estimatedMinutes: item.estimatedMinutes,
                  priority: item.priority,
                  effortType: item.effortType
                });
              } else {
                toggleRoutineInstance(dateStr, item.id);
              }
            }}
            className={cn(
              "w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors",
              isCompleted 
                ? "bg-emerald-600 border-emerald-600 text-white" 
                : "border-gray-300 hover:border-purple-500 bg-white"
            )}
            title={isCompleted ? "علامت‌گذاری به عنوان انجام نشده" : "علامت‌گذاری به عنوان انجام شده"}
          >
            {isCompleted && <Check className="w-3 h-3 text-white" />}
          </button>

          <span 
            className="w-2 h-2 rounded-full shrink-0" 
            style={{ backgroundColor: taskColor || category?.color || '#9333EA' }} 
          />

          <div className="min-w-0 flex-1">
            <span className={cn(
              "font-bold block truncate text-[11px]",
              isCompleted ? "line-through text-gray-400" : "text-gray-900"
            )}>
              {task.title}
            </span>
            <div className="flex items-center gap-1.5 text-[9px] text-gray-400 mt-0.5 flex-wrap">
              {category && <span>{category.name}</span>}
              {isScheduled ? (
                <span className="text-emerald-600 font-medium font-mono">({toPersianDigits(stats.scheduledMins)}د در جدول)</span>
              ) : (
                <span className="text-amber-600 font-medium">(در جدول ننشسته)</span>
              )}

              {/* Estimation Trigger for Routine Instance */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isEstOpen) {
                    setRoutineEstPopoverItem(null);
                    setPopoverAnchorRect(null);
                  } else {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setPopoverAnchorRect(rect);
                    setRoutineEstPopoverItem(item);
                    setRoutinePropPopoverItem(null);
                    setRoutineDatePopoverItem(null);
                    setPropPopoverTaskId(null);
                    setEstPopoverTaskId(null);
                    setDeadlinePopoverTaskId(null);
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-0.5 px-1 py-0.2 rounded hover:bg-black/5 font-mono text-[8.5px] transition-colors border",
                  effectiveEst ? "text-purple-700 bg-purple-50/70 border-purple-200" : "text-gray-400 border-dashed border-gray-300"
                )}
                title="تغییر تخمین زمان فقط برای این روز"
              >
                <Clock className="w-2.5 h-2.5" />
                <span>{effectiveEst ? formatHoursMinutesPersian(effectiveEst) : 'بدون تخمین'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Calendar / Date popover trigger */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isDateOpen) {
                setRoutineDatePopoverItem(null);
                setPopoverAnchorRect(null);
              } else {
                const rect = e.currentTarget.getBoundingClientRect();
                setPopoverAnchorRect(rect);
                setRoutineDatePopoverItem(item);
                setRoutinePropPopoverItem(null);
                setRoutineEstPopoverItem(null);
                setPropPopoverTaskId(null);
                setEstPopoverTaskId(null);
                setDeadlinePopoverTaskId(null);
              }
            }}
            className="p-1 rounded text-gray-400 hover:text-blue-700 hover:bg-blue-50 transition-colors"
            title="تغییر تاریخ و انتقال روتین"
          >
            <CalendarDays className="w-3.5 h-3.5" />
          </button>

          {/* Delete / Dismiss button - ALWAYS VISIBLE */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (item.isAutoSpawned) {
                dismissRoutine(dateStr, task.id);
              } else {
                removeRoutineInstance(dateStr, item.id, task.id);
              }
            }}
            className="p-1 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            title="حذف از روتین‌های این روز"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const renderPlannerTask = (task: any, depth = 0) => {
    const stats = taskStats[task.id] || { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
    const isHard = task.isHardDeadline;
    const parentPath = depth === 0 ? getParentPath(task.id) : null;
    const isCompleted = task.status === 'completed';
    const isExpired = task.status === 'expired';
    const taskColor = getTaskResolvedColor(task.id);
    
    const children = tasks.filter(t => t.parentId === task.id && !t.isArchived);
    const isExpanded = !!expandedPlannerTasks[task.id];

    const isPropOpen = propPopoverTaskId === task.id;
    const isEstOpen = estPopoverTaskId === task.id;
    const isDeadlineOpen = deadlinePopoverTaskId === task.id;
    const isAnyPopoverOpen = isPropOpen || isEstOpen || isDeadlineOpen;

    return (
      <div key={task.id} className="flex flex-col mb-1.5 w-full">
         <div 
           className={cn("flex flex-col text-[10px] border rounded p-1.5 transition-all group relative",
             isAnyPopoverOpen ? "z-50" : "z-10",
             isCompleted ? "border-gray-200 opacity-60 bg-gray-50" : 
             isExpired ? "border-red-200/60 opacity-80 bg-red-50/40" : 
             "shadow-sm hover:border-[#CCC]"
           )}
           style={{ 
             marginRight: depth > 0 ? `${depth * 10}px` : '0',
             backgroundColor: (!isCompleted && !isExpired && taskColor) ? taskColor + '0e' : undefined,
             borderColor: (!isCompleted && !isExpired && taskColor) ? taskColor + '40' : undefined
           }}
         >
            <div className="flex items-start justify-between gap-1 w-full">
               <div className="flex items-start gap-1.5 flex-1 min-w-0">
                  
                  {/* Priority and Effort Column (Interactive Trigger) */}
                  <div 
                    className="flex flex-col items-center justify-center gap-1 shrink-0 mt-0.5 cursor-pointer relative z-30"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isPropOpen) {
                        setPropPopoverTaskId(null);
                        setPopoverAnchorRect(null);
                      } else {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setPopoverAnchorRect(rect);
                        setPropPopoverTaskId(task.id);
                        setEstPopoverTaskId(null);
                        setDeadlinePopoverTaskId(null);
                        setDatePickerTaskId(null);
                      }
                    }}
                    title="تغییر اولویت و جنس کار"
                  >
                     {task.priority && task.priority !== 'none' ? (
                        <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", 
                           task.priority === 'high' ? "bg-red-200 text-red-800" : 
                           task.priority === 'medium' ? "bg-orange-200 text-orange-800" : 
                           "bg-blue-200 text-blue-800"
                        )} title={priorityLabels[task.priority]}>
                           {task.priority === 'high' ? '۱' : task.priority === 'medium' ? '۲' : '۳'}
                        </div>
                     ) : (
                        <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-[#CCC] text-[#AAA] hover:border-[#888] transition-colors bg-white/50" title="انتخاب اولویت">
                           <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>
                        </div>
                     )}
                     
                     {task.effortType && task.effortType !== 'none' ? (
                        <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px]", 
                           task.effortType === 'focused' ? "bg-purple-200 text-purple-800" : 
                           task.effortType === 'light' ? "bg-emerald-200 text-emerald-800" : 
                           "bg-amber-200 text-amber-800"
                        )} title={effortLabels[task.effortType]}>
                           {task.effortType === 'focused' ? <Brain className="w-2.5 h-2.5" /> : 
                            task.effortType === 'light' ? <Feather className="w-2.5 h-2.5" /> : 
                            <Timer className="w-2.5 h-2.5" />}
                        </div>
                     ) : (
                        <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-[#CCC] text-[#AAA] hover:border-[#888] transition-colors bg-white/50" title="انتخاب جنس کار">
                           <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>
                        </div>
                     )}
                  </div>

                  {/* Checkbox */}
                  <button 
                     onClick={(e) => {
                       e.stopPropagation();
                       const nextStatus = task.status === 'completed' ? 'expired' : task.status === 'expired' ? 'todo' : 'completed';
                       if (nextStatus !== 'todo') {
                         setCompletedInSession(prev => new Set(prev).add(task.id));
                       }
                       toggleStatus(task);
                     }}
                     className={cn("w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors mt-0.5", 
                        isCompleted ? "bg-green-500 border-green-500 text-white" : 
                        isExpired ? "bg-red-500 border-red-500 text-white" :
                        "border-gray-300 bg-gray-50 hover:border-gray-400"
                     )}
                  >
                    {isCompleted && <Check className="w-3 h-3" />}
                    {isExpired && <X className="w-3 h-3" />}
                  </button>
                  
                  <div className="flex flex-col min-w-0 flex-1">
                     <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Deadline / Calendar Trigger */}
                        <div className="relative inline-flex items-center shrink-0">
                          {isHard && !isCompleted && !isExpired ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isDeadlineOpen) {
                                  setDeadlinePopoverTaskId(null);
                                  setPopoverAnchorRect(null);
                                } else {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setPopoverAnchorRect(rect);
                                  setDeadlinePopoverTaskId(task.id);
                                  setPropPopoverTaskId(null);
                                  setEstPopoverTaskId(null);
                                }
                              }}
                              className="shrink-0 p-0.5 rounded hover:bg-red-50 transition-colors"
                              title="ددلاین قطعی (کلیک برای تغییر موعد)"
                            >
                              <TriangleAlert className="w-3.5 h-3.5 text-red-500" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isDeadlineOpen) {
                                  setDeadlinePopoverTaskId(null);
                                  setPopoverAnchorRect(null);
                                } else {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setPopoverAnchorRect(rect);
                                  setDeadlinePopoverTaskId(task.id);
                                  setPropPopoverTaskId(null);
                                  setEstPopoverTaskId(null);
                                }
                              }}
                              className="shrink-0 p-0.5 rounded hover:bg-black/5 transition-colors text-gray-400 hover:text-gray-600"
                              title={task.targetDate ? `موعد: ${formatJalaali(task.targetDate)}` : 'انتخاب موعد / تقویم'}
                            >
                              <CalendarDays className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Task Description / Details Trigger Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDescModalTaskId(task.id);
                            setPropPopoverTaskId(null);
                            setEstPopoverTaskId(null);
                            setDeadlinePopoverTaskId(null);
                            setPopoverAnchorRect(null);
                          }}
                          className={cn(
                            "shrink-0 p-0.5 rounded transition-colors",
                            task.description?.trim() 
                              ? "text-blue-600 hover:bg-blue-50 bg-blue-50/70 border border-blue-200" 
                              : "text-gray-400 hover:text-gray-600 hover:bg-black/5 border border-dashed border-gray-300"
                          )}
                          title={task.description?.trim() ? 'مشاهده توضیحات تسک' : 'توضیحات تسک (توضیحات ندارد)'}
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>

                        {/* Task Execution History Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHistoryModalTaskId(task.id);
                            setPropPopoverTaskId(null);
                            setEstPopoverTaskId(null);
                            setDeadlinePopoverTaskId(null);
                          }}
                          className="shrink-0 p-0.5 rounded text-purple-600 hover:text-purple-800 hover:bg-purple-50 transition-colors"
                          title="سوابق کارکرد و پایش زمانی این تسک"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                        </button>

                        <span className={cn("truncate font-bold transition-all max-w-[150px]", 
                           isCompleted ? "text-gray-400 line-through" : 
                           isExpired ? "text-red-700 line-through" :
                           "text-[#1A1A1A]"
                        )}>{task.title}</span>
                     </div>
                     
                     <div className="flex items-center gap-1 text-[8px] text-[#717171] mt-1.5 leading-none flex-wrap">
                        {/* Category Display (Click to change via MoveTaskModal) */}
                        <button 
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             setMoveModalTaskId(task.id);
                             setPropPopoverTaskId(null);
                             setEstPopoverTaskId(null);
                             setDeadlinePopoverTaskId(null);
                             setPopoverAnchorRect(null);
                           }}
                           className={cn(
                             "truncate max-w-[140px] cursor-pointer text-right transition-colors inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-medium",
                             parentPath 
                               ? "text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100" 
                               : "text-gray-500 bg-white hover:bg-gray-50 border border-dashed border-gray-300 hover:border-gray-400"
                           )}
                           title={parentPath ? `تغییر دسته‌بندی: ${parentPath}` : 'انتخاب دسته‌بندی یا پروژه مادر'}
                        >
                          <FolderTree className="w-2.5 h-2.5 opacity-70 shrink-0" />
                          <span>{parentPath || '+ انتخاب دسته‌بندی'}</span>
                        </button>
                        <span>•</span>

                        {/* Estimate Display Trigger */}
                        <div className="relative inline-flex items-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isEstOpen) {
                                setEstPopoverTaskId(null);
                                setPopoverAnchorRect(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setPopoverAnchorRect(rect);
                                setEstPopoverTaskId(task.id);
                                setPropPopoverTaskId(null);
                                setDeadlinePopoverTaskId(null);
                                setDatePickerTaskId(null);
                              }
                            }}
                            className={cn(
                              "flex items-center gap-0.5 hover:text-black cursor-pointer transition-colors px-1 py-0.5 rounded hover:bg-black/5",
                              isCompleted && "line-through opacity-70"
                            )}
                            title="تغییر تخمین زمانی"
                          >
                            <Clock className="w-2 h-2 inline-block ml-0.5" />
                            {task.estimatedMinutes ? `${task.estimatedMinutes} دقیقه` : 'بدون زمان'}
                          </button>
                        </div>
                     </div>
                  </div>
               </div>
               
               <div className="flex flex-col items-end gap-1 shrink-0 pl-1 justify-between h-full">
                  <div className="flex items-center gap-1 w-full justify-end">
                     {children.length > 0 && (
                        <button 
                           onClick={() => setExpandedPlannerTasks(prev => ({ ...prev, [task.id]: !prev[task.id] }))}
                           className="p-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors"
                        >
                           <ChevronDown className={cn("w-3 h-3 transition-transform", isExpanded ? "rotate-180" : "rotate-0")} />
                        </button>
                     )}
                     <button 
                        onClick={() => setGlobalNavToTasks({ editTaskId: task.id, returnToPlanner: true, plannerDate: dateStr })}
                        className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
                        title="ویرایش تسک"
                     >
                        <Pencil className="w-3 h-3" />
                     </button>
                  </div>
                  
                  <div className="flex items-center gap-1 leading-none">
                     {isCompleted ? (
                       <>
                         {stats.executedMins > 0 && (
                            <span className="text-[8px] font-bold text-green-700 bg-green-100 border border-green-200 px-1 py-0.5 rounded flex items-center gap-0.5">
                              <CheckCircle2 className="w-2 h-2" />
                              {stats.executedMins}دقیقه
                            </span>
                         )}
                         <span className="text-[8px] font-bold text-gray-500 bg-gray-100 border border-gray-200 px-1 py-0.5 rounded">
                           انجام شده
                         </span>
                       </>
                     ) : isExpired ? (
                       <span className="text-[8px] font-bold text-red-700 bg-red-100 border border-red-200 px-1 py-0.5 rounded flex items-center gap-0.5">
                         <X className="w-2 h-2" />
                         منقضی
                       </span>
                     ) : stats.executedMins > 0 ? (
                       <span className="text-[8px] font-bold text-green-700 bg-green-100 border border-green-200 px-1 py-0.5 rounded">
                         اجرا: {stats.executedMins} دقیقه
                       </span>
                     ) : (stats.scheduledMins > 0 || stats.scheduledSlots > 0) ? (
                       (() => {
                         const planned = stats.scheduledMins;
                         const est = task.estimatedMinutes || 0;
                         let colorClass = "text-blue-700 bg-blue-50 border-blue-200";
                         if (est > 0) {
                           if (planned === est) {
                             colorClass = "text-emerald-700 bg-emerald-50 border-emerald-300";
                           } else if (planned < est) {
                             colorClass = "text-amber-700 bg-amber-50 border-amber-200";
                           } else {
                             colorClass = "text-purple-700 bg-purple-50 border-purple-200";
                           }
                         }
                         return (
                           <span 
                             className={cn("text-[8px] font-bold px-1.5 py-0.5 rounded border transition-colors", colorClass)}
                             title={`برنامه‌ریزی: ${toPersianDigits(planned)} دقیقه${est > 0 ? ` (تخمین: ${toPersianDigits(est)} دقیقه)` : ''}`}
                           >
                             {toPersianDigits(planned)} دقیقه
                           </span>
                         );
                       })()
                     ) : (
                       <span className="text-[8px] font-bold text-orange-600 bg-orange-50 border border-orange-200 px-1 py-0.5 rounded flex items-center gap-0.5">
                         <CircleDashed className="w-2 h-2" />
                         برنامه‌ریزی نشده
                       </span>
                     )}
                  </div>
               </div>
            </div>
         </div>
         {isExpanded && children.length > 0 && (
            <div className="mt-0.5 flex flex-col w-full border-r border-[#EEEEEE] pr-2">
               {children.map(c => renderPlannerTask(c, depth + 1))}
            </div>
         )}
      </div>
    );
  };

  const renderHourRow = (hourStr: string, slots: typeof dayPlan.sections[0]['slots']) => {
    const hourNum = Number(hourStr);
    const computedSectionId = `sec-${Math.floor(hourNum / 6)}`;
    const isCurrentHour = dateStatus === 'today' && nowTehran.getHours() === hourNum;
    const currentMinutePrecision = Math.floor(nowTehran.getMinutes() / 10) * 10;
    const topPercent = (currentMinutePrecision / 60) * 100;
    const hourStyle = getHourColorStyle(slots);
    
    const isPastHour = dateStatus === 'past' || (dateStatus === 'today' && hourNum < nowTehran.getHours());
    const totalTracked = slots.reduce((sum, slot) => sum + (isEffectiveTimeMode && slot.executedTaskId && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0))), 0);
    const [gy, gm, gd] = dateStr.split('-').map(Number);
    const dayOfWeekIdx = (new Date(gy, gm - 1, gd, 12, 0, 0).getDay() + 1) % 7;
    const activeSegsForHour = (segments || []).filter(s => isSegmentMatchingDateOrDay(s, dateStr, dayOfWeekIdx) && isSegmentInHour(s, hourNum));
    const seg = activeSegsForHour[0];
    const segOverlap = seg ? getSegmentHourOverlap(seg, hourNum) : null;
    const isSegActive = Boolean(showSegmentsInGlance && seg && segOverlap);
    const segVis = isSegActive ? resolveSegmentVisuals(seg, categories, workDomains, domainWrappers) : null;
    const isFirstHourOfSeg = isSegActive && segOverlap?.isStartOfSegment;
    const isLastHourOfSeg = isSegActive && segOverlap?.isEndOfSegment;
    const isPressingHour = pressingCellKey === `${dateStr}-${hourNum}`;

    return (
      <div 
        key={hourStr} 
        onPointerDown={(e) => showSegmentsInGlance ? handleCellPointerDown(dateStr, hourNum, e) : undefined}
        onPointerMove={showSegmentsInGlance ? handleCellPointerMove : undefined}
        onPointerUp={showSegmentsInGlance ? handleCellPointerUp : undefined}
        onPointerCancel={showSegmentsInGlance ? handleCellPointerUp : undefined}
        onContextMenu={(e) => showSegmentsInGlance ? handleCellContextMenu(dateStr, hourNum, e) : undefined}
        className={cn(
          "flex border shadow-2xs overflow-visible relative transition-all",
          isSegActive ? (
            cn(
              "border-solid",
              isFirstHourOfSeg && "rounded-t-xl mt-3",
              isLastHourOfSeg && "rounded-b-xl mb-3",
              !isFirstHourOfSeg && !isLastHourOfSeg && "rounded-none",
              isFirstHourOfSeg && isLastHourOfSeg && "rounded-xl my-2"
            )
          ) : "rounded-lg",
          isPressingHour && "ring-2 ring-indigo-500 scale-[0.99] bg-indigo-50/70 z-30"
        )} 
        style={{
          ...hourStyle,
          ...(isSegActive && segVis ? {
            borderColor: segVis.color,
            backgroundColor: `${segVis.color}0D`,
            borderWidth: '1.5px',
            ...(!isFirstHourOfSeg ? { borderTopStyle: 'dashed', borderTopColor: `${segVis.color}40` } : {})
          } : {})
        }}
      >
        {/* Compact segment name badge on top border */}
        {isSegActive && segVis && isFirstHourOfSeg && (
          <div 
            onClick={(e) => {
              e.stopPropagation();
              setEditingSegment(seg);
              setSegmentModalDefaultDate(dateStr);
              setSegmentModalDefaultHour(hourNum);
              setIsSegmentModalOpen(true);
            }}
            className="absolute -top-2.5 right-4 z-20 flex items-center gap-1 px-2 py-0.5 rounded-md text-[8.5px] font-bold shadow-xs border cursor-pointer hover:opacity-90 transition-opacity"
            style={{ backgroundColor: segVis.color, color: segVis.textColor, borderColor: segVis.color }}
            title={`سگمنت: ${segVis.title} (${segVis.badgeLabel}) - ${formatSegmentRange(seg)} (کلیک برای ویرایش)`}
          >
            <Sparkles className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate max-w-[140px]">{segVis.title}</span>
            <span className="opacity-90 font-mono text-[7.5px] mr-0.5">({formatSegmentRange(seg)})</span>
          </div>
        )}

        {/* Hour label */}
        <div className="w-[38px] shrink-0 flex flex-col items-center py-2 border-l border-[#E0E0E0] relative bg-[#FAFAFA]/70">
          {isCurrentHour && (
            <div 
              className="absolute left-0 right-0 z-0 flex items-center pointer-events-none"
              style={{ top: `${topPercent}%`, transform: 'translateY(-50%)' }}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-red-500 absolute -right-0.5 shadow-sm"></div>
              <div className="h-[2px] bg-red-500 w-full opacity-70 shadow-sm"></div>
            </div>
          )}
          <span className="text-[10px] font-mono font-bold text-[#666] mb-1.5">
            {hourStr.padStart(2, '0')}:00
          </span>
          
          <div className="flex-1 flex flex-col items-center justify-center gap-1 w-full">
            {totalTracked === 0 && isPastHour && (
              <AlertCircle className="w-3 h-3 text-red-400" title="پایش نشده" />
            )}
            {totalTracked > 0 && totalTracked < 60 && (
              <span className="text-[8px] font-bold text-orange-600 bg-orange-100 px-1 py-0.5 rounded border border-orange-200" title="کسری پایش">-{60 - totalTracked}</span>
            )}
            {totalTracked === 60 && (
              <CheckCircle2 className="w-3.5 h-3.5 text-green-500" title="پایش کامل" />
            )}
            {totalTracked > 60 && (
              <span className="text-[8px] font-bold text-red-700 bg-red-100 px-1 py-0.5 rounded border border-red-200" title="بیش از ۶۰ دقیقه!">+{totalTracked - 60}</span>
            )}
          </div>
          
          {slots.length < 10 && (
            <button
              onClick={() => addSlot(dateStr, computedSectionId, Number(hourStr))}
              className="p-1 mt-1 hover:bg-black/5 transition-colors rounded"
              title="افزودن اسلات جدید"
            >
              <Plus className="w-3 h-3 text-[#888]" />
            </button>
          )}
        </div>

        {/* Rows for this hour */}
        <div className="flex-1 flex flex-col divide-y divide-[#F0F0F0]">
          {slots.map((slot, index) => {
            const plannedTask = getTask(slot.plannedTaskId);
            const executedTask = getTask(slot.executedTaskId);
            const plannedColor = plannedTask ? getTaskResolvedColor(plannedTask.id) : null;
            const executedColor = executedTask ? getTaskResolvedColor(executedTask.id) : null;
            const isTaller = index < 2;

            return (
              <div key={slot.id} className={cn(
                "grid grid-cols-[16px_1fr_1fr_32px_32px] gap-1 p-1 items-center hover:bg-black/5 transition-colors",
                isTaller ? "min-h-[36px]" : "min-h-[28px]"
              )}>
                {/* Action (Clear / Delete) */}
                <div className="flex items-center justify-center">
                  {(!plannedTask && !executedTask) ? (
                    slots.length > 2 && (
                      <button 
                        onClick={() => removeSlot(dateStr, computedSectionId, slot.id)}
                        className="text-red-300 hover:text-red-500 transition-colors p-1"
                        title="حذف اسلات اضافی"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )
                  ) : (
                    <button 
                      onClick={() => clearSlot(dateStr, computedSectionId, slot.id)}
                      className="text-[#CCC] hover:text-[#888] transition-colors p-1"
                      title="پاک کردن اسلات"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Planned */}
                {(() => {
                  const displayPlannedMins = getSlotDisplayPlannedMinutes(slots, slot);
                  return (
                    <button 
                      onPointerDown={() => handlePlannedSlotPointerDown(slot.id, computedSectionId, dateStr, displayPlannedMins, !!slot.plannedMinutes)}
                      onPointerUp={handlePlannedSlotPointerUp}
                      onPointerLeave={handlePlannedSlotPointerUp}
                      onPointerCancel={handlePlannedSlotPointerUp}
                      onContextMenu={(e) => handlePlannedSlotContextMenu(e, slot.id, computedSectionId, dateStr, displayPlannedMins, !!slot.plannedMinutes)}
                      onClick={(e) => handlePlannedSlotClick(e, slot.id, computedSectionId)}
                      className={cn(
                        "h-full rounded border flex items-center justify-between px-1 text-[9px] font-medium leading-tight relative overflow-hidden select-none",
                        plannedTask 
                          ? "bg-[#FAFAFA] border-[#EEEEEE] text-[#444]" 
                          : "border-dashed border-[#CCC] text-[#AAA] hover:bg-[#FDFDFD]"
                      )}
                      style={plannedColor ? {
                        borderRight: `3px solid ${plannedColor}`,
                        borderColor: plannedColor + '40',
                        backgroundColor: plannedColor + '08'
                      } : undefined}
                      title={plannedTask ? `${plannedTask.title} (مدت برنامه‌ریزی: ${displayPlannedMins} دقیقه - برای تغییر زمان نگه دارید)` : "انتخاب تسک برنامه‌ریزی"}
                    >
                      {plannedTask ? (
                        <>
                          <span className="line-clamp-2 text-right flex-1 min-w-0 pr-0.5">{plannedTask.title}</span>
                          <span 
                            className={cn(
                              "text-[8px] font-mono shrink-0 pl-0.5 text-left leading-none transition-colors",
                              slot.plannedMinutes ? "text-gray-500 font-bold" : "text-gray-400/70 font-normal"
                            )}
                          >
                            {toPersianDigits(displayPlannedMins)}
                          </span>
                        </>
                      ) : ""}
                    </button>
                  );
                })()}

                {/* Executed */}
                <div className="h-full flex flex-col relative min-w-0">
                  <button 
                    onClick={() => setTaskModal({ isOpen: true, sectionId: computedSectionId, slotId: slot.id, type: 'executed' })}
                    className={cn(
                      "flex-1 rounded border flex items-center justify-center px-1 text-[9px] font-bold leading-tight",
                      executedTask 
                        ? "bg-white border-[#E5E5E5] text-[#1A1A1A] shadow-xs" 
                        : "border-dashed border-[#CCC] text-[#AAA] hover:bg-[#FDFDFD]"
                    )}
                    style={executedColor ? {
                      borderRight: `3px solid ${executedColor}`,
                      borderColor: executedColor + '50',
                      backgroundColor: executedColor + '15'
                    } : undefined}
                  >
                    {executedTask ? <span className="line-clamp-2 w-full text-right">{executedTask.title}</span> : ""}
                  </button>
                  {!executedTask && plannedTask && (
                     <button
                       onClick={() => updateSlot(dateStr, computedSectionId, slot.id, { executedTaskId: plannedTask.id })}
                       className="absolute -bottom-1 -left-1 bg-black text-white text-[7px] font-bold px-1 rounded shadow z-10 opacity-80 hover:opacity-100"
                       title="همانند برنامه‌ریزی"
                     >
                       همان
                     </button>
                  )}
                </div>

                {/* Time */}
                <div className="relative h-full flex items-stretch">
                  <button
                    onClick={() => executedTask && setTimeModal({ isOpen: true, sectionId: computedSectionId, slotId: slot.id })}
                    disabled={!executedTask}
                    className={cn(
                      "w-full h-full rounded border flex items-center justify-center text-[9px] font-mono relative",
                      slot.timeSpentMinutes 
                        ? "bg-green-50 border-green-200 text-green-700 font-bold" 
                        : executedTask ? "bg-white border-[#E5E5E5] text-[#888] hover:bg-[#FAFAFA]" : "bg-transparent border-transparent text-transparent"
                    )}
                  >
                    {slot.timeSpentMinutes ? slot.timeSpentMinutes : executedTask ? '--' : ''}
                  </button>
                  {isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined && slotAdjustments[slot.id] !== (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0)) && (() => {
                    const rawMins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
                    const adjMins = slotAdjustments[slot.id];
                    const badgeColor = adjMins > rawMins ? 'bg-green-700' : 'bg-rose-800';
                    return (
                      <div className={`absolute -top-1 -right-1.5 ${badgeColor} text-white text-[7px] leading-none px-1 py-0.5 rounded shadow-sm z-10 font-bold`}>
                        {adjMins}
                      </div>
                    );
                  })()}
                </div>

                {/* Quality */}
                <button
                  onClick={() => executedTask && setQualityModal({ isOpen: true, sectionId: computedSectionId, slotId: slot.id })}
                  disabled={!executedTask}
                  className={cn(
                    "h-full rounded border flex items-center justify-center text-[9px] font-bold",
                    slot.quality === 'good' ? "bg-green-50 border-green-200 text-green-700" :
                    slot.quality === 'medium' ? "bg-yellow-50 border-yellow-200 text-yellow-700" :
                    slot.quality === 'bad' ? "bg-red-50 border-red-200 text-red-700" :
                    executedTask ? "bg-white border-[#E5E5E5] text-[#888] hover:bg-[#FAFAFA]" : "bg-transparent border-transparent text-transparent"
                  )}
                >
                  {slot.quality === 'good' ? 'خ' :
                   slot.quality === 'medium' ? 'م' :
                   slot.quality === 'bad' ? 'ب' :
                   executedTask ? '--' : ''}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="pb-40" onClick={() => setWeeklyTooltip(null)}>
      {showInboxTasks && (
        <>
          <div 
             className="fixed inset-0 bg-black/20 z-40"
             onClick={() => setShowInboxTasks(false)}
          />
          <div className="fixed bottom-[71px] left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-[#EEEEEE] shadow-[0_-10px_20px_rgba(0,0,0,0.1)] z-50 flex flex-col max-h-[60vh] rounded-t-xl">
             <div className="p-2.5 pb-2 border-b border-gray-100 shrink-0 relative z-0">
               <div className="text-[10px] font-bold text-[#1A1A1A] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Inbox className="w-4 h-4 text-purple-600" /> صندوق ورودی (آزاد)
                    </div>
                    <button onClick={() => setShowInboxTasks(false)} className="p-1 text-gray-500 hover:bg-gray-100 rounded-full shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <form onSubmit={handleAddInboxTask} className="flex gap-2 items-center mt-1">
                    <input 
                      type="text" 
                      value={inboxInput}
                      onChange={(e) => setInboxInput(e.target.value)}
                      placeholder="تسک سریع خود را بنویسید..." 
                      className="flex-1 bg-gray-50 border border-gray-200 rounded p-1.5 text-[10px] focus:outline-none focus:border-purple-300"
                    />
                    <button type="submit" disabled={!inboxInput.trim()} className="bg-purple-600 text-white p-1.5 rounded disabled:opacity-50">
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
               </div>
             </div>
             
             <div className="p-2.5 overflow-y-auto flex-1 bg-gray-50/50 relative z-10"
             onDragOver={(e) => {
                e.preventDefault();
                if (draggedInboxTask) {
                  // Only set root drop target if we are not hovering over a specific task
                  if ((e.target as HTMLElement).closest('[draggable]')) return;
                  setDropTargetInbox({ id: 'root', position: 'inside' });
                }
             }}
             onDrop={(e) => {
                e.preventDefault();
                if (draggedInboxTask && dropTargetInbox?.id === 'root') {
                  reorderTask(draggedInboxTask, null, inboxTasks.length);
                }
                setDraggedInboxTask(null);
                setDropTargetInbox(null);
             }}
             >
               {inboxTasks.length === 0 ? (
                  <p className="text-[10px] text-gray-500 text-center py-4">صندوق ورودی خالی است.</p>
               ) : (
                 <div className="flex flex-col gap-2">
                    {inboxTasks.map(task => renderInboxTask(task, 0))}
                 </div>
               )}
             </div>
          </div>
        </>
      )}

      {showTodayTasks && (
        <>
          <div 
             className="fixed inset-0 bg-black/20 z-40"
             onClick={() => setShowTodayTasks(false)}
          />
          <div className="fixed bottom-[71px] left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-[#EEEEEE] shadow-[0_-10px_20px_rgba(0,0,0,0.1)] z-50 flex flex-col max-h-[60vh] rounded-t-xl pointer-events-auto">
             <div className="p-2.5 pb-2 border-b border-gray-100 shrink-0 relative z-0">
               <div className="text-[10px] font-bold text-[#1A1A1A] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-red-500" /> سررسیدهای روزانه
                      <span className="text-[9px] font-normal text-gray-500">({jalaliDateParts.weekday} {jalaliDateParts.day} {jalaliDateParts.month})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                         onClick={() => setGlobalNavToTasks({ returnToPlanner: true, plannerDate: dateStr })}
                         className="flex items-center gap-1 bg-black text-white text-[9px] px-2 py-1 rounded hover:bg-gray-800 transition-colors"
                         title="تعریف با جزئیات کامل در صفحه تسک‌ها"
                      >
                         <Plus className="w-3 h-3" /> فرم کامل
                      </button>
                      <button onClick={() => setShowTodayTasks(false)} className="p-1 text-gray-500 hover:bg-gray-100 rounded-full shrink-0">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <form onSubmit={handleAddTodayTask} className="flex gap-2 items-center mt-0.5">
                    <input 
                      type="text" 
                      value={todayInput}
                      onChange={(e) => setTodayInput(e.target.value)}
                      placeholder={`تسک برای ${jalaliDateParts.weekday} (${jalaliDateParts.day} ${jalaliDateParts.month}) بنویسید...`}
                      className="flex-1 bg-gray-50 border border-gray-200 rounded p-1.5 text-[10px] focus:outline-none focus:border-red-300"
                    />
                    <button 
                      type="submit" 
                      disabled={!todayInput.trim()} 
                      className="bg-red-600 text-white p-1.5 rounded disabled:opacity-50 hover:bg-red-700 transition-colors shrink-0"
                      title="ثبت تسک سررسید امروز (غیر قطعی)"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                <div className="flex items-center gap-1.5 text-[8px] font-medium bg-gray-50 p-1.5 rounded-md border border-gray-100 overflow-x-auto w-full font-mono">
                   <div className="flex items-center gap-1 shrink-0 px-1">
                      <span className="text-gray-500">{dueViewType === 'routines' ? 'نیاز روتین‌ها:' : 'نیاز تسک‌ها:'}</span>
                      <span className="font-bold text-gray-700">{formatHoursMinutesPersian(summaryStats.totalEstimated)}</span>
                   </div>
                   <div className="w-px h-3 bg-gray-200 shrink-0"></div>
                   <div className="flex items-center gap-1 shrink-0 px-1">
                      <span className="text-gray-500">صرف شده:</span>
                      <span className="font-bold text-green-600">{formatHoursMinutesPersian(summaryStats.totalExecuted)}</span>
                   </div>
                   <div className="w-px h-3 bg-gray-200 shrink-0"></div>
                   <div className="flex items-center gap-1 shrink-0 px-1">
                      <span className="text-gray-500">اسلات‌های آزاد:</span>
                      <span className="font-bold text-blue-600">{formatHoursMinutesPersian(summaryStats.freeMinsLeft)}</span>
                   </div>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {/* Switcher: Tasks vs Routines */}
                  <div className="inline-flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                    <button
                      type="button"
                      onClick={() => setDueViewType('tasks')}
                      className={cn(
                        "px-2 py-0.5 rounded-md text-[9.5px] font-bold transition-all flex items-center gap-1",
                        dueViewType === 'tasks' ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      <ListTodo className="w-3 h-3 text-red-500" />
                      <span>تسک‌ها ({toPersianDigits(todayDeadlineTasks.length)})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDueViewType('routines')}
                      className={cn(
                        "px-2 py-0.5 rounded-md text-[9.5px] font-bold transition-all flex items-center gap-1",
                        dueViewType === 'routines' ? "bg-white text-purple-900 shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      <Repeat className="w-3 h-3 text-purple-600" />
                      <span>روتین‌ها ({toPersianDigits(activeDayRoutines.length)})</span>
                    </button>
                  </div>

                  {/* Sort Mode Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setDueSortMode(prev => prev === 'default' ? 'priority' : prev === 'priority' ? 'effort' : 'default');
                    }}
                    className={cn(
                      "text-[9px] px-2 py-0.5 rounded-lg border transition-colors flex items-center gap-1 font-bold",
                      dueSortMode !== 'default' ? "bg-indigo-50 text-indigo-700 border-indigo-200 shadow-2xs" : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                    )}
                    title="تغییر ترتیب مرتب‌سازی (پیش‌فرض / اولویت / جنس کار)"
                  >
                    <ArrowRightLeft className="w-2.5 h-2.5 rotate-90" />
                    <span>
                      {dueSortMode === 'default' ? 'سورت: پیش‌فرض' : dueSortMode === 'priority' ? 'سورت: اولویت' : 'سورت: جنس کار'}
                    </span>
                  </button>

                  <button 
                    onClick={() => setHideCompleted(!hideCompleted)}
                    className={cn("text-[9px] px-1.5 py-0.5 rounded border transition-colors", hideCompleted ? "bg-gray-800 text-white border-gray-800" : "bg-white text-gray-600 border-gray-300")}
                  >
                    بدون انجام‌شده
                  </button>
                  <button 
                    onClick={() => setFilterPriority(p => p === null ? 'high' : p === 'high' ? 'medium' : p === 'low' ? 'low' : null)}
                    className={cn("text-[9px] px-1.5 py-0.5 rounded border transition-colors", filterPriority ? "bg-red-50 text-red-700 border-red-200" : "bg-white text-gray-600 border-gray-300")}
                  >
                    {filterPriority === 'high' ? 'اولویت بالا' : filterPriority === 'medium' ? 'اولویت متوسط' : filterPriority === 'low' ? 'اولویت پایین' : 'همه اولویت‌ها'}
                  </button>
                  <button 
                    onClick={() => setFilterEffort(e => e === null ? 'focused' : e === 'focused' ? 'light' : e === 'light' ? 'short' : null)}
                    className={cn("text-[9px] px-1.5 py-0.5 rounded border transition-colors", filterEffort ? "bg-purple-50 text-purple-700 border-purple-200" : "bg-white text-gray-600 border-gray-300")}
                  >
                    {filterEffort === 'focused' ? 'کار عمیق' : filterEffort === 'light' ? 'کار سبک' : filterEffort === 'short' ? 'کار کوتاه' : 'همه کارها'}
                  </button>
                  <button 
                    onClick={() => setFilterCategoryType(c => {
                      if (c === null) {
                        return domainWrappers[0]?.id || null;
                      }
                      const curIdx = domainWrappers.findIndex(w => w.id === c);
                      if (curIdx !== -1 && curIdx < domainWrappers.length - 1) {
                        return domainWrappers[curIdx + 1].id;
                      }
                      return null;
                    })}
                    className={cn(
                      "text-[9px] px-1.5 py-0.5 rounded border transition-colors flex items-center gap-1", 
                      filterCategoryType ? "font-bold shadow-xs" : "bg-white text-gray-600 border-gray-300"
                    )}
                    style={(() => {
                      if (!filterCategoryType) return undefined;
                      const w = domainWrappers.find(wrap => wrap.id === filterCategoryType);
                      if (!w) return undefined;
                      const hex = resolveColorHex(w.color);
                      return {
                        backgroundColor: hex + '18',
                        borderColor: hex + '60',
                        color: hex
                      };
                    })()}
                  >
                    {(() => {
                      if (!filterCategoryType) return 'همه رپرها / دسته‌ها';
                      const w = domainWrappers.find(wrap => wrap.id === filterCategoryType);
                      return w ? w.name : filterCategoryType;
                    })()}
                  </button>
                </div>
               </div>
             </div>
             
             <div className="p-2.5 overflow-y-auto flex-1 relative z-10 space-y-3">
               {dueViewType === 'routines' ? (
                 /* Dedicated Daily Routines Section */
                 <div className="border border-purple-200/90 rounded-xl p-2.5 bg-purple-50/25 space-y-2">
                   <div className="flex items-center justify-between pb-1 border-b border-purple-100">
                     <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900">
                       <Repeat className="w-3.5 h-3.5 text-purple-600" />
                       <span>روتین‌های روز</span>
                       <span className="text-[10px] text-purple-700 font-mono">
                         ({toPersianDigits(activeDayRoutines.filter(r => r.isCompleted).length)}/{toPersianDigits(activeDayRoutines.length)})
                       </span>
                     </div>
                     <button
                       type="button"
                       onClick={() => setRoutinePickerOpen(true)}
                       className="flex items-center gap-1 text-[10px] font-bold text-purple-700 hover:text-purple-900 bg-white px-2 py-0.5 rounded-lg border border-purple-200 shadow-2xs hover:bg-purple-50 transition-colors"
                     >
                       <Plus className="w-3 h-3" />
                       <span>+ انتخاب از روتین‌ها</span>
                     </button>
                   </div>
                   {filteredAndSortedRoutines.length === 0 ? (
                     <p className="text-[9px] text-gray-400 py-3 text-center bg-white/50 rounded-lg border border-dashed border-gray-200">روتینی برای این روز با این شرایط یافت نشد.</p>
                   ) : (
                     <div className="space-y-1.5">
                       {filteredAndSortedRoutines.map(renderRoutineInstanceItem)}
                     </div>
                   )}
                 </div>
               ) : (
                 /* Dedicated Due Tasks Section */
                 <div>
                   <span className="text-[10px] font-bold text-gray-500 block mb-1.5">تسک‌های دارای موعد ({toPersianDigits(sortedTodayDeadlineTasks.length)})</span>
                   {sortedTodayDeadlineTasks.length === 0 ? (
                      <p className="text-[9px] text-[#717171] font-medium px-1 py-4 text-center bg-gray-50/50 rounded-lg border border-dashed border-gray-200">هیچ تسکی با این شرایط یافت نشد.</p>
                   ) : (
                     <div className="flex flex-col gap-1.5">
                        {sortedTodayDeadlineTasks.map(task => renderPlannerTask(task, 0))}
                     </div>
                   )}
                 </div>
               )}
             </div>
          </div>
        </>
      )}

      {/* Sticky Header / Date Selector / Sections Tabs */}
      <div className="bg-[#FDFDFD] sticky top-0 z-[45] border-b border-[#EEEEEE] shadow-sm pb-3">
        <div className="px-4 pt-4 pb-3">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-serif italic font-light text-[#1A1A1A]">پایش</h1>
              <button 
                onClick={() => {
                  setShowTodayTasks(false);
                  setShowInboxTasks(prev => !prev);
                }} 
                className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-full transition-colors relative"
                title="صندوق ورودی (سریع)"
              >
                <Inbox className="w-5 h-5" />
                {inboxTasks.length > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-purple-500 shadow-sm" />
                )}
              </button>
              <button 
                onClick={() => {
                  setShowInboxTasks(false);
                  setShowTodayTasks(prev => !prev);
                }} 
                className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-full transition-colors relative"
                title="سررسیدهای امروز"
              >
                <ListTodo className="w-5 h-5" />
                {todayDeadlineTasks.length > 0 && (
                  <span className={cn(
                    "absolute top-1 right-1 w-2 h-2 rounded-full",
                    todayDeadlineTasks.some(t => t.status !== 'completed') ? "bg-red-500" : "bg-green-500"
                  )} />
                )}
              </button>
            </div>
            <div className="flex items-center gap-2">
              {/* Desktop Task Dock Toggle */}
              <button 
                type="button"
                onClick={() => setIsDesktopDockOpen(prev => !prev)}
                className={cn(
                  "hidden md:flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1.5 rounded-lg border transition-colors",
                  isDesktopDockOpen 
                    ? "bg-purple-50 text-purple-800 border-purple-200" 
                    : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50 hover:text-black"
                )}
                title={isDesktopDockOpen ? "مخفی کردن پنل تسک‌ها" : "نمایش پنل تسک‌ها و صندوق در کنار صفحه"}
              >
                {isDesktopDockOpen ? <PanelRightClose className="w-3.5 h-3.5 text-purple-600" /> : <PanelRightOpen className="w-3.5 h-3.5 text-purple-600" />}
                <span>{isDesktopDockOpen ? 'بستن پنل تسک‌ها' : 'پنل تسک‌ها و صندوق'}</span>
              </button>

              {/* Desktop 2-Column Daily View Toggle */}
              {activeSection === 'all' && !isWeeklyMode && birdseyeView === 'all_day' && (
                <button 
                  type="button"
                  onClick={() => setIsTwoColumnDaily(prev => !prev)}
                  className={cn(
                    "hidden xl:flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1.5 rounded-lg border transition-colors",
                    isTwoColumnDaily 
                      ? "bg-indigo-50 text-indigo-800 border-indigo-200" 
                      : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50 hover:text-black"
                  )}
                  title="تغییر چینش ۲۴ ساعت بین ۲ ستونه و تک‌ستونه"
                >
                  <Columns className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{isTwoColumnDaily ? 'نمای ۲ ستونه' : 'نمای تک‌ستونه'}</span>
                </button>
              )}

              <button 
                type="button"
                onClick={() => {
                  if (undoCount > 0) {
                    undo();
                    setUndoToast(true);
                    setTimeout(() => setUndoToast(false), 1200);
                  }
                }}
                disabled={undoCount === 0}
                className={cn(
                  "flex items-center gap-1 text-[10px] font-bold px-2.5 py-1.5 rounded-lg border transition-all",
                  undoCount > 0 
                    ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600 cursor-pointer shadow-2xs" 
                    : "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-50"
                )}
                title="بازگرداندن تغییرات (میانبر Ctrl+Z)"
              >
                <RotateCcw className={cn("w-3 h-3", undoToast && "animate-spin")} />
                <span>{undoToast ? 'بازگردانده شد' : 'آندو'}</span>
              </button>

              <button 
                onClick={handleToday} 
                className="text-[10px] font-bold text-black uppercase tracking-wider border border-black hover:bg-black hover:text-white transition-colors px-2.5 py-1.5 rounded-lg"
                title={isWeeklyMode ? "پرش به هفته جاری" : "پرش به امروز"}
              >
                {isWeeklyMode ? 'هفته جاری' : 'امروز'}
              </button>
            </div>
          </div>
          
          <div className={cn(
            "flex items-center justify-between border p-2 rounded transition-colors",
            activeDateStatus === 'past' ? "bg-yellow-50 border-yellow-200" :
            activeDateStatus === 'future' ? "bg-blue-50 border-blue-200" :
            "bg-green-50 border-green-200"
          )}>
            <button 
              onClick={handlePrev} 
              className="p-1.5 text-black hover:bg-black/5 rounded transition-colors"
              title={isWeeklyMode ? "هفته قبل" : "روز قبل"}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setIsDatePickerOpen(true)}
              className={cn(
                "flex items-center gap-1.5 font-sans text-xs font-bold tracking-wider hover:opacity-70 transition-opacity",
                activeDateStatus === 'past' ? "text-yellow-800" :
                activeDateStatus === 'future' ? "text-blue-800" :
                "text-green-800"
              )}
            >
              {isWeeklyMode && weekInfo ? (
                <div className="flex items-center gap-1.5">
                  <span className="opacity-70 font-normal">هفته:</span>
                  <span>{weekInfo.text}</span>
                  {weekInfo.isCurrentWeek && (
                    <span className="text-[10px] font-medium bg-green-200/70 text-green-900 px-1.5 py-0.5 rounded mr-1">
                      هفته جاری
                    </span>
                  )}
                </div>
              ) : (
                <>
                  <span className="opacity-60">{jalaliDateParts.weekday}</span>
                  <span>{jalaliDateParts.day}</span>
                  <span>{jalaliDateParts.month}</span>
                  <span>{jalaliDateParts.year}</span>
                </>
              )}
            </button>
            <button 
              onClick={handleNext} 
              className="p-1.5 text-black hover:bg-black/5 rounded transition-colors"
              title={isWeeklyMode ? "هفته بعد" : "روز بعد"}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sections Tabs */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 justify-center">
          <button
            onClick={() => setActiveSection('all')}
            className={cn(
              "relative flex items-center justify-center max-w-[48px] min-w-[48px] px-2 py-2 rounded transition-colors border overflow-hidden",
              activeSection === 'all' ? "bg-indigo-600 text-white border-indigo-600 shadow-sm" : "border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
            )}
            title="دید از بالا"
          >
            <Layers className="w-4 h-4" />
          </button>
          {dayPlan.sections.map((section, idx) => {
            let status = 'today';
            if (dateStatus === 'past') status = 'past';
            else if (dateStatus === 'future') status = 'future';
            else {
              if (idx < currentSectionIdx) status = 'past';
              else if (idx > currentSectionIdx) status = 'future';
              else status = 'today';
            }

            const isActive = activeSection === section.id;
            let btnClass = "border-[#E5E5E5] bg-white text-[#717171] hover:bg-[#FAFAFA]";
            
            if (isActive) {
              if (status === 'past') btnClass = "bg-gray-100 text-gray-700 border-gray-300 opacity-80 shadow-sm";
              else if (status === 'future') btnClass = "bg-gray-50 text-gray-600 border-gray-200 opacity-80 shadow-sm";
              else {
                 // Current day semantic colors
                 if (idx === 0) btnClass = "bg-indigo-100 text-indigo-800 border-indigo-300 shadow-sm";
                 else if (idx === 1) btnClass = "bg-amber-100 text-amber-800 border-amber-300 shadow-sm";
                 else if (idx === 2) btnClass = "bg-orange-100 text-orange-800 border-orange-300 shadow-sm";
                 else btnClass = "bg-slate-200 text-slate-800 border-slate-300 shadow-sm";
              }
            }
            
            let progressPercent = 0;
            if (status === 'today') {
               const nowMins = (nowTehran.getHours() - (section as any).startHour || (idx * 6)) * 60 + nowTehran.getMinutes();
               progressPercent = Math.max(0, Math.min(100, (nowMins / 360) * 100));
            }

            return (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={cn(
                  "relative flex-1 max-w-[100px] min-w-0 px-2 py-2 rounded text-[11px] font-bold whitespace-nowrap transition-colors border text-center overflow-hidden",
                  btnClass
                )}
              >
                {status === 'today' && (
                  <div className="absolute top-0 bottom-0 left-0 bg-red-500/20" style={{ width: `${100 - progressPercent}%` }}></div>
                )}
                {status === 'today' && (
                  <div className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10" style={{ left: `${100 - progressPercent}%` }}></div>
                )}
                <span className="relative z-20">{section.name}</span>
              </button>
            );
          })}
        </div>
        {activeSection === 'all' && (
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide px-4 justify-center mt-2.5 pb-1 items-center">
            {/* View Selector (نمایش عادی / در یک نگاه / هفتگی) */}
            <div className="inline-flex bg-gray-100 p-0.5 rounded-lg border border-gray-200/80 text-[10px]">
              <button
                onClick={() => setBirdseyeView('all_day')}
                className={cn(
                  "px-2.5 py-1 rounded-md font-bold transition-all text-center",
                  birdseyeView === 'all_day' ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-black"
                )}
              >
                نمایش عادی
              </button>
              <button
                onClick={() => setBirdseyeView('glance')}
                className={cn(
                  "px-2.5 py-1 rounded-md font-bold transition-all text-center",
                  birdseyeView === 'glance' ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-black"
                )}
              >
                در یک نگاه
              </button>
              <button
                onClick={() => setBirdseyeView('weekly')}
                className={cn(
                  "px-2.5 py-1 rounded-md font-bold transition-all text-center",
                  birdseyeView === 'weekly' ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-black"
                )}
              >
                هفتگی
              </button>
            </div>
          </div>
        )}

      </div>

      <div className="flex flex-col lg:flex-row items-start min-w-0 w-full">
        {/* Main Schedule Canvas */}
        <div className="flex-1 min-w-0 p-4 space-y-4 w-full">
        
        {activeSection === 'all' && (birdseyeView === 'glance' || birdseyeView === 'weekly') ? (
          <div className="space-y-3">
            {/* Minimal Compact Controls Toolbar */}
            <div className="bg-white/95 px-2.5 py-1.5 rounded-xl border border-gray-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
              {/* Group 1: Data Mode & Segment Switch */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Data Mode Switch (برنامه / اجرا) */}
                <div className="inline-flex bg-gray-100 p-0.5 rounded-lg border border-gray-200/70">
                  <button 
                    type="button"
                    onClick={() => setGlanceMode('planned')} 
                    className={cn(
                      "px-2 py-0.5 rounded-md font-bold transition-all flex items-center gap-1", 
                      glanceMode === 'planned' ? "bg-white text-indigo-700 shadow-2xs" : "text-gray-500 hover:text-black"
                    )}
                    title="حالت برنامه‌ریزی"
                  >
                    <CalendarDays className="w-3 h-3 text-indigo-600" />
                    <span>برنامه</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => setGlanceMode('executed')} 
                    className={cn(
                      "px-2 py-0.5 rounded-md font-bold transition-all flex items-center gap-1", 
                      glanceMode === 'executed' ? "bg-white text-emerald-700 shadow-2xs" : "text-gray-500 hover:text-black"
                    )}
                    title="حالت اجرا شده"
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>اجرا</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => setGlanceMode('segments_only')} 
                    className={cn(
                      "px-2 py-0.5 rounded-md font-bold transition-all flex items-center gap-1", 
                      glanceMode === 'segments_only' ? "bg-white text-purple-700 shadow-2xs" : "text-gray-500 hover:text-black"
                    )}
                    title="نمایش اختصاصی سگمنت‌ها بدون برنامه و اجرا"
                  >
                    <Layers className="w-3 h-3 text-purple-600" />
                    <span>فقط سگمنت</span>
                  </button>
                </div>
              </div>

              {/* Group 2: Visual options (Color, Detail, Task Names) */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Color Mode */}
                <div className="inline-flex items-center bg-gray-100 p-0.5 rounded-lg border border-gray-200/70">
                  <Palette className="w-3 h-3 text-gray-400 mx-1 shrink-0" />
                  <button 
                    type="button" 
                    onClick={() => setPlannerColorMode('category')} 
                    className={cn("px-1.5 py-0.5 rounded font-bold transition-colors", plannerColorMode === 'category' ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black")}
                    title="رنگ بر مبنای دسته‌بندی"
                  >
                    دسته
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setPlannerColorMode('domain')} 
                    className={cn("px-1.5 py-0.5 rounded font-bold transition-colors", plannerColorMode === 'domain' ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black")}
                    title="رنگ بر مبنای حوزه کاری"
                  >
                    حوزه
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setPlannerColorMode('wrapper')} 
                    className={cn("px-1.5 py-0.5 rounded font-bold transition-colors", plannerColorMode === 'wrapper' ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black")}
                    title="رنگ بر مبنای رپر کلان"
                  >
                    رپر
                  </button>
                </div>

                {/* Detail Mode */}
                <div className="inline-flex bg-gray-100 p-0.5 rounded-lg border border-gray-200/70">
                  <button 
                    type="button" 
                    onClick={() => setGlanceDetail('dominant')} 
                    className={cn("px-1.5 py-0.5 rounded font-bold transition-colors", glanceDetail === 'dominant' ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black")}
                    title="نمایش کار غالب در ساعت"
                  >
                    غالب
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setGlanceDetail('proportional')} 
                    className={cn("px-1.5 py-0.5 rounded font-bold transition-colors", glanceDetail === 'proportional' ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black")}
                    title="نمایش تناسبی تمام کارها"
                  >
                    تناسبی
                  </button>
                </div>

                {/* Show Task Names Toggle */}
                <button 
                  type="button"
                  onClick={() => setShowTaskNames(!showTaskNames)}
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-bold transition-all border shadow-2xs",
                    showTaskNames 
                      ? "bg-gray-900 border-gray-900 text-white" 
                      : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700"
                  )}
                  title="نمایش یا عدم نمایش نام کارها"
                >
                  <FileText className={cn("w-3 h-3", showTaskNames ? "text-white" : "text-gray-400")} />
                  <span>نام‌ها</span>
                  <span className={cn(
                    "px-1 py-0.2 text-[8px] rounded font-mono font-bold tracking-tight",
                    showTaskNames ? "bg-white/20 text-white" : "bg-gray-200 text-gray-600"
                  )}>
                    {showTaskNames ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Minimal Segment Toggle */}
                <button 
                  type="button"
                  onClick={() => setShowSegmentsInGlance(!showSegmentsInGlance)}
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-bold transition-all border shadow-2xs",
                    showSegmentsInGlance 
                      ? "bg-gray-900 border-gray-900 text-white" 
                      : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700"
                  )}
                  title="سوییچ سگمنت (روشن/خاموش)"
                >
                  <span>سگمنت</span>
                  <span className={cn(
                    "px-1 py-0.2 text-[8px] rounded font-mono font-bold tracking-tight",
                    showSegmentsInGlance ? "bg-white/20 text-white" : "bg-gray-200 text-gray-600"
                  )}>
                    {showSegmentsInGlance ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>
            
            {birdseyeView === 'glance' && (
<div className="space-y-2">
            {dayPlan.sections.map((section, secIdx) => {
              const startHour = secIdx * 6;
              return (
                <div key={section.id} className="bg-white rounded-md border border-[#E5E5E5] shadow-sm overflow-hidden flex flex-col">
                  <div className="grid grid-cols-6 divide-x divide-x-reverse divide-[#EEEEEE]">
                    {Array.from({ length: 6 }).map((_, i) => {
                      const hourNum = startHour + i;
                      const hourStr = hourNum.toString();
                      
                      const hourSlots = slotsByHour[hourNum] || [];
                      
                      const taskMins: Record<string, number> = {};
                      let orderedTasks: string[] = [];
                      let totalHourMins = 0;
                      
                      if (glanceMode === 'executed') {
                        hourSlots.forEach(slot => {
                          if (slot.executedTaskId) {
                             const mins = isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || 15);
                             taskMins[slot.executedTaskId] = (taskMins[slot.executedTaskId] || 0) + mins;
                             totalHourMins += mins;
                             if (!orderedTasks.includes(slot.executedTaskId)) orderedTasks.push(slot.executedTaskId);
                          }
                        });
                      } else if (glanceMode === 'planned') {
                        // planned mode
                        hourSlots.forEach(slot => {
                           if (slot.plannedTaskId) {
                              const pm = getSlotDisplayPlannedMinutes(hourSlots, slot);
                              taskMins[slot.plannedTaskId] = (taskMins[slot.plannedTaskId] || 0) + pm;
                              if (!orderedTasks.includes(slot.plannedTaskId)) orderedTasks.push(slot.plannedTaskId);
                           }
                        });
                      }
                      
                      // Calculate Dominant
                      let dominantTaskId = null;
                      let maxMins = 0;
                      Object.entries(taskMins).forEach(([taskId, mins]) => {
                         if (mins > maxMins) {
                            maxMins = mins as number;
                            dominantTaskId = taskId;
                         }
                      });
                      
                      let renderContent = null;
                      
                      if (glanceDetail === 'dominant') {
                          if (dominantTaskId) {
                             const vis = getTaskVisuals(dominantTaskId);
                             renderContent = (
                               <div 
                                 className="flex-1 p-0.5 flex items-center justify-center overflow-hidden h-full"
                                 style={{ backgroundColor: vis.bgColor, color: vis.textColor }}
                               >
                                 {showTaskNames && <span className="text-[8px] font-bold text-center leading-tight line-clamp-2" style={{ color: vis.textColor }}>{vis.title}</span>}
                               </div>
                             );
                          } else {
                             renderContent = <div className="flex-1 bg-transparent h-full"></div>;
                          }
                      } else {
                          // Proportional
                          if (orderedTasks.length === 0) {
                             renderContent = <div className="flex-1 bg-transparent h-full"></div>;
                          } else {
                             renderContent = (
                               <div className="flex flex-col h-full w-full">
                                 {orderedTasks.map((tid, idx) => {
                                    const vis = getTaskVisuals(tid);
                                    let flexBasis = "100%";
                                    if (glanceMode === 'executed') {
                                       const m = taskMins[tid];
                                       const percentage = Math.max(10, Math.round((m / Math.max(60, totalHourMins)) * 100));
                                       flexBasis = `${percentage}%`;
                                    } else {
                                       const totalPlannedMinsInHour = Object.values(taskMins).reduce((a, b) => a + b, 0);
                                       if (totalPlannedMinsInHour > 0 && orderedTasks.some(t => hourSlots.some(s => s.plannedTaskId === t && s.plannedMinutes))) {
                                          const m = taskMins[tid] || 0;
                                          const percentage = Math.max(10, Math.round((m / Math.max(60, totalPlannedMinsInHour)) * 100));
                                          flexBasis = `${percentage}%`;
                                       } else {
                                          // planned weights: first is large, second is half, rest are small
                                          if (orderedTasks.length === 1) flexBasis = '100%';
                                          else if (orderedTasks.length === 2) flexBasis = idx === 0 ? '66%' : '34%';
                                          else if (orderedTasks.length === 3) flexBasis = idx === 0 ? '50%' : '25%';
                                          else {
                                             if (idx === 0) flexBasis = '40%';
                                             else if (idx === 1) flexBasis = '20%';
                                             else flexBasis = `${40 / (orderedTasks.length - 2)}%`;
                                          }
                                       }
                                    }
                                    
                                    return (
                                       <div 
                                         key={tid} 
                                         style={{ flexBasis, minHeight: '4px', backgroundColor: vis.bgColor, color: vis.textColor }} 
                                         className="p-0.5 overflow-hidden flex items-center justify-center border-b border-white/20 last:border-0 shrink-0"
                                       >
                                          {showTaskNames && <span className="text-[7px] font-bold text-center leading-tight truncate px-0.5 max-w-full" style={{ color: vis.textColor }}>{vis.title}</span>}
                                       </div>
                                    );
                                 })}
                               </div>
                             );
                          }
                      }
                      
                      // Segment resolving for this hour in glance view
                      const [gyGlance, gmGlance, gdGlance] = dateStr.split('-').map(Number);
                      const glanceDayOfWeek = (new Date(gyGlance, gmGlance - 1, gdGlance, 12, 0, 0).getDay() + 1) % 7;
                      const hourSegs = (segments || []).filter(s => isSegmentMatchingDateOrDay(s, dateStr, glanceDayOfWeek) && isSegmentInHour(s, hourNum));
                      const layoutItems = getHourSegmentsLayout(hourSegs, hourNum);
                      const isSegMode = glanceMode === 'segments_only';
                      const showSegsInCol = isSegMode || (showSegmentsInGlance && glanceMode === 'planned');

                      const isPressingGlance = pressingCellKey === `${dateStr}-${hourNum}`;

                      return (
                        <div 
                          key={hourNum} 
                          onPointerDown={(e) => handleCellPointerDown(dateStr, hourNum, e)}
                          onPointerMove={handleCellPointerMove}
                          onPointerUp={handleCellPointerUp}
                          onPointerCancel={handleCellPointerUp}
                          onContextMenu={(e) => handleCellContextMenu(dateStr, hourNum, e)}
                          onClick={(e) => {
                            if (isSegmentLongPressTriggeredRef.current) {
                              e.preventDefault();
                              e.stopPropagation();
                              isSegmentLongPressTriggeredRef.current = false;
                              return;
                            }
                            if (glanceMode === 'planned') {
                              setWeeklyHourModal({
                                isOpen: true,
                                dateStr: dateStr,
                                sectionId: section.id,
                                hour: hourNum
                              });
                            }
                          }}
                          className={cn(
                            "flex flex-col h-[40px] overflow-hidden bg-gray-50/30 min-w-0 relative select-none transition-all",
                            showSegmentsInGlance && glanceMode === 'planned' && "cursor-pointer hover:bg-indigo-50/20",
                            isPressingGlance && "ring-2 ring-indigo-500 scale-[0.96] bg-indigo-100/60 z-20"
                          )}
                          title={
                            showSegsInCol && layoutItems.length > 0 
                              ? `سگمنت: ${layoutItems.map(i => resolveSegmentVisuals(i.segment, categories, workDomains, domainWrappers).title).join('، ')}`
                              : `ساعت ${toPersianDigits(hourNum)}:00`
                          }
                        >
                          {/* Proportional Segment Blocks (All sequential & parallel) */}
                          {showSegsInCol && layoutItems.map((item, segIdx) => {
                            const segVis = resolveSegmentVisuals(item.segment, categories, workDomains, domainWrappers);
                            const isSegStart = item.overlap.isStartOfSegment;
                            return (
                              <div 
                                key={item.segment.id || segIdx}
                                className={cn(
                                  "absolute transition-all pointer-events-none z-10 overflow-hidden flex flex-col justify-center px-1 border-r-2",
                                  isSegMode && "border-r-[3px] shadow-2xs"
                                )}
                                style={{
                                  top: `${item.overlap.topPct}%`,
                                  height: `${item.overlap.heightPct}%`,
                                  left: `${item.leftPct}%`,
                                  width: `${item.widthPct}%`,
                                  backgroundColor: isSegMode ? `${segVis.color}35` : `${segVis.color}22`,
                                  borderRightColor: segVis.color,
                                  borderTop: isSegStart ? `1px dashed ${segVis.color}70` : undefined,
                                  borderBottom: item.overlap.isEndOfSegment ? `1px dashed ${segVis.color}70` : undefined,
                                }}
                                title={`سگمنت: ${segVis.title} (${formatSegmentRange(item.segment)})`}
                              >
                                {isSegStart && (
                                  <div 
                                    className="w-full flex items-center justify-between text-[6.5px] font-bold shrink-0 truncate rounded-xs px-1 py-0.2"
                                    style={{ backgroundColor: segVis.color, color: segVis.textColor }}
                                  >
                                    <span className="truncate">{segVis.title}</span>
                                    <span className="opacity-90 text-[5.5px] font-mono mr-0.5">{toPersianDigits(item.overlap.overlapMinutes)}د</span>
                                  </div>
                                )}
                                {(!isSegStart || isSegMode) && (
                                  <span className="text-[7px] font-bold truncate max-w-full leading-tight" style={{ color: segVis.color }}>
                                    {segVis.title} ({toPersianDigits(item.overlap.overlapMinutes)}د)
                                  </span>
                                )}
                              </div>
                            );
                          })}

                          <div className="flex-1 w-full h-full relative z-0 overflow-hidden">
                            {glanceMode !== 'segments_only' && renderContent}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
</div>
)}

            {birdseyeView === 'weekly' && (
              <div className={cn(
                "bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden flex flex-col relative w-full touch-pan-x touch-pan-y",
                isWeeklyFullScreen ? "fixed inset-0 z-[100] h-[100dvh] rounded-none border-0" : "h-[65vh]"
              )}>
                <div className="flex bg-[#FAFAFA] border-b border-[#EEEEEE] shrink-0 sticky top-0 z-20">
                   <div className="w-8 shrink-0 border-l border-[#EEEEEE] flex flex-col items-center justify-center bg-gray-100/50 gap-1 py-1">
                     <button onClick={() => setIsWeeklyFullScreen(!isWeeklyFullScreen)} className="p-1 text-gray-500 hover:text-black transition-colors" title={isWeeklyFullScreen ? "خروج از تمام صفحه" : "تمام صفحه"}>
                       {isWeeklyFullScreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                     </button>
                     {glanceMode === 'planned' && (
                       <>
                         <button onClick={handleSaveRoutine} className="p-1 text-gray-500 hover:text-blue-600 transition-colors" title="ذخیره این هفته به عنوان روتین">
                           <Save className="w-3.5 h-3.5" />
                         </button>
                         <button onClick={() => setRoutineModalOpen(true)} className="p-1 text-gray-500 hover:text-green-600 transition-colors" title="اعمال یک روتین">
                           <Download className="w-3.5 h-3.5" />
                         </button>
                         <button onClick={() => setClearWeekConfirmOpen(true)} className="p-1 text-gray-500 hover:text-red-600 transition-colors" title="پاک کردن برنامه‌ها و سگمنت‌های این هفته">
                           <Trash2 className="w-3.5 h-3.5" />
                         </button>
                       </>
                     )}
                   </div>
                   {weekDays.map((d, i) => {
                      const dStr = format(d, 'yyyy-MM-dd');
                      const isToday = dStr === todayStr;
                      const dayName = new Intl.DateTimeFormat('fa-IR', { weekday: 'short' }).format(d);
                      const dayNum = new Intl.DateTimeFormat('fa-IR', { day: 'numeric' }).format(d);
                      return (
                         <div key={i} className={cn("flex-1 flex flex-col items-center justify-center p-1 border-l border-[#EEEEEE] last:border-l-0 transition-colors", isToday ? 'bg-blue-100/80 text-blue-900' : 'text-gray-600')}>
                           <span className="text-[9px] font-bold leading-tight">{dayName}</span>
                           <span className={cn("text-[9px] leading-tight mt-0.5", isToday ? "font-bold text-blue-900 underline" : "text-gray-400 font-normal")}>{dayNum}</span>
                         </div>
                      );
                   })}
                </div>
                
                <div className="flex-1 overflow-auto relative">
                   <div className="min-w-full flex flex-col relative">
                      {Array.from({ length: 24 }).map((_, h) => {
                         return (
                           <div key={h} className="flex border-b border-[#EEEEEE] last:border-b-0 min-h-[24px]">
                             <div className="w-8 shrink-0 border-l border-[#EEEEEE] flex items-center justify-center bg-[#FAFAFA] text-[8px] font-mono text-gray-500 sticky right-0 z-10">
                               {h}:00
                             </div>
                             {weekDays.map((d, i) => {
                                const dateStr = format(d, 'yyyy-MM-dd');
                                const plan = dayPlans[dateStr];
                                
                                let taskMins: Record<string, number> = {};
                                let orderedTasks: string[] = [];
                                let totalMins = 0;
                                
                                if (plan) {
                                   const secIdx = Math.floor(h / 6);
                                   const section = plan.sections[secIdx];
                                   if (section) {
                                      const slots = section.slots.filter(s => s.hour === h);
                                      if (glanceMode === 'executed') {
                                         slots.forEach(slot => {
                                            if (slot.executedTaskId) {
                                               const mins = slot.timeSpentMinutes || 15;
                                               taskMins[slot.executedTaskId] = (taskMins[slot.executedTaskId] || 0) + mins;
                                               totalMins += mins;
                                               if (!orderedTasks.includes(slot.executedTaskId)) orderedTasks.push(slot.executedTaskId);
                                            }
                                         });
                                      } else if (glanceMode === 'planned') {
                                         slots.forEach(slot => {
                                            if (slot.plannedTaskId) {
                                               const pm = getSlotDisplayPlannedMinutes(slots, slot);
                                               taskMins[slot.plannedTaskId] = (taskMins[slot.plannedTaskId] || 0) + pm;
                                               if (!orderedTasks.includes(slot.plannedTaskId)) orderedTasks.push(slot.plannedTaskId);
                                            }
                                         });
                                      }
                                   }
                                }
                                
                                 let renderContent = null;
                                let hoverText = "";
                                
                                if (glanceDetail === 'dominant') {
                                   let domId = null;
                                   let maxM = 0;
                                   Object.entries(taskMins).forEach(([tid, m]) => {
                                      if (m > maxM) { maxM = m; domId = tid; }
                                   });
                                   if (domId) {
                                      const vis = getTaskVisuals(domId);
                                      hoverText = vis.title;
                                      renderContent = (
                                          <div 
                                            className="flex-1 w-full h-full flex items-center justify-center overflow-hidden p-0.5"
                                            style={{ backgroundColor: vis.bgColor, color: vis.textColor }}
                                          >
                                              {showTaskNames && (
                                                <span 
                                                  className="text-[6px] font-bold text-center leading-tight line-clamp-2"
                                                  style={{ color: vis.textColor }}
                                                >
                                                  {vis.title}
                                                </span>
                                              )}
                                          </div>
                                      );
                                   }
                                } else {
                                   if (orderedTasks.length > 0) {
                                      hoverText = orderedTasks.map(tid => getTaskVisuals(tid).title).join(" | ");
                                      renderContent = (
                                        <div className="flex flex-col w-full h-full">
                                          {orderedTasks.map((tid, idx) => {
                                             const vis = getTaskVisuals(tid);
                                             let fb = "100%";
                                             if (glanceMode === 'executed') {
                                                const p = Math.max(10, Math.round((taskMins[tid] / Math.max(60, totalMins)) * 100));
                                                fb = `${p}%`;
                                             } else {
                                                const totalPlannedMinsInHour = Object.values(taskMins).reduce((a, b) => a + b, 0);
                                                if (totalPlannedMinsInHour > 0 && orderedTasks.some(t => plan?.sections[Math.floor(h / 6)]?.slots.filter(s => s.hour === h).some(s => s.plannedTaskId === t && s.plannedMinutes))) {
                                                   const m = taskMins[tid] || 0;
                                                   const percentage = Math.max(10, Math.round((m / Math.max(60, totalPlannedMinsInHour)) * 100));
                                                   fb = `${percentage}%`;
                                                } else {
                                                   if (orderedTasks.length === 1) fb = '100%';
                                                   else if (orderedTasks.length === 2) fb = idx === 0 ? '66%' : '34%';
                                                   else if (orderedTasks.length === 3) fb = idx === 0 ? '50%' : '25%';
                                                   else fb = idx === 0 ? '40%' : (idx === 1 ? '20%' : `${40/(orderedTasks.length-2)}%`);
                                                }
                                             }
                                             return (
                                                <div
                                                  key={tid}
                                                  style={{ flexBasis: fb, minHeight: '4px', backgroundColor: vis.bgColor, color: vis.textColor }}
                                                  className="w-full overflow-hidden flex items-center justify-center border-b border-white/20 last:border-b-0"
                                                >
                                                    {showTaskNames && (
                                                      <span className="text-[5px] font-bold text-center leading-tight truncate px-0.5 max-w-full" style={{ color: vis.textColor }}>
                                                        {vis.title}
                                                      </span>
                                                    )}
                                                </div>
                                             );
                                          })}
                                        </div>
                                      );
                                   }
                                }

                                // Segment resolving for this date and hour in weekly view
                                const cellSegs = (segments || []).filter(s => isSegmentMatchingDateOrDay(s, dateStr, i) && isSegmentInHour(s, h));
                                const layoutItems = getHourSegmentsLayout(cellSegs, h);
                                const isSegMode = glanceMode === 'segments_only';
                                const showSegsInCell = isSegMode || (showSegmentsInGlance && glanceMode === 'planned');

                                const isPressingWeekly = pressingCellKey === `${dateStr}-${h}`;

                                return (
                                  <div 
                                    key={i} 
                                    onPointerDown={(e) => handleCellPointerDown(dateStr, h, e)}
                                    onPointerMove={handleCellPointerMove}
                                    onPointerUp={handleCellPointerUp}
                                    onPointerCancel={handleCellPointerUp}
                                    onContextMenu={(e) => handleCellContextMenu(dateStr, h, e)}
                                    className={cn(
                                      "flex-1 border-l border-[#EEEEEE] last:border-l-0 p-0.5 relative min-w-0 select-none transition-all overflow-hidden",
                                      showSegmentsInGlance && glanceMode === 'planned' && "cursor-pointer hover:bg-indigo-50/20",
                                      isPressingWeekly && "ring-2 ring-indigo-500 scale-[0.95] bg-indigo-100/60 z-20"
                                    )}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (isSegmentLongPressTriggeredRef.current) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        isSegmentLongPressTriggeredRef.current = false;
                                        return;
                                      }
                                      if (glanceMode === 'planned') {
                                        const secIdx = Math.floor(h / 6);
                                        setWeeklyHourModal({
                                          isOpen: true,
                                          dateStr: dateStr,
                                          sectionId: `sec-${secIdx}`,
                                          hour: h
                                        });
                                      } else {
                                        if (hoverText) {
                                          const rect = e.currentTarget.getBoundingClientRect();
                                          setWeeklyTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: hoverText });
                                        } else {
                                          setWeeklyTooltip(null);
                                        }
                                      }
                                    }}
                                    title={
                                      showSegsInCell && layoutItems.length > 0 
                                        ? `سگمنت: ${layoutItems.map(item => resolveSegmentVisuals(item.segment, categories, workDomains, domainWrappers).title).join('، ')}`
                                        : `${toPersianDigits(h)}:00`
                                    }
                                  >
                                    {/* Proportional Segment Placement inside the box (All sequential & parallel) */}
                                    {showSegsInCell && layoutItems.map((item, segIdx) => {
                                      const cellSegVis = resolveSegmentVisuals(item.segment, categories, workDomains, domainWrappers);
                                      const isStartHourOfSeg = item.overlap.isStartOfSegment;
                                      return (
                                        <div 
                                          key={item.segment.id || segIdx}
                                          className={cn(
                                            "absolute transition-all pointer-events-none z-10 overflow-hidden flex flex-col justify-center px-0.5 border-r-2",
                                            isSegMode && "border-r-[3px] shadow-2xs"
                                          )}
                                          style={{
                                            top: `${item.overlap.topPct}%`,
                                            height: `${item.overlap.heightPct}%`,
                                            left: `${item.leftPct}%`,
                                            width: `${item.widthPct}%`,
                                            backgroundColor: isSegMode ? `${cellSegVis.color}35` : `${cellSegVis.color}22`,
                                            borderRightColor: cellSegVis.color,
                                            borderTop: isStartHourOfSeg ? `1px dashed ${cellSegVis.color}70` : undefined,
                                            borderBottom: item.overlap.isEndOfSegment ? `1px dashed ${cellSegVis.color}70` : undefined,
                                          }}
                                          title={`سگمنت: ${cellSegVis.title} (${cellSegVis.badgeLabel}) - ${formatSegmentRange(item.segment)}`}
                                        >
                                          {isStartHourOfSeg && (
                                            <div 
                                              className="w-full text-[6px] font-bold px-0.5 py-0.2 rounded-xs truncate shadow-2xs leading-tight mb-0.5"
                                              style={{ backgroundColor: cellSegVis.color, color: cellSegVis.textColor }}
                                            >
                                              {cellSegVis.title}
                                            </div>
                                          )}
                                          {(!isStartHourOfSeg || isSegMode) && (
                                            <span 
                                              className="text-[6px] font-bold text-center leading-tight truncate px-0.5 max-w-full"
                                              style={{ color: cellSegVis.color }}
                                            >
                                              {cellSegVis.title} ({toPersianDigits(item.overlap.overlapMinutes)}د)
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })}

                                    <div className="w-full h-full rounded-[1px] overflow-hidden bg-gray-50/50 flex flex-col relative z-0">
                                      {glanceMode !== 'segments_only' && renderContent}
                                    </div>
                                  </div>
                                );
                             })}
                           </div>
                         );
                      })}
                </div>
              </div>
            </div>
          )}
        </div>
        ) : (activeSection === 'all' && isTwoColumnDaily) ? (
          (() => {
            const hourEntries = Object.entries(slotsByHour);
            const firstHalf = hourEntries.filter(([h]) => Number(h) < 12);
            const secondHalf = hourEntries.filter(([h]) => Number(h) >= 12);

            return (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                {/* Column 1: بامداد و صبح (00:00 تا 12:00) */}
                <div className="bg-white rounded-xl border border-[#E5E5E5] shadow-xs overflow-hidden">
                  <div className="flex bg-[#FAFAFA] border-b border-[#EEEEEE] px-3 py-2 text-center items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-700">
                      <Clock className="w-3.5 h-3.5 text-indigo-600" />
                      <span>نیمه اول شبانه‌روز (۰۰:۰۰ تا ۱۲:۰۰)</span>
                    </div>
                    <div className="flex-1 max-w-[200px] grid grid-cols-[1fr_1fr_32px_32px] gap-1 items-center text-[8px] font-bold text-[#888]">
                      <div>برنامه</div>
                      <div>اجرا</div>
                      <div>زمان</div>
                      <div>کیفیت</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2.5 px-2.5 pb-4 pt-2.5">
                    {firstHalf.map(([hourStr, slots]) => renderHourRow(hourStr, slots))}
                  </div>
                </div>

                {/* Column 2: عصر و شب (12:00 تا 24:00) */}
                <div className="bg-white rounded-xl border border-[#E5E5E5] shadow-xs overflow-hidden">
                  <div className="flex bg-[#FAFAFA] border-b border-[#EEEEEE] px-3 py-2 text-center items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-700">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>نیمه دوم شبانه‌روز (۱۲:۰۰ تا ۲۴:۰۰)</span>
                    </div>
                    <div className="flex-1 max-w-[200px] grid grid-cols-[1fr_1fr_32px_32px] gap-1 items-center text-[8px] font-bold text-[#888]">
                      <div>برنامه</div>
                      <div>اجرا</div>
                      <div>زمان</div>
                      <div>کیفیت</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2.5 px-2.5 pb-4 pt-2.5">
                    {secondHalf.map(([hourStr, slots]) => renderHourRow(hourStr, slots))}
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="bg-white rounded-xl border border-[#E5E5E5] shadow-sm overflow-hidden">
            {/* Header */}
            <div className="flex bg-[#FAFAFA] border-b border-[#EEEEEE] p-2 text-center items-center">
              <div className="w-[38px] shrink-0 text-[9px] font-bold text-[#888] uppercase tracking-widest">ساعت</div>
              <div className="flex-1 grid grid-cols-[16px_1fr_1fr_32px_32px] gap-1 items-center">
                <div></div>
                <div className="text-[9px] font-bold text-[#888] uppercase tracking-widest">برنامه</div>
                <div className="text-[9px] font-bold text-[#888] uppercase tracking-widest">اجرا</div>
                <div className="text-[9px] font-bold text-[#888] uppercase tracking-widest">زمان</div>
                <div className="text-[9px] font-bold text-[#888] uppercase tracking-widest">کیفیت</div>
              </div>
            </div>
            
            {/* Rows by Hour */}
            <div className="flex flex-col gap-2.5 px-3 pb-6 pt-3">
              {Object.entries(slotsByHour).map(([hourStr, slots]) => renderHourRow(hourStr, slots))}
            </div>
          </div>
        )}
        </div>

        {/* Desktop Task Dock */}
        {isDesktopDockOpen && (
          <aside className="hidden lg:flex flex-col w-80 xl:w-96 shrink-0 border-r border-[#EEEEEE] bg-white sticky top-[138px] max-h-[calc(100vh-140px)] overflow-hidden rounded-xl shadow-xs m-4 mr-0 select-none">
            {/* Dock Header */}
            <div className="p-3 border-b border-gray-100 bg-[#FAFAFA] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-purple-600" />
                <h3 className="text-xs font-bold text-gray-800">میز کار تسک‌ها</h3>
              </div>
              
              {/* Tab Switcher */}
              <div className="flex bg-white rounded-lg p-0.5 border border-gray-200">
                <button
                  type="button"
                  onClick={() => setDesktopDockTab('today')}
                  className={cn(
                    "text-[10px] font-bold px-2 py-1 rounded transition-colors flex items-center gap-1",
                    desktopDockTab === 'today' ? "bg-black text-white shadow-xs" : "text-gray-500 hover:text-black"
                  )}
                >
                  <AlertCircle className="w-3 h-3 text-red-500" />
                  <span>سررسید ({toPersianDigits(todayDeadlineTasks.length)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDesktopDockTab('inbox')}
                  className={cn(
                    "text-[10px] font-bold px-2 py-1 rounded transition-colors flex items-center gap-1",
                    desktopDockTab === 'inbox' ? "bg-black text-white shadow-xs" : "text-gray-500 hover:text-black"
                  )}
                >
                  <Inbox className="w-3 h-3 text-purple-500" />
                  <span>صندوق ({toPersianDigits(inboxTasks.length)})</span>
                </button>
              </div>
            </div>

            {/* Dock Body */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {desktopDockTab === 'today' ? (
                <>
                  {/* Inline quick add for today */}
                  <form onSubmit={handleAddTodayTask} className="flex gap-1.5 items-center">
                    <input 
                      type="text" 
                      value={todayInput}
                      onChange={(e) => setTodayInput(e.target.value)}
                      placeholder="تسک سریع برای امروز..."
                      className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-red-300"
                    />
                    <button 
                      type="submit" 
                      disabled={!todayInput.trim()} 
                      className="bg-red-600 text-white p-1.5 rounded-lg disabled:opacity-40 hover:bg-red-700 transition-colors shrink-0"
                      title="ثبت تسک سررسید امروز"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </form>

                  {/* Summary Stats Strip */}
                  <div className="flex items-center justify-between text-[8.5px] bg-gray-50 p-2 rounded-lg border border-gray-100 font-mono">
                    <span className="text-gray-500">{dueViewType === 'routines' ? 'نیاز:' : 'نیاز:'} <strong className="text-gray-800">{formatHoursMinutesPersian(summaryStats.totalEstimated)}</strong></span>
                    <span className="text-gray-500">انجام: <strong className="text-green-600">{formatHoursMinutesPersian(summaryStats.totalExecuted)}</strong></span>
                    <span className="text-gray-500">آزاد: <strong className="text-blue-600">{formatHoursMinutesPersian(summaryStats.freeMinsLeft)}</strong></span>
                  </div>

                  {/* Switcher & Filters */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1 flex-wrap">
                      {/* Tasks vs Routines Switcher */}
                      <div className="inline-flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        <button
                          type="button"
                          onClick={() => setDueViewType('tasks')}
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[9.5px] font-bold transition-all flex items-center gap-1",
                            dueViewType === 'tasks' ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-black"
                          )}
                        >
                          <ListTodo className="w-3 h-3 text-red-500" />
                          <span>تسک‌ها ({toPersianDigits(todayDeadlineTasks.length)})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDueViewType('routines')}
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[9.5px] font-bold transition-all flex items-center gap-1",
                            dueViewType === 'routines' ? "bg-white text-purple-900 shadow-2xs" : "text-gray-500 hover:text-black"
                          )}
                        >
                          <Repeat className="w-3 h-3 text-purple-600" />
                          <span>روتین‌ها ({toPersianDigits(activeDayRoutines.length)})</span>
                        </button>
                      </div>

                      {/* Sort Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setDueSortMode(prev => prev === 'default' ? 'priority' : prev === 'priority' ? 'effort' : 'default');
                        }}
                        className={cn(
                          "text-[9px] px-2 py-0.5 rounded-lg border transition-colors flex items-center gap-1 font-bold",
                          dueSortMode !== 'default' ? "bg-indigo-50 text-indigo-700 border-indigo-200 shadow-2xs" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                        )}
                        title="تغییر ترتیب مرتب‌سازی (پیش‌فرض / اولویت / جنس کار)"
                      >
                        <ArrowRightLeft className="w-2.5 h-2.5 rotate-90" />
                        <span>
                          {dueSortMode === 'default' ? 'سورت: پیش‌فرض' : dueSortMode === 'priority' ? 'سورت: اولویت' : 'سورت: جنس کار'}
                        </span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      <button 
                        onClick={() => setHideCompleted(!hideCompleted)}
                        className={cn("text-[9px] px-1.5 py-0.5 rounded border transition-colors", hideCompleted ? "bg-gray-800 text-white border-gray-800" : "bg-white text-gray-600 border-gray-200")}
                      >
                        بدون انجام‌شده
                      </button>
                      <button 
                        onClick={() => setFilterPriority(p => p === null ? 'high' : p === 'high' ? 'medium' : p === 'low' ? 'low' : null)}
                        className={cn("text-[9px] px-1.5 py-0.5 rounded border transition-colors", filterPriority ? "bg-red-50 text-red-700 border-red-200" : "bg-white text-gray-600 border-gray-200")}
                      >
                        {filterPriority === 'high' ? 'اولویت ۱' : filterPriority === 'medium' ? 'اولویت ۲' : filterPriority === 'low' ? 'اولویت ۳' : 'همه اولویت‌ها'}
                      </button>
                      <button 
                        onClick={() => setFilterEffort(e => e === null ? 'focused' : e === 'focused' ? 'light' : e === 'light' ? 'short' : null)}
                        className={cn("text-[9px] px-1.5 py-0.5 rounded border transition-colors", filterEffort ? "bg-purple-50 text-purple-700 border-purple-200" : "bg-white text-gray-600 border-gray-200")}
                      >
                        {filterEffort === 'focused' ? 'کار عمیق' : filterEffort === 'light' ? 'کار سبک' : filterEffort === 'short' ? 'کار کوتاه' : 'همه کارها'}
                      </button>
                    </div>
                  </div>

                  {/* Body list based on dueViewType */}
                  <div className="space-y-3">
                    {dueViewType === 'routines' ? (
                      /* Dedicated Daily Routines Block */
                      <div className="border border-purple-200/90 rounded-xl p-2.5 bg-purple-50/25 space-y-2">
                        <div className="flex items-center justify-between pb-1 border-b border-purple-100">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900">
                            <Repeat className="w-3.5 h-3.5 text-purple-600" />
                            <span>روتین‌های روز</span>
                            <span className="text-[10px] text-purple-700 font-mono">
                              ({toPersianDigits(activeDayRoutines.filter(r => r.isCompleted).length)}/{toPersianDigits(activeDayRoutines.length)})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setRoutinePickerOpen(true)}
                            className="flex items-center gap-1 text-[10px] font-bold text-purple-700 hover:text-purple-900 bg-white px-2 py-0.5 rounded-lg border border-purple-200 shadow-2xs hover:bg-purple-50 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            <span>+ انتخاب از روتین‌ها</span>
                          </button>
                        </div>
                        {filteredAndSortedRoutines.length === 0 ? (
                          <p className="text-[9px] text-gray-400 py-3 text-center bg-white/50 rounded-lg border border-dashed border-gray-200">روتینی برای این روز با این شرایط یافت نشد.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {filteredAndSortedRoutines.map(renderRoutineInstanceItem)}
                          </div>
                        )}
                      </div>
                    ) : (
                      /* Dedicated Due Tasks Block */
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-gray-500 block px-0.5">تسک‌های دارای سررسید ({toPersianDigits(sortedTodayDeadlineTasks.length)}):</span>
                        {sortedTodayDeadlineTasks.length === 0 ? (
                          <p className="text-xs text-gray-400 text-center py-4 bg-gray-50/50 rounded-lg border border-dashed border-gray-200">تسکی با این شرایط وجود ندارد.</p>
                        ) : (
                          sortedTodayDeadlineTasks.map(t => renderPlannerTask(t, 0))
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Inbox Quick Add */}
                  <form onSubmit={handleAddInboxTask} className="flex gap-1.5 items-center">
                    <input 
                      type="text" 
                      value={inboxInput}
                      onChange={(e) => setInboxInput(e.target.value)}
                      placeholder="ایده یا تسک آزاد برای صندوق..."
                      className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-purple-300"
                    />
                    <button 
                      type="submit" 
                      disabled={!inboxInput.trim()} 
                      className="bg-purple-600 text-white p-1.5 rounded-lg disabled:opacity-40 hover:bg-purple-700 transition-colors shrink-0"
                      title="ثبت در صندوق ورودی"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </form>

                  {/* Inbox task list */}
                  <div className="space-y-1.5">
                    {inboxTasks.length === 0 ? (
                      <p className="text-xs text-gray-400 text-center py-6">صندوق ورودی خالی است.</p>
                    ) : (
                      inboxTasks.map(t => renderInboxTask(t, 0))
                    )}
                  </div>
                </>
              )}
            </div>
          </aside>
        )}
      </div>

      
      {weeklyTooltip && (
        <div 
           className="fixed z-[200] bg-gray-900 text-white text-[10px] p-2 rounded shadow-xl whitespace-pre-wrap pointer-events-none transform -translate-x-1/2 -translate-y-full max-w-[200px] text-center leading-tight"
           style={{ left: weeklyTooltip.x, top: weeklyTooltip.y - 8 }}
        >
          {weeklyTooltip.text}
          <div className="absolute left-1/2 -bottom-1 -translate-x-1/2 border-[4px] border-transparent border-t-gray-900"></div>
        </div>
      )}

      {saveRoutineModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex flex-col items-center justify-center p-4" onClick={() => setSaveRoutineModalOpen(false)}>
           <div className="bg-white rounded-lg shadow-xl w-full max-w-sm overflow-hidden p-4" onClick={e => e.stopPropagation()}>
              <h3 className="font-bold text-sm mb-3">ذخیره به عنوان روتین</h3>
              <input 
                 type="text"
                 autoFocus
                 placeholder="نام این روتین (مثلاً: برنامه درسی)"
                 className="w-full border border-gray-200 rounded px-3 py-2 text-sm mb-4"
                 value={routineNameInput}
                 onChange={e => setRoutineNameInput(e.target.value)}
                 onKeyDown={e => {
                    if (e.key === 'Enter' && routineNameInput.trim()) {
                       executeSaveRoutine(routineNameInput.trim());
                    }
                 }}
              />
              <div className="flex gap-2 justify-end">
                 <button className="px-3 py-1.5 text-xs font-bold text-gray-500 bg-gray-100 rounded hover:bg-gray-200" onClick={() => setSaveRoutineModalOpen(false)}>انصراف</button>
                 <button className="px-3 py-1.5 text-xs font-bold text-white bg-blue-600 rounded hover:bg-blue-700" onClick={() => {
                    if (routineNameInput.trim()) executeSaveRoutine(routineNameInput.trim());
                 }}>ذخیره روتین</button>
              </div>
           </div>
        </div>
      )}
      {routineModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex flex-col items-center justify-center p-4" onClick={() => setRoutineModalOpen(false)}>
           <div className="bg-white rounded-lg shadow-xl w-full max-w-sm overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="p-3 border-b border-gray-100 font-bold text-sm text-center">انتخاب روتین</div>
              <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
                 {(!weeklyRoutines || weeklyRoutines.length === 0) ? (
                    <div className="text-center text-xs text-gray-500 py-4">هیچ روتینی ذخیره نشده است. ابتدا یک هفته را برنامه‌ریزی کرده و سپس دکمه ذخیره روتین را بزنید.</div>
                 ) : (
                    weeklyRoutines.map(r => (
                       <button 
                         key={r.id} 
                         className="w-full text-right p-3 rounded border border-gray-200 hover:bg-gray-50 text-sm font-bold flex justify-between items-center"
                         onClick={() => {
                            const weekDateStrs = weekDays.map(d => format(d, 'yyyy-MM-dd'));
                            applyWeeklyRoutineToDates(r.id, weekDateStrs);
                            setRoutineModalOpen(false);
                         }}
                       >
                         <span>{r.name}</span>
                         <Download className="w-4 h-4 text-gray-400" />
                       </button>
                    ))
                 )}
              </div>
              <div className="p-3 border-t border-gray-100 bg-gray-50 text-center">
                 <button className="text-xs font-bold text-gray-500 hover:text-black" onClick={() => setRoutineModalOpen(false)}>بستن</button>
              </div>
           </div>
        </div>
      )}
      <DatePickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        currentGy={currentDate.getFullYear()}
        currentGm={currentDate.getMonth() + 1}
        currentGd={currentDate.getDate()}
        onSelect={(y, m, d) => {
          setCurrentDate(new Date(y, m - 1, d));
        }}
      />

      {weeklyHourModal.isOpen && (
        <WeeklyHourDetailModal 
           isOpen={weeklyHourModal.isOpen}
           onClose={() => setWeeklyHourModal({ isOpen: false })}
           dateStr={weeklyHourModal.dateStr}
           sectionId={weeklyHourModal.sectionId}
           hour={weeklyHourModal.hour}
           setTaskModal={setTaskModal}
           setTimeModal={setTimeModal}
           setQualityModal={setQualityModal}
           setPlannedTimeModal={setPlannedTimeModal}
        />
      )}
      <TaskSelectModal 
        isOpen={taskModal.isOpen}
        onClose={() => setTaskModal({ isOpen: false })}
        onSelect={(taskId) => {
          const targetDate = taskModal.dateStr || dateStr;
          if (taskModal.sectionId && taskModal.type) {
            if (taskModal.hour !== undefined) {
              const plan = dayPlans[targetDate];
              const section = plan?.sections.find(s => s.id === taskModal.sectionId);
              if (section) {
                const slots = section.slots.filter(s => s.hour === taskModal.hour);
                slots.forEach(s => {
                  updateSlot(targetDate, taskModal.sectionId!, s.id, {
                    [taskModal.type === 'planned' ? 'plannedTaskId' : 'executedTaskId']: taskId
                  });
                });
              } else {
                 // if plan doesn't exist, calling updateSlot for a dummy slotId will create it. Then we can do it properly.
                 updateSlot(targetDate, taskModal.sectionId, 'dummy', {});
                 setTimeout(() => {
                    const newPlan = dayPlans[targetDate];
                    const newSec = newPlan?.sections.find(s => s.id === taskModal.sectionId);
                    if (newSec) {
                      const newSlots = newSec.slots.filter(s => s.hour === taskModal.hour);
                      newSlots.forEach(s => {
                        updateSlot(targetDate, taskModal.sectionId!, s.id, {
                          [taskModal.type === 'planned' ? 'plannedTaskId' : 'executedTaskId']: taskId
                        });
                      });
                    }
                 }, 0);
              }
            } else if (taskModal.slotId) {
              updateSlot(targetDate, taskModal.sectionId, taskModal.slotId, {
                [taskModal.type === 'planned' ? 'plannedTaskId' : 'executedTaskId']: taskId
              });
            }
          }
        }}
        title={taskModal.type === 'planned' ? "تسک برنامه ریزی" : "تسک اجرا شده"}
      />

      <TimeSelectModal 
        isOpen={timeModal.isOpen}
        onClose={() => setTimeModal({ isOpen: false })}
        onSelect={(minutes) => {
          if (timeModal.sectionId && timeModal.slotId) {
            updateSlot(dateStr, timeModal.sectionId, timeModal.slotId, {
              timeSpentMinutes: minutes,
              isCompleted: true
            });
          }
        }}
      />

      <PlannedTimeSelectModal 
        isOpen={plannedTimeModal.isOpen}
        onClose={() => setPlannedTimeModal({ isOpen: false })}
        currentMinutes={plannedTimeModal.currentMinutes}
        isCustomSet={plannedTimeModal.isCustomSet}
        onSelect={(minutes) => {
          const targetDate = plannedTimeModal.dateStr || dateStr;
          if (plannedTimeModal.sectionId && plannedTimeModal.slotId) {
            updateSlot(targetDate, plannedTimeModal.sectionId, plannedTimeModal.slotId, {
              plannedMinutes: minutes
            });
          }
        }}
      />
      
      <QualitySelectModal
        isOpen={qualityModal.isOpen}
        onClose={() => setQualityModal({ isOpen: false })}
        onSelect={(quality) => {
          if (qualityModal.sectionId && qualityModal.slotId) {
            updateSlot(dateStr, qualityModal.sectionId, qualityModal.slotId, {
              quality
            });
          }
        }}
      />
    
      {(() => {
        const dpTask = datePickerTaskId ? tasks.find(t => t.id === datePickerTaskId) : null;
        if (!dpTask) return null;
        const dpDate = dpTask.targetDate ? new Date(dpTask.targetDate) : new Date();
        return (
          <DatePickerModal
            isOpen={!!datePickerTaskId}
            onClose={() => setDatePickerTaskId(null)}
            currentGy={dpDate.getFullYear()}
            currentGm={dpDate.getMonth() + 1}
            currentGd={dpDate.getDate()}
            onSelect={(y, m, d) => {
              updateTask(datePickerTaskId!, { targetDate: `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}` });
              setDatePickerTaskId(null);
            }}
          />
        );
      })()}

      {moveModalTaskId && (
        <MoveTaskModal 
          taskId={moveModalTaskId} 
          onClose={() => setMoveModalTaskId(null)} 
          onMoved={(tId) => {
            setCategorizedInSession(prev => new Set(prev).add(tId));
          }}
        />
      )}

      {descModalTaskId && (() => {
        const descTask = tasks.find(t => t.id === descModalTaskId);
        if (!descTask) return null;
        const parentPath = getParentPath(descTask.id);
        return (
          <TaskDescriptionModal
            task={descTask}
            parentPath={parentPath}
            onClose={() => setDescModalTaskId(null)}
            onSaveDescription={(newDesc) => {
              updateTask(descTask.id, { description: newDesc });
            }}
          />
        );
      })()}

      {/* Root Portal Popovers for Tasks (prevents clipping by bottom sheet header or overflow-y-auto containers) */}
      {(() => {
        const activeTaskId = propPopoverTaskId || estPopoverTaskId || deadlinePopoverTaskId;
        if (!activeTaskId || !popoverAnchorRect) return null;
        const task = tasks.find(t => t.id === activeTaskId);
        if (!task) return null;

        const closeAllPopovers = () => {
          setPropPopoverTaskId(null);
          setEstPopoverTaskId(null);
          setDeadlinePopoverTaskId(null);
          setPopoverAnchorRect(null);
        };

        const isEst = estPopoverTaskId === task.id;
        const isProp = propPopoverTaskId === task.id;
        const isDeadline = deadlinePopoverTaskId === task.id;

        const popoverWidth = isEst ? 140 : (isDeadline ? 160 : 130);
        const popoverHeight = isEst ? 210 : (isDeadline ? 130 : 135);

        const spaceBelow = window.innerHeight - popoverAnchorRect.bottom;
        const spaceAbove = popoverAnchorRect.top;

        // Open upwards if not enough space below AND there is more space above
        const openUpwards = spaceBelow < popoverHeight && spaceAbove > spaceBelow;

        let topPx: number | undefined;
        let bottomPx: number | undefined;

        if (openUpwards) {
          bottomPx = Math.max(8, window.innerHeight - popoverAnchorRect.top + 6);
          // Never push above top of screen:
          if (window.innerHeight - bottomPx < popoverHeight) {
            topPx = 8;
            bottomPx = undefined;
          }
        } else {
          topPx = Math.min(window.innerHeight - popoverHeight - 8, popoverAnchorRect.bottom + 6);
          if (topPx < 8) topPx = 8;
        }

        // Align right edge of popover with right edge of anchor for RTL, clamped
        let leftPx = popoverAnchorRect.right - popoverWidth;
        if (leftPx < 8) leftPx = 8;
        if (leftPx + popoverWidth > window.innerWidth - 8) {
          leftPx = window.innerWidth - popoverWidth - 8;
        }

        const popoverStyle: React.CSSProperties = {
          position: 'fixed',
          left: `${leftPx}px`,
          ...(bottomPx !== undefined ? { bottom: `${bottomPx}px` } : { top: `${topPx}px` }),
          maxHeight: `${Math.min(popoverHeight, window.innerHeight - 16)}px`,
        };

        return ReactDOM.createPortal(
          <div className="fixed inset-0 z-[9999] pointer-events-auto">
            {/* Backdrop */}
            <div 
              className="fixed inset-0 bg-transparent" 
              onMouseDown={(e) => {
                e.stopPropagation();
                closeAllPopovers();
              }}
              onClick={(e) => {
                e.stopPropagation();
                closeAllPopovers();
              }}
            />

            {/* Priority & Effort Popover */}
            {isProp && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-lg p-2 w-[124px] flex flex-col gap-2 cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-col gap-1 items-center">
                  <div className="text-[9px] font-bold text-[#888] uppercase tracking-wider text-center">اولویت</div>
                  <div className="flex gap-1 justify-center">
                    <button onClick={() => { updateTask(task.id, { priority: 'none' }); closeAllPopovers(); }} className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", (!task.priority || task.priority === 'none') ? "border-[#1A1A1A] bg-[#FAFAFA] text-[#1A1A1A]" : "border-transparent text-[#AAA] hover:bg-black/5")} title="بدون اولویت">
                      <div className="w-2 h-[1.5px] bg-current rounded-full" />
                    </button>
                    <button onClick={() => { updateTask(task.id, { priority: 'high' }); closeAllPopovers(); }} className={cn("w-5 h-5 flex items-center justify-center rounded text-[10px] font-black transition-colors border", task.priority === 'high' ? "border-red-300 bg-red-50 text-red-700" : "border-transparent text-red-500 hover:bg-red-50")} title="بالا">۱</button>
                    <button onClick={() => { updateTask(task.id, { priority: 'medium' }); closeAllPopovers(); }} className={cn("w-5 h-5 flex items-center justify-center rounded text-[10px] font-black transition-colors border", task.priority === 'medium' ? "border-orange-300 bg-orange-50 text-orange-700" : "border-transparent text-orange-500 hover:bg-orange-50")} title="متوسط">۲</button>
                    <button onClick={() => { updateTask(task.id, { priority: 'low' }); closeAllPopovers(); }} className={cn("w-5 h-5 flex items-center justify-center rounded text-[10px] font-black transition-colors border", task.priority === 'low' ? "border-blue-300 bg-blue-50 text-blue-700" : "border-transparent text-blue-500 hover:bg-blue-50")} title="پایین">۳</button>
                  </div>
                </div>
                <div className="border-t border-[#EEEEEE] pt-1.5 flex flex-col gap-1 items-center">
                  <div className="text-[9px] font-bold text-[#888] uppercase tracking-wider text-center">جنس کار</div>
                  <div className="flex gap-1 justify-center">
                    <button onClick={() => { updateTask(task.id, { effortType: 'none' }); closeAllPopovers(); }} className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", (!task.effortType || task.effortType === 'none') ? "border-[#1A1A1A] bg-[#FAFAFA] text-[#1A1A1A]" : "border-transparent text-[#AAA] hover:bg-black/5")} title="بدون جنس کار">
                      <div className="w-2 h-[1.5px] bg-current rounded-full" />
                    </button>
                    <button onClick={() => { updateTask(task.id, { effortType: 'focused' }); closeAllPopovers(); }} className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", task.effortType === 'focused' ? "border-purple-300 bg-purple-50 text-purple-700" : "border-transparent text-purple-500 hover:bg-purple-50")} title="عمیق">
                      <Brain className="w-3 h-3" />
                    </button>
                    <button onClick={() => { updateTask(task.id, { effortType: 'light' }); closeAllPopovers(); }} className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", task.effortType === 'light' ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-transparent text-emerald-500 hover:bg-emerald-50")} title="سبک">
                      <Feather className="w-3 h-3" />
                    </button>
                    <button onClick={() => { updateTask(task.id, { effortType: 'short' }); closeAllPopovers(); }} className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", task.effortType === 'short' ? "border-amber-300 bg-amber-50 text-amber-700" : "border-transparent text-amber-500 hover:bg-amber-50")} title="کوتاه">
                      <Timer className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Deadline Popover */}
            {isDeadline && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-lg p-2.5 w-40 flex flex-col gap-1.5 cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center px-0.5">
                  <span className="text-xs font-bold text-[#1A1A1A] tracking-wider" dir="ltr">
                    {task.targetDate ? formatJalaali(task.targetDate).replace(/\//g, '.') : 'بدون تاریخ'}
                  </span>
                  <button 
                    onClick={() => { 
                      setDatePickerTaskId(task.id); 
                      closeAllPopovers(); 
                    }}
                    className="p-1 hover:bg-[#FAFAFA] rounded text-[#888] hover:text-[#1A1A1A] transition-colors"
                    title="تغییر تاریخ (باز کردن تقویم)"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Quick Today / Tomorrow Buttons */}
                <div className="flex items-center gap-1 pt-1 border-t border-[#EEEEEE]">
                  <button
                    type="button"
                    onClick={() => {
                      const tStr = format(getTehranDate(), 'yyyy-MM-dd');
                      updateTask(task.id, { targetDate: tStr });
                      closeAllPopovers();
                    }}
                    className={cn(
                      "flex-1 py-1 rounded text-[9.5px] font-bold transition-colors text-center border",
                      task.targetDate === todayStr 
                        ? "bg-black text-white border-black shadow-2xs" 
                        : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
                    )}
                  >
                    امروز
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tmrwDate = getTehranDate();
                      tmrwDate.setDate(tmrwDate.getDate() + 1);
                      const tmrwStr = format(tmrwDate, 'yyyy-MM-dd');
                      updateTask(task.id, { targetDate: tmrwStr });
                      closeAllPopovers();
                    }}
                    className={cn(
                      "flex-1 py-1 rounded text-[9.5px] font-bold transition-colors text-center border",
                      task.targetDate === format(addDays(getTehranDate(), 1), 'yyyy-MM-dd')
                        ? "bg-black text-white border-black shadow-2xs" 
                        : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
                    )}
                  >
                    فردا
                  </button>
                </div>

                <div className="border-t border-[#EEEEEE] pt-1 mt-0.5">
                  <label className="flex items-center gap-1.5 cursor-pointer px-0.5">
                    <input 
                      type="checkbox" 
                      className="w-3.5 h-3.5 accent-black rounded-[2px]"
                      checked={task.isHardDeadline || false} 
                      onChange={(e) => updateTask(task.id, { isHardDeadline: e.target.checked })} 
                    />
                    <span className="text-[10px] font-bold text-[#717171]">قطعی است</span>
                  </label>
                </div>

                <div className="border-t border-[#EEEEEE] pt-1 mt-0.5">
                  <button
                    type="button"
                    onClick={() => { 
                      updateTask(task.id, { targetDate: null, isHardDeadline: false }); 
                      closeAllPopovers(); 
                    }}
                    className="text-[9px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 px-2 py-1 rounded transition-colors w-full text-center"
                  >
                    حذف ددلاین
                  </button>
                </div>
              </div>
            )}

            {/* Compact Estimate Popover */}
            {isEst && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-xl p-1.5 w-[114px] cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-[8.5px] font-bold text-[#888] mb-1 text-center uppercase tracking-wider">تخمین زمان</div>
                
                <div className="relative w-full h-[100px] overflow-hidden rounded-md bg-slate-50 border border-slate-100">
                  {/* Highlight band in the middle */}
                  <div className="absolute top-1/2 left-0 right-0 h-6 -mt-3 bg-black/5 pointer-events-none border-y border-black/10" />
                  
                  <div 
                    ref={el => {
                      if (el && !el.dataset.initialized) {
                        el.dataset.initialized = 'true';
                        if (task.estimatedMinutes > 0) {
                          const idx = estimationOptions.indexOf(task.estimatedMinutes);
                          if (idx !== -1) {
                            el.scrollTop = idx * 24;
                          }
                        }
                      }
                    }}
                    className="w-full h-full overflow-y-auto snap-y snap-mandatory scroll-smooth"
                    style={{ scrollbarWidth: 'none' }}
                  >
                    <div className="h-[38px]" /> {/* Top padding */}
                    {estimationOptions.map(opt => (
                      <button
                        key={opt}
                        onClick={() => { 
                          updateTask(task.id, { estimatedMinutes: opt }); 
                          closeAllPopovers(); 
                        }}
                        className={cn(
                          "w-full h-6 flex items-center justify-center snap-center transition-all duration-200 relative z-10",
                          task.estimatedMinutes === opt ? "text-[#1A1A1A] font-black text-[11px]" : "text-slate-400 font-medium text-[9px] hover:text-slate-600"
                        )}
                      >
                        {formatEstTime(opt)}
                      </button>
                    ))}
                    <div className="h-[38px]" /> {/* Bottom padding */}
                  </div>
                </div>

                <div className="mt-1 pt-1 border-t border-gray-100">
                  <button 
                    onClick={() => { 
                      updateTask(task.id, { estimatedMinutes: 0 }); 
                      closeAllPopovers(); 
                    }} 
                    className="text-[8.5px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 px-1 py-0.5 rounded transition-colors w-full text-center"
                  >
                    حذف تخمین
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body
        );
      })()}

      {/* Root Portal Popovers for Routine Instances */}
      {(() => {
        const activeItem = routinePropPopoverItem || routineEstPopoverItem || routineDatePopoverItem;
        if (!activeItem || !popoverAnchorRect) return null;

        const closeAllRoutinePopovers = () => {
          setRoutinePropPopoverItem(null);
          setRoutineEstPopoverItem(null);
          setRoutineDatePopoverItem(null);
          setPopoverAnchorRect(null);
        };

        const isEst = !!routineEstPopoverItem;
        const isProp = !!routinePropPopoverItem;
        const isDate = !!routineDatePopoverItem;

        const popoverWidth = isEst ? 140 : (isDate ? 160 : 130);
        const popoverHeight = isEst ? 210 : (isDate ? 135 : 135);

        const spaceBelow = window.innerHeight - popoverAnchorRect.bottom;
        const spaceAbove = popoverAnchorRect.top;
        const openUpwards = spaceBelow < popoverHeight && spaceAbove > spaceBelow;

        let topPx: number | undefined;
        let bottomPx: number | undefined;

        if (openUpwards) {
          bottomPx = Math.max(8, window.innerHeight - popoverAnchorRect.top + 6);
          if (window.innerHeight - bottomPx < popoverHeight) {
            topPx = 8;
            bottomPx = undefined;
          }
        } else {
          topPx = Math.min(window.innerHeight - popoverHeight - 8, popoverAnchorRect.bottom + 6);
          if (topPx < 8) topPx = 8;
        }

        let leftPx = popoverAnchorRect.right - popoverWidth;
        if (leftPx < 8) leftPx = 8;
        if (leftPx + popoverWidth > window.innerWidth - 8) {
          leftPx = window.innerWidth - popoverWidth - 8;
        }

        const popoverStyle: React.CSSProperties = {
          position: 'fixed',
          left: `${leftPx}px`,
          ...(bottomPx !== undefined ? { bottom: `${bottomPx}px` } : { top: `${topPx}px` }),
          maxHeight: `${Math.min(popoverHeight, window.innerHeight - 16)}px`,
        };

        const curPriority = activeItem.priority !== undefined ? activeItem.priority : activeItem.task?.priority;
        const curEffort = activeItem.effortType !== undefined ? activeItem.effortType : activeItem.task?.effortType;
        const curEst = activeItem.estimatedMinutes !== undefined ? activeItem.estimatedMinutes : (activeItem.task?.estimatedMinutes || 0);

        return ReactDOM.createPortal(
          <div className="fixed inset-0 z-[9999] pointer-events-auto">
            {/* Backdrop */}
            <div 
              className="fixed inset-0 bg-transparent" 
              onMouseDown={(e) => {
                e.stopPropagation();
                closeAllRoutinePopovers();
              }}
              onClick={(e) => {
                e.stopPropagation();
                closeAllRoutinePopovers();
              }}
            />

            {/* Routine Priority & Effort Popover */}
            {isProp && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-lg p-2 w-[124px] flex flex-col gap-2 cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-col gap-1 items-center">
                  <div className="text-[9px] font-bold text-[#888] uppercase tracking-wider text-center">اولویت روز</div>
                  <div className="flex gap-1 justify-center">
                    <button 
                      onClick={() => {
                        if (activeItem.isAutoSpawned) {
                          addRoutineInstance(dateStr, activeItem.task.id, {
                            priority: 'none',
                            effortType: curEffort,
                            estimatedMinutes: curEst
                          });
                        } else {
                          updateRoutineInstance(dateStr, activeItem.id, { priority: 'none' });
                        }
                        closeAllRoutinePopovers();
                      }} 
                      className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", (!curPriority || curPriority === 'none') ? "border-[#1A1A1A] bg-[#FAFAFA] text-[#1A1A1A]" : "border-transparent text-[#AAA] hover:bg-black/5")} 
                      title="بدون اولویت"
                    >
                      <div className="w-2 h-[1.5px] bg-current rounded-full" />
                    </button>
                    <button 
                      onClick={() => {
                        if (activeItem.isAutoSpawned) {
                          addRoutineInstance(dateStr, activeItem.task.id, {
                            priority: 'high',
                            effortType: curEffort,
                            estimatedMinutes: curEst
                          });
                        } else {
                          updateRoutineInstance(dateStr, activeItem.id, { priority: 'high' });
                        }
                        closeAllRoutinePopovers();
                      }} 
                      className={cn("w-5 h-5 flex items-center justify-center rounded text-[10px] font-black transition-colors border", curPriority === 'high' ? "border-red-300 bg-red-50 text-red-700" : "border-transparent text-red-500 hover:bg-red-50")} 
                      title="بالا"
                    >
                      ۱
                    </button>
                    <button 
                      onClick={() => {
                        if (activeItem.isAutoSpawned) {
                          addRoutineInstance(dateStr, activeItem.task.id, {
                            priority: 'medium',
                            effortType: curEffort,
                            estimatedMinutes: curEst
                          });
                        } else {
                          updateRoutineInstance(dateStr, activeItem.id, { priority: 'medium' });
                        }
                        closeAllRoutinePopovers();
                      }} 
                      className={cn("w-5 h-5 flex items-center justify-center rounded text-[10px] font-black transition-colors border", curPriority === 'medium' ? "border-orange-300 bg-orange-50 text-orange-700" : "border-transparent text-orange-500 hover:bg-orange-50")} 
                      title="متوسط"
                    >
                      ۲
                    </button>
                    <button 
                      onClick={() => {
                        if (activeItem.isAutoSpawned) {
                          addRoutineInstance(dateStr, activeItem.task.id, {
                            priority: 'low',
                            effortType: curEffort,
                            estimatedMinutes: curEst
                          });
                        } else {
                          updateRoutineInstance(dateStr, activeItem.id, { priority: 'low' });
                        }
                        closeAllRoutinePopovers();
                      }} 
                      className={cn("w-5 h-5 flex items-center justify-center rounded text-[10px] font-black transition-colors border", curPriority === 'low' ? "border-blue-300 bg-blue-50 text-blue-700" : "border-transparent text-blue-500 hover:bg-blue-50")} 
                      title="پایین"
                    >
                      ۳
                    </button>
                  </div>
                </div>
                <div className="border-t border-[#EEEEEE] pt-1.5 flex flex-col gap-1 items-center">
                  <div className="text-[9px] font-bold text-[#888] uppercase tracking-wider text-center">جنس کار روز</div>
                  <div className="flex gap-1 justify-center">
                    <button 
                      onClick={() => {
                        if (activeItem.isAutoSpawned) {
                          addRoutineInstance(dateStr, activeItem.task.id, {
                            effortType: 'none',
                            priority: curPriority,
                            estimatedMinutes: curEst
                          });
                        } else {
                          updateRoutineInstance(dateStr, activeItem.id, { effortType: 'none' });
                        }
                        closeAllRoutinePopovers();
                      }} 
                      className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", (!curEffort || curEffort === 'none') ? "border-[#1A1A1A] bg-[#FAFAFA] text-[#1A1A1A]" : "border-transparent text-[#AAA] hover:bg-black/5")} 
                      title="بدون جنس کار"
                    >
                      <div className="w-2 h-[1.5px] bg-current rounded-full" />
                    </button>
                    <button 
                      onClick={() => {
                        if (activeItem.isAutoSpawned) {
                          addRoutineInstance(dateStr, activeItem.task.id, {
                            effortType: 'focused',
                            priority: curPriority,
                            estimatedMinutes: curEst
                          });
                        } else {
                          updateRoutineInstance(dateStr, activeItem.id, { effortType: 'focused' });
                        }
                        closeAllRoutinePopovers();
                      }} 
                      className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", curEffort === 'focused' ? "border-purple-300 bg-purple-50 text-purple-700" : "border-transparent text-purple-500 hover:bg-purple-50")} 
                      title="عمیق"
                    >
                      <Brain className="w-3 h-3" />
                    </button>
                    <button 
                      onClick={() => {
                        if (activeItem.isAutoSpawned) {
                          addRoutineInstance(dateStr, activeItem.task.id, {
                            effortType: 'light',
                            priority: curPriority,
                            estimatedMinutes: curEst
                          });
                        } else {
                          updateRoutineInstance(dateStr, activeItem.id, { effortType: 'light' });
                        }
                        closeAllRoutinePopovers();
                      }} 
                      className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", curEffort === 'light' ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-transparent text-emerald-500 hover:bg-emerald-50")} 
                      title="سبک"
                    >
                      <Feather className="w-3 h-3" />
                    </button>
                    <button 
                      onClick={() => {
                        if (activeItem.isAutoSpawned) {
                          addRoutineInstance(dateStr, activeItem.task.id, {
                            effortType: 'short',
                            priority: curPriority,
                            estimatedMinutes: curEst
                          });
                        } else {
                          updateRoutineInstance(dateStr, activeItem.id, { effortType: 'short' });
                        }
                        closeAllRoutinePopovers();
                      }} 
                      className={cn("w-5 h-5 flex items-center justify-center rounded transition-colors border", curEffort === 'short' ? "border-amber-300 bg-amber-50 text-amber-700" : "border-transparent text-amber-500 hover:bg-amber-50")} 
                      title="کوتاه"
                    >
                      <Timer className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Routine Estimate Popover */}
            {isEst && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-xl p-1.5 w-[114px] cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-[8.5px] font-bold text-[#888] mb-1 text-center uppercase tracking-wider">تخمین روتین</div>
                
                <div className="relative w-full h-[100px] overflow-hidden rounded-md bg-slate-50 border border-slate-100">
                  <div className="absolute top-1/2 left-0 right-0 h-6 -mt-3 bg-black/5 pointer-events-none border-y border-black/10" />
                  
                  <div 
                    ref={el => {
                      if (el && !el.dataset.initialized) {
                        el.dataset.initialized = 'true';
                        if (curEst > 0) {
                          const idx = estimationOptions.indexOf(curEst);
                          if (idx !== -1) {
                            el.scrollTop = idx * 24;
                          }
                        }
                      }
                    }}
                    className="w-full h-full overflow-y-auto snap-y snap-mandatory scroll-smooth"
                    style={{ scrollbarWidth: 'none' }}
                  >
                    <div className="h-[38px]" />
                    {estimationOptions.map(opt => (
                      <button
                        key={opt}
                        onClick={() => { 
                          if (activeItem.isAutoSpawned) {
                            addRoutineInstance(dateStr, activeItem.task.id, {
                              estimatedMinutes: opt,
                              priority: curPriority,
                              effortType: curEffort
                            });
                          } else {
                            updateRoutineInstance(dateStr, activeItem.id, { estimatedMinutes: opt });
                          }
                          closeAllRoutinePopovers(); 
                        }}
                        className={cn(
                          "w-full h-6 flex items-center justify-center snap-center transition-all duration-200 relative z-10 font-mono",
                          curEst === opt ? "text-[#1A1A1A] font-black text-[11px]" : "text-slate-400 font-medium text-[9px] hover:text-slate-600"
                        )}
                      >
                        {formatEstTime(opt)}
                      </button>
                    ))}
                    <div className="h-[38px]" />
                  </div>
                </div>

                <div className="mt-1 pt-1 border-t border-gray-100">
                  <button 
                    onClick={() => { 
                      if (activeItem.isAutoSpawned) {
                        addRoutineInstance(dateStr, activeItem.task.id, {
                          estimatedMinutes: 0,
                          priority: curPriority,
                          effortType: curEffort
                        });
                      } else {
                        updateRoutineInstance(dateStr, activeItem.id, { estimatedMinutes: 0 });
                      }
                      closeAllRoutinePopovers(); 
                    }} 
                    className="text-[8.5px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 px-1 py-0.5 rounded transition-colors w-full text-center"
                  >
                    حذف تخمین
                  </button>
                </div>
              </div>
            )}

            {/* Routine Date / Reschedule Popover */}
            {isDate && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-lg p-2.5 w-40 flex flex-col gap-1.5 cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center px-0.5">
                  <span className="text-xs font-bold text-[#1A1A1A] tracking-wider" dir="ltr">
                    {formatJalaali(dateStr).replace(/\//g, '.')}
                  </span>
                  <button 
                    onClick={() => { 
                      setRoutineDatePickerItem({
                        id: activeItem.id,
                        date: dateStr,
                        taskId: activeItem.task.id,
                        isAutoSpawned: activeItem.isAutoSpawned
                      }); 
                      closeAllRoutinePopovers(); 
                    }}
                    className="p-1 hover:bg-[#FAFAFA] rounded text-[#888] hover:text-[#1A1A1A] transition-colors"
                    title="انتخاب از تقویم"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Quick Today / Tomorrow Buttons */}
                <div className="flex items-center gap-1 pt-1 border-t border-[#EEEEEE]">
                  <button
                    type="button"
                    onClick={() => {
                      const tStr = format(getTehranDate(), 'yyyy-MM-dd');
                      moveRoutineInstanceDate(dateStr, activeItem.id, tStr, activeItem.task.id);
                      closeAllRoutinePopovers();
                    }}
                    className={cn(
                      "flex-1 py-1 rounded text-[9.5px] font-bold transition-colors text-center border",
                      dateStr === todayStr 
                        ? "bg-black text-white border-black shadow-2xs" 
                        : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
                    )}
                  >
                    امروز
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tmrwDate = getTehranDate();
                      tmrwDate.setDate(tmrwDate.getDate() + 1);
                      const tmrwStr = format(tmrwDate, 'yyyy-MM-dd');
                      moveRoutineInstanceDate(dateStr, activeItem.id, tmrwStr, activeItem.task.id);
                      closeAllRoutinePopovers();
                    }}
                    className="flex-1 py-1 rounded text-[9.5px] font-bold transition-colors text-center border bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
                  >
                    فردا
                  </button>
                </div>

                <div className="border-t border-[#EEEEEE] pt-1 mt-0.5">
                  <button
                    type="button"
                    onClick={() => { 
                      if (activeItem.isAutoSpawned) {
                        dismissRoutine(dateStr, activeItem.task.id);
                      } else {
                        removeRoutineInstance(dateStr, activeItem.id, activeItem.task.id);
                      }
                      closeAllRoutinePopovers(); 
                    }}
                    className="text-[9px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 px-2 py-1 rounded transition-colors w-full text-center"
                  >
                    حذف از این روز
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body
        );
      })()}

      {/* Routine DatePicker Modal */}
      {routineDatePickerItem && (() => {
        const [gy, gm, gd] = dateStr.split('-').map(Number);
        return (
          <DatePickerModal
            isOpen={!!routineDatePickerItem}
            onClose={() => setRoutineDatePickerItem(null)}
            currentGy={gy}
            currentGm={gm}
            currentGd={gd}
            onSelect={(y, m, d) => {
              const newTargetDate = `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
              moveRoutineInstanceDate(dateStr, routineDatePickerItem.id, newTargetDate, routineDatePickerItem.taskId);
              setRoutineDatePickerItem(null);
            }}
          />
        );
      })()}

      {/* Clear Week Confirmation Modal */}
      {clearWeekConfirmOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-[200] flex flex-col items-center justify-center p-4 animate-in fade-in" 
          onClick={() => setClearWeekConfirmOpen(false)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden p-5 text-right" 
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-red-600 mb-2">
              <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="font-bold text-base text-gray-900">پاک کردن برنامه‌های این هفته</h3>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed mb-5">
              آیا از پاک کردن تمامی برنامه‌های ریخته‌شده، روتین‌های روز و سگمنت‌های تاریخ‌دار این هفته مطمئن هستید؟ این عملیات با دکمه آندو (Undo) قابل بازگردانی است.
            </p>
            <div className="flex gap-2 justify-end">
              <button 
                type="button" 
                className="px-4 py-2 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
                onClick={() => setClearWeekConfirmOpen(false)}
              >
                انصراف
              </button>
              <button 
                type="button" 
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                onClick={() => {
                  const weekDateStrs = weekDays.map(d => format(d, 'yyyy-MM-dd'));
                  clearWeekSchedule(weekDateStrs);
                  setClearWeekConfirmOpen(false);
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>بله، پاک شود</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Segment Modal for Planner */}
      <SegmentModal
        isOpen={isSegmentModalOpen}
        onClose={() => {
          setIsSegmentModalOpen(false);
          setEditingSegment(null);
        }}
        segment={editingSegment}
        defaultDayOfWeek={segmentModalDefaultDay}
        defaultDate={segmentModalDefaultDate}
        defaultStartHour={segmentModalDefaultHour}
        isRoutineMode={false}
        onSave={(segData) => {
          if (editingSegment) {
            updateSegment(editingSegment.id, segData);
          } else {
            addSegment(segData);
          }
          setIsSegmentModalOpen(false);
          setEditingSegment(null);
        }}
        onDelete={(id) => {
          deleteSegment(id);
          setIsSegmentModalOpen(false);
          setEditingSegment(null);
        }}
      />

      {/* Routine Picker Modal */}
      <RoutinePickerModal
        isOpen={routinePickerOpen}
        dateStr={dateStr}
        onClose={() => setRoutinePickerOpen(false)}
        onSelectRoutine={(taskId) => {
          addRoutineInstance(dateStr, taskId);
        }}
        onOpenCreateRoutine={() => {
          setGlobalNavToTasks({ isRoutine: true });
        }}
      />

      {/* Task Execution History Modal */}
      <TaskExecutionHistoryModal
        taskId={historyModalTaskId}
        isOpen={!!historyModalTaskId}
        onClose={() => setHistoryModalTaskId(null)}
      />
    </div>
  );
}
