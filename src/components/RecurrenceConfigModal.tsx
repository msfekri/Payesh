import React, { useState } from 'react';
import { TaskRecurrence, RecurrenceFrequency, WEEKDAY_NAMES_FA, formatRecurrenceRule } from '../lib/recurrence';
import { X, Repeat, Check, Calendar, CalendarDays } from 'lucide-react';
import { cn, toPersianDigits } from '../lib/utils';

interface RecurrenceConfigModalProps {
  isOpen: boolean;
  initialRecurrence?: TaskRecurrence | null;
  onClose: () => void;
  onSave: (recurrence: TaskRecurrence | null) => void;
}

export function RecurrenceConfigModal({
  isOpen,
  initialRecurrence,
  onClose,
  onSave
}: RecurrenceConfigModalProps) {
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(initialRecurrence?.frequency || 'daily');
  const [selectedDaysOfWeek, setSelectedDaysOfWeek] = useState<number[]>(initialRecurrence?.daysOfWeek || [0, 1, 2, 3, 4, 5, 6]);
  const [monthlyType, setMonthlyType] = useState<'dayOfMonth' | 'firstFriday' | 'lastFriday'>(initialRecurrence?.monthlyType || 'dayOfMonth');
  const [dayOfMonth, setDayOfMonth] = useState<number>(initialRecurrence?.dayOfMonth || 1);
  const [seasonalType, setSeasonalType] = useState<'firstDay' | 'firstFriday'>(initialRecurrence?.seasonalType || 'firstFriday');

  if (!isOpen) return null;

  const currentRecurrence: TaskRecurrence = {
    frequency,
    daysOfWeek: frequency === 'weekly' ? selectedDaysOfWeek : undefined,
    monthlyType: frequency === 'monthly' ? monthlyType : undefined,
    dayOfMonth: frequency === 'monthly' && monthlyType === 'dayOfMonth' ? dayOfMonth : undefined,
    seasonalType: frequency === 'seasonal' ? seasonalType : undefined,
  };

  const previewText = formatRecurrenceRule(currentRecurrence);

  const toggleDayOfWeek = (dayIdx: number) => {
    if (selectedDaysOfWeek.includes(dayIdx)) {
      if (selectedDaysOfWeek.length > 1) {
        setSelectedDaysOfWeek(selectedDaysOfWeek.filter(d => d !== dayIdx));
      }
    } else {
      setSelectedDaysOfWeek([...selectedDaysOfWeek, dayIdx].sort((a, b) => a - b));
    }
  };

  const handleSave = () => {
    onSave(currentRecurrence);
    onClose();
  };

  const handleClear = () => {
    onSave(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col text-right overflow-hidden" dir="rtl">
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-3 bg-[#FCFCFD]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0 shadow-2xs">
              <Repeat className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-gray-900">تنظیم تکرار و قاعده روتین</h3>
              <p className="text-[10px] text-gray-400">نحوه تکرار خودکار و ساخت اینستنس در تقویم شمسی</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Frequency Selector */}
          <div>
            <label className="text-xs font-bold text-gray-700 block mb-1.5">بازه زمانی تکرار</label>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-gray-100 rounded-xl border border-gray-200/80 text-xs">
              <button
                type="button"
                onClick={() => setFrequency('daily')}
                className={cn(
                  "py-2 rounded-lg font-bold transition-all text-center",
                  frequency === 'daily' ? "bg-white text-purple-800 shadow-2xs" : "text-gray-500 hover:text-black"
                )}
              >
                روزانه
              </button>
              <button
                type="button"
                onClick={() => setFrequency('weekly')}
                className={cn(
                  "py-2 rounded-lg font-bold transition-all text-center",
                  frequency === 'weekly' ? "bg-white text-purple-800 shadow-2xs" : "text-gray-500 hover:text-black"
                )}
              >
                هفتگی
              </button>
              <button
                type="button"
                onClick={() => setFrequency('monthly')}
                className={cn(
                  "py-2 rounded-lg font-bold transition-all text-center",
                  frequency === 'monthly' ? "bg-white text-purple-800 shadow-2xs" : "text-gray-500 hover:text-black"
                )}
              >
                ماهانه
              </button>
              <button
                type="button"
                onClick={() => setFrequency('seasonal')}
                className={cn(
                  "py-2 rounded-lg font-bold transition-all text-center",
                  frequency === 'seasonal' ? "bg-white text-purple-800 shadow-2xs" : "text-gray-500 hover:text-black"
                )}
              >
                فصلی
              </button>
            </div>
          </div>

          {/* Sub options based on frequency */}
          {frequency === 'daily' && (
            <div className="bg-purple-50/60 border border-purple-100 rounded-xl p-3 text-xs text-purple-900 leading-relaxed">
              این روتین هر روز به صورت خودکار در بخش «روتین‌های روز» سررسید روزانه قرار می‌گیرد و مستقل از روزهای دیگر قابل تیک زدن یا زمان‌بندی است.
            </div>
          )}

          {frequency === 'weekly' && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-700 block">انتخاب روزهای فعال در هفته</label>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAY_NAMES_FA.map((name, idx) => {
                  const isSelected = selectedDaysOfWeek.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleDayOfWeek(idx)}
                      className={cn(
                        "py-2 rounded-lg text-xs font-bold transition-all flex flex-col items-center justify-center gap-1 border",
                        isSelected
                          ? "bg-purple-600 text-white border-purple-700 shadow-2xs"
                          : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                      )}
                    >
                      <span className="text-[10px]">{name.slice(0, 2)}</span>
                      {isSelected ? <Check className="w-3 h-3 text-white" /> : <span className="w-3 h-3 block" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {frequency === 'monthly' && (
            <div className="space-y-3">
              <label className="text-xs font-bold text-gray-700 block">الگوی تکرار در هر ماه شمسی</label>
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 cursor-pointer">
                  <input 
                    type="radio" 
                    name="monthlyType" 
                    checked={monthlyType === 'dayOfMonth'} 
                    onChange={() => setMonthlyType('dayOfMonth')} 
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-xs font-bold text-gray-800">روز مشخص از ماه:</span>
                  <select 
                    value={dayOfMonth}
                    onChange={(e) => setDayOfMonth(Number(e.target.value))}
                    disabled={monthlyType !== 'dayOfMonth'}
                    className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs font-mono font-bold text-purple-900"
                  >
                    {Array.from({ length: 31 }).map((_, i) => (
                      <option key={i + 1} value={i + 1}>
                        روز {toPersianDigits(i + 1)} ماه
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 cursor-pointer">
                  <input 
                    type="radio" 
                    name="monthlyType" 
                    checked={monthlyType === 'firstFriday'} 
                    onChange={() => setMonthlyType('firstFriday')} 
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-xs font-bold text-gray-800">جمعه اول هر ماه شمسی</span>
                </label>

                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 cursor-pointer">
                  <input 
                    type="radio" 
                    name="monthlyType" 
                    checked={monthlyType === 'lastFriday'} 
                    onChange={() => setMonthlyType('lastFriday')} 
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-xs font-bold text-gray-800">جمعه آخر هر ماه شمسی</span>
                </label>
              </div>
            </div>
          )}

          {frequency === 'seasonal' && (
            <div className="space-y-3">
              <label className="text-xs font-bold text-gray-700 block">الگوی تکرار فصلی (فروردین، تیر، مهر، دی)</label>
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 cursor-pointer">
                  <input 
                    type="radio" 
                    name="seasonalType" 
                    checked={seasonalType === 'firstFriday'} 
                    onChange={() => setSeasonalType('firstFriday')} 
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-xs font-bold text-gray-800">جمعه اول هر فصل (فروردین، تیر، مهر، دی)</span>
                </label>

                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 cursor-pointer">
                  <input 
                    type="radio" 
                    name="seasonalType" 
                    checked={seasonalType === 'firstDay'} 
                    onChange={() => setSeasonalType('firstDay')} 
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-xs font-bold text-gray-800">روز اول هر فصل (۱ فروردین، ۱ تیر، ۱ مهر، ۱ دی)</span>
                </label>
              </div>
            </div>
          )}

          {/* Preview Box */}
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80 flex items-center justify-between">
            <span className="text-[10px] text-gray-500 font-medium">الگوی فعال:</span>
            <span className="text-xs font-bold text-purple-800 font-mono">
              {previewText}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-gray-100 bg-[#FCFCFD] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClear}
            className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            حذف قاعده تکرار
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors shadow-2xs"
            >
              ثبت و اعمال تکرار
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
