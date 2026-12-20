import React, { useState } from 'react';
import { useAppStore, Task } from '../store';
import { X, Search, Plus, Repeat, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { cn, toPersianDigits } from '../lib/utils';
import { formatRecurrenceRule } from '../lib/recurrence';

interface RoutinePickerModalProps {
  isOpen: boolean;
  dateStr: string;
  onClose: () => void;
  onSelectRoutine: (taskId: string) => void;
  onOpenCreateRoutine?: () => void;
}

export function RoutinePickerModal({
  isOpen,
  dateStr,
  onClose,
  onSelectRoutine,
  onOpenCreateRoutine
}: RoutinePickerModalProps) {
  const { tasks, categories, workDomains: storeDomains } = useAppStore();
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const routineTasks = tasks.filter(t => t.isRoutine && !t.isArchived);
  const filtered = routineTasks.filter(t => 
    t.title.toLowerCase().includes(search.toLowerCase()) ||
    (t.description && t.description.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col max-h-[80vh] text-right overflow-hidden" dir="rtl">
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-3 bg-[#FCFCFD]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0 shadow-2xs">
              <Repeat className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-gray-900">افزودن اینستنس از روتین‌ها</h3>
              <p className="text-[10px] text-gray-400">یک روتین را برای ثبت در این روز انتخاب کنید</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-gray-100 bg-gray-50/50">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
            <input 
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در روتین‌ها..."
              className="w-full bg-white border border-gray-200 rounded-xl pr-9 pl-3 py-1.5 text-xs text-gray-900 focus:outline-none focus:border-purple-500 shadow-2xs"
            />
          </div>
        </div>

        {/* Routine Items List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {filtered.length === 0 ? (
            <div className="text-center py-10 px-4 bg-gray-50/60 rounded-xl border border-dashed border-gray-200 flex flex-col items-center justify-center gap-2">
              <Repeat className="w-8 h-8 text-gray-300 stroke-1" />
              <span className="text-xs font-bold text-gray-600">روتینی یافت نشد</span>
              {onOpenCreateRoutine && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCreateRoutine();
                  }}
                  className="mt-2 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-lg border border-purple-200 transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>ایجاد روتین جدید در بخش تسک‌ها</span>
                </button>
              )}
            </div>
          ) : (
            filtered.map(t => {
              const cat = t.categoryId ? categories.find(c => c.id === t.categoryId) : null;
              const ruleText = formatRecurrenceRule(t.recurrence);

              return (
                <button
                  key={t.id}
                  onClick={() => {
                    onSelectRoutine(t.id);
                    onClose();
                  }}
                  className="w-full bg-white hover:bg-purple-50/50 border border-gray-200/90 hover:border-purple-300 rounded-xl p-2.5 transition-all text-right flex items-center justify-between gap-2 shadow-2xs group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span 
                      className="w-2.5 h-2.5 rounded-full shrink-0" 
                      style={{ backgroundColor: cat?.color || '#9333EA' }} 
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-gray-900 group-hover:text-purple-900 block truncate">
                        {t.title}
                      </span>
                      <div className="flex items-center gap-2 text-[10px] text-gray-400 mt-0.5">
                        {cat && <span>{cat.name}</span>}
                        <span>•</span>
                        <span className="text-purple-700 font-medium">{ruleText}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 text-purple-600 font-bold text-[10px] bg-purple-50 px-2 py-1 rounded-lg border border-purple-100 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                    <Plus className="w-3.5 h-3.5" />
                    <span>انتخاب</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-gray-100 bg-gray-50/60 flex items-center justify-between">
          <span className="text-[10px] text-gray-400">
            {toPersianDigits(routineTasks.length)} روتین تعریف‌شده
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-gray-600 hover:bg-gray-200/80 rounded-lg transition-colors"
          >
            انصراف
          </button>
        </div>
      </div>
    </div>
  );
}
