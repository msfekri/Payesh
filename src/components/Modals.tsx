import React, { useState, useEffect, useMemo } from 'react';
import { useAppStore, Task } from '../store';
import { X, Search, ChevronRight, ChevronLeft, Plus, Pencil, CalendarDays, RotateCcw, FileText, FolderTree } from 'lucide-react';
import { cn, toPersianDigits } from '../lib/utils';
import * as jalaali from 'jalaali-js';
import { generate52WeeksFromAnchor, getDefaultYearStartSaturday } from '../lib/annualWeeks';

interface DatePickerModalProps { isOpen: boolean; onClose: () => void; currentGy: number; currentGm: number; currentGd: number; onSelect: (y: number, m: number, d: number) => void; }

export function DatePickerModal({ isOpen, onClose, currentGy, currentGm, currentGd, onSelect }: DatePickerModalProps) {
  const { selectedYear, annualStartDate } = useAppStore();
  const baseYear = selectedYear || 1405;

  const [jy, setJy] = useState(1402);
  const [jm, setJm] = useState(1);
  const [jd, setJd] = useState(1);

  // Today in Tehran time zone
  const todayInfo = useMemo(() => {
    const tehranStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
    const [gy, gm, gd] = tehranStr.split('-').map(Number);
    const j = jalaali.toJalaali(gy, gm, gd);
    return { gy, gm, gd, jy: j.jy, jm: j.jm, jd: j.jd };
  }, [isOpen]);

  // Tomorrow in Tehran time zone
  const tomorrowInfo = useMemo(() => {
    const d = new Date(todayInfo.gy, todayInfo.gm - 1, todayInfo.gd);
    d.setDate(d.getDate() + 1);
    const gy = d.getFullYear();
    const gm = d.getMonth() + 1;
    const gd = d.getDate();
    const j = jalaali.toJalaali(gy, gm, gd);
    return { gy, gm, gd, jy: j.jy, jm: j.jm, jd: j.jd };
  }, [todayInfo]);

  useEffect(() => {
    if (isOpen) {
      const j = jalaali.toJalaali(currentGy, currentGm, currentGd);
      setJy(j.jy);
      setJm(j.jm);
      setJd(j.jd);
    }
  }, [isOpen, currentGy, currentGm, currentGd]);

  // Selected year 52 weeks
  const anchorStartDate = annualStartDate || getDefaultYearStartSaturday(baseYear);
  const yearWeeks52 = useMemo(() => generate52WeeksFromAnchor(anchorStartDate), [anchorStartDate]);

  const months = [
    'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
  ];
  
  const weekDays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

  const daysInMonth = jalaali.jalaaliMonthLength(jy, jm);
  const firstDayGregorian = jalaali.toGregorian(jy, jm, 1);
  const firstDayDate = new Date(firstDayGregorian.gy, firstDayGregorian.gm - 1, firstDayGregorian.gd);
  const startDayIndex = (firstDayDate.getDay() + 1) % 7; // 0 for Saturday, 1 for Sunday, ..., 6 for Friday
  const row0Sat = new Date(firstDayDate);
  row0Sat.setDate(row0Sat.getDate() - startDayIndex);

  // Month week rows
  const weekRows = useMemo(() => {
    const totalCells = startDayIndex + daysInMonth;
    const numRows = Math.ceil(totalCells / 7);
    const rows = [];

    let prevWeeksCache: any = null;
    let nextWeeksCache: any = null;

    for (let r = 0; r < numRows; r++) {
      const rowSat = new Date(row0Sat);
      rowSat.setDate(rowSat.getDate() + r * 7);
      const satStr = `${rowSat.getFullYear()}-${(rowSat.getMonth() + 1).toString().padStart(2, '0')}-${rowSat.getDate().toString().padStart(2, '0')}`;

      const days: (number | null)[] = [];
      for (let c = 0; c < 7; c++) {
        const cellIndex = r * 7 + c;
        const dayNumber = cellIndex - startDayIndex + 1;
        if (dayNumber >= 1 && dayNumber <= daysInMonth) {
          days.push(dayNumber);
        } else {
          days.push(null);
        }
      }

      // Check match in selected year weeks (weeks 1..52)
      const matchCur = yearWeeks52.find(w => w.startDate === satStr || (satStr >= w.startDate && satStr <= w.endDate));
      if (matchCur) {
        rows.push({
          weekNumber: matchCur.weekNumber,
          yearCategory: 'selected_year' as const,
          yearLabel: `سال انتخابی (${toPersianDigits(baseYear)})`,
          badgeLabel: `هفته ${toPersianDigits(matchCur.weekNumber)}`,
          fullTitle: `هفته ${toPersianDigits(matchCur.weekNumber)} سال ${toPersianDigits(baseYear)} (${matchCur.title})`,
          days
        });
      } else if (satStr < anchorStartDate) {
        // Previous year
        const prevYear = jy < baseYear ? jy : baseYear - 1;
        if (!prevWeeksCache) {
          prevWeeksCache = generate52WeeksFromAnchor(getDefaultYearStartSaturday(prevYear));
        }
        const matchPrev = prevWeeksCache.find((w: any) => w.startDate === satStr || (satStr >= w.startDate && satStr <= w.endDate));
        const wNum = matchPrev ? matchPrev.weekNumber : Math.max(1, 52 - Math.floor((new Date(anchorStartDate).getTime() - rowSat.getTime()) / (7 * 86400000)));
        rows.push({
          weekNumber: wNum,
          yearCategory: 'prev_year' as const,
          yearLabel: `سال قبل (${toPersianDigits(prevYear)})`,
          badgeLabel: `هـ ${toPersianDigits(wNum)} (قبل)`,
          fullTitle: `هفته ${toPersianDigits(wNum)} سال قبل (${toPersianDigits(prevYear)})`,
          days
        });
      } else {
        // Next year
        const nextYear = jy > baseYear ? jy : baseYear + 1;
        if (!nextWeeksCache) {
          nextWeeksCache = generate52WeeksFromAnchor(getDefaultYearStartSaturday(nextYear));
        }
        const matchNext = nextWeeksCache.find((w: any) => w.startDate === satStr || (satStr >= w.startDate && satStr <= w.endDate));
        const wNum = matchNext ? matchNext.weekNumber : Math.min(52, 1 + Math.floor((rowSat.getTime() - new Date(yearWeeks52[51].endDate).getTime()) / (7 * 86400000)));
        rows.push({
          weekNumber: wNum,
          yearCategory: 'next_year' as const,
          yearLabel: `سال بعد (${toPersianDigits(nextYear)})`,
          badgeLabel: `هـ ${toPersianDigits(wNum)} (بعد)`,
          fullTitle: `هفته ${toPersianDigits(wNum)} سال بعد (${toPersianDigits(nextYear)})`,
          days
        });
      }
    }
    return rows;
  }, [jy, jm, daysInMonth, startDayIndex, yearWeeks52, anchorStartDate, baseYear]);

  if (!isOpen) return null;

  const handlePrevMonth = () => {
    if (jm === 1) {
      setJm(12);
      setJy(jy - 1);
    } else {
      setJm(jm - 1);
    }
  };

  const handleNextMonth = () => {
    if (jm === 12) {
      setJm(1);
      setJy(jy + 1);
    } else {
      setJm(jm + 1);
    }
  };

  const isCurrentYear = jy === baseYear;
  const isPastYear = jy < baseYear;
  const isFutureYear = jy > baseYear;

  // Selected date comparison
  const selectedJ = jalaali.toJalaali(currentGy, currentGm, currentGd);

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-sm sm:max-w-md bg-[#FDFDFD] rounded-2xl p-4 sm:p-5 shadow-2xl border border-[#EEEEEE]" dir="rtl">
        {/* Modal Header */}
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <CalendarDays className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold tracking-wide text-[#1A1A1A]">انتخاب تاریخ</h2>
          </div>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded-full transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Year Status / Context Badge */}
        <div className="flex items-center justify-between mb-3 px-1 py-1.5 bg-gray-50/80 rounded-lg border border-gray-100 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-gray-500 font-medium">وضعیت سال:</span>
            {isCurrentYear ? (
              <span className="text-[10px] font-bold text-violet-700 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-full">
                سال انتخابی ({toPersianDigits(baseYear)})
              </span>
            ) : isPastYear ? (
              <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                سال قبل ({toPersianDigits(jy)})
              </span>
            ) : (
              <span className="text-[10px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full">
                سال بعد ({toPersianDigits(jy)})
              </span>
            )}
          </div>

          {!isCurrentYear && (
            <button
              type="button"
              onClick={() => setJy(baseYear)}
              className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 transition-colors hover:underline"
              title={`بازگشت به سال مبنا (${toPersianDigits(baseYear)})`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>سال مبنا ({toPersianDigits(baseYear)})</span>
            </button>
          )}
        </div>
        
        {/* Month & Year Navigation */}
        <div className="flex justify-between items-center mb-3 px-2">
          <button 
            type="button"
            onClick={handlePrevMonth} 
            className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-700 transition-colors"
            title="ماه قبل"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-sm text-gray-900">
              {months[jm - 1]}
            </span>
            <span className="font-bold text-sm text-gray-900">
              {toPersianDigits(jy)}
            </span>
          </div>

          <button 
            type="button"
            onClick={handleNextMonth} 
            className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-700 transition-colors"
            title="ماه بعد"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Days of Week Header with Week column */}
        <div className="flex items-center pb-2 mb-1.5 border-b border-gray-100 text-center">
          <div className="w-14 sm:w-16 shrink-0 text-[10px] font-bold text-gray-400">هفته</div>
          <div className="flex-1 grid grid-cols-7 text-center">
            {weekDays.map(wd => (
              <div key={wd} className="text-[10px] font-bold text-gray-400">{wd}</div>
            ))}
          </div>
        </div>

        {/* Weeks & Days Grid */}
        <div className="space-y-1">
          {weekRows.map((row, rIdx) => (
            <div 
              key={rIdx} 
              className={cn(
                "flex items-center py-0.5 rounded-lg transition-colors",
                row.yearCategory === 'selected_year' 
                  ? "hover:bg-violet-50/20" 
                  : row.yearCategory === 'prev_year' 
                  ? "bg-amber-50/20 hover:bg-amber-50/40 border-r-2 border-r-amber-400" 
                  : "bg-sky-50/20 hover:bg-sky-50/40 border-r-2 border-r-sky-400"
              )}
            >
              {/* Week Number Badge */}
              <div className="w-14 sm:w-16 shrink-0 flex items-center justify-center pl-1">
                <span 
                  title={row.fullTitle}
                  className={cn(
                    "text-[9px] px-1 py-0.5 rounded border leading-tight text-center truncate max-w-full block transition-colors",
                    row.yearCategory === 'selected_year' 
                      ? "bg-violet-50 text-violet-800 border-violet-200 font-bold" 
                      : row.yearCategory === 'prev_year' 
                      ? "bg-amber-50 text-amber-800 border-amber-300 font-medium" 
                      : "bg-sky-50 text-sky-800 border-sky-300 font-medium"
                  )}
                >
                  {row.badgeLabel}
                </span>
              </div>

              {/* 7 Days */}
              <div className="flex-1 grid grid-cols-7 gap-y-1 text-center">
                {row.days.map((day, dIdx) => {
                  if (day === null) {
                    return <div key={dIdx} className="w-7 h-7 sm:w-8 sm:h-8 mx-auto" />;
                  }

                  const isSelected = selectedJ.jy === jy && selectedJ.jm === jm && selectedJ.jd === day;
                  const isToday = todayInfo.jy === jy && todayInfo.jm === jm && todayInfo.jd === day;

                  return (
                    <button
                      key={dIdx}
                      type="button"
                      onClick={() => {
                        const g = jalaali.toGregorian(jy, jm, day);
                        onSelect(g.gy, g.gm, g.gd);
                        onClose();
                      }}
                      title={isToday ? `امروز (${toPersianDigits(day)} ${months[jm - 1]})` : undefined}
                      className={cn(
                        "w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-full text-xs mx-auto transition-all relative font-medium",
                        // Distinct outline / ring / color for Today
                        isToday && !isSelected && "border-2 border-blue-600 bg-blue-50/90 text-blue-800 font-black ring-2 ring-blue-400/40 shadow-xs",
                        isToday && isSelected && "bg-black text-white font-black ring-2 ring-blue-500 ring-offset-2 border-2 border-blue-400 shadow-md",
                        isSelected && !isToday && "bg-black text-white font-bold shadow-xs",
                        !isSelected && !isToday && "hover:bg-gray-200 text-gray-700"
                      )}
                    >
                      {toPersianDigits(day)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        
        {/* Quick Action Buttons: Today and Tomorrow */}
        <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-gray-100">
          <button
            type="button"
            onClick={() => {
              onSelect(todayInfo.gy, todayInfo.gm, todayInfo.gd);
              onClose();
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors shadow-2xs"
            title="انتخاب تاریخ امروز"
          >
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
            <span>امروز ({toPersianDigits(todayInfo.jd)} {months[todayInfo.jm - 1]})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelect(tomorrowInfo.gy, tomorrowInfo.gm, tomorrowInfo.gd);
              onClose();
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-bold bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 transition-colors shadow-2xs"
            title="انتخاب تاریخ فردا"
          >
            <span className="w-2 h-2 rounded-full bg-violet-600"></span>
            <span>فردا ({toPersianDigits(tomorrowInfo.jd)} {months[tomorrowInfo.jm - 1]})</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface TaskSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (taskId: string) => void;
  title?: string;
}

export function TaskSelectModal({ isOpen, onClose, onSelect, title = "انتخاب تسک" }: TaskSelectModalProps) {
  const { tasks, setGlobalNavToTasks } = useAppStore();
  const [search, setSearch] = useState('');
  const [showAddOptions, setShowAddOptions] = useState(false);

  if (!isOpen) return null;

  const filteredTasks = tasks.filter(t => !t.isArchived && t.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="fixed inset-0 z-[300] flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 max-h-[80vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">{title}</h2>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="relative mb-4">
          <Search className="w-4 h-4 absolute right-3 top-3 text-[#AAA]" />
          <input 
            type="text" 
            placeholder="جستجو..." 
            className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded py-2.5 pr-9 pl-4 outline-none focus:border-black focus:ring-1 focus:ring-black text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <div className="mb-4">
          {!showAddOptions ? (
            <button 
              onClick={() => setShowAddOptions(true)}
              className="w-full flex items-center justify-center gap-2 py-2 text-xs font-bold uppercase tracking-widest border border-dashed border-[#CCC] rounded text-[#717171] hover:text-black hover:border-black transition-colors"
            >
              <Plus className="w-4 h-4" /> تعریف تسک جدید
            </button>
          ) : (
            <div className="flex gap-2">
              <button 
                onClick={() => { setGlobalNavToTasks({ isRoutine: false }); onClose(); setShowAddOptions(false); }}
                className="flex-1 py-2 text-xs font-bold uppercase tracking-widest bg-black text-white rounded hover:bg-gray-800 transition-colors"
              >
                پروژه
              </button>
              <button 
                onClick={() => { setGlobalNavToTasks({ isRoutine: true }); onClose(); setShowAddOptions(false); }}
                className="flex-1 py-2 text-xs font-bold uppercase tracking-widest bg-white text-black border border-black rounded hover:bg-gray-50 transition-colors"
              >
                روتین
              </button>
            </div>
          )}
        </div>

        <div className="overflow-y-auto flex-1 -mx-2 px-2">
          {filteredTasks.length === 0 ? (
            <p className="text-center text-[#AAA] py-10 text-xs uppercase tracking-widest border border-dashed border-[#CCC] rounded m-2">تسکی یافت نشد</p>
          ) : (
            <div className="space-y-2">
              {filteredTasks.map(task => (
                <div key={task.id} className="w-full flex border border-[#E5E5E5] rounded overflow-hidden hover:border-black hover:bg-[#FAFAFA] transition-colors group">
                  <button
                    onClick={() => {
                      onSelect(task.id);
                      onClose();
                    }}
                    className="flex-1 text-right p-3"
                  >
                    <p className="font-medium text-sm text-[#1A1A1A]">{task.title}</p>
                    <p className="text-[9px] text-[#717171] mt-1.5 uppercase tracking-widest font-bold">
                      {task.isDetailed ? 'تسک خرد' : 'پروژه'} 
                      {task.effortType !== 'none' && ` - ${
                        task.effortType === 'focused' ? 'متمرکز' :
                        task.effortType === 'light' ? 'سبک' :
                        task.effortType === 'short' ? 'کوتاه' : ''
                      }`}
                    </p>
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setGlobalNavToTasks({ editTaskId: task.id });
                      onClose();
                    }}
                    className="px-3 border-r border-[#E5E5E5] flex items-center justify-center text-[#AAA] hover:text-black hover:bg-[#F0F0F0] transition-colors group-hover:border-black"
                    title="ویرایش تسک"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface TimeSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (minutes: number) => void;
}

export function TimeSelectModal({ isOpen, onClose, onSelect }: TimeSelectModalProps) {
  if (!isOpen) return null;

  const times = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 max-h-[80vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">زمان (دقیقه)</h2>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="grid grid-cols-4 gap-3 overflow-y-auto">
          {times.map(t => (
            <button
              key={t}
              onClick={() => {
                onSelect(t);
                onClose();
              }}
              className="py-3 px-2 rounded border border-[#E5E5E5] bg-white text-[#1A1A1A] font-mono text-sm hover:border-black hover:bg-black hover:text-white transition-colors"
            >
              {toPersianDigits(t)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface PlannedTimeSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (minutes: number | undefined) => void;
  currentMinutes?: number;
  isCustomSet?: boolean;
}

export function PlannedTimeSelectModal({ 
  isOpen, 
  onClose, 
  onSelect, 
  currentMinutes,
  isCustomSet
}: PlannedTimeSelectModalProps) {
  const [customInput, setCustomInput] = useState('');

  if (!isOpen) return null;

  const times = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(customInput, 10);
    if (!isNaN(val) && val > 0) {
      onSelect(val);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 max-h-[85vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">زمان برنامه‌ریزی (دقیقه)</h2>
            <p className="text-[10px] text-gray-500 mt-0.5">مدت زمان پیش‌بینی شده برای این کار</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Current status info */}
        <div className="flex items-center justify-between bg-gray-50 p-2.5 rounded border border-gray-200 mb-4 text-xs">
          <span className="text-gray-600 font-medium">زمان فعلی نمایش:</span>
          <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
            {currentMinutes !== undefined ? `${toPersianDigits(currentMinutes)} دقیقه` : 'نامشخص'}
            {isCustomSet ? ' (دستی)' : ' (پیش‌فرض الگوریتم)'}
          </span>
        </div>
        
        {/* Numbers grid - exactly like execution box */}
        <div className="grid grid-cols-4 gap-2.5 overflow-y-auto mb-4">
          {times.map(t => {
            const isSelected = isCustomSet && currentMinutes === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  onSelect(t);
                  onClose();
                }}
                className={cn(
                  "py-2.5 px-2 rounded border font-mono text-sm transition-all",
                  isSelected
                    ? "bg-black text-white border-black font-bold shadow-sm ring-2 ring-black/20"
                    : "border-[#E5E5E5] bg-white text-[#1A1A1A] hover:border-black hover:bg-black hover:text-white"
                )}
              >
                {toPersianDigits(t)}
              </button>
            );
          })}
        </div>

        {/* Custom input */}
        <form onSubmit={handleCustomSubmit} className="flex gap-2 mb-3">
          <input
            type="number"
            min="1"
            max="1440"
            placeholder="یا وارد کردن دقیقه دلخواه..."
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            className="flex-1 px-3 py-2 text-xs border border-gray-300 rounded outline-none focus:border-black font-mono"
          />
          <button
            type="submit"
            disabled={!customInput || isNaN(Number(customInput))}
            className="px-4 py-2 bg-gray-800 hover:bg-black text-white text-xs font-bold rounded disabled:opacity-40 transition-colors"
          >
            ثبت
          </button>
        </form>

        {/* Reset to Default Algorithm */}
        <button
          type="button"
          onClick={() => {
            onSelect(undefined);
            onClose();
          }}
          className="w-full py-2.5 px-3 rounded border border-dashed border-gray-300 hover:border-red-400 bg-gray-50 hover:bg-red-50 text-gray-700 hover:text-red-700 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>بازنشانی به حالت خودکار (الگوریتم پیش‌فرض)</span>
        </button>
      </div>
    </div>
  );
}

interface QualitySelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (quality: 'bad' | 'medium' | 'good') => void;
}

export function QualitySelectModal({ isOpen, onClose, onSelect }: QualitySelectModalProps) {
  if (!isOpen) return null;

  const qualities = [
    { value: 'bad' as const, label: 'بد', color: 'text-red-600 bg-red-50 border-red-200 hover:bg-red-600 hover:text-white hover:border-red-600' },
    { value: 'medium' as const, label: 'متوسط', color: 'text-yellow-600 bg-yellow-50 border-yellow-200 hover:bg-yellow-500 hover:text-white hover:border-yellow-500' },
    { value: 'good' as const, label: 'خوب', color: 'text-green-600 bg-green-50 border-green-200 hover:bg-green-600 hover:text-white hover:border-green-600' }
  ];

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">کیفیت انجام</h2>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="grid grid-cols-3 gap-3">
          {qualities.map(q => (
            <button
              key={q.value}
              onClick={() => {
                onSelect(q.value);
                onClose();
              }}
              className={cn(
                "py-4 px-2 rounded border font-bold text-sm transition-colors",
                q.color
              )}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}


interface CategorySelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (categoryId: string) => void;
}
export function CategorySelectModal({ isOpen, onClose, onSelect }: CategorySelectModalProps) {
  const { categories, workDomains: storeDomains, domainWrappers: storeWrappers } = useAppStore();
  const [search, setSearch] = useState('');
  if (!isOpen) return null;

  const workDomains = storeDomains && storeDomains.length > 0 ? storeDomains : [];
  const domainWrappers = storeWrappers && storeWrappers.length > 0 ? storeWrappers : [];

  const searchLower = search.toLowerCase().trim();
  const filtered = categories.filter(c => {
    if (!searchLower) return true;
    const dom = workDomains.find(d => d.id === c.type);
    const wrap = dom ? domainWrappers.find(w => (w.domainIds || []).includes(dom.id)) : null;
    return (
      c.name.toLowerCase().includes(searchLower) ||
      (dom && dom.name.toLowerCase().includes(searchLower)) ||
      (wrap && wrap.name.toLowerCase().includes(searchLower))
    );
  });

  // Group filtered categories by wrapper and domain
  const assignedDomainIds = new Set<string>();
  const wrapperGroups = domainWrappers.map(wrap => {
    const wrapDomains = workDomains.filter(d => (wrap.domainIds || []).includes(d.id));
    wrapDomains.forEach(d => assignedDomainIds.add(d.id));

    const domainItems = wrapDomains.map(dom => {
      const domCats = filtered.filter(c => c.type === dom.id);
      return { domain: dom, categories: domCats };
    }).filter(di => di.categories.length > 0);

    return {
      wrapper: wrap,
      domainItems,
      totalCats: domainItems.reduce((acc, di) => acc + di.categories.length, 0)
    };
  }).filter(wg => wg.totalCats > 0);

  const independentDomains = workDomains
    .filter(d => !assignedDomainIds.has(d.id))
    .map(dom => {
      const domCats = filtered.filter(c => c.type === dom.id);
      return { domain: dom, categories: domCats };
    }).filter(di => di.categories.length > 0);

  const uncategorizedDomains = filtered.filter(c => !workDomains.some(d => d.id === c.type));

  return (
    <div className="fixed inset-0 z-[300] flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded-xl p-5 max-h-[85vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">انتخاب دسته‌بندی پروژه</h2>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="relative mb-4">
          <Search className="w-4 h-4 absolute right-3 top-3 text-[#AAA]" />
          <input 
            type="text" 
            placeholder="جستجو در نام پروژه، حوزه یا رپر..." 
            className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded-lg py-2.5 pr-9 pl-4 outline-none focus:border-black focus:ring-1 focus:ring-black text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="overflow-y-auto flex-1 -mx-2 px-2 space-y-4">
          <button
            onClick={() => { onSelect('null'); onClose(); }}
            className="w-full text-right p-3 rounded-lg border border-[#E5E5E5] hover:border-black hover:bg-[#FAFAFA] transition-colors"
          >
            <p className="font-medium text-sm text-[#888]">بدون دسته‌بندی (پروژه آزاد)</p>
          </button>

          {filtered.length === 0 ? (
            <p className="text-center text-[#AAA] py-8 text-xs uppercase tracking-widest border border-dashed border-[#CCC] rounded-lg">دسته‌بندی‌ای یافت نشد</p>
          ) : (
            <>
              {/* Wrappers */}
              {wrapperGroups.map(({ wrapper, domainItems }) => (
                <div key={wrapper.id} className="border border-gray-200/90 rounded-xl overflow-hidden bg-white shadow-xs">
                  <div 
                    className="px-3 py-2 flex items-center justify-between border-b"
                    style={{ backgroundColor: `${wrapper.color}12`, borderColor: `${wrapper.color}35` }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: wrapper.color }} />
                      <span className="font-bold text-xs" style={{ color: wrapper.color }}>
                        {wrapper.name}
                      </span>
                    </div>
                  </div>
                  <div className="p-2.5 space-y-3">
                    {domainItems.map(({ domain, categories: domCats }) => (
                      <div key={domain.id} className="space-y-1.5">
                        <div className="flex items-center gap-1.5 px-1">
                          <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: domain.color }} />
                          <span className="text-[11px] font-bold" style={{ color: domain.color }}>
                            {domain.name}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 pr-2">
                          {domCats.map(c => (
                            <button
                              key={c.id}
                              onClick={() => { onSelect(c.id); onClose(); }}
                              className="w-full text-right p-2 rounded-lg border border-gray-100 hover:border-gray-400 hover:bg-gray-50/80 transition-colors flex items-center justify-between gap-2 group"
                            >
                              <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                                <span className="font-medium text-xs text-gray-900 group-hover:text-black">{c.name}</span>
                              </div>
                              <span className="text-[10px] text-gray-400 px-1.5 py-0.5 rounded bg-gray-50 border border-gray-100">
                                {domain.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* Independent Domains */}
              {independentDomains.map(({ domain, categories: domCats }) => (
                <div key={domain.id} className="border border-gray-200/90 rounded-xl overflow-hidden bg-white shadow-xs">
                  <div 
                    className="px-3 py-2 flex items-center justify-between border-b"
                    style={{ backgroundColor: `${domain.color}12`, borderColor: `${domain.color}35` }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: domain.color }} />
                      <span className="font-bold text-xs" style={{ color: domain.color }}>
                        {domain.name}
                      </span>
                    </div>
                  </div>
                  <div className="p-2.5 grid grid-cols-1 gap-1.5">
                    {domCats.map(c => (
                      <button
                        key={c.id}
                        onClick={() => { onSelect(c.id); onClose(); }}
                        className="w-full text-right p-2 rounded-lg border border-gray-100 hover:border-gray-400 hover:bg-gray-50/80 transition-colors flex items-center gap-2"
                      >
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                        <span className="font-medium text-xs text-gray-900">{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {/* Uncategorized Domains */}
              {uncategorizedDomains.length > 0 && (
                <div className="border border-gray-200/90 rounded-xl overflow-hidden bg-white p-2.5 space-y-1.5">
                  <span className="text-[11px] font-bold text-gray-600 px-1 block">سایر دسته‌ها</span>
                  {uncategorizedDomains.map(c => (
                    <button
                      key={c.id}
                      onClick={() => { onSelect(c.id); onClose(); }}
                      className="w-full text-right p-2 rounded-lg border border-gray-100 hover:border-gray-400 hover:bg-gray-50/80 transition-colors flex items-center gap-2"
                    >
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                      <span className="font-medium text-xs text-gray-900">{c.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface ParentTaskSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (taskId: string) => void;
  currentTaskId?: string | null;
  categoryId?: string | null;
  isRoutine?: boolean;
}
export function ParentTaskSelectModal({ isOpen, onClose, onSelect, currentTaskId, categoryId, isRoutine = false }: ParentTaskSelectModalProps) {
  const { tasks } = useAppStore();
  const [search, setSearch] = useState('');
  if (!isOpen) return null;
  
  // Exclude current task and its descendants to prevent circular loops
  const getDescendants = (id: string, visited = new Set<string>()): Set<string> => {
    if (visited.has(id)) return visited;
    visited.add(id);
    tasks.filter(t => t.parentId === id).forEach(child => getDescendants(child.id, visited));
    return visited;
  };
  
  const excludedIds = currentTaskId ? getDescendants(currentTaskId) : new Set<string>();
  
  const isValidParent = (t: any) => {
    if (t.isArchived) return false;
    if (excludedIds.has(t.id)) return false;
    if (t.isDetailed) return false;
    if (t.isRoutine !== isRoutine) return false;
    if (categoryId && categoryId !== 'null' && t.categoryId !== categoryId) return false;
    return true;
  };

  // Basic tree rendering
  const rootTasks = tasks.filter(t => !t.parentId && isValidParent(t));
  const filteredTasks = tasks.filter(t => isValidParent(t) && t.title.toLowerCase().includes(search.toLowerCase()));

  const renderTreeTask = (task: any, depth = 0) => {
    const children = tasks.filter(t => t.parentId === task.id && isValidParent(t));
    return (
      <div key={task.id} className="w-full">
        <button
          onClick={() => { onSelect(task.id); onClose(); }}
          className="w-full text-right p-2 rounded hover:bg-[#FAFAFA] transition-colors border-b border-[#F0F0F0] last:border-0"
          style={{ paddingRight: `${depth * 16 + 8}px` }}
        >
          <p className="font-medium text-sm text-[#1A1A1A]">{task.title}</p>
        </button>
        {children.length > 0 && (
          <div className="flex flex-col border-r border-[#EEEEEE] mr-2">
            {children.map(child => renderTreeTask(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 max-h-[80vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">انتخاب تسک مادر</h2>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="relative mb-6">
          <Search className="w-4 h-4 absolute right-3 top-3 text-[#AAA]" />
          <input 
            type="text" 
            placeholder="جستجو..." 
            className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded py-2.5 pr-9 pl-4 outline-none focus:border-black focus:ring-1 focus:ring-black text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="overflow-y-auto flex-1 -mx-2 px-2">
           <div className="space-y-1 mb-2">
              <button
                onClick={() => { onSelect('null'); onClose(); }}
                className="w-full text-right p-3 rounded border border-[#E5E5E5] hover:border-black hover:bg-[#FAFAFA] transition-colors"
              >
                <p className="font-medium text-sm text-[#888]">بدون مادر (پروژه اصلی)</p>
              </button>
           </div>
          
          {search.trim() !== '' ? (
            filteredTasks.length === 0 ? (
              <p className="text-center text-[#AAA] py-10 text-xs uppercase tracking-widest border border-dashed border-[#CCC] rounded m-2">تسکی یافت نشد</p>
            ) : (
              <div className="space-y-2">
                {filteredTasks.map(t => (
                  <button
                    key={t.id}
                    onClick={() => { onSelect(t.id); onClose(); }}
                    className="w-full text-right p-3 rounded border border-[#E5E5E5] hover:border-black hover:bg-[#FAFAFA] transition-colors"
                  >
                    <p className="font-medium text-sm text-[#1A1A1A]">{t.title}</p>
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="border border-[#E5E5E5] rounded p-1">
               {rootTasks.map(t => renderTreeTask(t, 0))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export interface TaskDescriptionModalProps {
  task: any;
  parentPath?: string | null;
  onClose: () => void;
  onSaveDescription: (newDesc: string) => void;
}

export function TaskDescriptionModal({ task, parentPath, onClose, onSaveDescription }: TaskDescriptionModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [descValue, setDescValue] = useState(task.description || '');

  const handleSave = () => {
    onSaveDescription(descValue.trim());
    setIsEditing(false);
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white rounded-2xl p-5 shadow-2xl border border-gray-100 flex flex-col max-h-[85vh] text-right" dir="rtl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-100">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
              <FileText className="w-4 h-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <h3 className="font-bold text-sm text-[#1A1A1A] leading-snug break-words">{task.title}</h3>
              {parentPath && (
                <p className="text-[10px] text-gray-500 mt-1 truncate flex items-center gap-1 font-medium">
                  <FolderTree className="w-2.5 h-2.5 opacity-60 shrink-0" />
                  <span>{parentPath}</span>
                </p>
              )}
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="py-4 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-500">توضیحات و یادداشت تسک</span>
            {!isEditing && (
              <button
                type="button"
                onClick={() => {
                  setDescValue(task.description || '');
                  setIsEditing(true);
                }}
                className="text-[11px] text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium transition-colors hover:underline"
              >
                <Pencil className="w-3 h-3" />
                <span>{task.description?.trim() ? 'ویرایش توضیحات' : '+ افزودن توضیحات'}</span>
              </button>
            )}
          </div>

          {isEditing ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={descValue}
                onChange={(e) => setDescValue(e.target.value)}
                rows={6}
                autoFocus
                placeholder="توضیحات یا یادداشت‌های این تسک را اینجا بنویسید..."
                className="w-full bg-gray-50 border border-blue-400 rounded-xl p-3 text-xs leading-relaxed outline-none focus:ring-2 focus:ring-blue-100 resize-none text-gray-900"
              />
              <div className="flex justify-end gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-4 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors shadow-xs"
                >
                  ذخیره توضیحات
                </button>
              </div>
            </div>
          ) : (
            <div>
              {task.description && task.description.trim() ? (
                <div className="p-3.5 bg-gray-50/80 rounded-xl border border-gray-100 text-xs leading-relaxed text-gray-800 whitespace-pre-wrap select-text max-h-[260px] overflow-y-auto">
                  {task.description}
                </div>
              ) : (
                <div className="text-center py-8 px-4 bg-gray-50/60 rounded-xl border border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 text-gray-400">
                  <FileText className="w-8 h-8 text-gray-300 stroke-1" />
                  <span className="text-xs font-bold text-gray-600">توضیحات ندارد</span>
                  <span className="text-[10px] text-gray-400">برای این تسک هیچ توضیحاتی ثبت نشده است.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-gray-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg transition-colors text-center"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
