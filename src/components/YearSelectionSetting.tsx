import React, { useState, useMemo } from 'react';
import { useAppStore } from '../store';
import { toPersianDigits } from '../lib/utils';
import { Calendar, Check, Search, ChevronRight, ChevronLeft, Sparkles, CalendarDays, ListFilter } from 'lucide-react';
import { cn } from '../lib/utils';
import { FirstWeekPickerModal } from './FirstWeekPickerModal';
import { getDefaultYearStartSaturday, toJalaliFromGregorianStr, JALALI_MONTH_NAMES } from '../lib/annualWeeks';

export function YearSelectionSetting() {
  const { selectedYear, setSelectedYear, annualStartDate, setAnnualStartDate } = useAppStore();
  const currentYear = selectedYear || 1405;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDecade, setSelectedDecade] = useState<number>(() => Math.floor(currentYear / 10) * 10);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isWeekModalOpen, setIsWeekModalOpen] = useState(false);

  // All years from 1400 to 1500 (inclusive)
  const allYears = useMemo(() => {
    const list: number[] = [];
    for (let y = 1400; y <= 1500; y++) {
      list.push(y);
    }
    return list;
  }, []);

  // Decades from 1400 to 1490, plus 1500
  const decades = useMemo(() => {
    const decs: number[] = [];
    for (let d = 1400; d <= 1500; d += 10) {
      decs.push(d);
    }
    return decs;
  }, []);

  const handleSelectYear = (year: number) => {
    setSelectedYear(year);
    // If no annualStartDate or annualStartDate doesn't belong to selected year, update default
    const defaultStart = getDefaultYearStartSaturday(year);
    setAnnualStartDate(defaultStart);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const activeFirstWeekInfo = useMemo(() => {
    if (!annualStartDate) return null;
    const j = toJalaliFromGregorianStr(annualStartDate);
    const mName = JALALI_MONTH_NAMES[j.jm - 1];
    return {
      dateStr: annualStartDate,
      jalaliText: `${toPersianDigits(j.jd)} ${mName} ${toPersianDigits(j.jy)}`,
      monthName: mName,
      day: j.jd,
      year: j.jy
    };
  }, [annualStartDate]);

  const filteredYears = useMemo(() => {
    if (!searchQuery.trim()) {
      // Filter by active decade
      if (selectedDecade === 1500) {
        return [1500];
      }
      return allYears.filter(y => y >= selectedDecade && y < selectedDecade + 10);
    }

    const clean = searchQuery.trim().replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString());
    return allYears.filter(y => y.toString().includes(clean));
  }, [allYears, searchQuery, selectedDecade]);

  return (
    <div className="space-y-4">
      {/* Active Year & First Week Control Card */}
      <div className="bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3.5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-gray-900">
                  سال {toPersianDigits(currentYear)}
                </span>
                <span className="text-[10px] font-medium text-violet-700 bg-violet-50 px-2 py-0.5 rounded border border-violet-100">
                  سال مبنا
                </span>
                {savedNotice && (
                  <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    ذخیره شد
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                مبنای محاسبات، گزارش‌ها و هفته‌های کاری برنامه
              </p>
            </div>
          </div>

          {/* Quick Year Controls */}
          <div className="flex items-center gap-1.5 self-stretch sm:self-auto justify-end">
            <button
              type="button"
              disabled={currentYear <= 1400}
              onClick={() => handleSelectYear(currentYear - 1)}
              className="px-2.5 py-1.5 text-xs font-medium bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
            >
              <ChevronRight className="w-3.5 h-3.5" />
              {toPersianDigits(Math.max(1400, currentYear - 1))}
            </button>
            <div className="w-32">
              <select
                value={currentYear}
                onChange={(e) => handleSelectYear(Number(e.target.value))}
                className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-800 outline-none focus:border-violet-600 cursor-pointer"
              >
                {allYears.map(y => (
                  <option key={y} value={y}>
                    سال {toPersianDigits(y)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={currentYear >= 1500}
              onClick={() => handleSelectYear(currentYear + 1)}
              className="px-2.5 py-1.5 text-xs font-medium bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
            >
              {toPersianDigits(Math.min(1500, currentYear + 1))}
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* First Week Row */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></div>
            <div className="text-xs">
              <span className="text-gray-500">هفته اول سال:</span>{' '}
              <strong className="text-gray-900 font-semibold mr-1">
                {activeFirstWeekInfo ? `شنبه ${activeFirstWeekInfo.jalaliText}` : 'تعیین نشده'}
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsWeekModalOpen(true)}
            className="text-xs text-indigo-600 hover:text-indigo-800 font-medium px-3 py-1.5 bg-indigo-50/70 hover:bg-indigo-100/70 rounded-lg transition-colors flex items-center gap-1.5 self-stretch sm:self-auto justify-center"
          >
            <ListFilter className="w-3.5 h-3.5" />
            تغییر هفته اول سال
          </button>
        </div>
      </div>

      {/* Grid of Years */}
      <div className="bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <h3 className="font-semibold text-xs text-gray-900">
            انتخاب سال از جدول (۱۴۰۰ تا ۱۵۰۰)
          </h3>

          {/* Search Input */}
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="جستجوی سال..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-md pr-8 pl-3 py-1 text-xs text-gray-800 outline-none focus:border-black transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-[11px] text-gray-400 hover:text-black absolute left-2 top-1/2 -translate-y-1/2"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Decade Selector Tabs (when not searching) */}
        {!searchQuery && (
          <div className="flex flex-wrap gap-1 border-b border-gray-100 pb-3">
            {decades.map(dec => {
              const isSelected = selectedDecade === dec;
              const containsActive = currentYear >= dec && currentYear < dec + 10;
              return (
                <button
                  key={dec}
                  type="button"
                  onClick={() => setSelectedDecade(dec)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs transition-colors relative",
                    isSelected
                      ? "bg-black text-white font-semibold"
                      : "bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200/70"
                  )}
                >
                  دهه {toPersianDigits(dec)}
                  {containsActive && (
                    <span className={cn(
                      "w-1.5 h-1.5 rounded-full inline-block mr-1",
                      isSelected ? "bg-violet-300" : "bg-violet-600"
                    )} />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Years Grid */}
        <div className="pt-1">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {filteredYears.map(year => {
              const isSelected = year === currentYear;
              return (
                <button
                  key={year}
                  type="button"
                  onClick={() => handleSelectYear(year)}
                  className={cn(
                    "p-2.5 rounded-lg border text-right flex items-center justify-between transition-colors",
                    isSelected
                      ? "bg-black text-white border-black shadow-xs font-bold"
                      : "bg-white hover:bg-gray-50 border-gray-200 text-gray-800"
                  )}
                >
                  <span className="text-xs">
                    سال {toPersianDigits(year)}
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-white" />
                  )}
                </button>
              );
            })}
          </div>

          {filteredYears.length === 0 && (
            <div className="text-center py-6 text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
              هیچ سالی یافت نشد.
            </div>
          )}
        </div>
      </div>

      {/* Note on Future Expansion */}
      <div className="bg-amber-50/60 border border-amber-200/60 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900 leading-relaxed">
        <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold">هماهنگی هفته اول با سال فعال:</strong>
          <p className="mt-1 text-amber-800/90">
            هفته اول انتخابی شما به عنوان مبنای ۵۲ هفته سال {toPersianDigits(currentYear)} عمل می‌کند و در بخش گزارشات تجمیعی هفتگی و برنامه‌ریزی سالانه استفاده می‌شود.
          </p>
        </div>
      </div>

      {/* First Week Picker Modal */}
      <FirstWeekPickerModal
        isOpen={isWeekModalOpen}
        onClose={() => setIsWeekModalOpen(false)}
        year={currentYear}
        currentStartDate={annualStartDate}
        onSelectStartDate={(date) => {
          setAnnualStartDate(date);
          setSavedNotice(true);
          setTimeout(() => setSavedNotice(false), 2500);
        }}
      />
    </div>
  );
}
