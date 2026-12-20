const fs = require('fs');

const code = `import React, { useState, useMemo } from 'react';
import { useAppStore, CategoryType, categoryTypeLabels, categorySortOrder } from '../store';
import { BarChart3, Clock, CheckCircle2, RotateCcw, Calendar as CalIcon, ChevronLeft, ChevronRight, CheckSquare } from 'lucide-react';
import { DatePickerModal } from '../components/Modals';
import { cn } from '../lib/utils';
import { format, subDays, addDays } from 'date-fns';

const categoryColors = [
  { id: 'red', hex: '#EF4444', bg: '#FEF2F2', border: '#FCA5A5' },
  { id: 'orange', hex: '#F97316', bg: '#FFF7ED', border: '#FDBA74' },
  { id: 'yellow', hex: '#EAB308', bg: '#FEFCE8', border: '#FDE047' },
  { id: 'green', hex: '#22C55E', bg: '#F0FDF4', border: '#86EFAC' },
  { id: 'blue', hex: '#3B82F6', bg: '#EFF6FF', border: '#93C5FD' },
  { id: 'indigo', hex: '#6366F1', bg: '#EEF2FF', border: '#C4B5FD' },
  { id: 'gray', hex: '#6B7280', bg: '#F9FAFB', border: '#D1D5DB' }
];

export function ReportsPage() {
  const { dayPlans, tasks, categories: rawCategories, reportsDate, setReportsDate } = useAppStore();
  
  const getTehranDate = () => {
    const str = new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' });
    return new Date(str);
  };
  const nowTehran = getTehranDate();
  const todayStr = format(nowTehran, 'yyyy-MM-dd');

  const [selectedDate, setSelectedDate] = useState<string>(reportsDate || todayStr);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [reportMode, setReportMode] = useState<'daily' | 'weekly'>('daily');

  // Handle cross-tab state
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
    if (m > 0) str += \`\${str ? ' و ' : ''}\${m} دقیقه\`;
    if (!str) str = '۰ دقیقه';
    return str;
  };

  // Build target dates array
  const targetDates = useMemo(() => {
    if (reportMode === 'daily') return [selectedDate];
    
    // For weekly, we find the Saturday of this week in Shamsi
    // We can just iterate backwards to find Saturday
    const d = new Date(selectedDate);
    // Find weekday offset for Shamsi (Sat=0, Sun=1... Fri=6)
    const getShamsiWeekday = (date: Date) => (date.getDay() + 1) % 7;
    const offset = getShamsiWeekday(d);
    const startOfWeek = subDays(d, offset);
    
    const dates = [];
    for(let i=0; i<7; i++) {
      dates.push(format(addDays(startOfWeek, i), 'yyyy-MM-dd'));
    }
    return dates;
  }, [selectedDate, reportMode]);

  // Analyze time
  let totalMins = 0;
  const taskMins: Record<string, number> = {};

  targetDates.forEach(dateStr => {
    const plan = dayPlans[dateStr];
    if (plan) {
      plan.sections.forEach(sec => {
        sec.slots.forEach(slot => {
          const isDone = slot.isCompleted || !!slot.executedTaskId;
          const mins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
          
          if (isDone && mins > 0) {
            totalMins += mins;
            if (slot.executedTaskId) {
              taskMins[slot.executedTaskId] = (taskMins[slot.executedTaskId] || 0) + mins;
            }
          }
        });
      });
    }
  });

  // Build Hierarchy
  // parent -> children mapping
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

  const getRecursiveMins = (taskId: string): number => {
    let sum = taskMins[taskId] || 0;
    (childrenMap[taskId] || []).forEach(child => {
      sum += getRecursiveMins(child.id);
    });
    return sum;
  };

  const renderTaskRow = (taskId: string, depth: number) => {
    const t = tasks.find(x => x.id === taskId);
    if (!t) return null;
    const selfMins = taskMins[taskId] || 0;
    const branchMins = getRecursiveMins(taskId);
    
    if (branchMins === 0) return null; // hide inactive branches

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
        {(childrenMap[taskId] || []).map(child => renderTaskRow(child.id, depth + 1))}
      </div>
    );
  };

  const untrackedMins = reportMode === 'daily' ? (24 * 60) - totalMins : (7 * 24 * 60) - totalMins;

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="bg-[#FDFDFD] px-6 py-6 sticky top-0 z-10 border-b border-[#EEEEEE] flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-serif italic font-light text-[#1A1A1A] mb-1">گزارشات</h1>
          <div className="flex gap-2">
            <button 
              onClick={() => setReportMode('daily')}
              className={cn("text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded transition-colors border", reportMode === 'daily' ? "bg-black text-white border-black" : "bg-white text-[#717171] border-[#EEE]")}
            >
              روزانه
            </button>
            <button 
              onClick={() => setReportMode('weekly')}
              className={cn("text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded transition-colors border", reportMode === 'weekly' ? "bg-black text-white border-black" : "bg-white text-[#717171] border-[#EEE]")}
            >
              هفتگی
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <div className="text-left flex flex-col items-end">
            <span className="text-xs font-bold text-[#1A1A1A]">
              {reportMode === 'daily' ? (selectedDate === todayStr ? 'امروز' : selectedDate) : 'هفته انتخابی'}
            </span>
            {reportMode === 'weekly' && (
              <span className="text-[9px] text-[#717171]">{targetDates[0]} الی {targetDates[6]}</span>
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
            <div className="text-black font-bold text-xs">{formatTimeBlock(totalMins)}</div>
          </div>
          <div className="flex-1 bg-[#FAFAFA] p-2 rounded border border-[#EEE] text-center shadow-sm opacity-80">
            <div className="text-[#888] font-bold uppercase mb-0.5">خالی / پایش نشده</div>
            <div className="text-[#888] font-bold text-xs">{formatTimeBlock(untrackedMins)}</div>
          </div>
        </div>

        {totalMins > 0 ? (
          <div className="space-y-3">
            <h3 className="text-[10px] font-bold text-[#888] uppercase tracking-widest px-1">به تفکیک پروژه‌ها (سلسله‌مراتب)</h3>
            
            {categories.map(cat => {
              const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
              const catMins = catRoots.reduce((sum, r) => sum + getRecursiveMins(r.id), 0);
              
              if (catMins === 0) return null;

              const theme = categoryColors.find(c => c.id === cat.color) || categoryColors[6];
              const catTypeStr = categoryTypeLabels[cat.type];

              return (
                <div key={cat.id} className="rounded border shadow-sm overflow-hidden" style={{ borderColor: theme.border }}>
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
                    {catRoots.map(t => renderTaskRow(t.id, 0))}
                  </div>
                </div>
              );
            })}
            
            {/* Uncategorized tasks */}
            {(() => {
              const uncatRoots = rootTasks.filter(t => !t.categoryId);
              const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id), 0);
              
              if (uncatMins === 0) return null;
              
              return (
                <div className="rounded border border-[#D1D5DB] shadow-sm overflow-hidden">
                  <div className="p-2 flex justify-between items-center bg-[#F9FAFB]">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#6B7280]"></div>
                      <h4 className="font-bold text-xs text-[#6B7280]">بدون دسته</h4>
                    </div>
                    <div className="font-bold text-xs bg-white/50 px-2 py-0.5 rounded text-[#6B7280]">
                      {formatTimeBlock(uncatMins)}
                    </div>
                  </div>
                  <div className="bg-white p-2">
                    {uncatRoots.map(t => renderTaskRow(t.id, 0))}
                  </div>
                </div>
              )
            })()}

          </div>
        ) : (
          <div className="text-center py-12 text-[#AAA] border border-dashed border-[#CCC] rounded mt-4 text-xs">
            فعالیتی در این بازه ثبت نشده است.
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
