import React, { useMemo } from 'react';
import { useAppStore, Quality } from '../store';
import { X, Clock, CalendarDays, CheckCircle2, TrendingUp, Sparkles, Award } from 'lucide-react';
import { toPersianDigits, cn } from '../lib/utils';
import { toJalaliFromGregorianStr, JALALI_MONTH_NAMES } from '../lib/annualWeeks';
import { getIranianDayOfWeek, WEEKDAY_NAMES_FA } from '../lib/recurrence';

interface TaskExecutionHistoryModalProps {
  taskId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function TaskExecutionHistoryModal({ taskId, isOpen, onClose }: TaskExecutionHistoryModalProps) {
  const { tasks, categories, dayPlans } = useAppStore();

  const task = useMemo(() => {
    if (!taskId) return null;
    return tasks.find(t => t.id === taskId) || null;
  }, [tasks, taskId]);

  const category = useMemo(() => {
    if (!task || !task.categoryId) return null;
    return categories.find(c => c.id === task.categoryId) || null;
  }, [task, categories]);

  // Aggregate execution and routine instance records across all historical day plans
  const historyData = useMemo(() => {
    if (!taskId) {
      return { records: [], totalMinutes: 0, totalDays: 0, completedCount: 0 };
    }

    const recordsMap: Record<string, {
      date: string;
      executedMinutes: number;
      plannedMinutes: number;
      slotCount: number;
      qualities: Quality[];
      isRoutineCompleted?: boolean;
      hasRoutineInstance?: boolean;
    }> = {};

    Object.entries(dayPlans || {}).forEach(([dateStr, plan]) => {
      let executedMins = 0;
      let plannedMins = 0;
      let slotCount = 0;
      const qualities: Quality[] = [];

      plan.sections.forEach(sec => {
        sec.slots.forEach(slot => {
          if (slot.executedTaskId === taskId) {
            const m = slot.timeSpentMinutes || 15;
            executedMins += m;
            slotCount++;
            if (slot.quality) qualities.push(slot.quality);
          }
          if (slot.plannedTaskId === taskId) {
            plannedMins += slot.plannedMinutes || 15;
          }
        });
      });

      const routineInst = plan.routineInstances?.find(ri => ri.taskId === taskId);
      const hasRoutine = !!routineInst;
      const isRoutineCompleted = routineInst?.isCompleted;
      if (routineInst?.timeSpentMinutes) {
        executedMins = Math.max(executedMins, routineInst.timeSpentMinutes);
      }

      if (executedMins > 0 || plannedMins > 0 || hasRoutine) {
        recordsMap[dateStr] = {
          date: dateStr,
          executedMinutes: executedMins,
          plannedMinutes: plannedMins,
          slotCount,
          qualities,
          hasRoutineInstance: hasRoutine,
          isRoutineCompleted
        };
      }
    });

    const records = Object.values(recordsMap).sort((a, b) => b.date.localeCompare(a.date));
    const totalMinutes = records.reduce((sum, r) => sum + r.executedMinutes, 0);
    const completedCount = records.filter(r => r.isRoutineCompleted || (r.slotCount > 0 && r.executedMinutes > 0)).length;

    return {
      records,
      totalMinutes,
      totalDays: records.length,
      completedCount
    };
  }, [taskId, dayPlans]);

  if (!isOpen || !task) return null;

  const formatHoursMinutes = (mins: number) => {
    if (mins === 0) return '۰ دقیقه';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${toPersianDigits(h)} ساعت و ${toPersianDigits(m)} دقیقه`;
    if (h > 0) return `${toPersianDigits(h)} ساعت`;
    return `${toPersianDigits(m)} دقیقه`;
  };

  const formatJalaliDisplay = (dateStr: string) => {
    try {
      const { jy, jm, jd } = toJalaliFromGregorianStr(dateStr);
      const dayName = WEEKDAY_NAMES_FA[getIranianDayOfWeek(dateStr)] || '';
      const monthName = JALALI_MONTH_NAMES[jm - 1] || '';
      return `${dayName}، ${toPersianDigits(jd)} ${monthName} ${toPersianDigits(jy)}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col max-h-[88vh] text-right overflow-hidden" dir="rtl">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-start justify-between gap-3 bg-[#FCFCFD]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 border border-purple-100 flex items-center justify-center shrink-0 shadow-2xs">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-sm sm:text-base text-gray-900 truncate">
                  {task.title}
                </h3>
                {task.isRoutine && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                    روتین
                  </span>
                )}
                {category && (
                  <span 
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: `${category.color}20`, color: category.color }}
                  >
                    {category.name}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500 mt-0.5">
                سوابق اجرا و زمان‌های ثبت‌شده در طول تاریخ
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aggregate Stats Cards */}
        <div className="p-4 bg-gradient-to-r from-purple-50/40 via-indigo-50/30 to-blue-50/20 border-b border-gray-100 grid grid-cols-3 gap-2 text-center">
          <div className="bg-white/80 backdrop-blur-xs p-2.5 rounded-xl border border-purple-100/80 shadow-2xs">
            <span className="text-[10px] text-gray-500 font-medium block">مجموع زمان کارکرد</span>
            <span className="font-mono text-xs sm:text-sm font-black text-purple-900 block mt-0.5">
              {formatHoursMinutes(historyData.totalMinutes)}
            </span>
          </div>
          <div className="bg-white/80 backdrop-blur-xs p-2.5 rounded-xl border border-indigo-100/80 shadow-2xs">
            <span className="text-[10px] text-gray-500 font-medium block">تعداد روزهای فعال</span>
            <span className="font-mono text-xs sm:text-sm font-black text-indigo-900 block mt-0.5">
              {toPersianDigits(historyData.totalDays)} روز
            </span>
          </div>
          <div className="bg-white/80 backdrop-blur-xs p-2.5 rounded-xl border border-emerald-100/80 shadow-2xs">
            <span className="text-[10px] text-gray-500 font-medium block">دفعات تکمیل‌شده</span>
            <span className="font-mono text-xs sm:text-sm font-black text-emerald-900 block mt-0.5">
              {toPersianDigits(historyData.completedCount)} بار
            </span>
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {historyData.records.length === 0 ? (
            <div className="text-center py-12 px-4 bg-gray-50/60 rounded-xl border border-dashed border-gray-200 flex flex-col items-center justify-center gap-2">
              <Clock className="w-8 h-8 text-gray-300 stroke-1" />
              <span className="text-xs font-bold text-gray-600">هنوز سابقه کاری ثبت نشده است</span>
              <p className="text-[10px] text-gray-400 max-w-xs leading-relaxed">
                با تخصیص این تسک در ساعات برنامه یا تکمیل اینستنس‌های روزانه آن در سررسید، سوابق به صورت خودکار پایش می‌شوند.
              </p>
            </div>
          ) : (
            historyData.records.map((rec) => (
              <div 
                key={rec.date}
                className="bg-white border border-gray-200/90 rounded-xl p-3 shadow-2xs hover:border-gray-300 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                    rec.isRoutineCompleted || rec.executedMinutes > 0
                      ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                      : "bg-gray-100 text-gray-400"
                  )}>
                    {rec.isRoutineCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <CalendarDays className="w-4 h-4 text-gray-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-gray-900 block truncate">
                      {formatJalaliDisplay(rec.date)}
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-gray-500 flex-wrap">
                      {rec.slotCount > 0 && (
                        <span>{toPersianDigits(rec.slotCount)} اسلات ساعتی</span>
                      )}
                      {rec.hasRoutineInstance && (
                        <span className={cn(
                          "px-1.5 py-0.2 rounded text-[9px] font-bold",
                          rec.isRoutineCompleted ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                        )}>
                          {rec.isRoutineCompleted ? 'روتین انجام شده' : 'روتین در جریان'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <span className="font-mono text-xs font-black text-purple-700">
                    {formatHoursMinutes(rec.executedMinutes || rec.plannedMinutes)}
                  </span>
                  {rec.qualities.length > 0 && (
                    <span className="text-[9px] font-bold text-gray-400 mt-0.5">
                      کیفیت: {rec.qualities.map(q => q === 'good' ? 'خوب' : q === 'medium' ? 'متوسط' : 'ضعیف').join('، ')}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-gray-100 bg-gray-50/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 text-xs font-bold bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-lg transition-colors"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
