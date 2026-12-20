const fs = require('fs');

const code = `import React, { useState, useMemo } from 'react';
import { useAppStore, CategoryType, categoryTypeLabels, categorySortOrder } from '../store';
import { BarChart3, Clock, CheckCircle2, RotateCcw, Calendar as CalIcon, ChevronLeft, ChevronRight, CheckSquare, Layers, Clock4 } from 'lucide-react';
import { DatePickerModal } from '../components/Modals';
import { cn, formatJalaali, toPersianDigits } from '../lib/utils';
import { format, subDays, addDays } from 'date-fns';

const categoryColors = [
  { id: 'c1', hex: '#EF4444', bg: '#FEF2F2', border: '#FCA5A5' },
  { id: 'c2', hex: '#F97316', bg: '#FFF7ED', border: '#FDBA74' },
  { id: 'c3', hex: '#F59E0B', bg: '#FFFBEB', border: '#FCD34D' },
  { id: 'c4', hex: '#10B981', bg: '#ECFDF5', border: '#6EE7B7' },
  { id: 'c5', hex: '#06B6D4', bg: '#ECFEFF', border: '#67E8F9' },
  { id: 'c6', hex: '#3B82F6', bg: '#EFF6FF', border: '#93C5FD' },
  { id: 'c7', hex: '#6366F1', bg: '#EEF2FF', border: '#A5B4FC' },
  { id: 'c8', hex: '#8B5CF6', bg: '#F5F3FF', border: '#C4B5FD' },
  { id: 'c9', hex: '#D946EF', bg: '#FDF4FF', border: '#F0ABFC' },
  { id: 'c10', hex: '#F43F5E', bg: '#FFF1F2', border: '#FDA4AF' },
];

export function ReportsPage() {
  const { tasks, rawCategories = [], dayPlans, reportsDate, setReportsDate } = useAppStore(state => ({
    tasks: state.tasks,
    rawCategories: state.categories,
    dayPlans: state.dayPlans,
    reportsDate: state.reportsDate,
    setReportsDate: state.setReportsDate
  }));

  const nowTehran = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
  const todayStr = format(nowTehran, 'yyyy-MM-dd');
  const [selectedDate, setSelectedDate] = useState<string>(reportsDate || todayStr);
  const [reportMode, setReportMode] = useState<'daily' | 'weekly'>('daily');
  const [viewMode, setViewMode] = useState<'grouped' | 'segments'>('grouped');
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  const handleDateSelect = (d: string) => {
    setSelectedDate(d);
    setReportsDate(d);
  };

  const categories = [...rawCategories].sort((a, b) => (categorySortOrder[a.type] || 99) - (categorySortOrder[b.type] || 99));

  const formatTimeBlock = (minutes: number) => {
    const roundedMins = Math.round(minutes / 15) * 15;
    const h = Math.floor(roundedMins / 60);
    const m = roundedMins % 60;
    let str = '';
    if (h > 0) str += \`\${h} ساعت\`;
    if (m > 0) str += (str ? ' و ' : '') + \`\${m} دقیقه\`;
    if (!str) return toPersianDigits('0 دقیقه');
    return toPersianDigits(str);
  };

  const targetDates = useMemo(() => {
    if (reportMode === 'daily') return [selectedDate];
    const d = new Date(selectedDate);
    const day = d.getDay();
    const offset = day === 6 ? 0 : day + 1; // 6 is Saturday
    const startOfWeek = subDays(d, offset);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      dates.push(format(addDays(startOfWeek, i), 'yyyy-MM-dd'));
    }
    return dates;
  }, [selectedDate, reportMode]);

  // Global time analysis
  let globalTotalMins = 0;
  const globalTaskMins: Record<string, number> = {};
  
  // Segmented time analysis
  const segmentTaskMins: Record<string, Record<string, number>> = {
    'sec-0': {}, 'sec-1': {}, 'sec-2': {}, 'sec-3': {}
  };
  const segmentTotalMins: Record<string, number> = {
    'sec-0': 0, 'sec-1': 0, 'sec-2': 0, 'sec-3': 0
  };

  targetDates.forEach(dateStr => {
    const plan = dayPlans[dateStr];
    if (plan) {
      plan.sections.forEach(sec => {
        sec.slots.forEach(slot => {
          const isDone = slot.isCompleted || !!slot.executedTaskId;
          const mins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
          
          if (isDone && mins > 0) {
            globalTotalMins += mins;
            if (segmentTotalMins[sec.id] !== undefined) {
              segmentTotalMins[sec.id] += mins;
            }
            if (slot.executedTaskId) {
              globalTaskMins[slot.executedTaskId] = (globalTaskMins[slot.executedTaskId] || 0) + mins;
              if (segmentTaskMins[sec.id]) {
                segmentTaskMins[sec.id][slot.executedTaskId] = (segmentTaskMins[sec.id][slot.executedTaskId] || 0) + mins;
              }
            }
          }
        });
      });
    }
  });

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

  const renderTaskRow = (taskId: string, currentTaskMins: Record<string, number>, depth: number, visited = new Set<string>()) => {
    if (visited.size > 50) return null;
    if (visited.has(taskId)) return null;
    visited.add(taskId);
    const t = tasks.find(x => x.id === taskId);
    if (!t) return null;
    const selfMins = currentTaskMins[taskId] || 0;
    const branchMins = getRecursiveMins(taskId, currentTaskMins);
    
    if (branchMins === 0) return null;
    return (
      <div key={taskId} className="text-[11px] border-b border-dashed border-[#EEE] last:border-0">
        <div className="flex justify-between items-center py-1.5 hover:bg-[#F9FAFB] px-1 rounded transition-colors" style={{ paddingRight: \`\${depth * 12 + 4}px\` }}>
          <div className="flex items-center gap-1.5">
            {depth === 0 ? <CheckSquare className="w-3 h-3 text-[#AAA]" /> : <div className="w-1.5 h-1.5 rounded-full bg-[#CCC]"></div>}
            <span className={cn("text-[#1A1A1A]", depth === 0 ? "font-bold" : "font-medium")}>
              {t.title}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {selfMins > 0 && depth > 0 && <span className="text-[9px] text-[#888] bg-[#F0F0F0] px-1 rounded" title="زمان اختصاصی همین تسک">{formatTimeBlock(selfMins)}</span>}
            <span className="font-bold text-[#1A1A1A]">{formatTimeBlock(branchMins)}</span>
          </div>
        </div>
        {(childrenMap[taskId] || []).map(child => renderTaskRow(child.id, currentTaskMins, depth + 1, new Set(visited)))}
      </div>
    );
  };

  const renderCategoryBlock = (cat: any, currentTaskMins: Record<string, number>) => {
    const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
    const catMins = catRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    if (catMins === 0) return null;
    const theme = categoryColors.find(c => c.id === cat.color) || categoryColors[6];
    const catTypeStr = categoryTypeLabels[cat.type as CategoryType];
    return (
      <div key={cat.id} className="rounded border shadow-sm overflow-hidden mb-3" style={{ borderColor: theme.border }}>
        <div className="p-2 flex justify-between items-center" style={{ backgroundColor: theme.bg }}>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.hex }}></div>
            <h4 className="font-bold text-xs" style={{ color: theme.hex }}>{cat.name} <span className="text-[9px] opacity-70">({catTypeStr})</span></h4>
          </div>
          <div className="font-bold text-xs bg-white/50 px-2 py-0.5 rounded" style={{ color: theme.hex }}>
            {formatTimeBlock(catMins)}
          </div>
        </div>
        <div className="bg-white p-2">
          {catRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0))}
        </div>
      </div>
    );
  };

  const renderTree = (currentTaskMins: Record<string, number>, totalMins: number) => {
    if (totalMins === 0) {
      return (
        <div className="text-center py-8 text-[#AAA] border border-dashed border-[#CCC] rounded mt-2 text-xs">
          فعالیتی در این بخش ثبت نشده است.
        </div>
      );
    }

    // Group categories by Super-Type:
    // Professional = scientific + work
    // General = general
    // Personal = personal
    // Waste = waste
    // Uncategorized
    
    const getCatGroupMins = (types: string[]) => {
      let sum = 0;
      categories.filter(c => types.includes(c.type)).forEach(cat => {
        const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
        sum += catRoots.reduce((s, r) => s + getRecursiveMins(r.id, currentTaskMins), 0);
      });
      return sum;
    };

    const profMins = getCatGroupMins(['scientific', 'work']);
    const genMins = getCatGroupMins(['general']);
    const perMins = getCatGroupMins(['personal']);
    const wasMins = getCatGroupMins(['waste']);

    const uncatRoots = rootTasks.filter(t => !t.categoryId);
    const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);

    const renderSuperGroup = (title: string, types: string[], mins: number, colorClass: string, bgClass: string, borderClass: string) => {
      if (mins === 0) return null;
      return (
        <div className={\`mb-6 border-2 rounded-lg overflow-hidden \${borderClass}\`}>
          <div className={\`px-3 py-2 flex justify-between items-center \${bgClass} border-b \${borderClass}\`}>
            <span className={\`font-black text-sm \${colorClass}\`}>{title}</span>
            <span className={\`font-bold text-xs \${colorClass}\`}>{formatTimeBlock(mins)}</span>
          </div>
          <div className="p-3 bg-white">
            {categories.filter(c => types.includes(c.type)).map(cat => renderCategoryBlock(cat, currentTaskMins))}
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-4">
        {renderSuperGroup("حرفه‌ای (علمی و کاری)", ['scientific', 'work'], profMins, "text-blue-700", "bg-blue-50", "border-blue-100")}
        {renderSuperGroup("عمومی", ['general'], genMins, "text-emerald-700", "bg-emerald-50", "border-emerald-100")}
        {renderSuperGroup("شخصی", ['personal'], perMins, "text-amber-700", "bg-amber-50", "border-amber-100")}
        {renderSuperGroup("اتلاف", ['waste'], wasMins, "text-red-700", "bg-red-50", "border-red-100")}
        
        {uncatMins > 0 && (
          <div className="mb-6 border-2 border-gray-200 rounded-lg overflow-hidden">
            <div className="px-3 py-2 flex justify-between items-center bg-gray-100 border-b border-gray-200">
              <span className="font-black text-sm text-gray-700">بدون دسته</span>
              <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
            </div>
            <div className="p-3 bg-white">
              <div className="rounded border border-[#D1D5DB] shadow-sm overflow-hidden mb-3">
                <div className="bg-white p-2">
                  {uncatRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const untrackedMins = reportMode === 'daily' ? (24 * 60) - globalTotalMins : (7 * 24 * 60) - globalTotalMins;
  
  const segmentLabels = {
    'sec-0': 'بامداد (۰۰:۰۰ تا ۰۶:۰۰)',
    'sec-1': 'صبح (۰۶:۰۰ تا ۱۲:۰۰)',
    'sec-2': 'عصر (۱۲:۰۰ تا ۱۸:۰۰)',
    'sec-3': 'شب (۱۸:۰۰ تا ۲۴:۰۰)'
  };

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="bg-[#FDFDFD] px-6 py-6 sticky top-0 z-10 border-b border-[#EEEEEE] flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-serif italic font-light text-[#1A1A1A] mb-1">گزارشات</h1>
          <div className="flex gap-2">
            <button 
              onClick={() => {
                setReportMode('daily');
              }}
              className={cn("text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded transition-colors border", reportMode === 'daily' ? "bg-black text-white border-black" : "bg-white text-[#717171] border-[#EEE]")}
            >
              روزانه
            </button>
            <button 
              onClick={() => {
                setReportMode('weekly');
                setViewMode('grouped');
              }}
              className={cn("text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded transition-colors border", reportMode === 'weekly' ? "bg-black text-white border-black" : "bg-white text-[#717171] border-[#EEE]")}
            >
              هفتگی
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <div className="text-left flex flex-col items-end">
            <span className="text-xs font-bold text-[#1A1A1A]">
              {reportMode === 'daily' ? (selectedDate === todayStr ? 'امروز (' + formatJalaali(selectedDate) + ')' : formatJalaali(selectedDate)) : 'هفته انتخابی'}
            </span>
            {reportMode === 'weekly' && (
              <span className="text-[9px] text-[#717171]">{formatJalaali(targetDates[0])} الی {formatJalaali(targetDates[6])}</span>
            )}
          </div>
          <button 
            onClick={() => setIsDatePickerOpen(true)}
            className="w-10 h-10 flex items-center justify-center bg-[#FAFAFA] border border-[#EEEEEE] rounded-full hover:border-[#CCC] transition-colors"
          >
            <CalIcon className="w-4 h-4 text-[#1A1A1A]" />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4 max-w-2xl mx-auto">
        <div className="flex gap-2 text-[10px]">
          <div className="flex-1 bg-white p-2 rounded border border-[#EEE] text-center shadow-sm">
            <div className="text-[#888] font-bold uppercase mb-0.5">ثبت شده</div>
            <div className="text-black font-bold text-xs">{formatTimeBlock(globalTotalMins)}</div>
          </div>
          <div className="flex-1 bg-[#FAFAFA] p-2 rounded border border-[#EEE] text-center shadow-sm opacity-80">
            <div className="text-[#888] font-bold uppercase mb-0.5">خالی / پایش نشده</div>
            <div className="text-[#888] font-bold text-xs">{formatTimeBlock(untrackedMins)}</div>
          </div>
        </div>
        
        {reportMode === 'daily' && (
          <div className="flex bg-[#F0F0F0] rounded p-1 w-full max-w-sm mx-auto mb-6">
            <button 
              onClick={() => setViewMode('grouped')}
              className={cn("flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-bold rounded transition-colors", viewMode === 'grouped' ? "bg-white text-black shadow-sm" : "text-[#888]")}
            >
              <Layers className="w-3 h-3" /> تجمیعی روز
            </button>
            <button 
              onClick={() => setViewMode('segments')}
              className={cn("flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-bold rounded transition-colors", viewMode === 'segments' ? "bg-white text-black shadow-sm" : "text-[#888]")}
            >
              <Clock4 className="w-3 h-3" /> مقطعی (بامداد تا شب)
            </button>
          </div>
        )}

        {viewMode === 'grouped' ? (
          renderTree(globalTaskMins, globalTotalMins)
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
          handleDateSelect(\`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`);
        }}
      />
    </div>
  );
}
`;

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
