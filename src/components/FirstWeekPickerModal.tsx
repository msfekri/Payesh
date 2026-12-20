import React, { useState, useMemo } from 'react';
import { X, Calendar, Search, Check, ChevronRight, ChevronLeft } from 'lucide-react';
import { cn, toPersianDigits } from '../lib/utils';
import { getYearCandidateWeeks, CandidateStartWeek } from '../lib/annualWeeks';

interface FirstWeekPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  year: number;
  currentStartDate: string | null;
  onSelectStartDate: (startDate: string) => void;
}

export function FirstWeekPickerModal({
  isOpen,
  onClose,
  year,
  currentStartDate,
  onSelectStartDate,
}: FirstWeekPickerModalProps) {
  const [search, setSearch] = useState('');
  const [activeMonthTab, setActiveMonthTab] = useState<number | 'all'>('all');

  const { months, allCandidates } = useMemo(() => {
    return getYearCandidateWeeks(year);
  }, [year]);

  if (!isOpen) return null;

  const filteredCandidates = allCandidates.filter(c => {
    if (activeMonthTab !== 'all' && c.monthIndex !== activeMonthTab) {
      return false;
    }
    if (!search.trim()) return true;

    const normalizedSearch = search.trim().replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString());
    return (
      c.title.includes(search) ||
      c.monthName.includes(search) ||
      c.dateLabel.includes(search) ||
      c.startDate.includes(normalizedSearch)
    );
  });

  const handleSelect = (cand: CandidateStartWeek) => {
    onSelectStartDate(cand.startDate);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-sm" dir="rtl">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white p-4 sm:p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold">
                انتخاب هفته اول سال {toPersianDigits(year)}
              </h2>
              <p className="text-[11px] sm:text-xs text-white/80 mt-0.5">
                یکی از هفته‌های زیر را به عنوان شروع سال و مبنای ۵۲ هفته آینده تعیین نمایید
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Tabs */}
        <div className="p-4 border-b border-gray-100 bg-gray-50/70 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="جستجو بر اساس ماه، هفته (مثلاً اردیبهشت، هفته اول)..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-lg pr-9 pl-4 py-2 text-xs text-gray-800 outline-none focus:border-violet-600 transition-colors"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="text-xs text-gray-400 hover:text-black absolute left-3 top-1/2 -translate-y-1/2"
              >
                پاک کردن
              </button>
            )}
          </div>

          {/* Month Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar text-xs">
            <button
              type="button"
              onClick={() => setActiveMonthTab('all')}
              className={cn(
                "px-3 py-1 rounded-md text-xs font-bold shrink-0 transition-colors border",
                activeMonthTab === 'all'
                  ? "bg-violet-600 text-white border-violet-600"
                  : "bg-white text-gray-600 hover:bg-gray-100 border-gray-200"
              )}
            >
              همه ماه‌ها
            </button>
            {months.map(m => (
              <button
                key={m.monthIndex}
                type="button"
                onClick={() => setActiveMonthTab(m.monthIndex)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium shrink-0 transition-colors border",
                  activeMonthTab === m.monthIndex
                    ? "bg-violet-600 text-white border-violet-600 font-bold"
                    : "bg-white text-gray-600 hover:bg-gray-100 border-gray-200"
                )}
              >
                {m.monthName} ({toPersianDigits(m.weeks.length)})
              </button>
            ))}
          </div>
        </div>

        {/* Weeks List */}
        <div className="p-4 overflow-y-auto flex-1 custom-scrollbar space-y-2.5">
          {filteredCandidates.map(cand => {
            const isSelected = cand.startDate === currentStartDate;
            return (
              <div
                key={cand.id}
                onClick={() => handleSelect(cand)}
                className={cn(
                  "p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 group",
                  isSelected
                    ? "bg-violet-50/80 border-violet-500 shadow-sm ring-1 ring-violet-500"
                    : "bg-white hover:bg-gray-50 border-gray-200 hover:border-violet-300"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 transition-colors",
                    isSelected
                      ? "bg-violet-600 text-white"
                      : "bg-gray-100 text-gray-700 group-hover:bg-violet-100 group-hover:text-violet-700"
                  )}>
                    {toPersianDigits(cand.monthIndex)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-gray-900 group-hover:text-violet-700">
                        {cand.title}
                      </span>
                      <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-medium">
                        ماه {cand.monthName}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 mt-1 flex items-center gap-2">
                      <span>شنبه ({toPersianDigits(cand.startJalali.jd)} {cand.monthName}) تا جمعه ({toPersianDigits(cand.endJalali.jd)} {JALALI_MONTH_NAMES[cand.endJalali.jm - 1]})</span>
                      <span className="text-gray-300">|</span>
                      <span className="text-[11px] font-mono text-gray-400" dir="ltr">{cand.startDate}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  {isSelected ? (
                    <span className="text-xs font-bold text-violet-700 bg-violet-100/80 px-3 py-1 rounded-lg flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      انتخاب فعلی
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="text-xs font-bold text-gray-600 group-hover:text-violet-700 bg-gray-50 group-hover:bg-violet-50 border border-gray-200 group-hover:border-violet-200 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      انتخاب به عنوان هفته اول
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {filteredCandidates.length === 0 && (
            <div className="text-center py-12 text-sm text-gray-400 border border-dashed border-gray-200 rounded-xl">
              هیچ هفته‌ای مطابق با جستجو یا فیلتر انتخابی پیدا نشد.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-gray-50 border-t border-gray-200 flex justify-between items-center text-xs text-gray-500">
          <span>تعداد هفته‌های موجود: {toPersianDigits(filteredCandidates.length)} هفته</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 font-bold transition-colors"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
const JALALI_MONTH_NAMES = [
  'فروردین', 'اردیبهشت', 'خرداد',
  'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر',
  'دی', 'بهمن', 'اسفند'
];
