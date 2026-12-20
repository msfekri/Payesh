import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search, X, CheckSquare, Calendar, ArrowRight, CornerDownLeft, Filter, Plus, Clock } from 'lucide-react';
import { useAppStore, Task } from '../store';
import { cn, toPersianDigits, formatJalaali } from '../lib/utils';
import { format } from 'date-fns';

interface GlobalCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: 'planner' | 'tasks' | 'reports' | 'settings') => void;
}

export function GlobalCommandPalette({ isOpen, onClose, onNavigateTab }: GlobalCommandPaletteProps) {
  const { tasks, updateTask, categories, setGlobalNavToTasks, setPlannerState } = useAppStore();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const filteredTasks = useMemo(() => {
    if (!query.trim()) {
      // Show recent / today's active tasks
      return tasks
        .filter(t => !t.isArchived && t.status !== 'completed')
        .slice(0, 8);
    }

    const q = query.trim().toLowerCase();
    return tasks
      .filter(t => !t.isArchived && t.title.toLowerCase().includes(q))
      .slice(0, 12);
  }, [tasks, query]);

  // Keyboard navigation inside palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % Math.max(1, filteredTasks.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filteredTasks.length) % Math.max(1, filteredTasks.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const selected = filteredTasks[selectedIndex];
        if (selected) {
          handleSelectTask(selected);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredTasks, selectedIndex]);

  if (!isOpen) return null;

  const handleSelectTask = (task: Task) => {
    // Navigate to tasks tab and highlight
    onNavigateTab('tasks');
    setGlobalNavToTasks({ isRoutine: task.isRoutine, editTaskId: task.id });
    onClose();
  };

  const handleAssignToday = (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    updateTask(task.id, { targetDate: todayStr });
    onClose();
  };

  const handleToggleComplete = (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    updateTask(task.id, { status: task.status === 'completed' ? 'todo' : 'completed' });
  };

  return (
    <div 
      className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[300] flex items-start justify-center pt-20 sm:pt-28 p-4 animate-fade-in"
      onClick={onClose}
      dir="rtl"
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-xl overflow-hidden flex flex-col max-h-[75vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 bg-gray-50/50">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="جستجوی سریع تسک‌ها، پروژه‌ها و دستورات (با فلش بالا/پایین و Enter)..."
            className="w-full bg-transparent text-sm font-medium text-gray-900 placeholder:text-gray-400 focus:outline-none"
          />
          {query ? (
            <button 
              type="button" 
              onClick={() => setQuery('')}
              className="p-1 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <span className="text-[10px] font-mono text-gray-400 bg-gray-200/60 px-1.5 py-0.5 rounded border border-gray-300/40">
              ESC
            </span>
          )}
        </div>

        {/* Quick Tab Jump Shortcuts */}
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-50/80 border-b border-gray-100 overflow-x-auto text-[11px] text-gray-600">
          <span className="text-gray-400 shrink-0 font-medium">پرش سریع:</span>
          <button 
            onClick={() => { onNavigateTab('planner'); onClose(); }}
            className="px-2 py-0.5 rounded-md hover:bg-white hover:text-black border border-transparent hover:border-gray-200 transition-colors shrink-0"
          >
            برنامه‌ریزی (1)
          </button>
          <button 
            onClick={() => { onNavigateTab('tasks'); onClose(); }}
            className="px-2 py-0.5 rounded-md hover:bg-white hover:text-black border border-transparent hover:border-gray-200 transition-colors shrink-0"
          >
            پروژه‌ها و تسک‌ها (2)
          </button>
          <button 
            onClick={() => { onNavigateTab('reports'); onClose(); }}
            className="px-2 py-0.5 rounded-md hover:bg-white hover:text-black border border-transparent hover:border-gray-200 transition-colors shrink-0"
          >
            گزارشات (3)
          </button>
        </div>

        {/* Task Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredTasks.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-xs">
              تسکی با این عنوان یافت نشد.
            </div>
          ) : (
            filteredTasks.map((task, idx) => {
              const isSelected = idx === selectedIndex;
              const cat = categories.find(c => c.id === task.categoryId);

              return (
                <div
                  key={task.id}
                  onClick={() => handleSelectTask(task)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={cn(
                    "flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all border",
                    isSelected 
                      ? "bg-indigo-50/80 border-indigo-200 text-indigo-950 shadow-xs" 
                      : "bg-white border-transparent hover:bg-gray-50 text-gray-800"
                  )}
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => handleToggleComplete(e, task)}
                      className={cn(
                        "w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors",
                        task.status === 'completed' ? "bg-emerald-600 border-emerald-600 text-white" : "border-gray-300 hover:border-gray-500 bg-white"
                      )}
                    >
                      {task.status === 'completed' && <span className="text-[10px] font-bold">✓</span>}
                    </button>

                    <div className="flex flex-col min-w-0">
                      <span className={cn(
                        "text-xs font-bold truncate",
                        task.status === 'completed' && "line-through text-gray-400"
                      )}>
                        {task.title}
                      </span>
                      <div className="flex items-center gap-2 text-[10px] text-gray-500 mt-0.5">
                        {cat && <span className="font-medium text-gray-600">[{cat.name}]</span>}
                        {task.targetDate && (
                          <span className={cn(
                            "font-mono",
                            task.targetDate === todayStr ? "text-red-600 font-bold" : "text-gray-400"
                          )}>
                            {task.targetDate === todayStr ? 'سررسید امروز' : formatJalaali(task.targetDate)}
                          </span>
                        )}
                        {task.estimatedMinutes > 0 && (
                          <span>{toPersianDigits(task.estimatedMinutes)} دقیقه</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0 pr-2">
                    {task.targetDate !== todayStr && (
                      <button
                        type="button"
                        onClick={(e) => handleAssignToday(e, task)}
                        className="text-[10px] font-bold bg-white border border-gray-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-gray-600 px-2 py-1 rounded-lg transition-colors"
                        title="اختصاص سررسید به امروز"
                      >
                        به امروز
                      </button>
                    )}
                    <span className="text-[10px] text-gray-400 font-mono hidden sm:inline">
                      Enter ↵
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts info */}
        <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400 font-mono">
          <div className="flex items-center gap-3">
            <span>↑↓ انتخاب</span>
            <span>↵ باز کردن تسک</span>
          </div>
          <span>میانبر: Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
