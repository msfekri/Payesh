import React, { useState, useMemo } from 'react';
import { X, Search, Check, CheckSquare, Square, Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import { cn, toPersianDigits } from '../lib/utils';
import { YearWeekOption, JALALI_MONTH_NAMES } from '../lib/annualWeeks';

interface MultiWeekSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  year: number;
  availableWeeks: YearWeekOption[];
  selectedWeekNumbers: number[];
  onChangeSelectedWeeks: (weekNumbers: number[]) => void;
}

export function MultiWeekSelectModal({
  isOpen,
  onClose,
  year,
  availableWeeks,
  selectedWeekNumbers,
  onChangeSelectedWeeks
}: MultiWeekSelectModalProps) {
  const [search, setSearch] = useState('');
  const [activeMonthFilter, setActiveMonthFilter] = useState<number | 'all'>('all');

  const selectedSet = useMemo(() => new Set(selectedWeekNumbers), [selectedWeekNumbers]);

  const monthsList = useMemo(() => {
    return JALALI_MONTH_NAMES.map((name, i) => ({
      monthIndex: i + 1,
      monthName: name,
      weeks: availableWeeks.filter(w => w.monthIndex === i + 1)
    })).filter(m => m.weeks.length > 0);
  }, [availableWeeks]);

  if (!isOpen) return null;

  const filteredWeeks = availableWeeks.filter(w => {
    if (activeMonthFilter !== 'all' && w.monthIndex !== activeMonthFilter) {
      return false;
    }
    if (!search.trim()) return true;

    const normalized = search.trim().replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString());
    return (
      w.title.includes(search) ||
      w.monthName.includes(search) ||
      w.dateLabel.includes(search) ||
      w.weekNumber.toString().includes(normalized) ||
      w.startDate.includes(normalized)
    );
  });

  const handleToggleWeek = (weekNum: number) => {
    if (selectedSet.has(weekNum)) {
      if (selectedWeekNumbers.length <= 1) {
        // keep at least 1 week selected
        return;
      }
      onChangeSelectedWeeks(selectedWeekNumbers.filter(n => n !== weekNum));
    } else {
      const next = [...selectedWeekNumbers, weekNum].sort((a, b) => a - b);
      onChangeSelectedWeeks(next);
    }
  };

  const handleSelectAllFiltered = () => {
    const nextSet = new Set(selectedWeekNumbers);
    filteredWeeks.forEach(w => nextSet.add(w.weekNumber));
    onChangeSelectedWeeks(Array.from(nextSet).sort((a, b) => a - b));
  };

  const handleDeselectAllFiltered = () => {
    const filteredWeekNumbers = new Set(filteredWeeks.map(w => w.weekNumber));
    const remaining = selectedWeekNumbers.filter(n => !filteredWeekNumbers.has(n));
    if (remaining.length === 0) {
      // Keep first available week if all would be cleared
      onChangeSelectedWeeks([availableWeeks[0]?.weekNumber || 1]);
    } else {
      onChangeSelectedWeeks(remaining);
    }
  };

  const handleSelectContinuousRange = (startWeek: number, count: number) => {
    const range: number[] = [];
    for (let i = startWeek; i < startWeek + count && i <= 52; i++) {
      range.push(i);
    }
    if (range.length > 0) {
      onChangeSelectedWeeks(range);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-sm" dir="rtl">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white p-4 sm:p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold">انتخاب هفته‌های تجمیعی گزارش</h2>
                <span className="text-[11px] bg-violet-500/30 text-violet-200 px-2 py-0.5 rounded border border-violet-400/30 font-bold">
                  سال {toPersianDigits(year)}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-gray-300 mt-0.5">
                تعداد هفته‌های دلخواه (پشت‌سر‌هم یا مجزا) را تیک بزنید تا گزارش مجموع آنها محاسبه و نمایش داده شود.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Selection Shortcuts */}
        <div className="bg-gray-50 border-b border-gray-200 p-3 sm:px-5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-gray-500 ml-1">بسته‌های آماده:</span>
            <button
              type="button"
              onClick={() => handleSelectContinuousRange(1, 1)}
              className="px-2.5 py-1 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-100 font-medium text-[11px]"
            >
              هفته ۱
            </button>
            <button
              type="button"
              onClick={() => handleSelectContinuousRange(1, 4)}
              className="px-2.5 py-1 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-100 font-medium text-[11px]"
            >
              ۴ هفته اول
            </button>
            <button
              type="button"
              onClick={() => handleSelectContinuousRange(1, 8)}
              className="px-2.5 py-1 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-100 font-medium text-[11px]"
            >
              ۸ هفته اول
            </button>
            <button
              type="button"
              onClick={() => handleSelectContinuousRange(1, 12)}
              className="px-2.5 py-1 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-100 font-medium text-[11px]"
            >
              ۱۲ هفته (یک فصل)
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="text-indigo-600 hover:text-indigo-800 font-bold"
            >
              انتخاب همه این بخش
            </button>
            <span className="text-gray-300">|</span>
            <button
              type="button"
              onClick={handleDeselectAllFiltered}
              className="text-gray-500 hover:text-gray-700"
            >
              حذف همه این بخش
            </button>
          </div>
        </div>

        {/* Filter bar and Month Tabs */}
        <div className="p-3 sm:px-5 border-b border-gray-100 bg-white space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="جستجوی هفته بر اساس نام ماه یا شماره (مثلاً هفته دوم، تیر، هفته 5)..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-gray-200 rounded-lg pr-9 pl-4 py-1.5 text-xs text-gray-800 outline-none focus:border-black transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar text-xs">
            <button
              type="button"
              onClick={() => setActiveMonthFilter('all')}
              className={cn(
                "px-3 py-1 rounded-md text-xs shrink-0 transition-colors border",
                activeMonthFilter === 'all'
                  ? "bg-black text-white border-black font-bold"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
              )}
            >
              همه ماه‌ها ({toPersianDigits(availableWeeks.length)})
            </button>
            {monthsList.map(m => {
              const countSelected = m.weeks.filter(w => selectedSet.has(w.weekNumber)).length;
              return (
                <button
                  key={m.monthIndex}
                  type="button"
                  onClick={() => setActiveMonthFilter(m.monthIndex)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs shrink-0 transition-colors border relative",
                    activeMonthFilter === m.monthIndex
                      ? "bg-black text-white border-black font-bold"
                      : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
                  )}
                >
                  {m.monthName}
                  {countSelected > 0 && (
                    <span className={cn(
                      "mr-1 text-[10px] px-1 rounded-full",
                      activeMonthFilter === m.monthIndex ? "bg-white text-black" : "bg-indigo-100 text-indigo-700 font-bold"
                    )}>
                      {toPersianDigits(countSelected)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Weeks List */}
        <div className="p-3 sm:p-5 overflow-y-auto flex-1 custom-scrollbar space-y-2">
          {filteredWeeks.map(w => {
            const isSelected = selectedSet.has(w.weekNumber);
            return (
              <div
                key={w.weekNumber}
                onClick={() => handleToggleWeek(w.weekNumber)}
                className={cn(
                  "p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 select-none",
                  isSelected
                    ? "bg-indigo-50/70 border-indigo-500 shadow-xs ring-1 ring-indigo-500"
                    : "bg-white hover:bg-gray-50 border-gray-200"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-6 h-6 rounded-md flex items-center justify-center transition-colors shrink-0",
                    isSelected ? "bg-indigo-600 text-white" : "border border-gray-300 bg-white text-transparent"
                  )}>
                    <Check className="w-4 h-4" />
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-gray-900">
                        هفته {toPersianDigits(w.weekNumber)}: {w.title}
                      </span>
                      <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-medium">
                        {w.monthName}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      شنبه تا جمعه ({w.dateLabel})
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-mono text-gray-400 shrink-0" dir="ltr">
                  {w.startDate}
                </div>
              </div>
            );
          })}

          {filteredWeeks.length === 0 && (
            <div className="text-center py-10 text-xs text-gray-400 border border-dashed border-gray-200 rounded-xl">
              هیچ هفته‌ای مطابق با فیلتر یا جستجوی شما یافت نشد.
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="text-xs text-gray-700 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
            <span>
              <strong>{toPersianDigits(selectedWeekNumbers.length)}</strong> هفته انتخاب شده است
            </span>
          </div>

          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2 bg-black hover:bg-gray-800 text-white rounded-lg text-xs font-bold transition-colors shadow-sm"
            >
              تأیید و مشاهده گزارش
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
