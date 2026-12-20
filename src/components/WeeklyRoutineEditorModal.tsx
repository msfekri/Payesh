import React, { useState, useMemo, useEffect } from 'react';
import { 
  X, Save, Download, Maximize, Minimize, Trash2, Plus, Check, 
  RotateCcw, Sparkles, Clock, Layers, CalendarDays, Copy, CheckCircle2,
  FolderTree, Tag, Edit3, ChevronRight, Eye
} from 'lucide-react';
import { 
  useAppStore, WeeklyRoutine, TimeSegment, DEFAULT_WORK_DOMAINS, DEFAULT_DOMAIN_WRAPPERS 
} from '../store';
import { cn, toPersianDigits } from '../lib/utils';
import { resolveTaskColor, getContrastTextColor } from '../lib/colors';
import { 
  resolveSegmentVisuals, formatSegmentRange, 
  getSegmentDurationMinutes, computeSegmentLanes, formatDurationHours,
  isSegmentInHour, getSegmentHourOverlap, getHourSegmentsLayout
} from '../lib/segments';
import { TaskSelectModal } from './Modals';
import { SegmentModal } from './SegmentModal';

export const DAY_NAMES = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه'
];

export const WORK_DAY_INDICES = [0, 1, 2, 3, 4]; // شنبه تا چهارشنبه

interface WeeklyRoutineEditorModalProps {
  key?: string;
  isOpen: boolean;
  onClose: () => void;
  routine?: WeeklyRoutine | null;
  onSaveSuccess?: (savedRoutine: WeeklyRoutine) => void;
}

export function WeeklyRoutineEditorModal({
  isOpen,
  onClose,
  routine,
  onSaveSuccess
}: WeeklyRoutineEditorModalProps) {
  const { 
    tasks, 
    categories, 
    workDomains: storeDomains, 
    domainWrappers: storeWrappers,
    addWeeklyRoutine,
    updateWeeklyRoutine,
    plannerDate,
    setPlannerState,
    applyWeeklyRoutineToDates
  } = useAppStore();

  const workDomains = storeDomains?.length ? storeDomains : DEFAULT_WORK_DOMAINS;
  const domainWrappers = storeWrappers?.length ? storeWrappers : DEFAULT_DOMAIN_WRAPPERS;

  // Active Tab: Tasks vs Segments
  const [editorTab, setEditorTab] = useState<'tasks' | 'segments'>('tasks');

  // Switches / View Modes (Exact match with PlannerPage weekly view)
  const [plannerColorMode, setPlannerColorMode] = useState<'category' | 'domain' | 'wrapper'>('category');
  const [glanceDetail, setGlanceDetail] = useState<'dominant' | 'proportional'>('dominant');
  const [showTaskNames, setShowTaskNames] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showSegmentMarkersOnTasks, setShowSegmentMarkersOnTasks] = useState(true);

  // Editable Routine State
  const [routineName, setRoutineName] = useState(() => routine?.name || 'روتین هفتگی جدید');
  const [routineDays, setRoutineDays] = useState<Record<number, { hour: number; slots: { plannedTaskId?: string }[] }[]>>(() => {
    if (routine?.days) {
      // Deep clone existing routine days
      const cloned: Record<number, { hour: number; slots: { plannedTaskId?: string }[] }[]> = {};
      for (let d = 0; d < 7; d++) {
        const existingDay = routine.days[d] || [];
        const hourEntries: { hour: number; slots: { plannedTaskId?: string }[] }[] = [];
        for (let h = 0; h < 24; h++) {
          const match = existingDay.find(item => item.hour === h);
          if (match && match.slots?.length) {
            hourEntries.push({
              hour: h,
              slots: match.slots.map(s => ({ plannedTaskId: s.plannedTaskId }))
            });
          } else {
            hourEntries.push({
              hour: h,
              slots: [{ plannedTaskId: undefined }, { plannedTaskId: undefined }]
            });
          }
        }
        cloned[d] = hourEntries;
      }
      return cloned;
    }

    // Default template: 7 days x 24 hours (2 slots of 30 min each per hour)
    const initDays: Record<number, { hour: number; slots: { plannedTaskId?: string }[] }[]> = {};
    for (let d = 0; d < 7; d++) {
      const hoursData = [];
      for (let h = 0; h < 24; h++) {
        hoursData.push({
          hour: h,
          slots: [{ plannedTaskId: undefined }, { plannedTaskId: undefined }]
        });
      }
      initDays[d] = hoursData;
    }
    return initDays;
  });


  // Sync state whenever routine prop changes
  useEffect(() => {
    if (routine) {
      setRoutineName(routine.name || 'روتین هفتگی');
      if (routine.days) {
        const cloned: Record<number, { hour: number; slots: { plannedTaskId?: string }[] }[]> = {};
        for (let d = 0; d < 7; d++) {
          const existingDay = routine.days[d] || [];
          const hourEntries: { hour: number; slots: { plannedTaskId?: string }[] }[] = [];
          for (let h = 0; h < 24; h++) {
            const match = existingDay.find(item => item.hour === h);
            if (match && match.slots?.length) {
              hourEntries.push({
                hour: h,
                slots: match.slots.map(s => ({ plannedTaskId: s.plannedTaskId, plannedMinutes: (s as any).plannedMinutes }))
              });
            } else {
              hourEntries.push({
                hour: h,
                slots: [{ plannedTaskId: undefined }, { plannedTaskId: undefined }]
              });
            }
          }
          cloned[d] = hourEntries;
        }
        setRoutineDays(cloned);
      }
      if (routine.segments && Array.isArray(routine.segments)) {
        setRoutineSegments(JSON.parse(JSON.stringify(routine.segments)));
      } else {
        setRoutineSegments([]);
      }
    } else {
      setRoutineName('روتین هفتگی جدید');
      const initDays: Record<number, { hour: number; slots: { plannedTaskId?: string }[] }[]> = {};
      for (let d = 0; d < 7; d++) {
        const hoursData = [];
        for (let h = 0; h < 24; h++) {
          hoursData.push({
            hour: h,
            slots: [{ plannedTaskId: undefined }, { plannedTaskId: undefined }]
          });
        }
        initDays[d] = hoursData;
      }
      setRoutineDays(initDays);
      setRoutineSegments([]);
    }
  }, [routine, isOpen]);

  // Segments State in this Routine
  const [routineSegments, setRoutineSegments] = useState<TimeSegment[]>(() => {
    if (routine?.segments && Array.isArray(routine.segments)) {
      return JSON.parse(JSON.stringify(routine.segments));
    }
    return [];
  });

  // Selected hour modal for editing a specific day and hour
  const [selectedCell, setSelectedCell] = useState<{ dayIndex: number; hour: number } | null>(null);
  
  // Task selector modal state
  const [taskPickerSlotIdx, setTaskPickerSlotIdx] = useState<number | 'all' | null>(null);

  // Segment Modal state
  const [isSegmentModalOpen, setIsSegmentModalOpen] = useState(false);
  const [editingSegment, setEditingSegment] = useState<TimeSegment | null>(null);
  const [segmentModalDefaultDay, setSegmentModalDefaultDay] = useState(0);
  const [segmentModalDefaultHour, setSegmentModalDefaultHour] = useState(9);

  // Toast / feedback message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Helper to resolve task visuals (title, colors)
  const getTaskVisuals = (taskId?: string) => {
    if (!taskId) return { title: 'بدون تسک', bgColor: '#FFFFFF', textColor: '#888888', hex: '#CCCCCC' };
    const task = tasks.find(t => t.id === taskId);
    if (!task) return { title: 'تسک نامشخص', bgColor: '#F3F4F6', textColor: '#6B7280', hex: '#9CA3AF' };

    const hex = resolveTaskColor(taskId, tasks, categories, workDomains, domainWrappers, plannerColorMode) || '#3B82F6';
    const textColor = getContrastTextColor(hex);
    return {
      title: task.title,
      bgColor: hex,
      textColor,
      hex
    };
  };

  // Calculate statistics across the routine
  const { totalPlannedHours, dayHoursMap } = useMemo(() => {
    let totalMinutes = 0;
    const dayHoursMap: Record<number, number> = {};

    for (let d = 0; d < 7; d++) {
      let dayMins = 0;
      const hours = routineDays[d] || [];
      hours.forEach(hItem => {
        const validSlots = hItem.slots.filter(s => !!s.plannedTaskId);
        if (validSlots.length > 0) {
          const minsPerSlot = 60 / Math.max(1, hItem.slots.length);
          dayMins += validSlots.length * minsPerSlot;
        }
      });
      dayHoursMap[d] = Math.round((dayMins / 60) * 10) / 10;
      totalMinutes += dayMins;
    }

    const totalPlannedHours = Math.round((totalMinutes / 60) * 10) / 10;
    return { totalPlannedHours, dayHoursMap };
  }, [routineDays]);

  // Segment statistics
  const { totalSegmentHours, daySegmentMap } = useMemo(() => {
    let totalMins = 0;
    const dayMap: Record<number, TimeSegment[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

    routineSegments.forEach(seg => {
      const mins = getSegmentDurationMinutes(seg);
      totalMins += mins;
      const d = seg.dayOfWeek ?? 0;
      if (!dayMap[d]) dayMap[d] = [];
      dayMap[d].push(seg);
    });

    return {
      totalSegmentHours: Math.round((totalMins / 60) * 10) / 10,
      daySegmentMap: dayMap
    };
  }, [routineSegments]);

  // Handle saving the routine
  const handleSaveRoutine = () => {
    const trimmedName = routineName.trim() || 'روتین هفتگی الگو';

    if (routine?.id) {
      updateWeeklyRoutine(routine.id, {
        name: trimmedName,
        days: routineDays,
        segments: routineSegments
      });
      showToast(`روتین «${trimmedName}» با موفقیت به‌روزرسانی شد.`);
      if (onSaveSuccess) onSaveSuccess({ ...routine, name: trimmedName, days: routineDays, segments: routineSegments });
    } else {
      const newRoutine: WeeklyRoutine = {
        id: `wr-${Date.now()}`,
        name: trimmedName,
        days: routineDays,
        segments: routineSegments
      };
      addWeeklyRoutine({
        name: trimmedName,
        days: routineDays,
        segments: routineSegments
      });
      showToast(`روتین جدید «${trimmedName}» با موفقیت ذخیره شد.`);
      if (onSaveSuccess) onSaveSuccess(newRoutine);
    }
  };

  // Handle applying the routine to the current planner week
  const handleApplyToPlanner = () => {
    // 1. Calculate the 7 date strings of the current planner week (Saturday to Friday)
    const baseDateStr = plannerDate || new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());

    const [gy, gm, gd] = baseDateStr.split('-').map(Number);
    const dateObj = new Date(gy, gm - 1, gd, 12, 0, 0);
    const dayOfWeek = (dateObj.getDay() + 1) % 7; // 0 for Saturday, 1 for Sunday, ..., 6 for Friday
    
    // Saturday of this week
    const saturdayDate = new Date(dateObj);
    saturdayDate.setDate(saturdayDate.getDate() - dayOfWeek);

    const weekDates: string[] = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(saturdayDate);
      cur.setDate(cur.getDate() + i);
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      weekDates.push(`${y}-${m}-${d}`);
    }

    // First save the routine to ensure it exists
    let activeId = routine?.id;
    const trimmedName = routineName.trim() || 'روتین هفتگی الگو';
    if (!activeId) {
      activeId = `wr-${Date.now()}`;
      addWeeklyRoutine({ name: trimmedName, days: routineDays, segments: routineSegments });
    } else {
      updateWeeklyRoutine(activeId, { name: trimmedName, days: routineDays, segments: routineSegments });
    }

    // Apply to dates via store (both slots and segments)
    applyWeeklyRoutineToDates(activeId, weekDates);

    // Set planner state to all view for current week
    setPlannerState(weekDates[0], 'all');

    showToast(`روتین «${trimmedName}» با موفقیت روی هفته جاری اعمال شد.`);
  };

  // Segment Handlers
  const handleOpenAddSegment = (dayIdx: number, hour: number = 9) => {
    setEditingSegment(null);
    setSegmentModalDefaultDay(dayIdx);
    setSegmentModalDefaultHour(hour);
    setIsSegmentModalOpen(true);
  };

  const handleOpenEditSegment = (seg: TimeSegment) => {
    setEditingSegment(seg);
    setSegmentModalDefaultDay(seg.dayOfWeek ?? 0);
    setSegmentModalDefaultHour(seg.startHour ?? 9);
    setIsSegmentModalOpen(true);
  };

  const handleSaveSegmentFromModal = (segData: Omit<TimeSegment, 'id' | 'createdAt'>) => {
    if (editingSegment) {
      setRoutineSegments(prev => prev.map(s => s.id === editingSegment.id ? { ...s, ...segData } : s));
      showToast('سگمنت روتین با موفقیت ویرایش شد.');
    } else {
      const newSeg: TimeSegment = {
        ...segData,
        id: `seg-r-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        createdAt: new Date().toISOString()
      };
      setRoutineSegments(prev => [...prev, newSeg]);
      showToast('سگمنت جدید به روتین افزوده شد.');
    }
    setEditingSegment(null);
  };

  const handleDeleteSegmentFromModal = (id: string) => {
    setRoutineSegments(prev => prev.filter(s => s.id !== id));
    showToast('سگمنت از روتین حذف شد.');
  };

  const handleDuplicateSegmentToWorkDays = (seg: TimeSegment) => {
    const newItems: TimeSegment[] = [];
    WORK_DAY_INDICES.forEach(d => {
      if (d === seg.dayOfWeek) return;
      newItems.push({
        ...seg,
        id: `seg-r-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        dayOfWeek: d,
        createdAt: new Date().toISOString()
      });
    });
    setRoutineSegments(prev => [...prev, ...newItems]);
    showToast(`سگمنت به سایر روزهای کاری اضافه شد.`);
  };

  // Task Slots Handlers
  const updateSelectedCellSlots = (newSlots: { plannedTaskId?: string }[]) => {
    if (!selectedCell) return;
    const { dayIndex, hour } = selectedCell;

    setRoutineDays(prev => {
      const dayHours = prev[dayIndex] ? [...prev[dayIndex]] : [];
      const hIdx = dayHours.findIndex(h => h.hour === hour);
      if (hIdx !== -1) {
        dayHours[hIdx] = { hour, slots: newSlots };
      } else {
        dayHours.push({ hour, slots: newSlots });
      }
      return {
        ...prev,
        [dayIndex]: dayHours
      };
    });
  };

  const handleTaskSelected = (taskId: string) => {
    if (!selectedCell || taskPickerSlotIdx === null) return;
    const { dayIndex, hour } = selectedCell;
    const currentHourItem = routineDays[dayIndex]?.find(h => h.hour === hour);
    const slots = currentHourItem?.slots ? [...currentHourItem.slots] : [{ plannedTaskId: undefined }, { plannedTaskId: undefined }];

    if (taskPickerSlotIdx === 'all') {
      const updated = slots.map(() => ({ plannedTaskId: taskId }));
      updateSelectedCellSlots(updated);
    } else {
      slots[taskPickerSlotIdx] = { plannedTaskId: taskId };
      updateSelectedCellSlots(slots);
    }

    setTaskPickerSlotIdx(null);
  };

  const handleClearSelectedHour = () => {
    if (!selectedCell) return;
    const currentHourItem = routineDays[selectedCell.dayIndex]?.find(h => h.hour === selectedCell.hour);
    const slotCount = currentHourItem?.slots?.length || 2;
    const emptySlots = Array.from({ length: slotCount }).map(() => ({ plannedTaskId: undefined }));
    updateSelectedCellSlots(emptySlots);
  };

  const handleCopyHourToDays = (targetDayIndices: number[]) => {
    if (!selectedCell) return;
    const sourceHourItem = routineDays[selectedCell.dayIndex]?.find(h => h.hour === selectedCell.hour);
    if (!sourceHourItem) return;

    setRoutineDays(prev => {
      const nextDays = { ...prev };
      targetDayIndices.forEach(dIdx => {
        if (dIdx === selectedCell.dayIndex) return;
        const dayHours = nextDays[dIdx] ? [...nextDays[dIdx]] : [];
        const hIdx = dayHours.findIndex(h => h.hour === selectedCell.hour);
        const clonedSlots = sourceHourItem.slots.map(s => ({ plannedTaskId: s.plannedTaskId }));
        if (hIdx !== -1) {
          dayHours[hIdx] = { hour: selectedCell.hour, slots: clonedSlots };
        } else {
          dayHours.push({ hour: selectedCell.hour, slots: clonedSlots });
        }
        nextDays[dIdx] = dayHours;
      });
      return nextDays;
    });

    showToast('ساعت با موفقیت در روزهای انتخاب‌شده کپی شد.');
  };

  const handleClearAll = () => {
    if (!window.confirm('آیا از پاکسازی تمام برنامه‌های این روتین مطمئن هستید؟')) return;
    const emptyDays: Record<number, { hour: number; slots: { plannedTaskId?: string }[] }[]> = {};
    for (let d = 0; d < 7; d++) {
      const hoursData = [];
      for (let h = 0; h < 24; h++) {
        hoursData.push({
          hour: h,
          slots: [{ plannedTaskId: undefined }, { plannedTaskId: undefined }]
        });
      }
      emptyDays[d] = hoursData;
    }
    setRoutineDays(emptyDays);
    setRoutineSegments([]);
    showToast('کل هفته و سگمنت‌ها پاکسازی شدند.');
  };

  if (!isOpen) return null;

  const currentSelectedHourData = selectedCell 
    ? routineDays[selectedCell.dayIndex]?.find(h => h.hour === selectedCell.hour)
    : null;

  return (
    <div 
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 select-none font-sans"
      dir="rtl"
    >
      <div className={cn(
        "bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 transition-all duration-200 w-full",
        isFullScreen ? "fixed inset-0 h-screen rounded-none z-[130]" : "max-w-6xl h-[94vh]"
      )}>
        {/* ========================================================================= */}
        {/* 1. TOP HEADER */}
        {/* ========================================================================= */}
        <div className="bg-[#FDFDFD] border-b border-gray-200 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Right: Routine Name & Badge */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <input 
                  type="text"
                  value={routineName}
                  onChange={(e) => setRoutineName(e.target.value)}
                  placeholder="نام روتین هفتگی..."
                  className="font-bold text-sm sm:text-base text-gray-900 border-b border-dashed border-gray-300 hover:border-black focus:border-black focus:bg-amber-50/50 outline-none px-1.5 py-0.5 rounded transition-all max-w-[260px] sm:max-w-md"
                  title="کلیک کنید تا نام روتین را ویرایش کنید"
                />
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                  الگوی هفتگی
                </span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5 hidden sm:block">
                هفته فرضی با ساعات کامل و سوییچ‌های نمایش برای ادیت کلی تسک‌ها و سگمنت‌ها
              </p>
            </div>
          </div>

          {/* Left: Stats & Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Total planned tasks hours */}
            <div className="flex items-center gap-1.5 bg-gray-100/80 px-2.5 py-1.5 rounded-lg text-xs font-mono text-gray-700" title="مجموع ساعات تسک‌ها">
              <Clock className="w-3.5 h-3.5 text-gray-500" />
              <span>تسک‌ها: <strong>{toPersianDigits(totalPlannedHours)}</strong> س</span>
            </div>

            {/* Total segments hours */}
            <div className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200/60 px-2.5 py-1.5 rounded-lg text-xs font-mono text-indigo-800" title="مجموع ساعات سگمنت‌ها">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>سگمنت‌ها: <strong>{toPersianDigits(totalSegmentHours)}</strong> س ({toPersianDigits(routineSegments.length)})</span>
            </div>

            {/* Apply to planner */}
            <button
              type="button"
              onClick={handleApplyToPlanner}
              className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg transition-colors shadow-2xs"
              title="اعمال مستقیم این روتین (تسک‌ها و سگمنت‌ها) بر روی هفته جاری در برنامه‌ریز"
            >
              <Download className="w-3.5 h-3.5" />
              <span>اعمال بر هفته جاری</span>
            </button>

            {/* Save Button */}
            <button
              type="button"
              onClick={handleSaveRoutine}
              className="flex items-center gap-1.5 text-xs font-bold text-white bg-black hover:bg-gray-800 px-3.5 py-1.5 rounded-lg transition-colors shadow-sm"
              title="ذخیره این روتین در حافظه برنامه"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              <span>ذخیره روتین</span>
            </button>

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={() => setIsFullScreen(!isFullScreen)}
              className="p-1.5 text-gray-500 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
              title={isFullScreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
            >
              {isFullScreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
              title="بستن"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. MAIN TABS & SWITCHES TOOLBAR */}
        {/* ========================================================================= */}
        <div className="bg-[#F8F9FA] border-b border-gray-200 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
            {/* TAB SELECTOR: Tasks vs Segments */}
            <div className="flex bg-gray-200/80 p-0.5 rounded-lg border border-gray-300">
              <button
                type="button"
                onClick={() => setEditorTab('tasks')}
                className={cn(
                  "px-3 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-1.5",
                  editorTab === 'tasks' ? "bg-white text-gray-900 shadow-2xs" : "text-gray-600 hover:text-black"
                )}
              >
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>جدول تسک‌های هفتگی</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorTab('segments')}
                className={cn(
                  "px-3 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-1.5",
                  editorTab === 'segments' ? "bg-white text-indigo-700 shadow-2xs" : "text-gray-600 hover:text-black"
                )}
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>سگمنت‌ها (تم‌های کلان روز)</span>
                {routineSegments.length > 0 && (
                  <span className="text-[10px] bg-indigo-100 text-indigo-800 px-1.5 py-0.2 rounded-full font-mono font-bold">
                    {toPersianDigits(routineSegments.length)}
                  </span>
                )}
              </button>
            </div>

            {/* If in Tasks view: show the exact switches */}
            {editorTab === 'tasks' && (
              <>
                {/* Color Mode Switch */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-gray-500">مبنای رنگ:</span>
                  <div className="flex bg-white rounded-lg border border-gray-200 p-0.5">
                    <button 
                      type="button"
                      onClick={() => setPlannerColorMode('category')} 
                      className={cn(
                        "px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors",
                        plannerColorMode === 'category' ? "bg-black text-white shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      دسته
                    </button>
                    <button 
                      type="button"
                      onClick={() => setPlannerColorMode('domain')} 
                      className={cn(
                        "px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors",
                        plannerColorMode === 'domain' ? "bg-black text-white shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      حوزه کاری
                    </button>
                    <button 
                      type="button"
                      onClick={() => setPlannerColorMode('wrapper')} 
                      className={cn(
                        "px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors",
                        plannerColorMode === 'wrapper' ? "bg-black text-white shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      رپر
                    </button>
                  </div>
                </div>

                {/* Glance Detail Switch */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-gray-500">میزان جزئیات:</span>
                  <div className="flex bg-white rounded-lg border border-gray-200 p-0.5">
                    <button 
                      type="button"
                      onClick={() => setGlanceDetail('dominant')} 
                      className={cn(
                        "px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors",
                        glanceDetail === 'dominant' ? "bg-black text-white shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      کار غالب
                    </button>
                    <button 
                      type="button"
                      onClick={() => setGlanceDetail('proportional')} 
                      className={cn(
                        "px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors",
                        glanceDetail === 'proportional' ? "bg-black text-white shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      تناسبی (همه)
                    </button>
                  </div>
                </div>

                {/* Show Task Names */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-gray-500">نمایش نام کارها:</span>
                  <div className="flex bg-white rounded-lg border border-gray-200 p-0.5">
                    <button 
                      type="button"
                      onClick={() => setShowTaskNames(true)} 
                      className={cn(
                        "px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors",
                        showTaskNames ? "bg-black text-white shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      بلی
                    </button>
                    <button 
                      type="button"
                      onClick={() => setShowTaskNames(false)} 
                      className={cn(
                        "px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors",
                        !showTaskNames ? "bg-black text-white shadow-2xs" : "text-gray-500 hover:text-black"
                      )}
                    >
                      خیر
                    </button>
                  </div>
                </div>

                {/* Show Segment Markers on Tasks */}
                <button
                  type="button"
                  onClick={() => setShowSegmentMarkersOnTasks(!showSegmentMarkersOnTasks)}
                  className={cn(
                    "px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-colors flex items-center gap-1",
                    showSegmentMarkersOnTasks 
                      ? "bg-indigo-50 border-indigo-200 text-indigo-700" 
                      : "bg-white border-gray-200 text-gray-500 hover:text-black"
                  )}
                  title="نمایش نوار رنگی سگمنت فعال روی ساعات جدول تسک‌ها"
                >
                  <Eye className="w-3 h-3" />
                  <span>لایه‌ی سگمنت‌ها</span>
                </button>
              </>
            )}

            {/* If in Segments view: Segment Actions */}
            {editorTab === 'segments' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenAddSegment(0, 9)}
                  className="flex items-center gap-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 rounded-lg transition-colors shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ افزودن سگمنت زمانی</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-400 hidden lg:inline">
              {editorTab === 'tasks' ? 'برای ویرایش کارهای هر ساعت، روی خانه آن کلیک کنید.' : 'روی هر سگمنت برای ویرایش، یا روی ساعت خالی برای افزودن سگمنت کلیک کنید.'}
            </span>
            <button
              type="button"
              onClick={handleClearAll}
              className="text-[10px] font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50 px-2 py-1 rounded transition-colors"
              title="پاکسازی تمام ساعت‌ها و سگمنت‌های این روتین"
            >
              پاکسازی هفته
            </button>
          </div>
        </div>

        {/* Toast Feedback Notification */}
        {toastMessage && (
          <div className="bg-emerald-600 text-white text-xs font-bold py-2 px-4 text-center animate-fade-in flex items-center justify-center gap-2 shadow-sm">
            <CheckCircle2 className="w-4 h-4" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 3. MAIN CONTENT: TASKS GRID OR SEGMENTS VIEW */}
        {/* ========================================================================= */}
        {editorTab === 'tasks' ? (
          /* ========================================================================= */
          /* 3A. TASKS WEEKLY GRID (24 HOURS x 7 DAYS)                                 */
          /* ========================================================================= */
          <div className="flex-1 overflow-auto bg-gray-50/40 relative">
            <div className="min-w-[700px] flex flex-col relative pb-8">
              {/* Days Header (Sticky) */}
              <div className="flex bg-[#FDFDFD] border-b border-gray-200 sticky top-0 z-30 shadow-2xs">
                {/* Hour Column Header */}
                <div className="w-12 sm:w-16 shrink-0 border-l border-gray-200 flex items-center justify-center bg-gray-100/70 text-[9px] font-bold text-gray-500 py-2.5">
                  ساعت
                </div>

                {/* 7 Days Columns */}
                {DAY_NAMES.map((dayName, dIdx) => {
                  const dayHours = dayHoursMap[dIdx] || 0;
                  const daySegs = daySegmentMap[dIdx] || [];
                  return (
                    <div 
                      key={dIdx} 
                      className="flex-1 flex flex-col items-center justify-center py-2 px-1 border-l border-gray-200 last:border-l-0 text-center"
                    >
                      <span className="text-xs font-bold text-gray-900 leading-tight">
                        {dayName}
                      </span>
                      <div className="flex items-center gap-1.5 text-[9px] font-mono text-gray-400 font-medium mt-0.5">
                        <span>{dayHours > 0 ? `${toPersianDigits(dayHours)}س` : 'خالی'}</span>
                        {daySegs.length > 0 && (
                          <span className="bg-indigo-50 text-indigo-700 px-1 rounded text-[8px] font-sans">
                            {toPersianDigits(daySegs.length)} سگمنت
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 24 Hours Rows */}
              {Array.from({ length: 24 }).map((_, hour) => {
                const hourLabel = `${hour.toString().padStart(2, '0')}:00`;

                return (
                  <div 
                    key={hour} 
                    className="flex border-b border-gray-200 last:border-b-0 min-h-[30px] sm:min-h-[34px] hover:bg-gray-100/30 transition-colors"
                  >
                    {/* Sticky Hour Label on Right */}
                    <div className="w-12 sm:w-16 shrink-0 border-l border-gray-200 flex items-center justify-center bg-[#FAFAFA] text-[10px] font-mono text-gray-600 font-bold sticky right-0 z-10 shadow-xs">
                      {toPersianDigits(hourLabel)}
                    </div>

                    {/* 7 Days Cells for this Hour */}
                    {DAY_NAMES.map((_, dayIndex) => {
                      const hourData = routineDays[dayIndex]?.find(h => h.hour === hour);
                      const slots = hourData?.slots || [];
                      const assignedSlots = slots.filter(s => !!s.plannedTaskId);

                      // Check all segments covering this hour (sequential & parallel)
                      const cellSegs = (routineSegments || []).filter(s => 
                        s.dayOfWeek === dayIndex && isSegmentInHour(s, hour)
                      );
                      const layoutItems = getHourSegmentsLayout(cellSegs, hour);

                      // Calculate tasks and minute shares
                      const taskMins: Record<string, number> = {};
                      const orderedTasks: string[] = [];
                      const minsPerSlot = 60 / Math.max(1, slots.length);

                      slots.forEach(slot => {
                        if (slot.plannedTaskId) {
                          taskMins[slot.plannedTaskId] = (taskMins[slot.plannedTaskId] || 0) + minsPerSlot;
                          if (!orderedTasks.includes(slot.plannedTaskId)) {
                            orderedTasks.push(slot.plannedTaskId);
                          }
                        }
                      });

                      let renderContent = null;
                      let tooltipTitle = '';

                      if (glanceDetail === 'dominant') {
                        // Dominant Task
                        let domId = null;
                        let maxM = 0;
                        Object.entries(taskMins).forEach(([tid, m]) => {
                          if (m > maxM) {
                            maxM = m;
                            domId = tid;
                          }
                        });

                        if (domId) {
                          const vis = getTaskVisuals(domId);
                          tooltipTitle = vis.title;
                          renderContent = (
                            <div 
                              className="w-full h-full flex items-center justify-center px-1 overflow-hidden"
                              style={{ backgroundColor: vis.bgColor, color: vis.textColor }}
                            >
                              {showTaskNames && (
                                <span className="text-[10px] font-bold truncate leading-none">
                                  {vis.title}
                                </span>
                              )}
                            </div>
                          );
                        }
                      } else {
                        // Proportional (All tasks in the hour)
                        if (orderedTasks.length > 0) {
                          tooltipTitle = orderedTasks.map(tid => `${getTaskVisuals(tid).title} (${toPersianDigits(taskMins[tid])}د)`).join(' | ');
                          renderContent = (
                            <div className="w-full h-full flex overflow-hidden">
                              {orderedTasks.map(tid => {
                                const vis = getTaskVisuals(tid);
                                const pct = (taskMins[tid] / 60) * 100;
                                return (
                                  <div
                                    key={tid}
                                    style={{ width: `${pct}%`, backgroundColor: vis.bgColor, color: vis.textColor }}
                                    className="h-full flex items-center justify-center px-0.5 overflow-hidden border-l border-black/10 last:border-l-0"
                                  >
                                    {showTaskNames && pct >= 25 && (
                                      <span className="text-[8px] sm:text-[9px] font-bold truncate leading-none">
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

                      return (
                        <div 
                          key={dayIndex}
                          onClick={() => setSelectedCell({ dayIndex, hour })}
                          className={cn(
                            "flex-1 border-l border-gray-200 last:border-l-0 relative cursor-pointer hover:ring-2 hover:ring-black hover:z-20 transition-all overflow-hidden",
                            assignedSlots.length === 0 ? "bg-white" : ""
                          )}
                          title={tooltipTitle || (layoutItems.length > 0 ? `سگمنت: ${layoutItems.map(item => resolveSegmentVisuals(item.segment, categories, workDomains, domainWrappers).title).join('، ')} - کلیک برای برنامه‌ریزی` : 'برای برنامه‌ریزی این ساعت کلیک کنید')}
                        >
                          {/* Proportional Segment Indicators (All sequential and parallel segments) */}
                          {showSegmentMarkersOnTasks && layoutItems.map((item, segIdx) => {
                            const segVis = resolveSegmentVisuals(item.segment, categories, workDomains, domainWrappers);
                            return (
                              <div 
                                key={item.segment.id || segIdx}
                                className="absolute transition-all pointer-events-none z-10 overflow-hidden flex flex-col justify-center px-0.5 border-r-2" 
                                style={{ 
                                  top: `${item.overlap.topPct}%`,
                                  height: `${item.overlap.heightPct}%`,
                                  left: `${item.leftPct}%`,
                                  width: `${item.widthPct}%`,
                                  backgroundColor: `${segVis.color}25`,
                                  borderRightColor: segVis.color,
                                  borderTop: item.overlap.isStartOfSegment ? `1px dashed ${segVis.color}70` : undefined,
                                  borderBottom: item.overlap.isEndOfSegment ? `1px dashed ${segVis.color}70` : undefined,
                                }}
                                title={`سگمنت: ${segVis.title} (${formatSegmentRange(item.segment)})`}
                              >
                                {item.overlap.isStartOfSegment && (
                                  <span 
                                    className="text-[6.5px] font-bold truncate leading-tight shadow-2xs px-0.5 rounded-xs" 
                                    style={{ backgroundColor: segVis.color, color: segVis.textColor }}
                                  >
                                    {segVis.title} ({toPersianDigits(item.overlap.overlapMinutes)}د)
                                  </span>
                                )}
                              </div>
                            );
                          })}

                          {renderContent ? (
                            <div className="w-full h-full min-h-[30px] sm:min-h-[34px] flex items-center justify-center relative z-0">
                              {renderContent}
                            </div>
                          ) : (
                            <div className="w-full h-full min-h-[30px] sm:min-h-[34px] flex items-center justify-center group relative z-0">
                              {layoutItems.length === 0 && (
                                <span className="text-gray-200 group-hover:text-gray-400 text-xs font-bold transition-colors">
                                  +
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* 3B. SEGMENTS VIEW (FULL 7-DAY MACRO TEMPLATES & OVERLAPPING BLOCKS)        */
          /* ========================================================================= */
          <div className="flex-1 overflow-auto bg-gray-100/50 relative p-3 sm:p-5 space-y-4">
            {/* Quick Segment Info Banner */}
            <div className="bg-white rounded-xl border border-indigo-200/80 p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">
                    نمای سگمنت‌های روتین هفتگی (تم‌های کلان ۲۴ ساعت)
                  </h4>
                  <p className="text-[11px] text-gray-500">
                    بخش‌های کلان روز (مانند کارهای خانه، تمرکز عمیق، ورزش) را مشخص کنید. امکان هم‌پوشانی چند سگمنت و انتخاب از حوزه کاری، رپر یا دسته‌بندی وجود دارد.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenAddSegment(0, 9)}
                  className="flex items-center gap-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 rounded-xl transition-colors shadow-2xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ سگمنت جدید</span>
                </button>
              </div>
            </div>

            {/* 7-Day Segment Columns Grid */}
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {DAY_NAMES.map((dayName, dayIdx) => {
                const daySegs = daySegmentMap[dayIdx] || [];
                const layoutItems = computeSegmentLanes(daySegs);
                const totalDayMins = daySegs.reduce((acc, s) => acc + getSegmentDurationMinutes(s), 0);

                return (
                  <div 
                    key={dayIdx}
                    className="bg-white rounded-xl border border-gray-200/90 shadow-2xs flex flex-col overflow-hidden"
                  >
                    {/* Day Column Header */}
                    <div className="p-2.5 bg-gray-50/80 border-b border-gray-100 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-xs text-gray-900 block leading-tight">{dayName}</span>
                        <span className="text-[10px] font-mono text-gray-400">
                          {totalDayMins > 0 ? `${toPersianDigits(Math.round((totalDayMins / 60) * 10) / 10)} ساعت` : 'بدون سگمنت'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenAddSegment(dayIdx, 9)}
                        className="p-1 hover:bg-indigo-50 text-indigo-600 rounded-md transition-colors"
                        title={`افزودن سگمنت به ${dayName}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Column Body: Segment Cards */}
                    <div className="p-2 flex-1 space-y-2 min-h-[140px] max-h-[460px] overflow-y-auto">
                      {daySegs.length === 0 ? (
                        <div 
                          onClick={() => handleOpenAddSegment(dayIdx, 9)}
                          className="h-full min-h-[120px] flex flex-col items-center justify-center border border-dashed border-gray-200 rounded-lg p-3 text-center cursor-pointer hover:bg-indigo-50/30 transition-colors group"
                        >
                          <Plus className="w-4 h-4 text-gray-300 group-hover:text-indigo-600 mb-1" />
                          <span className="text-[10px] font-bold text-gray-400 group-hover:text-indigo-700">
                            + افزودن سگمنت
                          </span>
                        </div>
                      ) : (
                        daySegs.map(seg => {
                          const vis = resolveSegmentVisuals(seg, categories, workDomains, domainWrappers);
                          const durationMins = getSegmentDurationMinutes(seg);

                          return (
                            <div
                              key={seg.id}
                              onClick={() => handleOpenEditSegment(seg)}
                              className="p-2.5 rounded-xl border transition-all cursor-pointer shadow-2xs hover:shadow-xs group relative overflow-hidden"
                              style={{ 
                                borderColor: `${vis.color}60`,
                                backgroundColor: `${vis.color}10` 
                              }}
                            >
                              <div className="absolute top-0 right-0 bottom-0 w-1.5" style={{ backgroundColor: vis.color }} />

                              <div className="mr-1.5">
                                <div className="flex items-center justify-between gap-1 mb-1">
                                  <span 
                                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                                    style={{ backgroundColor: `${vis.color}25`, color: vis.color }}
                                  >
                                    {vis.badgeLabel}
                                  </span>
                                  <span className="text-[10px] font-mono font-bold text-gray-700">
                                    {formatSegmentRange(seg)}
                                  </span>
                                </div>

                                <h5 className="font-bold text-xs text-gray-900 group-hover:text-black truncate leading-tight">
                                  {vis.title}
                                </h5>

                                {seg.notes && (
                                  <p className="text-[10px] text-gray-500 mt-1 line-clamp-2">
                                    {seg.notes}
                                  </p>
                                )}

                                <div className="flex items-center justify-between mt-2 pt-1 border-t border-black/5 text-[9px] text-gray-400">
                                  <span className="font-mono">{toPersianDigits(Math.round((durationMins / 60) * 10) / 10)} س</span>
                                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDuplicateSegmentToWorkDays(seg);
                                      }}
                                      className="p-1 hover:bg-black/10 rounded"
                                      title="کپی به تمام روزهای کاری"
                                    >
                                      <Copy className="w-3 h-3 text-indigo-700" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteSegmentFromModal(seg.id);
                                      }}
                                      className="p-1 hover:bg-red-100 rounded text-red-500"
                                      title="حذف سگمنت"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Complete Segment List Table / Overview */}
            {routineSegments.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200/90 shadow-2xs p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-gray-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span>فهرست کل سگمنت‌های ثبت‌شده در این روتین ({toPersianDigits(routineSegments.length)})</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('آیا از حذف تمام سگمنت‌های این روتین اطمینان دارید؟')) {
                        setRoutineSegments([]);
                        showToast('تمامی سگمنت‌ها پاک شدند.');
                      }
                    }}
                    className="text-[10px] font-bold text-rose-600 hover:text-rose-800"
                  >
                    پاکسازی همه سگمنت‌ها
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {routineSegments.map(seg => {
                    const vis = resolveSegmentVisuals(seg, categories, workDomains, domainWrappers);
                    const dayName = DAY_NAMES[seg.dayOfWeek ?? 0] || 'شنبه';

                    return (
                      <div 
                        key={seg.id}
                        onClick={() => handleOpenEditSegment(seg)}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-gray-200/90 hover:border-black bg-gray-50/50 hover:bg-white transition-all cursor-pointer shadow-2xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: vis.color }} />
                          <div className="min-w-0">
                            <span className="font-bold text-xs text-gray-900 block truncate">{vis.title}</span>
                            <div className="flex items-center gap-1.5 text-[10px] text-gray-500 font-mono mt-0.5">
                              <span className="font-sans font-bold text-gray-700">{dayName}</span>
                              <span>•</span>
                              <span>{formatSegmentRange(seg)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditSegment(seg);
                            }}
                            className="p-1 hover:bg-gray-200/60 rounded text-gray-600"
                            title="ویرایش سگمنت"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSegmentFromModal(seg.id);
                            }}
                            className="p-1 hover:bg-red-50 rounded text-red-500"
                            title="حذف سگمنت"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* 4. MODALS & SUB-DIALOGS                                                   */}
        {/* ========================================================================= */}

        {/* Selected Hour Edit Dialog (Tasks) */}
        {selectedCell && currentSelectedHourData && (
          <div 
            className="fixed inset-0 z-[140] bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4 animate-fade-in"
            onClick={() => setSelectedCell(null)}
          >
            <div 
              className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md p-5 space-y-4"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center font-mono font-bold text-xs">
                    {toPersianDigits(selectedCell.hour.toString().padStart(2, '0'))}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-gray-900">
                      برنامه‌ریزی ساعت {toPersianDigits(selectedCell.hour)}:00
                    </h4>
                    <span className="text-xs text-gray-500">
                      روز {DAY_NAMES[selectedCell.dayIndex]}
                    </span>
                  </div>
                </div>

                <button 
                  type="button"
                  onClick={() => setSelectedCell(null)}
                  className="p-1.5 text-gray-400 hover:text-black rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Slots List for this Hour */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-600">اسلات‌های این ساعت (بازه ۳۰ یا ۱۵ دقیقه):</span>
                  {currentSelectedHourData.slots.length < 4 && (
                    <button
                      type="button"
                      onClick={() => {
                        const newSlots = [...currentSelectedHourData.slots, { plannedTaskId: undefined }];
                        updateSelectedCellSlots(newSlots);
                      }}
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>افزودن اسلات</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {currentSelectedHourData.slots.map((slot, sIdx) => {
                    const taskVis = getTaskVisuals(slot.plannedTaskId);
                    const slotMinutes = 60 / currentSelectedHourData.slots.length;

                    return (
                      <div 
                        key={sIdx}
                        className="flex items-center justify-between p-2.5 rounded-xl border border-gray-200/80 bg-gray-50/50 hover:bg-gray-100/50 transition-colors gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10px] font-mono font-bold text-gray-400 w-12 shrink-0">
                            {toPersianDigits(slotMinutes)} دقیقه
                          </span>

                          <div 
                            className="w-3 h-3 rounded-full shrink-0" 
                            style={{ backgroundColor: taskVis.bgColor }}
                          />

                          <span className="font-bold text-xs text-gray-800 truncate">
                            {taskVis.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setTaskPickerSlotIdx(sIdx)}
                            className="text-[11px] font-bold text-black bg-white border border-gray-200 hover:border-black px-2.5 py-1 rounded-lg transition-colors shadow-2xs"
                          >
                            تغییر تسک
                          </button>

                          {slot.plannedTaskId && (
                            <button
                              type="button"
                              onClick={() => {
                                const newSlots = [...currentSelectedHourData.slots];
                                newSlots[sIdx] = { plannedTaskId: undefined };
                                updateSelectedCellSlots(newSlots);
                              }}
                              className="text-gray-400 hover:text-red-500 p-1 rounded"
                              title="حذف تسک از این اسلات"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {currentSelectedHourData.slots.length > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                const newSlots = currentSelectedHourData.slots.filter((_, i) => i !== sIdx);
                                updateSelectedCellSlots(newSlots);
                              }}
                              className="text-gray-400 hover:text-red-600 p-1 rounded"
                              title="حذف این اسلات"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Actions for this Hour */}
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  عملیات سریع برای این ساعت:
                </span>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setTaskPickerSlotIdx('all')}
                    className="flex items-center justify-center gap-1.5 p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>انتخاب تسک برای کل ساعت</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearSelectedHour}
                    className="flex items-center justify-center gap-1.5 p-2 rounded-lg bg-gray-100 hover:bg-rose-50 hover:text-rose-700 text-gray-700 font-bold transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>پاکسازی این ساعت</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyHourToDays([0, 1, 2, 3, 4, 5, 6])}
                    className="flex items-center justify-center gap-1.5 p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold transition-colors"
                    title="کپی برنامه این ساعت به تمامی ۷ روز هفته"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی به تمام روزهای هفته</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyHourToDays(WORK_DAY_INDICES)}
                    className="flex items-center justify-center gap-1.5 p-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold transition-colors"
                    title="کپی به روزهای شنبه تا چهارشنبه"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی به روزهای کاری</span>
                  </button>
                </div>
              </div>

              {/* Close Hour Dialog */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedCell(null)}
                  className="w-full py-2 bg-black text-white text-xs font-bold rounded-lg hover:bg-gray-800 transition-colors"
                >
                  تایید و بازگشت به جدول
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Task Picker Modal */}
        <TaskSelectModal
          isOpen={taskPickerSlotIdx !== null}
          onClose={() => setTaskPickerSlotIdx(null)}
          onSelect={handleTaskSelected}
          title="انتخاب تسک برای روتین"
        />

        {/* Segment Modal */}
        <SegmentModal
          isOpen={isSegmentModalOpen}
          onClose={() => {
            setIsSegmentModalOpen(false);
            setEditingSegment(null);
          }}
          segment={editingSegment}
          defaultDayOfWeek={segmentModalDefaultDay}
          defaultStartHour={segmentModalDefaultHour}
          isRoutineMode={true}
          onSave={handleSaveSegmentFromModal}
          onDelete={handleDeleteSegmentFromModal}
        />
      </div>
    </div>
  );
}
