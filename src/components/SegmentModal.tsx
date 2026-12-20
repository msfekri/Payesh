import React, { useState, useEffect } from 'react';
import { 
  X, Check, Trash2, Clock, CalendarDays, Palette, 
  Layers, FolderTree, Tag, Sparkles, FileText, CheckCircle2 
} from 'lucide-react';
import { 
  TimeSegment, SegmentTargetType, useAppStore, 
  DEFAULT_WORK_DOMAINS, DEFAULT_DOMAIN_WRAPPERS 
} from '../store';
import { toPersianDigits, cn } from '../lib/utils';
import { DAY_NAMES } from './WeeklyRoutineEditorModal';
import { ColorPalettePicker } from './ColorPalettePicker';

interface SegmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  segment?: TimeSegment | null;
  defaultDayOfWeek?: number;
  defaultDate?: string;
  defaultStartHour?: number;
  isRoutineMode?: boolean; // if true, selects dayOfWeek (0-6). If false, selects date
  onSave: (segData: Omit<TimeSegment, 'id' | 'createdAt'>) => void;
  onDelete?: (id: string) => void;
}

export function SegmentModal({
  isOpen,
  onClose,
  segment,
  defaultDayOfWeek = 0,
  defaultDate,
  defaultStartHour = 9,
  isRoutineMode = false,
  onSave,
  onDelete
}: SegmentModalProps) {
  const { 
    categories, 
    workDomains: storeDomains, 
    domainWrappers: storeWrappers 
  } = useAppStore();

  const workDomains = storeDomains?.length ? storeDomains : DEFAULT_WORK_DOMAINS;
  const domainWrappers = storeWrappers?.length ? storeWrappers : DEFAULT_DOMAIN_WRAPPERS;

  const [targetType, setTargetType] = useState<SegmentTargetType>('domain');
  const [targetId, setTargetId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [customColor, setCustomColor] = useState<string>('#6366F1');
  const [startHour, setStartHour] = useState<number>(defaultStartHour);
  const [startMinute, setStartMinute] = useState<number>(0);
  const [endHour, setEndHour] = useState<number>(Math.min(24, defaultStartHour + 2));
  const [endMinute, setEndMinute] = useState<number>(0);
  const [dayOfWeek, setDayOfWeek] = useState<number>(defaultDayOfWeek);
  const [date, setDate] = useState<string>(defaultDate || '');
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      if (segment) {
        setTargetType(segment.targetType || 'domain');
        setTargetId(segment.targetId || '');
        setCustomTitle(segment.title || '');
        setCustomColor(segment.customColor || '#6366F1');
        setStartHour(segment.startHour ?? defaultStartHour);
        setStartMinute(segment.startMinute || 0);
        setEndHour(segment.endHour ?? Math.min(24, (segment.startHour ?? defaultStartHour) + 2));
        setEndMinute(segment.endMinute || 0);
        setDayOfWeek(segment.dayOfWeek ?? defaultDayOfWeek);
        setDate(segment.date || defaultDate || '');
        setNotes(segment.notes || '');
      } else {
        // Defaults
        const firstDomain = workDomains[0]?.id || '';
        setTargetType('domain');
        setTargetId(firstDomain);
        setCustomTitle('');
        setCustomColor(workDomains[0]?.color || '#10B981');
        setStartHour(defaultStartHour);
        setStartMinute(0);
        setEndHour(Math.min(24, defaultStartHour + 2));
        setEndMinute(0);
        setDayOfWeek(defaultDayOfWeek);
        setDate(defaultDate || '');
        setNotes('');
      }
    }
  }, [isOpen, segment, defaultDayOfWeek, defaultDate, defaultStartHour]);

  // Sync color or default title when target changes
  const handleSelectTarget = (type: SegmentTargetType, id: string) => {
    setTargetType(type);
    setTargetId(id);

    if (type === 'category') {
      const c = categories.find(item => item.id === id);
      if (c) {
        setCustomColor(c.color || '#3B82F6');
        if (!customTitle || categories.some(cat => cat.name === customTitle) || workDomains.some(wd => wd.name === customTitle) || domainWrappers.some(dw => dw.name === customTitle)) {
          setCustomTitle(c.name);
        }
      }
    } else if (type === 'domain') {
      const d = workDomains.find(item => item.id === id);
      if (d) {
        setCustomColor(d.color || '#10B981');
        if (!customTitle || categories.some(cat => cat.name === customTitle) || workDomains.some(wd => wd.name === customTitle) || domainWrappers.some(dw => dw.name === customTitle)) {
          setCustomTitle(d.name);
        }
      }
    } else if (type === 'wrapper') {
      const w = domainWrappers.find(item => item.id === id);
      if (w) {
        setCustomColor(w.color || '#8B5CF6');
        if (!customTitle || categories.some(cat => cat.name === customTitle) || workDomains.some(wd => wd.name === customTitle) || domainWrappers.some(dw => dw.name === customTitle)) {
          setCustomTitle(w.name);
        }
      }
    }
  };

  const handleApplyDuration = (durationHours: number) => {
    const totalStartMins = startHour * 60 + startMinute;
    const totalEndMins = Math.min(24 * 60, totalStartMins + durationHours * 60);
    setEndHour(Math.floor(totalEndMins / 60));
    setEndMinute(totalEndMins % 60);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const startMins = startHour * 60 + startMinute;
    const endMins = endHour * 60 + endMinute;

    if (endMins <= startMins) {
      alert('ساعت پایان باید بعد از ساعت شروع باشد.');
      return;
    }

    let defaultName = 'سگمنت بدون عنوان';
    if (targetType === 'category') {
      defaultName = categories.find(c => c.id === targetId)?.name || 'دسته‌بندی';
    } else if (targetType === 'domain') {
      defaultName = workDomains.find(d => d.id === targetId)?.name || 'حوزه کاری';
    } else if (targetType === 'wrapper') {
      defaultName = domainWrappers.find(w => w.id === targetId)?.name || 'رپر';
    }

    const payload: Omit<TimeSegment, 'id' | 'createdAt'> = {
      title: customTitle.trim() || defaultName,
      targetType,
      targetId: targetType !== 'custom' ? targetId : undefined,
      customColor,
      startHour,
      startMinute,
      endHour,
      endMinute,
      notes: notes.trim() || undefined,
      dayOfWeek: isRoutineMode ? dayOfWeek : undefined,
      date: !isRoutineMode ? date : undefined
    };

    onSave(payload);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden text-right" 
        dir="rtl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gray-50/80">
          <div className="flex items-center gap-2">
            <div 
              className="w-4 h-4 rounded-full border border-black/10 shadow-2xs" 
              style={{ backgroundColor: customColor }}
            />
            <h3 className="font-bold text-sm text-gray-900">
              {segment ? 'ویرایش سگمنت زمانی (بلوک کلان)' : 'تعریف سگمنت زمانی جدید'}
            </h3>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="p-1.5 text-gray-400 hover:text-black hover:bg-gray-200/60 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Target Type Selector Tabs */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-2">
              منبع انتخابی سگمنت:
            </label>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-gray-100/80 rounded-xl border border-gray-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setTargetType('domain');
                  if (workDomains.length > 0) handleSelectTarget('domain', workDomains[0].id);
                }}
                className={cn(
                  "py-2 rounded-lg transition-all flex items-center justify-center gap-1",
                  targetType === 'domain' ? "bg-white text-emerald-700 shadow-2xs" : "text-gray-500 hover:text-gray-900"
                )}
              >
                <FolderTree className="w-3.5 h-3.5" />
                <span>حوزه کاری</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTargetType('wrapper');
                  if (domainWrappers.length > 0) handleSelectTarget('wrapper', domainWrappers[0].id);
                }}
                className={cn(
                  "py-2 rounded-lg transition-all flex items-center justify-center gap-1",
                  targetType === 'wrapper' ? "bg-white text-purple-700 shadow-2xs" : "text-gray-500 hover:text-gray-900"
                )}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>رپر کلان</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTargetType('category');
                  if (categories.length > 0) handleSelectTarget('category', categories[0].id);
                }}
                className={cn(
                  "py-2 rounded-lg transition-all flex items-center justify-center gap-1",
                  targetType === 'category' ? "bg-white text-blue-700 shadow-2xs" : "text-gray-500 hover:text-gray-900"
                )}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>دسته‌بندی</span>
              </button>

              <button
                type="button"
                onClick={() => setTargetType('custom')}
                className={cn(
                  "py-2 rounded-lg transition-all flex items-center justify-center gap-1",
                  targetType === 'custom' ? "bg-white text-amber-700 shadow-2xs" : "text-gray-500 hover:text-gray-900"
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>سفارشی</span>
              </button>
            </div>
          </div>

          {/* List of items depending on target type */}
          {targetType === 'domain' && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                انتخاب حوزه کاری:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-1 border border-gray-100 rounded-xl bg-gray-50/50">
                {workDomains.map(d => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleSelectTarget('domain', d.id)}
                    className={cn(
                      "flex items-center gap-2 p-2 rounded-lg border text-xs font-bold transition-all text-right",
                      targetId === d.id 
                        ? "border-emerald-500 bg-emerald-50/80 text-emerald-900 ring-2 ring-emerald-500/20" 
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    )}
                  >
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="truncate">{d.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {targetType === 'wrapper' && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                انتخاب رپر کلان:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-1 border border-gray-100 rounded-xl bg-gray-50/50">
                {domainWrappers.map(w => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => handleSelectTarget('wrapper', w.id)}
                    className={cn(
                      "flex items-center gap-2 p-2 rounded-lg border text-xs font-bold transition-all text-right",
                      targetId === w.id 
                        ? "border-purple-500 bg-purple-50/80 text-purple-900 ring-2 ring-purple-500/20" 
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    )}
                  >
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: w.color }} />
                    <span className="truncate">{w.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {targetType === 'category' && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                انتخاب دسته‌بندی:
              </label>
              {categories.length === 0 ? (
                <p className="text-xs text-gray-400 p-2 border border-dashed rounded-lg">دسته‌بندی فعالی ثبت نشده است.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-1 border border-gray-100 rounded-xl bg-gray-50/50">
                  {categories.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectTarget('category', c.id)}
                      className={cn(
                        "flex items-center gap-2 p-2 rounded-lg border text-xs font-bold transition-all text-right",
                        targetId === c.id 
                          ? "border-blue-500 bg-blue-50/80 text-blue-900 ring-2 ring-blue-500/20" 
                          : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                      )}
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Title & Custom Color */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                عنوان سگمنت (مثلاً: کارهای خانه، تمرکز عمیق، مطالعه):
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={e => setCustomTitle(e.target.value)}
                placeholder="عنوان دلخواه برای این بلوک زمانی..."
                className="w-full text-xs font-bold p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                رنگ سگمنت:
              </label>
              <ColorPalettePicker 
                value={customColor}
                onChange={setCustomColor}
              />
            </div>
          </div>

          {/* Day Selection (if in routine mode: شنبه تا جمعه) */}
          {isRoutineMode ? (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                روز هفته در روتین:
              </label>
              <div className="grid grid-cols-7 gap-1 text-center font-bold text-xs">
                {DAY_NAMES.map((name, idx) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setDayOfWeek(idx)}
                    className={cn(
                      "py-2 rounded-lg border transition-all text-xs",
                      dayOfWeek === idx 
                        ? "bg-black text-white border-black shadow-2xs" 
                        : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                    )}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                تاریخ مربوطه (YYYY-MM-DD):
              </label>
              <input 
                type="text" 
                value={date} 
                onChange={e => setDate(e.target.value)}
                className="w-full text-xs font-mono font-bold p-2.5 bg-gray-50 border border-gray-200 rounded-xl"
              />
            </div>
          )}

          {/* Time Range: Start and End */}
          <div className="p-3.5 bg-gray-50/80 border border-gray-200/90 rounded-xl space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-gray-700">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-gray-500" />
                <span>بازه زمانی سگمنت:</span>
              </span>
              <span className="text-gray-500 font-mono">
                مدت زمان: {toPersianDigits(Math.round(((endHour * 60 + endMinute) - (startHour * 60 + startMinute)) / 60 * 10) / 10)} ساعت
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Start Time */}
              <div className="bg-white p-2.5 rounded-lg border border-gray-200">
                <span className="block text-[11px] font-bold text-gray-500 mb-1">از ساعت:</span>
                <div className="flex items-center gap-1">
                  <select 
                    value={startHour} 
                    onChange={e => setStartHour(Number(e.target.value))}
                    className="flex-1 text-xs font-bold font-mono p-1.5 border border-gray-200 rounded bg-gray-50"
                  >
                    {Array.from({ length: 24 }).map((_, i) => (
                      <option key={i} value={i}>{toPersianDigits(i.toString().padStart(2, '0'))}:00</option>
                    ))}
                  </select>
                  <select 
                    value={startMinute} 
                    onChange={e => setStartMinute(Number(e.target.value))}
                    className="w-16 text-xs font-bold font-mono p-1.5 border border-gray-200 rounded bg-gray-50"
                  >
                    <option value={0}>:۰۰</option>
                    <option value={15}>:۱۵</option>
                    <option value={30}>:۳۰</option>
                    <option value={45}>:۴۵</option>
                  </select>
                </div>
              </div>

              {/* End Time */}
              <div className="bg-white p-2.5 rounded-lg border border-gray-200">
                <span className="block text-[11px] font-bold text-gray-500 mb-1">تا ساعت:</span>
                <div className="flex items-center gap-1">
                  <select 
                    value={endHour} 
                    onChange={e => setEndHour(Number(e.target.value))}
                    className="flex-1 text-xs font-bold font-mono p-1.5 border border-gray-200 rounded bg-gray-50"
                  >
                    {Array.from({ length: 25 }).map((_, i) => (
                      <option key={i} value={i} disabled={i < startHour}>{toPersianDigits(i.toString().padStart(2, '0'))}:00</option>
                    ))}
                  </select>
                  <select 
                    value={endMinute} 
                    onChange={e => setEndMinute(Number(e.target.value))}
                    className="w-16 text-xs font-bold font-mono p-1.5 border border-gray-200 rounded bg-gray-50"
                  >
                    <option value={0}>:۰۰</option>
                    <option value={15}>:۱۵</option>
                    <option value={30}>:۳۰</option>
                    <option value={45}>:۴۵</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Quick Duration Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[10px] font-bold text-gray-400 ml-1">تنظیم سریع مدت:</span>
              {[1, 1.5, 2, 2.5, 3, 4].map(dur => (
                <button
                  key={dur}
                  type="button"
                  onClick={() => handleApplyDuration(dur)}
                  className="px-2 py-0.5 text-[10px] font-bold bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-md transition-colors"
                >
                  {toPersianDigits(dur)} ساعت
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              یادداشت / توضیحات سگمنت (اختیاری):
            </label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="مثلاً: فقط کارهای سبک خانه، شستشو و پخت‌وپز، بدون تلفن..."
              rows={2}
              className="w-full text-xs p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>
        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-gray-100 bg-gray-50/80 gap-3">
          {segment && onDelete ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('آیا از حذف این سگمنت اطمینان دارید؟')) {
                  onDelete(segment.id);
                  onClose();
                }
              }}
              className="flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 px-3 py-2 rounded-xl transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>حذف سگمنت</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-bold text-gray-600 hover:text-black hover:bg-gray-200/60 px-4 py-2 rounded-xl transition-colors"
            >
              انصراف
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              className="flex items-center gap-1.5 text-xs font-bold text-white bg-black hover:bg-gray-800 px-5 py-2 rounded-xl transition-colors shadow-sm"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{segment ? 'ذخیره تغییرات' : 'افزودن سگمنت'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
