import { getAdjustedDayMins } from '../lib/effectiveTime';
import React, { useState, useMemo } from 'react';
import { useAppStore, Category, CategoryType, categoryTypeLabels, categorySortOrder, WorkDomain, DomainWrapper, DEFAULT_WORK_DOMAINS, DEFAULT_DOMAIN_WRAPPERS } from '../store';
import { BarChart3, Clock, CheckCircle2, RotateCcw, Calendar as CalIcon, ChevronLeft, ChevronRight, ChevronDown, CheckSquare, Layers, Clock4, Maximize2, Minimize2, SplitSquareHorizontal, PieChart as PieChartIcon, ListFilter, Check, CalendarDays, ArrowRightLeft, TrendingUp, Target, Award, Sparkles, Share2 } from 'lucide-react';
import { DatePickerModal } from '../components/Modals';
import { cn, formatJalaali, toPersianDigits } from '../lib/utils';
import { format, subDays, addDays } from 'date-fns';
import { generate52WeeksFromAnchor, getDefaultYearStartSaturday, addDaysToDateStr, toJalaliFromGregorianStr, JALALI_MONTH_NAMES } from '../lib/annualWeeks';
import { MultiWeekSelectModal } from '../components/MultiWeekSelectModal';
import { ShareWeeklyReportModal } from '../components/ShareWeeklyReportModal';
import { getColorTheme, resolveColorHex, resolveTaskColor } from '../lib/colors';
import { resolveSegmentVisuals, formatSegmentRange, getSegmentDurationMinutes, isSegmentInHour } from '../lib/segments';
import { getSlotDisplayPlannedMinutes } from './PlannerPage';

export function ReportsPage() {
  const { 
    tasks, 
    categories: rawCategories = [], 
    dayPlans, 
    reportsDate, 
    setReportsDate, 
    reportsMode, 
    setReportsMode, 
    reportsViewMode, 
    setReportsViewMode,
    selectedYear,
    annualStartDate,
    workDomains: storeDomains,
    domainWrappers: storeWrappers,
    segments: storeSegments = []
  } = useAppStore();

  const segments = storeSegments || [];

  const workDomains = storeDomains && storeDomains.length > 0 ? storeDomains : DEFAULT_WORK_DOMAINS;
  const domainWrappers = storeWrappers && storeWrappers.length > 0 ? storeWrappers : DEFAULT_DOMAIN_WRAPPERS;

  const currentYear = selectedYear || 1405;

  // Derive active 52 weeks based on selected year & annualStartDate
  const activeAnchorStartDate = useMemo(() => {
    return annualStartDate || getDefaultYearStartSaturday(currentYear);
  }, [annualStartDate, currentYear]);

  const yearWeeks52 = useMemo(() => {
    return generate52WeeksFromAnchor(activeAnchorStartDate);
  }, [activeAnchorStartDate]);

  const nowTehran = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
  const todayStr = format(nowTehran, 'yyyy-MM-dd');
  const [selectedDate, setSelectedDate] = useState<string>(reportsDate || todayStr);
  const reportMode = reportsMode;
  const viewMode = reportsViewMode;
  const setReportMode = setReportsMode;
  const setViewMode = setReportsViewMode;

  // Selected weeks for multi-week aggregate reporting (default to current week or week 1)
  const [selectedWeekNumbers, setSelectedWeekNumbers] = useState<number[]>(() => {
    // Find which week contains todayStr
    const match = yearWeeks52.find(w => todayStr >= w.startDate && todayStr <= w.endDate);
    return [match ? match.weekNumber : 1];
  });

  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isMultiWeekModalOpen, setIsMultiWeekModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [roundTo15, setRoundTo15] = useState(false);
  const [isSplitAverageMode, setIsSplitAverageMode] = useState(false);
  const [dataSource, setDataSource] = useState<'executed' | 'planned'>('executed');
  const isEffectiveTimeMode = useAppStore(state => state.isEffectiveTimeMode);
  const setIsEffectiveTimeMode = useAppStore(state => state.setIsEffectiveTimeMode);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  
  const toggleAllNodes = () => {
    const hasAnyExpanded = Object.values(expandedNodes).some(v => v);
    if (hasAnyExpanded) {
      setExpandedNodes({});
    } else {
      const allWithChildren: Record<string, boolean> = {};
      
      // Tasks
      tasks.forEach(t => {
        if (tasks.some(child => child.parentId === t.id)) {
          allWithChildren[t.id] = true;
        }
      });
      
      // Categories
      categories.forEach(c => {
        allWithChildren[`cat-${c.id}`] = true;
      });
      
      // Wrappers
      domainWrappers.forEach(w => {
        allWithChildren[`wrap-${w.id}`] = true;
      });

      // Domains
      workDomains.forEach(d => {
        allWithChildren[`dom-${d.id}`] = true;
      });

      allWithChildren['dom-other'] = true;
      allWithChildren['group-uncat'] = true;
      
      setExpandedNodes(allWithChildren);
    }
  };
  const isAnyExpanded = Object.values(expandedNodes).some(v => v);

  const handleDateSelect = (d: string) => {
    setSelectedDate(d);
    setReportsDate(d);
  };

  const handlePrev = () => {
    if (reportMode === 'daily') {
      const newDate = subDays(new Date(selectedDate), 1);
      handleDateSelect(format(newDate, 'yyyy-MM-dd'));
    } else {
      // Step all selected weeks backward by 1 week, clamped to 1
      if (selectedWeekNumbers.length > 0) {
        const minW = Math.min(...selectedWeekNumbers);
        if (minW > 1) {
          setSelectedWeekNumbers(selectedWeekNumbers.map(w => Math.max(1, w - 1)));
        }
      }
    }
  };

  const handleNext = () => {
    if (reportMode === 'daily') {
      const newDate = addDays(new Date(selectedDate), 1);
      handleDateSelect(format(newDate, 'yyyy-MM-dd'));
    } else {
      // Step all selected weeks forward by 1 week, clamped to 52
      if (selectedWeekNumbers.length > 0) {
        const maxW = Math.max(...selectedWeekNumbers);
        if (maxW < 52) {
          setSelectedWeekNumbers(selectedWeekNumbers.map(w => Math.min(52, w + 1)));
        }
      }
    }
  };

  const handleToday = () => {
    handleDateSelect(todayStr);
    if (reportMode === 'weekly') {
      const match = yearWeeks52.find(w => todayStr >= w.startDate && todayStr <= w.endDate);
      setSelectedWeekNumbers([match ? match.weekNumber : 1]);
    }
  };

  const categories = [...rawCategories].sort((a, b) => (categorySortOrder[a.type] || 99) - (categorySortOrder[b.type] || 99));

  const formatTimeBlock = (minutes: number) => {
    const roundedMins = roundTo15 ? Math.round(minutes / 15) * 15 : Math.round(minutes);
    const h = Math.floor(roundedMins / 60);
    const m = roundedMins % 60;
    if (h === 0 && m === 0) return toPersianDigits('۰');
    if (h > 0 && m > 0) return toPersianDigits(`${h}س ${m}د`);
    if (h > 0) return toPersianDigits(`${h}س`);
    return toPersianDigits(`${m}د`);
  };

  // Selected week objects
  const activeSelectedWeeks = useMemo(() => {
    const set = new Set(selectedWeekNumbers);
    return yearWeeks52.filter(w => set.has(w.weekNumber));
  }, [yearWeeks52, selectedWeekNumbers]);

  // Generate target dates: in weekly mode, collect all 7 days of each selected week
  const targetDates = useMemo(() => {
    if (reportMode === 'daily') return [selectedDate];

    if (activeSelectedWeeks.length === 0) {
      // fallback to week 1
      const w1 = yearWeeks52[0];
      if (!w1) return [selectedDate];
      const dates: string[] = [];
      for (let i = 0; i < 7; i++) {
        dates.push(addDaysToDateStr(w1.startDate, i));
      }
      return dates;
    }

    const datesSet = new Set<string>();
    activeSelectedWeeks.forEach(w => {
      for (let i = 0; i < 7; i++) {
        datesSet.add(addDaysToDateStr(w.startDate, i));
      }
    });

    return Array.from(datesSet).sort();
  }, [selectedDate, reportMode, activeSelectedWeeks, yearWeeks52]);

  const { elapsedDays, wdCount, weCount } = useMemo(() => {
    if (reportMode !== 'weekly') return { elapsedDays: 1, wdCount: 1, weCount: 1 };
    let passed = 0;
    let wd = 0;
    let we = 0;
    targetDates.forEach((d, i) => {
      if (d < todayStr) {
        passed++;
        if (i % 7 < 5) wd++;
        else we++;
      }
    });
    return { 
      elapsedDays: Math.max(1, passed), 
      wdCount: Math.max(1, wd), 
      weCount: Math.max(1, we)
    };
  }, [targetDates, reportMode, todayStr]);

  // Global time analysis (both executed and planned)
  let globalExecutedTotalMins = 0;
  let globalPlannedTotalMins = 0;
  let elapsedGlobalTotalMins = 0;
  let elapsedWdGlobalMins = 0;
  let elapsedWeGlobalMins = 0;

  const globalExecutedTaskMins: Record<string, number> = {};
  const globalPlannedTaskMins: Record<string, number> = {};
  const elapsedTaskMins: Record<string, number> = {};
  const elapsedWdTaskMins: Record<string, number> = {};
  const elapsedWeTaskMins: Record<string, number> = {};
  
  // Segmented time analysis
  const segmentExecutedTaskMins: Record<string, Record<string, number>> = {
    'sec-0': {}, 'sec-1': {}, 'sec-2': {}, 'sec-3': {}
  };
  const segmentPlannedTaskMins: Record<string, Record<string, number>> = {
    'sec-0': {}, 'sec-1': {}, 'sec-2': {}, 'sec-3': {}
  };
  const segmentExecutedTotalMins: Record<string, number> = {
    'sec-0': 0, 'sec-1': 0, 'sec-2': 0, 'sec-3': 0
  };
  const segmentPlannedTotalMins: Record<string, number> = {
    'sec-0': 0, 'sec-1': 0, 'sec-2': 0, 'sec-3': 0
  };

  let totalPlannedSlotsCount = 0;
  let manualPlannedSlotsCount = 0;

  targetDates.forEach((dateStr, i) => {
    const plan = dayPlans[dateStr];
    if (plan) {
      const { slotAdjustments, slotPlannedAdjustments } = getAdjustedDayMins(plan, tasks, categories);
      plan.sections.forEach(sec => {
        sec.slots.forEach(slot => {
          // 1. Executed calculation
          const isDone = slot.isCompleted || !!slot.executedTaskId;
          let executedMins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
          
          if (isDone && executedMins > 0) {
            if (isEffectiveTimeMode && slot.executedTaskId) {
              executedMins = slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : executedMins;
            }

            globalExecutedTotalMins += executedMins;
            if (dateStr < todayStr) {
              elapsedGlobalTotalMins += executedMins;
              if (i % 7 < 5) elapsedWdGlobalMins += executedMins;
              else elapsedWeGlobalMins += executedMins;
            }
            if (segmentExecutedTotalMins[sec.id] !== undefined) {
              segmentExecutedTotalMins[sec.id] += executedMins;
            }
            if (slot.executedTaskId) {
              if (segmentExecutedTaskMins[sec.id] !== undefined) {
                segmentExecutedTaskMins[sec.id][slot.executedTaskId] = (segmentExecutedTaskMins[sec.id][slot.executedTaskId] || 0) + executedMins;
              }
              globalExecutedTaskMins[slot.executedTaskId] = (globalExecutedTaskMins[slot.executedTaskId] || 0) + executedMins;
              if (dateStr < todayStr) {
                elapsedTaskMins[slot.executedTaskId] = (elapsedTaskMins[slot.executedTaskId] || 0) + executedMins;
                if (i % 7 < 5) elapsedWdTaskMins[slot.executedTaskId] = (elapsedWdTaskMins[slot.executedTaskId] || 0) + executedMins;
                else elapsedWeTaskMins[slot.executedTaskId] = (elapsedWeTaskMins[slot.executedTaskId] || 0) + executedMins;
              }
            }
          }

          // 2. Planned calculation
          if (slot.plannedTaskId) {
            totalPlannedSlotsCount++;
            if (slot.plannedMinutes) manualPlannedSlotsCount++;
            const hourSlots = sec.slots.filter(s => s.hour === slot.hour);
            let plannedMins = slot.plannedMinutes || getSlotDisplayPlannedMinutes(hourSlots, slot);
            if (isEffectiveTimeMode && slotPlannedAdjustments && slotPlannedAdjustments[slot.id] !== undefined) {
              plannedMins = slotPlannedAdjustments[slot.id];
            }
            if (plannedMins > 0) {
              globalPlannedTotalMins += plannedMins;
              if (segmentPlannedTotalMins[sec.id] !== undefined) {
                segmentPlannedTotalMins[sec.id] += plannedMins;
              }
              if (segmentPlannedTaskMins[sec.id] !== undefined) {
                segmentPlannedTaskMins[sec.id][slot.plannedTaskId] = (segmentPlannedTaskMins[sec.id][slot.plannedTaskId] || 0) + plannedMins;
              }
              globalPlannedTaskMins[slot.plannedTaskId] = (globalPlannedTaskMins[slot.plannedTaskId] || 0) + plannedMins;
            }
          }
        });
      });
    }
  });

  const globalTotalMins = dataSource === 'planned' ? globalPlannedTotalMins : globalExecutedTotalMins;
  const globalTaskMins = dataSource === 'planned' ? globalPlannedTaskMins : globalExecutedTaskMins;
  const segmentTaskMins = dataSource === 'planned' ? segmentPlannedTaskMins : segmentExecutedTaskMins;
  const segmentTotalMins = dataSource === 'planned' ? segmentPlannedTotalMins : segmentExecutedTotalMins;

  // Segment-based analytics for targetDates
  const segmentsReportData = useMemo(() => {
    const dayOfWeekMap: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    targetDates.forEach(dStr => {
      const [gy, gm, gd] = dStr.split('-').map(Number);
      const dObj = new Date(gy, gm - 1, gd, 12, 0, 0);
      const dow = (dObj.getDay() + 1) % 7;
      if (!dayOfWeekMap[dow]) dayOfWeekMap[dow] = [];
      dayOfWeekMap[dow].push(dStr);
    });

    const doesTaskMatchTarget = (taskId: string, seg: any): boolean => {
      if (seg.targetType === 'custom') return true;
      const t = tasks.find(x => x.id === taskId);
      if (!t) return false;
      if (seg.targetType === 'category') {
        return t.categoryId === seg.targetId;
      }
      if (seg.targetType === 'domain') {
        const cat = categories.find(c => c.id === t.categoryId);
        return cat?.type === seg.targetId;
      }
      if (seg.targetType === 'wrapper') {
        const cat = categories.find(c => c.id === t.categoryId);
        if (!cat) return false;
        const wrap = domainWrappers.find(w => w.id === seg.targetId);
        return wrap ? (wrap.domainIds || []).includes(cat.type) : false;
      }
      return false;
    };

    const items: Array<{
      segment: any;
      visuals: any;
      durationMinutes: number;
      totalBudgetMinutes: number;
      plannedMinutes: number;
      executedMinutes: number;
      matchingPlannedMinutes: number;
      matchingExecutedMinutes: number;
      activeDates: string[];
      tasksExecuted: Array<{ taskId: string; title: string; minutes: number; color?: string; matchesTarget: boolean }>;
      tasksPlanned: Array<{ taskId: string; title: string; minutes: number; color?: string; matchesTarget: boolean }>;
    }> = [];

    (segments || []).forEach(seg => {
      let matchingDates: string[] = [];
      if (seg.date) {
        if (targetDates.includes(seg.date)) {
          matchingDates = [seg.date];
        }
      } else if (seg.dayOfWeek !== undefined) {
        matchingDates = dayOfWeekMap[seg.dayOfWeek] || [];
      }

      if (matchingDates.length === 0) return;

      const singleDuration = getSegmentDurationMinutes(seg);
      const totalBudgetMinutes = singleDuration * matchingDates.length;
      const visuals = resolveSegmentVisuals(seg, categories, workDomains, domainWrappers);

      let plannedMinutes = 0;
      let executedMinutes = 0;
      let matchingPlannedMinutes = 0;
      let matchingExecutedMinutes = 0;

      const executedTaskMap: Record<string, number> = {};
      const plannedTaskMap: Record<string, number> = {};

      matchingDates.forEach(dStr => {
        const plan = dayPlans[dStr];
        if (!plan) return;
        const { slotAdjustments } = getAdjustedDayMins(plan, tasks, categories);

        plan.sections.forEach(sec => {
          const hourSlots = sec.slots;
          sec.slots.forEach(slot => {
            const h = slot.hour ?? 0;
            if (isSegmentInHour(seg, h)) {
              if (slot.plannedTaskId) {
                const hourGroup = hourSlots.filter(s => s.hour === h);
                const pm = slot.plannedMinutes || getSlotDisplayPlannedMinutes(hourGroup, slot);
                plannedMinutes += pm;
                plannedTaskMap[slot.plannedTaskId] = (plannedTaskMap[slot.plannedTaskId] || 0) + pm;
                if (doesTaskMatchTarget(slot.plannedTaskId, seg)) {
                  matchingPlannedMinutes += pm;
                }
              }

              if (slot.executedTaskId) {
                const em = isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined 
                  ? slotAdjustments[slot.id] 
                  : (slot.timeSpentMinutes || 15);
                executedMinutes += em;
                executedTaskMap[slot.executedTaskId] = (executedTaskMap[slot.executedTaskId] || 0) + em;
                if (doesTaskMatchTarget(slot.executedTaskId, seg)) {
                  matchingExecutedMinutes += em;
                }
              }
            }
          });
        });
      });

      const tasksExecuted = Object.entries(executedTaskMap)
        .map(([tid, mins]) => {
          const t = tasks.find(x => x.id === tid);
          return {
            taskId: tid,
            title: t?.title || 'تسک نامشخص',
            minutes: mins,
            color: t ? resolveTaskColor(tid, tasks, categories, workDomains, domainWrappers, 'category') : '#888',
            matchesTarget: doesTaskMatchTarget(tid, seg)
          };
        })
        .sort((a, b) => b.minutes - a.minutes);

      const tasksPlanned = Object.entries(plannedTaskMap)
        .map(([tid, mins]) => {
          const t = tasks.find(x => x.id === tid);
          return {
            taskId: tid,
            title: t?.title || 'تسک نامشخص',
            minutes: mins,
            color: t ? resolveTaskColor(tid, tasks, categories, workDomains, domainWrappers, 'category') : '#888',
            matchesTarget: doesTaskMatchTarget(tid, seg)
          };
        })
        .sort((a, b) => b.minutes - a.minutes);

      items.push({
        segment: seg,
        visuals,
        durationMinutes: singleDuration,
        totalBudgetMinutes,
        plannedMinutes,
        executedMinutes,
        matchingPlannedMinutes,
        matchingExecutedMinutes,
        activeDates: matchingDates,
        tasksExecuted,
        tasksPlanned
      });
    });

    items.sort((a, b) => a.segment.startHour - b.segment.startHour);

    const totalSegmentBudgetMinutes = items.reduce((sum, item) => sum + item.totalBudgetMinutes, 0);
    const totalSegmentPlannedMinutes = items.reduce((sum, item) => sum + item.plannedMinutes, 0);
    const totalSegmentExecutedMinutes = items.reduce((sum, item) => sum + item.executedMinutes, 0);

    return {
      items,
      totalSegmentBudgetMinutes,
      totalSegmentPlannedMinutes,
      totalSegmentExecutedMinutes
    };
  }, [segments, targetDates, tasks, categories, workDomains, domainWrappers, dayPlans, isEffectiveTimeMode]);

  // Tree mappings
  const childrenMap: Record<string, any[]> = {};
  const rootTasks: any[] = [];
  tasks.forEach(t => {
    if (!childrenMap[t.id]) childrenMap[t.id] = [];
    if (t.parentId) {
      if (!childrenMap[t.parentId]) childrenMap[t.parentId] = [];
      childrenMap[t.parentId].push(t);
    } else {
      rootTasks.push(t);
    }
  });

  const getRecursiveMins = (taskId: string, currentTaskMins: Record<string, number>, visited = new Set<string>()): number => {
    if (visited.size > 50) return 0;
    if (visited.has(taskId)) return 0;
    visited.add(taskId);
    let sum = currentTaskMins[taskId] || 0;
    (childrenMap[taskId] || []).forEach(child => {
      sum += getRecursiveMins(child.id, currentTaskMins, new Set(visited));
    });
    return sum;
  };

  const renderTaskRow = (taskId: string, currentTaskMins: Record<string, number>, depth: number, visited = new Set<string>(), colorTheme?: any) => {
    if (visited.size > 50) return null;
    if (visited.has(taskId)) return null;
    visited.add(taskId);
    const t = tasks.find(x => x.id === taskId);
    if (!t) return null;
    const selfMins = currentTaskMins[taskId] || 0;
    const branchMins = getRecursiveMins(taskId, currentTaskMins);
    
    if (branchMins === 0) return null;
    
    const children = [...(childrenMap[taskId] || [])].sort((a, b) => getRecursiveMins(b.id, currentTaskMins) - getRecursiveMins(a.id, currentTaskMins));
    const hasChildren = children.length > 0;
    const isExpanded = expandedNodes[taskId];
    
    return (
      <div key={taskId} className="text-[11px] border-b border-dashed border-[#EEE] last:border-0">
        <div 
          className={cn("flex justify-between items-center py-1.5 hover:bg-[#F9FAFB] px-1 rounded transition-colors", hasChildren ? "cursor-pointer" : "")} 
          style={{ paddingRight: `${depth * 12 + 4}px` }}
          onClick={() => {
            if (hasChildren) {
              setExpandedNodes(prev => ({ ...prev, [taskId]: !prev[taskId] }));
            }
          }}
        >
          <div className="flex items-center gap-1.5">
            {hasChildren ? (
              isExpanded ? (
                <ChevronDown className="w-3 h-3 text-[#AAA]" />
              ) : (
                <ChevronLeft className="w-3 h-3 text-[#AAA]" />
              )
            ) : (
              depth === 0 ? <CheckSquare className="w-3 h-3" style={{ color: colorTheme ? colorTheme.hex : '#AAA' }} /> : <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: colorTheme ? colorTheme.hex : '#CCC' }}></div>
            )}
            <span className={cn("text-[#1A1A1A]", depth === 0 ? "font-bold" : "font-medium")} style={{ color: (depth === 0 && colorTheme) ? colorTheme.hex : undefined }}>
              {t.title}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {selfMins > 0 && depth > 0 && <span className="text-[9px] text-[#888] bg-[#F0F0F0] px-1 rounded" title="زمان اختصاصی همین تسک">{formatTimeBlock(selfMins)}</span>}
            <span className="font-bold text-[#1A1A1A]">{formatTimeBlock(branchMins)}</span>
          </div>
        </div>
        {isExpanded && children.map(child => renderTaskRow(child.id, currentTaskMins, depth + 1, new Set(visited), colorTheme))}
      </div>
    );
  };

  const renderCategoryBlock = (cat: any, currentTaskMins: Record<string, number>) => {
    const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
    const catMins = catRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    if (catMins === 0) return null;
    const theme = getColorTheme(cat.color || '#3B82F6');
    const dom = workDomains.find(d => d.id === cat.type);
    const catTypeStr = dom ? dom.name : (categoryTypeLabels[cat.type as CategoryType] || cat.type);
    const isExpanded = expandedNodes[`cat-${cat.id}`];
    
    return (
      <div key={cat.id} className="rounded-lg border shadow-2xs overflow-hidden mb-2.5" style={{ borderColor: theme.border }}>
        <div 
          className="p-2 flex justify-between items-center cursor-pointer hover:opacity-85 transition-opacity" 
          style={{ backgroundColor: theme.bg }}
          onClick={() => setExpandedNodes(prev => ({ ...prev, [`cat-${cat.id}`]: !prev[`cat-${cat.id}`] }))}
        >
          <div className="flex items-center gap-2">
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" style={{ color: theme.hex }} /> : <ChevronLeft className="w-3.5 h-3.5" style={{ color: theme.hex }} />}
            <h4 className="font-bold text-xs flex items-center gap-1.5" style={{ color: theme.hex }}>
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.hex }}></div>
              {cat.name} <span className="text-[9px] opacity-70">({catTypeStr})</span>
            </h4>
          </div>
          <div className="font-bold text-xs bg-white/70 px-2 py-0.5 rounded shadow-2xs" style={{ color: theme.hex }}>
            {formatTimeBlock(catMins)}
          </div>
        </div>
        {isExpanded && (
          <div className="bg-white p-2">
            {[...catRoots].sort((a, b) => getRecursiveMins(b.id, currentTaskMins) - getRecursiveMins(a.id, currentTaskMins)).map(t => renderTaskRow(t.id, currentTaskMins, 0, new Set(), theme))}
          </div>
        )}
      </div>
    );
  };

  const renderTree = (currentTaskMins: Record<string, number>, totalMins: number, adjElapsedTaskMins: Record<string, number> = elapsedTaskMins, adjElapsedWdTaskMins: Record<string, number> = elapsedWdTaskMins, adjElapsedWeTaskMins: Record<string, number> = elapsedWeTaskMins) => {
    if (totalMins === 0) {
      return (
        <div className="text-center py-8 text-[#AAA] border border-dashed border-[#CCC] rounded mt-2 text-xs">
          فعالیتی در این بخش ثبت نشده است.
        </div>
      );
    }

    const getDomainMins = (domainId: string, sourceMins = currentTaskMins) => {
      let sum = 0;
      categories.filter(c => c.type === domainId).forEach(cat => {
        const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
        sum += catRoots.reduce((s, r) => s + getRecursiveMins(r.id, sourceMins), 0);
      });
      return sum;
    };

    const renderDomainBlock = (dom: WorkDomain, isNested: boolean = false) => {
      const domMins = getDomainMins(dom.id, currentTaskMins);
      if (domMins === 0) return null;

      const elapsedDomMins = getDomainMins(dom.id, adjElapsedTaskMins);
      const elapsedWdDomMins = getDomainMins(dom.id, adjElapsedWdTaskMins);
      const elapsedWeDomMins = getDomainMins(dom.id, adjElapsedWeTaskMins);

      const avgWdMins = reportMode === 'weekly' ? Math.round(elapsedWdDomMins / wdCount) : null;
      const avgWeMins = reportMode === 'weekly' ? Math.round(elapsedWeDomMins / weCount) : null;

      const groupId = `dom-${dom.id}`;
      const isExpanded = expandedNodes[groupId];
      const domTheme = getColorTheme(dom.color);

      return (
        <div 
          key={dom.id} 
          className={`${isNested ? 'mb-2 last:mb-0' : 'mb-5'} border-2 rounded-xl overflow-hidden transition-all shadow-2xs`}
          style={{ borderColor: `${domTheme.hex}40` }}
        >
          <div 
            className={`px-3 py-2 cursor-pointer hover:opacity-90 transition-opacity ${isExpanded ? 'border-b' : ''}`}
            style={{ 
              backgroundColor: `${domTheme.hex}14`,
              borderColor: `${domTheme.hex}30`
            }}
            onClick={() => setExpandedNodes(prev => ({ ...prev, [groupId]: !prev[groupId] }))}
          >
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4" style={{ color: domTheme.hex }} />
                ) : (
                  <ChevronLeft className="w-4 h-4" style={{ color: domTheme.hex }} />
                )}
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: domTheme.hex }} />
                <span className="font-black text-sm" style={{ color: domTheme.hex }}>
                  {dom.name}
                </span>
              </div>
              <span className="font-bold text-xs px-2 py-0.5 rounded bg-white/80 shadow-2xs" style={{ color: domTheme.hex }}>
                {formatTimeBlock(domMins)}
              </span>
            </div>
            {reportMode === 'weekly' && (
              <div 
                className="flex justify-between items-center mt-2 pt-2 border-t opacity-80 font-medium text-[9px]"
                style={{ borderColor: `${domTheme.hex}30`, color: domTheme.hex }}
              >
                {isSplitAverageMode ? (
                  <>
                    <span>کاری: {formatTimeBlock(avgWdMins!)}</span>
                    <span>تعطیل: {formatTimeBlock(avgWeMins!)}</span>
                  </>
                ) : (
                  <span>میانگین: {formatTimeBlock(Math.round(elapsedDomMins / elapsedDays))}</span>
                )}
              </div>
            )}
          </div>
          {isExpanded && (
            <div className="p-3 bg-white space-y-2">
              {categories.filter(c => c.type === dom.id)
                .sort((a, b) => {
                  const getCatMins = (catId: string) => rootTasks.filter(t => t.categoryId === catId).reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
                  return getCatMins(b.id) - getCatMins(a.id);
                })
                .map(cat => renderCategoryBlock(cat, currentTaskMins))}
            </div>
          )}
        </div>
      );
    };

    const renderWrapperBlock = (wrap: DomainWrapper) => {
      const wrapDomainIds = wrap.domainIds || [];
      const wrapDomains = workDomains.filter(d => wrapDomainIds.includes(d.id));

      let wrapMins = 0;
      let elapsedWrapMins = 0;
      let elapsedWdWrapMins = 0;
      let elapsedWeWrapMins = 0;

      wrapDomains.forEach(dom => {
        wrapMins += getDomainMins(dom.id, currentTaskMins);
        elapsedWrapMins += getDomainMins(dom.id, adjElapsedTaskMins);
        elapsedWdWrapMins += getDomainMins(dom.id, adjElapsedWdTaskMins);
        elapsedWeWrapMins += getDomainMins(dom.id, adjElapsedWeTaskMins);
      });

      if (wrapMins === 0) return null;

      const wrapId = `wrap-${wrap.id}`;
      const isExpanded = expandedNodes[wrapId];
      const wrapTheme = getColorTheme(wrap.color);

      const avgWdMins = reportMode === 'weekly' ? Math.round(elapsedWdWrapMins / wdCount) : null;
      const avgWeMins = reportMode === 'weekly' ? Math.round(elapsedWeWrapMins / weCount) : null;

      const domainNamesStr = wrapDomains.map(d => d.name).join(' و ');

      return (
        <div 
          key={wrap.id} 
          className="mb-6 border-2 rounded-2xl overflow-hidden shadow-xs"
          style={{ borderColor: `${wrapTheme.hex}50` }}
        >
          <div 
            className={`px-4 py-3 cursor-pointer hover:opacity-95 transition-opacity ${isExpanded ? 'border-b' : ''}`}
            style={{ 
              backgroundColor: `${wrapTheme.hex}18`,
              borderColor: `${wrapTheme.hex}35`
            }}
            onClick={() => setExpandedNodes(prev => ({ ...prev, [wrapId]: !prev[wrapId] }))}
          >
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                {isExpanded ? (
                  <ChevronDown className="w-5 h-5" style={{ color: wrapTheme.hex }} />
                ) : (
                  <ChevronLeft className="w-5 h-5" style={{ color: wrapTheme.hex }} />
                )}
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: wrapTheme.hex }} />
                <span className="font-black text-sm md:text-base" style={{ color: wrapTheme.hex }}>
                  {wrap.name} {domainNamesStr ? <span className="text-xs font-normal opacity-75">({domainNamesStr})</span> : null}
                </span>
              </div>
              <span className="font-bold text-sm px-2.5 py-0.5 rounded-lg bg-white/80 shadow-2xs" style={{ color: wrapTheme.hex }}>
                {formatTimeBlock(wrapMins)}
              </span>
            </div>
            {reportMode === 'weekly' && (
              <div 
                className="flex justify-between items-center mt-2.5 pt-2 border-t opacity-85 font-medium text-[10px]"
                style={{ borderColor: `${wrapTheme.hex}35`, color: wrapTheme.hex }}
              >
                {isSplitAverageMode ? (
                  <>
                    <span>کاری: {formatTimeBlock(avgWdMins!)}</span>
                    <span>تعطیل: {formatTimeBlock(avgWeMins!)}</span>
                  </>
                ) : (
                  <span>میانگین: {formatTimeBlock(Math.round(elapsedWrapMins / elapsedDays))}</span>
                )}
              </div>
            )}
          </div>
          {isExpanded && (
            <div className="p-3.5 bg-[#FCFCFC] space-y-3">
              {wrapDomains.map(dom => renderDomainBlock(dom, true))}
            </div>
          )}
        </div>
      );
    };

    const assignedDomainIds = new Set<string>();
    domainWrappers.forEach(w => (w.domainIds || []).forEach(id => assignedDomainIds.add(id)));

    const renderedWrappers = domainWrappers.map(renderWrapperBlock).filter(Boolean);
    const independentDomains = workDomains
      .filter(d => !assignedDomainIds.has(d.id))
      .map(dom => renderDomainBlock(dom, false))
      .filter(Boolean);

    // Any categories not in any recognized workDomain
    const uncatDomainCategories = categories.filter(c => !workDomains.some(d => d.id === c.type));
    const uncatDomainMins = uncatDomainCategories.reduce((sum, cat) => {
      const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
      return sum + catRoots.reduce((s, r) => s + getRecursiveMins(r.id, currentTaskMins), 0);
    }, 0);

    const uncatRoots = rootTasks.filter(t => !t.categoryId);
    const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    const elapsedUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, adjElapsedTaskMins), 0);
    const elapsedWdUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, adjElapsedWdTaskMins), 0);
    const elapsedWeUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, adjElapsedWeTaskMins), 0);

    return (
      <div className="space-y-6">
        {renderedWrappers}
        {independentDomains}
        {uncatDomainMins > 0 && (
          <div className="mb-6 border-2 border-gray-300 rounded-xl overflow-hidden shadow-2xs">
            <div 
              className={`px-3 py-2 cursor-pointer hover:opacity-90 transition-opacity bg-gray-50 ${expandedNodes['dom-other'] ? 'border-b border-gray-200' : ''}`}
              onClick={() => setExpandedNodes(prev => ({ ...prev, 'dom-other': !prev['dom-other'] }))}
            >
              <div className="flex justify-between items-center">
                <span className="font-black text-sm text-gray-700">سایر پروژه‌ها</span>
                <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatDomainMins)}</span>
              </div>
            </div>
            {expandedNodes['dom-other'] && (
              <div className="p-3 bg-white space-y-2">
                {uncatDomainCategories.map(cat => renderCategoryBlock(cat, currentTaskMins))}
              </div>
            )}
          </div>
        )}
        {uncatMins > 0 && (
          <div className="mb-6 border-2 border-gray-200 rounded-lg overflow-hidden">
            <div 
              className={`px-3 py-2 cursor-pointer hover:opacity-90 transition-opacity bg-gray-100 ${expandedNodes['group-uncat'] ? 'border-b border-gray-200' : ''}`}
              onClick={() => setExpandedNodes(prev => ({ ...prev, 'group-uncat': !prev['group-uncat'] }))}
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  {expandedNodes['group-uncat'] ? <ChevronDown className="w-4 h-4 text-gray-700" /> : <ChevronLeft className="w-4 h-4 text-gray-700" />}
                  <span className="font-black text-sm text-gray-700">بدون دسته</span>
                </div>
                <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
              </div>
              {reportMode === 'weekly' && (
                <div className="flex justify-between items-center mt-2 pt-2 border-t border-gray-300 opacity-80 font-medium text-[9px] text-gray-700">
                  {isSplitAverageMode ? (
                    <>
                      <span>کاری: {formatTimeBlock(Math.round(elapsedWdUncatMins / wdCount))}</span>
                      <span>تعطیل: {formatTimeBlock(Math.round(elapsedWeUncatMins / weCount))}</span>
                    </>
                  ) : (
                    <span>میانگین: {formatTimeBlock(Math.round(elapsedUncatMins / elapsedDays))}</span>
                  )}
                </div>
              )}
            </div>
            {expandedNodes['group-uncat'] && (
              <div className="p-3 bg-white">
                <div className="rounded border border-[#D1D5DB] shadow-sm overflow-hidden mb-3">
                  <div className="bg-white p-2">
                    {[...uncatRoots].sort((a, b) => getRecursiveMins(b.id, currentTaskMins) - getRecursiveMins(a.id, currentTaskMins)).map(t => renderTaskRow(t.id, currentTaskMins, 0))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderSegmentHierarchy = () => {
    if (segmentsReportData.items.length === 0) return null;

    // Helper to get items belonging to a wrapper
    const getWrapperItems = (wrap: DomainWrapper) => {
      const wrapDomainIds = wrap.domainIds || [];
      const wrapCatIds = categories.filter(c => wrapDomainIds.includes(c.type)).map(c => c.id);
      return segmentsReportData.items.filter(item => {
        const seg = item.segment;
        if (seg.targetType === 'wrapper' && seg.targetId === wrap.id) return true;
        if (seg.targetType === 'domain' && seg.targetId && wrapDomainIds.includes(seg.targetId)) return true;
        if (seg.targetType === 'category' && seg.targetId && wrapCatIds.includes(seg.targetId)) return true;
        return false;
      });
    };

    // Helper to get items belonging to a domain
    const getDomainItems = (dom: WorkDomain) => {
      const domCatIds = categories.filter(c => c.type === dom.id).map(c => c.id);
      return segmentsReportData.items.filter(item => {
        const seg = item.segment;
        if (seg.targetType === 'domain' && seg.targetId === dom.id) return true;
        if (seg.targetType === 'category' && seg.targetId && domCatIds.includes(seg.targetId)) return true;
        return false;
      });
    };

    // Helper to get items belonging to a category
    const getCategoryItems = (cat: Category) => {
      return segmentsReportData.items.filter(item => {
        const seg = item.segment;
        return seg.targetType === 'category' && seg.targetId === cat.id;
      });
    };

    // Standalone / custom / unassigned items
    const assignedIds = new Set<string>();
    domainWrappers.forEach(wrap => getWrapperItems(wrap).forEach(it => assignedIds.add(it.segment.id)));
    workDomains.forEach(dom => getDomainItems(dom).forEach(it => assignedIds.add(it.segment.id)));
    const standaloneItems = segmentsReportData.items.filter(it => !assignedIds.has(it.segment.id));

    // Render single segment leaf card
    const renderSegmentLeaf = (item: typeof segmentsReportData.items[0]) => {
      const activeTasks = item.tasksExecuted.length > 0 ? item.tasksExecuted : item.tasksPlanned;
      return (
        <div key={item.segment.id} className="bg-white rounded-lg border border-gray-200 p-2.5 shadow-2xs hover:border-gray-300 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs" style={{ backgroundColor: item.visuals.color }} />
              <div className="min-w-0">
                <span className="text-xs font-bold text-gray-900 block truncate">{item.visuals.title}</span>
                <span className="text-[9px] text-gray-400 font-mono">{formatSegmentRange(item.segment)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-100">
                سگمنت: {formatTimeBlock(item.totalBudgetMinutes)}
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-100">
                اجرا: {formatTimeBlock(item.executedMinutes)}
              </span>
            </div>
          </div>
          {activeTasks.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2 pt-1.5 border-t border-gray-100">
              {activeTasks.map(t => (
                <span key={t.taskId} className="text-[9px] px-1.5 py-0.5 rounded border bg-gray-50 text-gray-700 border-gray-200 inline-flex items-center gap-1">
                  <span className="truncate max-w-[120px]">{t.title}</span>
                  <span className="font-mono font-bold text-gray-500">{toPersianDigits(t.minutes)}د</span>
                </span>
              ))}
            </div>
          )}
        </div>
      );
    };

    // Render Category Block inside Segment Tree
    const renderSegCategoryBlock = (cat: Category) => {
      const catItems = getCategoryItems(cat);
      if (catItems.length === 0) return null;
      const budgetMins = catItems.reduce((sum, it) => sum + it.totalBudgetMinutes, 0);
      const executedMins = catItems.reduce((sum, it) => sum + it.executedMinutes, 0);
      const nodeKey = `seg-cat-${cat.id}`;
      const isExpanded = !!expandedNodes[nodeKey];

      return (
        <div key={cat.id} className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-2xs mb-2 last:mb-0">
          <div 
            onClick={() => setExpandedNodes(prev => ({ ...prev, [nodeKey]: !prev[nodeKey] }))}
            className="px-3 py-2 bg-gray-50/80 hover:bg-gray-100/70 cursor-pointer flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-gray-500 shrink-0" /> : <ChevronLeft className="w-3.5 h-3.5 text-gray-500 shrink-0" />}
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
              <span className="text-xs font-bold text-gray-900 truncate">{cat.name}</span>
              <span className="text-[9px] text-gray-400 font-mono">({toPersianDigits(catItems.length)} سگمنت)</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-mono font-bold text-indigo-700">سگمنت: {formatTimeBlock(budgetMins)}</span>
              <span className="text-[10px] font-mono font-bold text-emerald-700">اجرا: {formatTimeBlock(executedMins)}</span>
            </div>
          </div>
          {isExpanded && (
            <div className="p-2.5 space-y-2 bg-[#FDFDFD] border-t border-gray-100">
              {catItems.map(renderSegmentLeaf)}
            </div>
          )}
        </div>
      );
    };

    // Render Domain Block inside Segment Tree
    const renderSegDomainBlock = (dom: WorkDomain, isNested: boolean = false) => {
      const domItems = getDomainItems(dom);
      if (domItems.length === 0) return null;
      const budgetMins = domItems.reduce((sum, it) => sum + it.totalBudgetMinutes, 0);
      const executedMins = domItems.reduce((sum, it) => sum + it.executedMinutes, 0);
      const nodeKey = `seg-dom-${dom.id}`;
      const isExpanded = !!expandedNodes[nodeKey];
      const domTheme = getColorTheme(dom.color);
      const domCats = categories.filter(c => c.type === dom.id);
      const directDomItems = domItems.filter(it => it.segment.targetType === 'domain');

      return (
        <div 
          key={dom.id} 
          className={`${isNested ? 'mb-2.5 last:mb-0' : 'mb-4'} border-2 rounded-xl overflow-hidden transition-all shadow-2xs`}
          style={{ borderColor: `${domTheme.hex}40` }}
        >
          <div 
            onClick={() => setExpandedNodes(prev => ({ ...prev, [nodeKey]: !prev[nodeKey] }))}
            className="px-3.5 py-2.5 cursor-pointer hover:opacity-95 transition-opacity flex items-center justify-between"
            style={{ backgroundColor: `${domTheme.hex}14`, borderColor: `${domTheme.hex}30` }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {isExpanded ? <ChevronDown className="w-4 h-4" style={{ color: domTheme.hex }} /> : <ChevronLeft className="w-4 h-4" style={{ color: domTheme.hex }} />}
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: domTheme.hex }} />
              <span className="font-bold text-xs sm:text-sm" style={{ color: domTheme.hex }}>{dom.name}</span>
              <span className="text-[10px] opacity-75 font-mono">({toPersianDigits(domItems.length)} سگمنت)</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/90 shadow-2xs font-mono" style={{ color: domTheme.hex }}>
                سگمنت: {formatTimeBlock(budgetMins)}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 shadow-2xs font-mono border border-emerald-100">
                اجرا: {formatTimeBlock(executedMins)}
              </span>
            </div>
          </div>
          {isExpanded && (
            <div className="p-3 bg-white space-y-2 border-t" style={{ borderColor: `${domTheme.hex}25` }}>
              {directDomItems.length > 0 && (
                <div className="space-y-1.5 mb-2">
                  <span className="text-[10px] font-bold text-gray-400 block px-1">سگمنت‌های سطح حوزه:</span>
                  {directDomItems.map(renderSegmentLeaf)}
                </div>
              )}
              {domCats.map(renderSegCategoryBlock)}
            </div>
          )}
        </div>
      );
    };

    // Render Wrapper Block inside Segment Tree
    const renderSegWrapperBlock = (wrap: DomainWrapper) => {
      const wrapItems = getWrapperItems(wrap);
      if (wrapItems.length === 0) return null;
      const budgetMins = wrapItems.reduce((sum, it) => sum + it.totalBudgetMinutes, 0);
      const executedMins = wrapItems.reduce((sum, it) => sum + it.executedMinutes, 0);
      const nodeKey = `seg-wrap-${wrap.id}`;
      const isExpanded = !!expandedNodes[nodeKey];
      const wrapTheme = getColorTheme(wrap.color);
      const wrapDomains = workDomains.filter(d => (wrap.domainIds || []).includes(d.id));
      const directWrapItems = wrapItems.filter(it => it.segment.targetType === 'wrapper');

      return (
        <div 
          key={wrap.id} 
          className="mb-5 border-2 rounded-2xl overflow-hidden shadow-xs"
          style={{ borderColor: `${wrapTheme.hex}50` }}
        >
          <div 
            onClick={() => setExpandedNodes(prev => ({ ...prev, [nodeKey]: !prev[nodeKey] }))}
            className="px-4 py-3 cursor-pointer hover:opacity-95 transition-opacity flex items-center justify-between"
            style={{ backgroundColor: `${wrapTheme.hex}18`, borderColor: `${wrapTheme.hex}35` }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {isExpanded ? <ChevronDown className="w-5 h-5" style={{ color: wrapTheme.hex }} /> : <ChevronLeft className="w-5 h-5" style={{ color: wrapTheme.hex }} />}
              <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: wrapTheme.hex }} />
              <span className="font-black text-sm md:text-base" style={{ color: wrapTheme.hex }}>{wrap.name}</span>
              <span className="text-[10px] opacity-75 font-mono">({toPersianDigits(wrapItems.length)} سگمنت)</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-white/90 shadow-2xs font-mono" style={{ color: wrapTheme.hex }}>
                سگمنت: {formatTimeBlock(budgetMins)}
              </span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 shadow-2xs font-mono border border-emerald-100">
                اجرا: {formatTimeBlock(executedMins)}
              </span>
            </div>
          </div>
          {isExpanded && (
            <div className="p-3.5 bg-[#FCFCFC] space-y-3 border-t" style={{ borderColor: `${wrapTheme.hex}30` }}>
              {directWrapItems.length > 0 && (
                <div className="space-y-1.5 mb-2">
                  <span className="text-[10px] font-bold text-gray-400 block px-1">سگمنت‌های اختصاصی رپر:</span>
                  {directWrapItems.map(renderSegmentLeaf)}
                </div>
              )}
              {wrapDomains.map(dom => renderSegDomainBlock(dom, true))}
            </div>
          )}
        </div>
      );
    };

    const unwrappedDomains = workDomains.filter(dom => !domainWrappers.some(w => (w.domainIds || []).includes(dom.id)));

    return (
      <div className="space-y-4">
        {domainWrappers.map(renderSegWrapperBlock)}
        {unwrappedDomains.map(dom => renderSegDomainBlock(dom, false))}
        {standaloneItems.length > 0 && (
          <div className="border-2 border-gray-200 rounded-xl overflow-hidden bg-white shadow-2xs p-3 space-y-2">
            <span className="text-xs font-bold text-gray-700 block">سایر سگمنت‌های سفارشی:</span>
            {standaloneItems.map(renderSegmentLeaf)}
          </div>
        )}
      </div>
    );
  };

  const expectedMins = useMemo(() => {
    let expected = 0;
    const now = new Date();
    const todayDateStr = format(now, 'yyyy-MM-dd');
    const minsSinceMidnight = now.getHours() * 60 + now.getMinutes();

    targetDates.forEach(d => {
      if (d < todayDateStr) {
        expected += 24 * 60;
      } else if (d === todayDateStr) {
        expected += minsSinceMidnight;
      }
    });
    return expected;
  }, [targetDates]);

  const diffMins = expectedMins - globalExecutedTotalMins;
  const isPastPeriod = targetDates[targetDates.length - 1] < format(new Date(), 'yyyy-MM-dd');

  let statusText = '';
  let statusColor = 'text-gray-600';
  let bgColor = 'bg-gray-50';
  let borderColor = 'border-gray-200';

  if (expectedMins === 0) {
    statusText = "در آینده";
  } else if (Math.abs(diffMins) <= 10) {
    statusText = isPastPeriod ? "کامل ثبت شده" : "کامل ثبت شده تا الان";
    statusColor = 'text-green-700';
    bgColor = 'bg-green-50';
    borderColor = 'border-green-200';
  } else if (diffMins > 10) {
    statusText = `${formatTimeBlock(diffMins)} ثبت نشده${!isPastPeriod ? ' تا الان' : ''}`;
    statusColor = 'text-orange-600';
    bgColor = 'bg-orange-50';
    borderColor = 'border-orange-200';
  } else {
    statusText = `بیش‌ثبت (${formatTimeBlock(Math.abs(diffMins))})`;
    statusColor = 'text-blue-600';
    bgColor = 'bg-blue-50';
    borderColor = 'border-blue-200';
  }

  
  const segmentLabels = {
    'sec-0': 'بامداد (۰۰:۰۰ تا ۰۶:۰۰)',
    'sec-1': 'صبح (۰۶:۰۰ تا ۱۲:۰۰)',
    'sec-2': 'عصر (۱۲:۰۰ تا ۱۸:۰۰)',
    'sec-3': 'شب (۱۸:۰۰ تا ۲۴:۰۰)'
  };

  // Large-screen analytics computations
  const realizationRate = globalPlannedTotalMins > 0 
    ? Math.min(200, Math.round((globalExecutedTotalMins / globalPlannedTotalMins) * 100))
    : (globalExecutedTotalMins > 0 ? 100 : 0);

  const topTasksList = useMemo(() => {
    return Object.entries(globalTaskMins)
      .filter(([_, mins]) => mins > 0)
      .map(([id, mins]) => {
        const task = tasks.find(t => t.id === id);
        const cat = task?.categoryId ? categories.find(c => c.id === task.categoryId) : null;
        return {
          id,
          title: task?.title || 'تسک حذف شده',
          mins,
          categoryName: cat?.name || 'بدون دسته',
          categoryColor: cat?.color || '#6366F1'
        };
      })
      .sort((a, b) => b.mins - a.mins)
      .slice(0, 6);
  }, [globalTaskMins, tasks, categories]);

  const activeTasksCount = useMemo(() => {
    return Object.values(globalTaskMins).filter(m => m > 0).length;
  }, [globalTaskMins]);

  const shareWrappersBreakdown = useMemo(() => {
    const byWrap: Record<string, { name: string; color: string; mins: number }> = {};
    Object.entries(globalExecutedTaskMins).forEach(([taskId, mins]) => {
      if (mins <= 0) return;
      const t = tasks.find(x => x.id === taskId);
      const cat = t?.categoryId ? categories.find(c => c.id === t.categoryId) : null;
      const wrap = cat ? domainWrappers.find(w => (w.domainIds || []).includes(cat.type)) : null;
      const key = wrap?.id || 'other';
      const name = wrap?.name || (cat ? cat.name : 'سایر');
      const color = wrap ? getColorTheme(wrap.color).hex : (cat?.color || '#64748b');
      if (!byWrap[key]) byWrap[key] = { name, color, mins: 0 };
      byWrap[key].mins += Math.round(mins);
    });
    return Object.values(byWrap).sort((a, b) => b.mins - a.mins).slice(0, 6);
  }, [globalExecutedTaskMins, tasks, categories, domainWrappers]);

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="bg-[#FDFDFD] px-4 py-4 sm:px-6 sm:py-6 sticky top-0 z-10 border-b border-[#EEEEEE] flex flex-col gap-4">
        {/* Top Row: Title and Calendar */}
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-serif italic font-light text-[#1A1A1A]">گزارشات</h1>
          
          <div className="flex items-center gap-1 bg-white border border-[#E5E5E5] rounded shadow-sm px-1 py-1">
            <button onClick={handlePrev} className="p-1.5 text-black hover:bg-black/5 rounded" title="قبلی">
              <ChevronRight className="w-4 h-4" />
            </button>
            <button 
              onClick={() => {
                if (reportMode === 'daily') {
                  setIsDatePickerOpen(true);
                } else {
                  setIsMultiWeekModalOpen(true);
                }
              }}
              className="flex flex-col items-center justify-center px-2 min-w-[80px] hover:opacity-70 transition-opacity"
            >
              <span className="text-[11px] font-bold text-[#1A1A1A]">
                {reportMode === 'daily' 
                  ? (selectedDate === todayStr ? 'امروز (' + formatJalaali(selectedDate) + ')' : formatJalaali(selectedDate)) 
                  : (activeSelectedWeeks.length === 1 
                      ? `هفته ${toPersianDigits(activeSelectedWeeks[0]?.weekNumber || 1)}: ${activeSelectedWeeks[0]?.title || ''}`
                      : `${toPersianDigits(activeSelectedWeeks.length)} هفته انتخابی (${toPersianDigits(currentYear)})`)} 
              </span>
              {reportMode === 'daily' && (
                <span className="text-[9px] text-[#717171] opacity-80">
                  {new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', weekday: 'long' }).format(new Date(selectedDate + 'T12:00:00'))}
                </span>
              )}
              {reportMode === 'weekly' && (
                <span className="text-[9px] text-indigo-600 font-medium">
                  {activeSelectedWeeks.length === 1
                    ? `${activeSelectedWeeks[0]?.dateLabel || ''}`
                    : `مجموع هفته‌های: ${activeSelectedWeeks.map(w => toPersianDigits(w.weekNumber)).join('، ')}`}
                </span>
              )}
            </button>
            <button onClick={handleNext} className="p-1.5 text-black hover:bg-black/5 rounded" title="بعدی">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button 
              onClick={handleToday} 
              className={cn("p-1.5 ml-1 rounded transition-colors", selectedDate === todayStr ? "text-indigo-600 bg-indigo-50" : "text-[#717171] hover:bg-black/5")}
              title="بازگشت به امروز"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Row: Minimal Tidy Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          {/* Main Selectors: Mode, Source, and Week */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Mode toggle */}
            <div className="flex bg-[#F0F0F0] rounded-lg p-0.5">
              <button 
                onClick={() => setReportMode('daily')}
                className={cn("text-[10px] font-bold px-2.5 py-1 rounded-md transition-colors", reportMode === 'daily' ? "bg-white text-black shadow-2xs" : "text-[#717171]")}
              >
                روزانه
              </button>
              <button 
                onClick={() => {
                  setReportMode('weekly');
                  setViewMode('grouped');
                }}
                className={cn("text-[10px] font-bold px-2.5 py-1 rounded-md transition-colors", reportMode === 'weekly' ? "bg-white text-black shadow-2xs" : "text-[#717171]")}
              >
                هفتگی
              </button>
            </div>

            {/* Source switch: اجرا / برنامه */}
            <div className="flex bg-[#F0F0F0] rounded-lg p-0.5">
              <button 
                type="button"
                onClick={() => setDataSource('executed')}
                className={cn(
                  "text-[10px] font-bold px-2.5 py-1 rounded-md transition-colors", 
                  dataSource === 'executed' ? "bg-white text-black shadow-2xs" : "text-[#717171] hover:text-black"
                )}
                title="نمایش بر اساس اجرا"
              >
                اجرا
              </button>
              <button 
                type="button"
                onClick={() => setDataSource('planned')}
                className={cn(
                  "text-[10px] font-bold px-2.5 py-1 rounded-md transition-colors", 
                  dataSource === 'planned' ? "bg-black text-white shadow-2xs" : "text-[#717171] hover:text-black"
                )}
                title="نمایش بر اساس برنامه"
              >
                برنامه
              </button>
            </div>

            {reportMode === 'weekly' && (
              <button
                type="button"
                onClick={() => setIsMultiWeekModalOpen(true)}
                className="text-[10px] font-bold px-2 py-1 rounded-md border bg-white hover:bg-indigo-50/70 text-indigo-700 border-indigo-200 shadow-2xs flex items-center gap-1 transition-all"
                title="انتخاب هفته‌های سال"
              >
                <ListFilter className="w-3 h-3 text-indigo-600" />
                <span>
                  {activeSelectedWeeks.length === 1 
                    ? `هفته ${toPersianDigits(activeSelectedWeeks[0]?.weekNumber || 1)}` 
                    : `${toPersianDigits(activeSelectedWeeks.length)} هفته`}
                </span>
              </button>
            )}
          </div>

          {/* Quick Tools */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsEffectiveTimeMode(!isEffectiveTimeMode)}
              className={cn(
                "text-[9px] font-bold px-2 py-1 rounded-md border transition-colors",
                isEffectiveTimeMode ? "bg-black text-white border-black" : "bg-white text-gray-500 border-gray-200 hover:text-black"
              )}
              title={isEffectiveTimeMode ? "زمان واقعی (بدون ضریب)" : "زمان مفید (با ضرایب کیفی)"}
            >
              مفید
            </button>

            <button
              onClick={() => setRoundTo15(!roundTo15)}
              className={cn(
                "text-[9px] font-bold px-1.5 py-1 rounded-md border transition-colors",
                roundTo15 ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-gray-500 border-gray-200 hover:text-black"
              )}
              title="گرد کردن به ۱۵ دقیقه"
            >
              ۱۵د
            </button>

            {reportMode === 'weekly' && (
              <button
                onClick={() => setIsSplitAverageMode(!isSplitAverageMode)}
                className={cn(
                  "text-[9px] font-bold px-1.5 py-1 rounded-md border transition-colors flex items-center gap-0.5",
                  isSplitAverageMode ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-gray-500 border-gray-200 hover:text-black"
                )}
                title="تفکیک میانگین روزهای کاری و تعطیل"
              >
                <SplitSquareHorizontal className="w-3 h-3" />
                <span className="hidden sm:inline">تفکیک</span>
              </button>
            )}

            <button
              onClick={() => setIsShareModalOpen(true)}
              className="text-[9px] font-bold px-2 py-1 rounded-md border bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 transition-colors flex items-center gap-1"
              title="اشتراک‌گذاری گزارش هفتگی با یوزرنیم"
            >
              <Share2 className="w-3 h-3" />
              <span className="hidden sm:inline">اشتراک</span>
            </button>

            <button
              onClick={toggleAllNodes}
              className="text-[9px] font-bold p-1 rounded-md border bg-white text-gray-500 border-gray-200 hover:text-black transition-colors"
              title={isAnyExpanded ? "بستن همه" : "باز کردن همه"}
            >
              {isAnyExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
        {/* Desktop / Large Screen 4-KPI Overview Bar (hidden on small screens) */}
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-gray-200 shadow-2xs">
          {/* Card 1: Planned Time */}
          <div className="flex flex-col p-2.5 rounded-lg bg-gray-50/70 border border-gray-100">
            <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                زمان برنامه‌ریزی
              </span>
              <span className="text-[10px] font-mono text-gray-400">{toPersianDigits(totalPlannedSlotsCount)} اسلات</span>
            </div>
            <div className="mt-2 text-xl font-black font-mono text-gray-900">
              {formatTimeBlock(globalPlannedTotalMins)}
            </div>
            <div className="mt-1 text-[10px] text-gray-400">
              مجموع اسلات‌های پیش‌بینی شده
            </div>
          </div>

          {/* Card 2: Executed Time */}
          <div className="flex flex-col p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100/80">
            <div className="flex items-center justify-between text-indigo-800 text-xs font-medium">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                زمان اجرای واقعی
              </span>
              <span className="text-[10px] font-mono text-indigo-600 font-bold">{toPersianDigits(activeTasksCount)} تسک</span>
            </div>
            <div className="mt-2 text-xl font-black font-mono text-indigo-900">
              {formatTimeBlock(globalExecutedTotalMins)}
            </div>
            <div className="mt-1 text-[10px] text-indigo-600/80">
              {isEffectiveTimeMode ? 'بر مبنای زمان موثر تعدیل‌شده' : 'بر مبنای زمان اسمی اسلات‌ها'}
            </div>
          </div>

          {/* Card 3: Realization / Compliance Rate */}
          <div className="flex flex-col p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-100/80">
            <div className="flex items-center justify-between text-emerald-800 text-xs font-medium">
              <span className="flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-emerald-600" />
                نرخ تحقق برنامه
              </span>
              <span className="text-[10px] font-mono font-bold text-emerald-700">{toPersianDigits(realizationRate)}٪</span>
            </div>
            <div className="mt-2 text-xl font-black font-mono text-emerald-900 flex items-baseline gap-1">
              <span>{toPersianDigits(realizationRate)}</span>
              <span className="text-xs font-sans font-bold text-emerald-700">درصد</span>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-emerald-200/60 rounded-full h-1.5 mt-2 overflow-hidden">
              <div 
                className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, realizationRate)}%` }}
              />
            </div>
          </div>

          {/* Card 4: Monitoring Balance Status */}
          <div className={cn("flex flex-col p-2.5 rounded-lg border", bgColor, borderColor)}>
            <div className="flex items-center justify-between text-xs font-medium text-gray-700">
              <span className="flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-gray-600" />
                تراز ثبت زمان
              </span>
              <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded", statusColor, "bg-white/80")}>
                {statusText}
              </span>
            </div>
            <div className="mt-2 text-lg font-black font-mono text-gray-900">
              {diffMins === 0 ? 'کاملاً تراز' : diffMins > 0 ? `${formatTimeBlock(diffMins)} مانده` : `${formatTimeBlock(Math.abs(diffMins))} مازاد`}
            </div>
            <div className="mt-1 text-[10px] text-gray-500">
              {expectedMins > 0 ? `انتظار تا این لحظه: ${formatTimeBlock(expectedMins)}` : 'دوره آینده'}
            </div>
          </div>
        </div>

        {/* Minimal Summary Box (for mobile screens) */}
        <div className="md:hidden bg-white rounded-xl border border-gray-200/90 shadow-2xs p-3 flex items-center justify-between gap-3">
          {/* Dual Metrics: Plan & Execution */}
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[10px] text-gray-400 font-medium">برنامه:</span>
              <span className={cn(
                "text-sm font-bold font-mono transition-colors",
                dataSource === 'planned' ? "text-indigo-600 font-black" : "text-gray-700"
              )}>
                {formatTimeBlock(globalPlannedTotalMins)}
              </span>
            </div>

            <div className="w-[1px] h-3.5 bg-gray-200"></div>

            <div className="flex items-baseline gap-1.5">
              <span className="text-[10px] text-gray-400 font-medium">اجرا:</span>
              <span className={cn(
                "text-sm font-bold font-mono transition-colors",
                dataSource === 'executed' ? "text-indigo-600 font-black" : "text-gray-900"
              )}>
                {formatTimeBlock(globalExecutedTotalMins)}
              </span>
            </div>
          </div>

          {/* Minimal Status / Info */}
          <div className="text-[10px] text-gray-400 font-mono text-left shrink-0">
            {dataSource === 'planned' ? (
              <span className="text-gray-500 font-medium">
                {toPersianDigits(totalPlannedSlotsCount)} اسلات
              </span>
            ) : (
              <span className={cn("font-medium", statusColor)}>
                {statusText}
              </span>
            )}
          </div>
        </div>
        
        {/* View Mode Switcher (تجمیعی و سگمنت‌ها) */}
        <div className="flex bg-[#F0F0F0] rounded-lg p-1 w-full max-w-xs mx-auto mb-6">
          <button 
            onClick={() => setViewMode('grouped')}
            className={cn("flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-md transition-colors", (viewMode === 'grouped' || (viewMode as any) === 'charts') ? "bg-white text-black shadow-xs" : "text-[#888] hover:text-black")}
          >
            <Layers className="w-3.5 h-3.5" /> تجمیعی
          </button>
          <button 
            onClick={() => setViewMode('segments')}
            className={cn("flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-md transition-colors", viewMode === 'segments' ? "bg-white text-black shadow-xs" : "text-[#888] hover:text-black")}
          >
            <Clock4 className="w-3.5 h-3.5" /> سگمنت‌ها
          </button>
        </div>

        {/* View Mode Content */}
        {(viewMode === 'grouped' || (viewMode as any) === 'charts') ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Main Hierarchy Breakdown */}
            <div className="lg:col-span-8 min-w-0">
              {renderTree(globalTaskMins, globalTotalMins)}
            </div>

            {/* Desktop Analytics Sidebar (Visible on lg and larger screens) */}
            <div className="hidden lg:flex lg:col-span-4 flex-col gap-4 sticky top-36">
              {/* Leaderboard Card */}
              <div className="bg-white rounded-xl border border-gray-200/90 shadow-2xs p-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-500" />
                    <h3 className="text-xs font-bold text-gray-800">بیشترین زمان‌های ثبت‌شده</h3>
                  </div>
                  <span className="text-[10px] text-gray-400 font-mono">برترین‌ها</span>
                </div>

                {topTasksList.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">هنوز زمانی در این بازه ثبت نشده است.</p>
                ) : (
                  <div className="space-y-2.5">
                    {topTasksList.map((item, index) => {
                      const sharePercent = globalTotalMins > 0 ? Math.round((item.mins / globalTotalMins) * 100) : 0;
                      return (
                        <div key={item.id} className="flex flex-col gap-1 p-2 rounded-lg bg-gray-50/70 hover:bg-gray-100/70 transition-colors">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-4 h-4 rounded-full bg-white border border-gray-200 flex items-center justify-center text-[9px] font-bold font-mono text-gray-600 shrink-0">
                                {toPersianDigits(index + 1)}
                              </span>
                              <span className="text-xs font-bold text-gray-800 truncate" title={item.title}>
                                {item.title}
                              </span>
                            </div>
                            <span className="font-mono text-xs font-black text-indigo-700 shrink-0">
                              {formatTimeBlock(item.mins)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-gray-500">
                            <span className="flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.categoryColor }} />
                              {item.categoryName}
                            </span>
                            <span className="font-mono text-gray-400">{toPersianDigits(sharePercent)}٪ سهم</span>
                          </div>

                          <div className="w-full bg-gray-200/80 rounded-full h-1 overflow-hidden">
                            <div 
                              className="h-full rounded-full bg-indigo-600"
                              style={{ width: `${Math.min(100, sharePercent)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Data Mode Info Card */}
              <div className="bg-gradient-to-br from-indigo-50/50 to-purple-50/40 rounded-xl border border-indigo-100 p-4 text-xs space-y-2">
                <div className="flex items-center gap-2 text-indigo-900 font-bold">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>درباره پایش دسکتاپ</span>
                </div>
                <p className="text-[11px] text-indigo-800/80 leading-relaxed">
                  در نمای عریض، جزئیات زمان‌بندی و درصدهای سهم هر پروژه به همراه درخت سلسله‌مراتبی رپرها، حوزه‌ها و دسته‌ها به شکل هم‌زمان نمایش داده می‌شوند.
                </p>
                <div className="pt-2 flex items-center justify-between text-[10px] border-t border-indigo-100/60 font-mono text-indigo-700">
                  <span>منبع: {dataSource === 'executed' ? 'زمان اجرا' : 'برنامه‌ریزی'}</span>
                  <span>{toPersianDigits(targetDates.length)} روز انتخاب‌شده</span>
                </div>
              </div>
            </div>
          </div>
        ) : viewMode === 'segments' ? (
          <div className="space-y-4">
            {/* Simple, Minimalist Segment Summary Box */}
            <div className="bg-white p-4 rounded-xl border border-gray-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <Clock4 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-gray-900">ساعت‌های اختصاص‌یافته در سگمنت‌ها</h3>
                  <p className="text-[10px] text-gray-400">مجموع زمان تعریف‌شده برای حوزه‌ها و دسته‌ها</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-100 flex items-center gap-1.5 font-mono text-xs">
                  <span className="font-sans text-[10px] text-gray-500">مجموع سگمنت:</span>
                  <strong className="text-gray-900 font-bold">{formatTimeBlock(segmentsReportData.totalSegmentBudgetMinutes)}</strong>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-indigo-50/60 border border-indigo-100 flex items-center gap-1.5 font-mono text-xs text-indigo-800">
                  <span className="font-sans text-[10px]">برنامه:</span>
                  <strong className="font-bold">{formatTimeBlock(segmentsReportData.totalSegmentPlannedMinutes)}</strong>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center gap-1.5 font-mono text-xs text-emerald-800">
                  <span className="font-sans text-[10px]">اجرا:</span>
                  <strong className="font-bold">{formatTimeBlock(segmentsReportData.totalSegmentExecutedMinutes)}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allKeys: Record<string, boolean> = {};
                    domainWrappers.forEach(w => { allKeys[`seg-wrap-${w.id}`] = true; });
                    workDomains.forEach(d => { allKeys[`seg-dom-${d.id}`] = true; });
                    categories.forEach(c => { allKeys[`seg-cat-${c.id}`] = true; });
                    const isAnySegExpanded = Object.keys(allKeys).some(k => expandedNodes[k]);
                    if (isAnySegExpanded) {
                      setExpandedNodes({});
                    } else {
                      setExpandedNodes(prev => ({ ...prev, ...allKeys }));
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-black hover:bg-gray-50 text-[10px] font-bold transition-colors"
                >
                  {Object.keys(expandedNodes).some(k => k.startsWith('seg-')) ? 'بستن همه' : 'باز کردن همه'}
                </button>
              </div>
            </div>

            {/* Hierarchical Segment Breakdown (Wrappers -> Domains -> Categories -> Segments) */}
            {segmentsReportData.items.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-gray-300 p-8 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                  <Clock4 className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-gray-800">سگمنتی برای این بازه تعریف نشده است</h4>
                <p className="text-[11px] text-gray-400 max-w-sm mx-auto leading-relaxed">
                  می‌توانید در برنامه هفتگی یا تنظیمات روتین‌ها سگمنت‌های کلان را تعیین کنید.
                </p>
              </div>
            ) : (
              renderSegmentHierarchy()
            )}
          </div>
        ) : (
          <div className="space-y-8 pt-2">
            {['sec-0', 'sec-1', 'sec-2', 'sec-3'].map(secId => (
              <div key={secId} className="border-t-[3px] border-black pt-4">
                <div className="flex justify-between items-end mb-4">
                  <h2 className="text-lg font-black">{segmentLabels[secId as keyof typeof segmentLabels]}</h2>
                  <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded">
                    مجموع: {formatTimeBlock(segmentTotalMins[secId])}
                  </span>
                </div>
                {renderTree(segmentTaskMins[secId], segmentTotalMins[secId])}
              </div>
            ))}
          </div>
        )}
      </div>

      <DatePickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        currentGy={new Date(selectedDate).getFullYear()}
        currentGm={new Date(selectedDate).getMonth() + 1}
        currentGd={new Date(selectedDate).getDate()}
        onSelect={(y, m, d) => {
          handleDateSelect(`${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`);
        }}
      />

      <MultiWeekSelectModal
        isOpen={isMultiWeekModalOpen}
        onClose={() => setIsMultiWeekModalOpen(false)}
        year={currentYear}
        availableWeeks={yearWeeks52}
        selectedWeekNumbers={selectedWeekNumbers}
        onChangeSelectedWeeks={(weekNumbers) => setSelectedWeekNumbers(weekNumbers)}
      />

      <ShareWeeklyReportModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        weekLabel={
          activeSelectedWeeks.length === 1
            ? `هفته ${toPersianDigits(activeSelectedWeeks[0].weekNumber)}: ${activeSelectedWeeks[0].title || ''}`
            : `${toPersianDigits(activeSelectedWeeks.length)} هفته انتخابی (${toPersianDigits(currentYear)})`
        }
        weekNumber={activeSelectedWeeks[0]?.weekNumber || 1}
        jalaliYear={currentYear}
        startDate={targetDates[0] || todayStr}
        endDate={targetDates[targetDates.length - 1] || todayStr}
        summary={{
          totalExecutedMins: Math.round(globalExecutedTotalMins),
          totalPlannedMins: Math.round(globalPlannedTotalMins),
          realizationRate,
          activeTasksCount,
          wrappersBreakdown: shareWrappersBreakdown,
        }}
      />
    </div>
  );
}
