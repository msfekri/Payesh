import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { useAppStore, categorySortOrder, Task, EffortType, Priority, TaskStatus, Category, CategoryType, WorkDomain, DomainWrapper, DEFAULT_WORK_DOMAINS, DEFAULT_DOMAIN_WRAPPERS } from '../store';
import { Brain, Hourglass, Feather, Timer, Clock, TriangleAlert, Check, X, Plus, Trash2, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Pencil, Archive, ArchiveRestore, Filter, Search, ChevronsDown, ChevronsUp , Network, Bookmark, Save, Trash, FolderTree, FileText, Repeat, RotateCcw, TrendingUp } from 'lucide-react';
import { cn, formatJalaali, toPersianDigits } from '../lib/utils';
import { getDatePresets, PRESET_LABELS } from '../lib/datePresets';
import { getColorTheme, resolveColorHex } from '../lib/colors';
import { TasksMindMap } from '../components/TasksMindMap';
import { DatePickerModal, CategorySelectModal, ParentTaskSelectModal, TaskDescriptionModal } from '../components/Modals';
import { TaskExecutionHistoryModal } from '../components/TaskExecutionHistoryModal';
import { RecurrenceConfigModal } from '../components/RecurrenceConfigModal';
import { formatRecurrenceRule, TaskRecurrence } from '../lib/recurrence';

const categoryTypeLabels: Record<CategoryType, string> = {
  scientific: 'علمی',
  work: 'کاری',
  general: 'عمومی',
  personal: 'شخصی',
  sleep: 'خواب',
  waste: 'اتلاف'
};

const categoryColors = [
  { id: 'red', name: 'قرمز', hex: '#EF4444', bg: '#FEF2F2', border: '#FCA5A5' },
  { id: 'green', name: 'سبز', hex: '#22C55E', bg: '#F0FDF4', border: '#86EFAC' },
  { id: 'blue', name: 'آبی', hex: '#3B82F6', bg: '#EFF6FF', border: '#93C5FD' },
  { id: 'yellow', name: 'زرد', hex: '#EAB308', bg: '#FEFCE8', border: '#FDE047' },
  { id: 'purple', name: 'بنفش', hex: '#9333EA', bg: '#FAF5FF', border: '#D8B4FE' },
  { id: 'brown', name: 'قهوه‌ای', hex: '#8B4513', bg: '#FDF8F5', border: '#D2B48C' },
  { id: 'cream', name: 'کرم', hex: '#C2A878', bg: '#FDFBF7', border: '#E6DAB9' },
  { id: 'black', name: 'مشکی', hex: '#111827', bg: '#F3F4F6', border: '#9CA3AF' },
];

const effortLabels: Record<EffortType, string> = {
  focused: 'متمرکز',
  light: 'سبک',
  short: 'کوتاه',
  none: 'معمولی'
};

const priorityLabels: Record<Priority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'زیاد',
  none: 'ندارد'
};

const statusLabels: Record<TaskStatus, string> = {
  todo: 'برای انجام',
  completed: 'انجام شده',
  expired: 'منقضی شده',
  pending: 'معلق/نیازمند بررسی'
};

type Tab = 'tasks' | 'routines';


const getRelativeDeadlineInfo = (dateStr: string) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  if (isNaN(target.getTime())) return null;
  target.setHours(0, 0, 0, 0);
  
  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return { text: 'امروز', level: 'today', isPast: false };
  
  const absDays = Math.abs(diffDays);
  let text = '';
  let level = '';
  
  if (absDays < 7) {
    text = `${absDays} روز`;
    level = 'days';
  } else if (absDays < 30) {
    text = `${Math.round(absDays / 7)} هفته`;
    level = 'weeks';
  } else {
    text = `${Math.round(absDays / 30)} ماه`;
    level = 'months';
  }
  
  return {
    text: toPersianDigits(diffDays > 0 ? `${text} مونده` : `${text} گذشته`),
    level,
    isPast: diffDays < 0
  };
};


const formatEstTime = (mins: number) => {
  if (!mins) return '0 د';
  if (mins < 60) return `${mins} د`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return `${h} س`;
  return `${h} س و ${m} د`;
};

const estimationOptions = (() => {
  const opts = [];
  for (let i = 5; i <= 60; i += 5) opts.push(i);
  for (let i = 90; i <= 240; i += 30) opts.push(i);
  for (let i = 300; i <= 6000; i += 60) opts.push(i);
  return opts;
})();


export const MoveTaskModal = ({ taskId, onClose, onMoved }: { taskId: string, onClose: () => void, onMoved?: (taskId: string, parentId: string | null, categoryId: string | null) => void }) => {
  const { tasks, categories, workDomains: storeDomains, domainWrappers: storeWrappers, updateTask } = useAppStore();
  const [search, setSearch] = useState('');
  
  const workDomains = storeDomains && storeDomains.length > 0 ? storeDomains : DEFAULT_WORK_DOMAINS;
  const domainWrappers = storeWrappers && storeWrappers.length > 0 ? storeWrappers : DEFAULT_DOMAIN_WRAPPERS;
  
  const taskToMove = tasks.find(t => t.id === taskId);
  if (!taskToMove) return null;

  // We must prevent selecting the task itself or any of its descendants
  const getDescendants = (id: string, visited = new Set<string>()): Set<string> => {
    if (visited.has(id)) return visited;
    visited.add(id);
    tasks.filter(t => t.parentId === id).forEach(child => getDescendants(child.id, visited));
    return visited;
  };
  const invalidIds = getDescendants(taskId);

  // Strictly exclude archived tasks everywhere
  const filteredCategories = categories.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
  const filteredTasks = tasks.filter(t => !t.isArchived && !invalidIds.has(t.id) && t.isRoutine === taskToMove.isRoutine && t.title.toLowerCase().includes(search.toLowerCase()));

  const handleSelect = (parentId: string | null, categoryId: string | null) => {
    updateTask(taskId, { parentId, categoryId });
    if (onMoved) onMoved(taskId, parentId, categoryId);
    onClose();
  };

  const renderTreeTask = (t: Task, depth = 0) => {
    if (t.isArchived) return null;
    if (invalidIds.has(t.id)) return null;
    if (t.isRoutine !== taskToMove.isRoutine) return null;

    const children = tasks.filter(child => !child.isArchived && child.parentId === t.id && !invalidIds.has(child.id));
    return (
      <div key={t.id} className="w-full">
         <button onClick={() => {
           handleSelect(t.id, t.categoryId);
         }} className="w-full text-right p-2 hover:bg-black/5 rounded text-sm text-[#1A1A1A] transition-colors truncate flex items-center gap-1.5"
         style={{ paddingRight: `${depth * 16 + 8}px` }}>
            <span className="opacity-40 ml-0.5 text-xs">↳</span> 
            <span className="truncate">{t.title}</span>
         </button>
         {children.length > 0 && (
           <div className="flex flex-col mr-2 border-r border-[#EEEEEE]">
             {children.map(c => renderTreeTask(c, depth + 1))}
           </div>
         )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded-xl p-5 max-h-[85vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-4">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">انتخاب دسته‌بندی و پروژه مادر</h2>
            <p className="text-[11px] text-gray-500 truncate">برای: {taskToMove.title}</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="relative mb-4 shrink-0">
          <Search className="w-4 h-4 absolute right-3 top-3 text-[#AAA]" />
          <input 
            type="text" 
            placeholder="جستجو در دسته‌بندی‌ها و تسک‌ها..." 
            className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded-lg py-2.5 pr-9 pl-4 outline-none focus:border-black focus:ring-1 focus:ring-black text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="overflow-y-auto flex-1 -mx-2 px-2 space-y-3">
          {search.trim() !== '' ? (
            <>
              {filteredCategories.length === 0 && filteredTasks.length === 0 ? (
                <p className="text-center text-[#AAA] py-10 text-xs uppercase tracking-widest border border-dashed border-[#CCC] rounded-lg m-2">نتیجه‌ای یافت نشد</p>
              ) : (
                <div className="space-y-3 pb-2">
                  {filteredCategories.length > 0 && (
                    <div className="mb-3">
                      <h3 className="text-xs font-bold text-[#888] mb-2 px-2">دسته‌بندی‌ها</h3>
                      {filteredCategories.map(cat => (
                        <button key={cat.id} onClick={() => {
                          handleSelect(null, cat.id);
                        }} className="w-full text-right font-bold text-sm text-[#1A1A1A] flex items-center justify-between p-2.5 hover:bg-[#FAFAFA] border border-[#EEEEEE] transition-colors rounded-lg mb-1.5">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                            <span>{cat.name}</span>
                          </div>
                          <span className="text-[10px] text-gray-400 font-normal">انتخاب ریشه دسته</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {filteredTasks.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-[#888] mb-2 px-2">پروژه‌ها و تسک‌ها (به عنوان تسک مادر)</h3>
                      {filteredTasks.map(t => {
                        const cat = categories.find(c => c.id === t.categoryId);
                        return (
                          <button key={t.id} onClick={() => {
                            handleSelect(t.id, t.categoryId);
                          }} className="w-full text-right p-2.5 hover:bg-[#FAFAFA] border border-[#EEEEEE] rounded-lg text-sm text-[#1A1A1A] transition-colors flex flex-col gap-1 mb-1.5">
                            <div className="font-bold flex items-center gap-1.5">
                              <span className="text-gray-400">↳</span>
                              <span>{t.title}</span>
                            </div>
                            {cat && <div className="text-[10px] text-[#888] flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} /> {cat.name}</div>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Option: Uncategorized Root */}
              <div className="border border-gray-200/80 rounded-xl p-2 bg-white">
                <button onClick={() => {
                  handleSelect(null, null);
                }} className="w-full text-right font-bold text-xs text-gray-600 p-2 hover:bg-[#FAFAFA] transition-colors rounded-lg flex items-center justify-between">
                  <span>بدون دسته‌بندی (پروژه آزاد)</span>
                  <span className="text-[10px] text-gray-400 font-normal">انتقال به ریشه آزاد</span>
                </button>
                {(() => {
                  const rootUncatTasks = tasks.filter(t => !t.isArchived && !t.parentId && !t.categoryId && !invalidIds.has(t.id) && t.isRoutine === taskToMove.isRoutine);
                  if (rootUncatTasks.length === 0) return null;
                  return (
                    <div className="mt-1 border-t border-gray-100 pt-1">
                      {rootUncatTasks.map(t => renderTreeTask(t, 0))}
                    </div>
                  );
                })()}
              </div>

              {(() => {
                const searchLower = search.toLowerCase().trim();
                const matchedCats = categories.filter(c => {
                  if (!searchLower) return true;
                  const dom = workDomains.find(d => d.id === c.type);
                  const wrap = dom ? domainWrappers.find(w => (w.domainIds || []).includes(dom.id)) : null;
                  return (
                    c.name.toLowerCase().includes(searchLower) ||
                    (dom && dom.name.toLowerCase().includes(searchLower)) ||
                    (wrap && wrap.name.toLowerCase().includes(searchLower))
                  );
                });

                const renderCatItem = (cat: Category) => {
                  const catRootTasks = tasks.filter(t => !t.isArchived && !t.parentId && t.categoryId === cat.id && !invalidIds.has(t.id) && t.isRoutine === taskToMove.isRoutine);
                  return (
                    <div key={cat.id} className="border border-gray-100 rounded-lg p-2 bg-white">
                      <button onClick={() => {
                        handleSelect(null, cat.id);
                      }} className="w-full text-right font-bold text-xs text-[#1A1A1A] flex items-center justify-between p-1.5 hover:bg-[#FAFAFA] transition-colors rounded-md">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                          <span>{cat.name}</span>
                        </div>
                        <span className="text-[10px] text-gray-400 font-normal">انتقال به ریشه این دسته</span>
                      </button>
                      {catRootTasks.length > 0 && (
                        <div className="mt-1 border-t border-gray-100 pt-1">
                          {catRootTasks.map(t => renderTreeTask(t, 0))}
                        </div>
                      )}
                    </div>
                  );
                };

                const assignedDomainIds = new Set<string>();
                const wrapperElements = domainWrappers.map(wrap => {
                  const wrapDomains = workDomains.filter(d => (wrap.domainIds || []).includes(d.id));
                  wrapDomains.forEach(d => assignedDomainIds.add(d.id));

                  const domainItems = wrapDomains.map(dom => {
                    const domCats = matchedCats.filter(c => c.type === dom.id);
                    return { dom, cats: domCats };
                  }).filter(di => di.cats.length > 0);

                  if (domainItems.length === 0) return null;

                  return (
                    <div key={wrap.id} className="border rounded-xl overflow-hidden mb-3" style={{ borderColor: `${wrap.color}40` }}>
                      <div className="px-3 py-1.5 flex items-center gap-2" style={{ backgroundColor: `${wrap.color}15` }}>
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: wrap.color }} />
                        <span className="font-black text-xs" style={{ color: wrap.color }}>{wrap.name}</span>
                      </div>
                      <div className="p-2 space-y-2.5 bg-gray-50/50">
                        {domainItems.map(({ dom, cats }) => (
                          <div key={dom.id} className="space-y-1">
                            <div className="flex items-center gap-1.5 px-1">
                              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: dom.color }} />
                              <span className="font-bold text-[11px]" style={{ color: dom.color }}>{dom.name}</span>
                            </div>
                            <div className="space-y-1 pr-2">
                              {cats.map(renderCatItem)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }).filter(Boolean);

                const independentDomainElements = workDomains
                  .filter(d => !assignedDomainIds.has(d.id))
                  .map(dom => {
                    const domCats = matchedCats.filter(c => c.type === dom.id);
                    if (domCats.length === 0) return null;
                    return (
                      <div key={dom.id} className="border rounded-xl overflow-hidden mb-3" style={{ borderColor: `${dom.color}40` }}>
                        <div className="px-3 py-1.5 flex items-center gap-2" style={{ backgroundColor: `${dom.color}15` }}>
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: dom.color }} />
                          <span className="font-bold text-xs" style={{ color: dom.color }}>{dom.name}</span>
                        </div>
                        <div className="p-2 space-y-1 bg-white">
                          {domCats.map(renderCatItem)}
                        </div>
                      </div>
                    );
                  }).filter(Boolean);

                const uncategorizedDomainsCats = matchedCats
                  .filter(c => !workDomains.some(d => d.id === c.type))
                  .map(renderCatItem);

                return (
                  <>
                    {wrapperElements}
                    {independentDomainElements}
                    {uncategorizedDomainsCats.length > 0 && (
                      <div className="border rounded-xl p-2 bg-white space-y-1.5">
                        <span className="text-[11px] font-bold text-gray-600 block px-1">سایر دسته‌ها</span>
                        {uncategorizedDomainsCats}
                      </div>
                    )}
                  </>
                );
              })()}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
;

export function TasksPage() {


  const { tasks, categories, workDomains: storeDomains, domainWrappers: storeWrappers, addTask, updateTask, deleteTask, dayPlans, globalNavToTasks, setGlobalNavToTasks, setGlobalNavToPlanner, savedFilters, addSavedFilter, deleteSavedFilter, moveTask, undo, undoHistory } = useAppStore();
  const workDomains = storeDomains && storeDomains.length > 0 ? storeDomains : DEFAULT_WORK_DOMAINS;
  const domainWrappers = storeWrappers && storeWrappers.length > 0 ? storeWrappers : DEFAULT_DOMAIN_WRAPPERS;
  
  const undoCount = undoHistory?.length || 0;
  const [undoToast, setUndoToast] = useState(false);
  const [historyModalTaskId, setHistoryModalTaskId] = useState<string | null>(null);
  const [recurrenceModalTaskId, setRecurrenceModalTaskId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<Tab>('tasks');
  const [deadlinePopoverTaskId, setDeadlinePopoverTaskId] = useState<string | null>(null);
  const [estPopoverTaskId, setEstPopoverTaskId] = useState<string | null>(null);
  const [datePickerTaskId, setDatePickerTaskId] = useState<string | null>(null);
  const [propPopoverTaskId, setPropPopoverTaskId] = useState<string | null>(null);
  const [popoverAnchorRect, setPopoverAnchorRect] = useState<DOMRect | null>(null);

  const [showFilters, setShowFilters] = useState(false);
  const [filterCategories, setFilterCategories] = useState<string[]>([]);
  const [filterPriorities, setFilterPriorities] = useState<string[]>([]);
  const [filterEfforts, setFilterEfforts] = useState<string[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<string[]>([]);
  const [filterArchivedStatuses, setFilterArchivedStatuses] = useState<string[]>(['active']);
  const [filterEstRanges, setFilterEstRanges] = useState<string[]>([]);
  const [filterSideTasks, setFilterSideTasks] = useState<string[]>([]);
  const [filterDateRange, setFilterDateRange] = useState({ from: '', to: '' });
  const [filterTimePresets, setFilterTimePresets] = useState<string[]>([]);
  const [isFilterFromDatePickerOpen, setIsFilterFromDatePickerOpen] = useState(false);
  const [isFilterToDatePickerOpen, setIsFilterToDatePickerOpen] = useState(false);
  const [filterHardDeadlineOnly, setFilterHardDeadlineOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const [isFormOpen, setIsFormOpen] = useState(false);
  
  // Task Form State
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [returnToPlannerContext, setReturnToPlannerContext] = useState<boolean>(false);
  const [plannerDateContext, setPlannerDateContext] = useState<string | null>(null);

  useEffect(() => {
    if (globalNavToTasks) {
      if (globalNavToTasks.returnToPlanner) {
        setReturnToPlannerContext(true);
      }
      if (globalNavToTasks.plannerDate) {
        setPlannerDateContext(globalNavToTasks.plannerDate);
      }
      
      if (globalNavToTasks.editTaskId) {
        const taskToEdit = tasks.find(t => t.id === globalNavToTasks.editTaskId);
        if (taskToEdit) {
          setTitle(taskToEdit.title);
          setCategoryId(taskToEdit.categoryId || 'null');
          setParentId(taskToEdit.parentId || 'null');
          setIsDetailed(taskToEdit.isDetailed);
          setIsSideTask(taskToEdit.isSideTask || false);
          setEffortType(taskToEdit.effortType || 'none');
          setPriority(taskToEdit.priority || 'none');
          setDescription(taskToEdit.description || '');
          setTargetDate(taskToEdit.targetDate || null);
          setIsHardDeadline(taskToEdit.isHardDeadline || false);
          setEstimatedMinutes(taskToEdit.estimatedMinutes || 0);
          setStatus(taskToEdit.status);
          setEditingTaskId(taskToEdit.id);
          setIsFormOpen(true);
          setActiveTab('tasks');
        }
      } else {
        setEditingTaskId(null);
        resetTaskForm();
        if (globalNavToTasks.plannerDate) {
          setTargetDate(globalNavToTasks.plannerDate);
          setIsHardDeadline(true);
        }
        setIsFormOpen(true);
        setActiveTab(globalNavToTasks.isRoutine ? 'routines' : 'tasks');
      }
      setGlobalNavToTasks(null);
    }
  }, [globalNavToTasks, setGlobalNavToTasks, tasks]);
  const [inlineEditTaskId, setInlineEditTaskId] = useState<string | null>(null);
  const [inlineEditTitle, setInlineEditTitle] = useState('');
    const [moveModalTaskId, setMoveModalTaskId] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'after' | 'inside' | null>(null);
  const [inlineAddState, setInlineAddState] = useState<{ parentId: string | null, categoryId: string | null, type: 'task' | 'category' | 'global' } | null>(null);

  const handleInlineAdd = (titleStr: string, parentId: string | null, categoryId: string | null) => {
    if (!titleStr.trim()) return;
    let finalTitle = titleStr.trim();
    const exists = tasks.find(t => t.title === finalTitle && t.isRoutine === (activeTab === 'routines'));
    if (exists) {
      finalTitle = finalTitle + ' (1)';
    }
    addTask({
      title: finalTitle,
      categoryId: categoryId,
      parentId: parentId,
      isRoutine: activeTab === 'routines',
      isDetailed: false,
      isSideTask: false,
      effortType: 'none',
      priority: 'none',
      description: '',
      targetDate: null,
      isHardDeadline: false,
      estimatedMinutes: 0,
      status: 'todo',
    });
    if (parentId) {
      setExpandedNodes(prev => ({ ...prev, [parentId]: true }));
    }
  };

  const InlineTaskInput = ({ onSubmit, onCancel, placeholder = "عنوان تسک جدید..." }: { onSubmit: (t: string) => void, onCancel: () => void, placeholder?: string }) => {
    const [val, setVal] = useState('');
    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useEffect(() => {
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 300);
    }, []);

    const handleSubmit = () => {
      if (val.trim()) {
        onSubmit(val);
        setVal('');
        inputRef.current?.focus();
      }
    };

    return (
      <div className="bg-white p-2 rounded shadow-sm border border-blue-300 flex items-center gap-2 mb-2 relative z-50">
        <input 
          ref={inputRef}
          autoFocus
          className="w-full font-bold text-xs bg-transparent border-none outline-none focus:ring-0 flex-1 min-w-0"
          placeholder={placeholder}
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              handleSubmit();
            } else if (e.key === 'Escape') {
              onCancel();
            }
          }}
          onBlur={(e) => {
             // If clicking the submit button, onMouseDown will prevent blur. So this is safe.
             // If losing focus naturally, just cancel.
             // We don't auto-submit on blur anymore because we want sequential input to not close/duplicate randomly, 
             // but if they wrote something and clicked away, saving it is better.
             if (val.trim()) {
               onSubmit(val);
             }
             onCancel();
          }}
        />
        <button 
          onMouseDown={(e) => {
            e.preventDefault(); // Prevents input from losing focus
            handleSubmit();
          }}
          className="bg-blue-600 text-white rounded p-1.5 hover:bg-blue-700 transition-colors shrink-0"
          title="ثبت (Enter)"
        >
          <Check className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  const [infoTaskId, setInfoTaskId] = useState<string | null>(null);
  const [taskDeleteConfirm, setTaskDeleteConfirm] = useState(false);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<string>('null');
  const [parentId, setParentId] = useState<string>('null');
  const [isDetailed, setIsDetailed] = useState(false);
  const [isSideTask, setIsSideTask] = useState(false);
  const [effortType, setEffortType] = useState<EffortType>('none');
  const [priority, setPriority] = useState<Priority>('none');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [isHardDeadline, setIsHardDeadline] = useState(false);
  const [estimatedMinutes, setEstimatedMinutes] = useState(0);
  const [status, setStatus] = useState<TaskStatus>('todo');

  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [showMindMap, setShowMindMap] = useState(false);
  const [showSaveFilterModal, setShowSaveFilterModal] = useState(false);
  const [newFilterName, setNewFilterName] = useState('');
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isParentTaskModalOpen, setIsParentTaskModalOpen] = useState(false);
  const [descModalTaskId, setDescModalTaskId] = useState<string | null>(null);

  const getParentPath = (taskId: string) => {
    let path: string[] = [];
    let current = tasks.find(t => t.id === taskId);
    let visited = new Set<string>();
    
    while (current && current.parentId && !visited.has(current.id)) {
      visited.add(current.id);
      const parent = tasks.find(t => t.id === current!.parentId);
      if (parent) {
        path.unshift(parent.title);
        current = parent;
      } else {
        break;
      }
    }
    
    if (current && current.categoryId) {
      const cat = categories.find(c => c.id === current!.categoryId);
      if (cat) path.unshift(cat.name);
    }
    
    return path.length > 0 ? path.join(' / ') : null;
  };

  const resetTaskForm = () => {
    setTitle('');
    setCategoryId('null');
    setParentId('null');
    setIsDetailed(false);
    setIsSideTask(false);
    setEffortType('none');
    setPriority('none');
    setDescription('');
    setTargetDate(null);
    setIsHardDeadline(false);
    setEstimatedMinutes(0);
    setStatus('todo');
    setEditingTaskId(null);
    setIsFormOpen(false);
    if (returnToPlannerContext) {
      setGlobalNavToPlanner({ showTodayTasks: true });
      setReturnToPlannerContext(false);
      setPlannerDateContext(null);
    }
  };

  const openTaskCreateForParent = (parentId: string, categoryId: string | null) => {
    resetTaskForm();
    setParentId(parentId);
    if (categoryId) setCategoryId(categoryId);
    setIsFormOpen(true);
  };

  const openTaskEdit = (task: Task) => {
    setTitle(task.title);
    setCategoryId(task.categoryId || 'null');
    setParentId(task.parentId || 'null');
    setIsDetailed(task.isDetailed);
    setIsSideTask(!!task.isSideTask);
    setEffortType(task.effortType);
    setPriority(task.priority);
    setDescription(task.description);
    setTargetDate(task.targetDate);
    setIsHardDeadline(task.isHardDeadline);
    setEstimatedMinutes(task.estimatedMinutes);
    setStatus(task.status);
    setEditingTaskId(task.id);
    setIsFormOpen(true);
  };

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const exists = tasks.find(t => t.title === title.trim() && t.id !== editingTaskId && t.isRoutine === (activeTab === 'routines'));
    let finalTitle = title.trim();
    if (exists) {
      finalTitle = finalTitle + ' (1)';
    }

    const taskData = {
      title: finalTitle,
      categoryId: categoryId === 'null' ? null : categoryId,
      parentId: parentId === 'null' ? null : parentId,
      isRoutine: activeTab === 'routines',
      isDetailed,
      isSideTask,
      effortType,
      priority,
      description,
      targetDate: activeTab === 'routines' ? null : targetDate,
      isHardDeadline: activeTab === 'routines' ? false : isHardDeadline,
      estimatedMinutes,
      status: activeTab === 'routines' ? 'todo' : status,
      isArchived: editingTaskId ? (tasks.find(t => t.id === editingTaskId)?.isArchived || false) : false,
    };

    if (editingTaskId) {
      updateTask(editingTaskId, taskData);
    } else {
      addTask(taskData);
    }
    resetTaskForm();
  };

  const toggleExpand = (id: string) => {
    setExpandedNodes(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Calculators
  const calcTotalEst = (nodeId: string, visited = new Set<string>()): number => {
    if (visited.size > 50) return 0;
    if (visited.has(nodeId)) return 0;
    visited.add(nodeId);
    const nodeChildren = tasks.filter(t => t.parentId === nodeId);
    if (nodeChildren.length > 0) {
      let sum = 0;
      nodeChildren.forEach(c => sum += calcTotalEst(c.id, new Set(visited)));
      return sum;
    }
    return tasks.find(t => t.id === nodeId)?.estimatedMinutes || 0;
  };

  const calcSpentTime = (nodeId: string, visited = new Set<string>()): number => {
    if (visited.size > 50) return 0;
    if (visited.has(nodeId)) return 0;
    visited.add(nodeId);
    let sum = 0;
    Object.values(dayPlans).forEach(plan => {
      plan.sections.forEach(sec => {
        sec.slots.forEach(slot => {
          if (slot.executedTaskId === nodeId) {
            sum += (slot.timeSpentMinutes || 15);
          }
        });
      });
    });
    const nodeChildren = tasks.filter(t => t.parentId === nodeId);
    nodeChildren.forEach(c => sum += calcSpentTime(c.id, new Set(visited)));
    return sum;
  };

  const handleExpandAll = () => {
    setCollapsedCategories({});
    const allTaskKeys: Record<string, boolean> = {};
    tasks.forEach(t => {
      allTaskKeys[t.id] = true;
    });
    setExpandedNodes(allTaskKeys);
  };

  const handleCollapseAll = () => {
    const allKeys: Record<string, boolean> = {
      'professional': true,
      'general': true,
      'personal': true,
      'other': true,
      'uncategorized': true
    };
    categories.forEach(c => {
      allKeys[c.id] = true;
    });
    workDomains.forEach(d => {
      allKeys[`dom-${d.id}`] = true;
    });
    domainWrappers.forEach(w => {
      allKeys[`wrap-${w.id}`] = true;
    });
    setCollapsedCategories(allKeys);
    setExpandedNodes({});
  };

  const handleCategoryExpandTasks = (categoryId: string | null) => {
    setExpandedNodes(prev => {
      const next = { ...prev };
      tasks.forEach(t => {
        if (t.categoryId === categoryId) next[t.id] = true;
      });
      return next;
    });
  };

  const handleCategoryCollapseTasks = (categoryId: string | null) => {
    setExpandedNodes(prev => {
      const next = { ...prev };
      tasks.forEach(t => {
        if (t.categoryId === categoryId) delete next[t.id];
      });
      return next;
    });
  };

  const renderTaskNode = (task: Task, depth = 0, colorTheme?: any, forceShowExpanded = false, visited = new Set<string>()): React.ReactNode => {
    if (visited.size > 50) return null;
    if (visited.has(task.id)) return null;
    visited.add(task.id);
    const isStructural = !matchedTaskIds.has(task.id) && ancestorTaskIds.has(task.id);
    const isGrayscale = isStructural || (showFilters && filterHardDeadlineOnly && !task.isHardDeadline);
    if (!task) return null;
    // replaced above
    const isExpanded = forceShowExpanded || !!expandedNodes[task.id] || (inlineAddState?.type === 'task' && inlineAddState.parentId === task.id) || !!searchQuery.trim() || showFilters;
    const children = tasks.filter(t => t.parentId === task.id && (matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id)));
    // replaced above
    const totalEst = calcTotalEst(task.id);
    const progressEst = task.estimatedMinutes > 0 ? task.estimatedMinutes : totalEst;
    const spentTime = calcSpentTime(task.id);
    
    // Progress calculation
    const isOverEst = progressEst > 0 && spentTime > progressEst;
    const overEstPercent = progressEst > 0 ? ((spentTime - progressEst) / progressEst) * 100 : 0;
    
    let progressColorClass = 'bg-[#22C55E]'; // green <= 10%
    if (isOverEst) {
      if (overEstPercent <= 10) {
        progressColorClass = 'bg-[#22C55E]';
      } else if (overEstPercent <= 30) {
        progressColorClass = 'bg-[#F97316]'; // orange
      } else {
        progressColorClass = 'bg-[#EF4444]'; // red
      }
    }

    const progressPercent = progressEst > 0 ? Math.min(Math.round((spentTime / progressEst) * 100), 100) : 0;
    
    // Check if total children estimation is larger than own estimation
    const childrenEstSum = children.reduce((acc, curr) => acc + calcTotalEst(curr.id), 0);
    const hasEstimationWarning = task.estimatedMinutes > 0 && childrenEstSum > task.estimatedMinutes;

    
  return (
      <div key={task.id} className="mb-2 relative"
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          setDraggedTaskId(task.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={(e) => {
          e.stopPropagation();
          setDraggedTaskId(null);
          setDropTargetId(null);
          setDropPosition(null);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (draggedTaskId === task.id) return;
          
          const rect = e.currentTarget.getBoundingClientRect();
          const y = e.clientY - rect.top;
          const height = rect.height;
          
          let pos: 'before' | 'after' | 'inside' = 'inside';
          if (y < height * 0.25) pos = 'before';
          else if (y > height * 0.75) pos = 'after';
          
          setDropTargetId(task.id);
          setDropPosition(pos);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (draggedTaskId && draggedTaskId !== task.id && dropPosition) {
            useAppStore.getState().moveTask(draggedTaskId, task.id, dropPosition);
          }
          setDraggedTaskId(null);
          setDropTargetId(null);
          setDropPosition(null);
        }}
      >
        {/* Drop Indicators */}
        {dropTargetId === task.id && dropPosition === 'before' && (
          <div className="absolute -top-1 left-0 right-0 h-1 bg-blue-500 rounded-full z-50 pointer-events-none" style={{ marginRight: depth > 0 ? `${depth * 12}px` : '0' }}></div>
        )}
        {dropTargetId === task.id && dropPosition === 'after' && (
          <div className="absolute -bottom-1 left-0 right-0 h-1 bg-blue-500 rounded-full z-50 pointer-events-none" style={{ marginRight: depth > 0 ? `${depth * 12}px` : '0' }}></div>
        )}
        
        <div 
          className={cn(
            "bg-white p-2 rounded shadow-sm border flex flex-col gap-1.5 transition-all duration-200 relative",
            (deadlinePopoverTaskId === task.id || propPopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10",
            task.status === 'completed' && "opacity-60",
            isGrayscale && "grayscale opacity-50",
            depth > 0 && "border-r-4",
            !colorTheme && "border-gray-100",
            draggedTaskId === task.id ? "opacity-30 border-dashed border-gray-400 scale-[0.98]" : "border-gray-100",
            dropTargetId === task.id && dropPosition === 'inside' ? "ring-2 ring-blue-500 bg-blue-50 scale-[1.02]" : ""
          )}
          style={{ 
            marginRight: depth > 0 ? `${depth * 12}px` : '0',
            borderColor: colorTheme ? colorTheme.border : (depth > 0 ? 'rgba(0,0,0,0.2)' : undefined),
            borderWidth: colorTheme ? '1px' : undefined,
            backgroundColor: colorTheme ? colorTheme.bg : undefined
          }}
        >
          <div className={cn("flex items-start gap-1.5 w-full relative", propPopoverTaskId === task.id ? "z-50" : "z-10")}>
            {/* Priority and Effort Column */}
            <div 
              className="flex flex-col items-center justify-center gap-0.5 shrink-0 cursor-pointer group relative z-30 mt-0.5" 
              onClick={(e) => { 
                e.stopPropagation(); 
                if (propPopoverTaskId === task.id) {
                  setPropPopoverTaskId(null);
                  setPopoverAnchorRect(null);
                } else {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setPopoverAnchorRect(rect);
                  setPropPopoverTaskId(task.id);
                  setDeadlinePopoverTaskId(null);
                  setDatePickerTaskId(null);
                  setEstPopoverTaskId(null);
                }
              }}
            >
              {task.priority !== 'none' ? (
                 <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", 
                    task.priority === 'high' ? "bg-red-200 text-red-800" : 
                    task.priority === 'medium' ? "bg-orange-200 text-orange-800" : 
                    "bg-blue-200 text-blue-800"
                 )} title={priorityLabels[task.priority]}>
                    {task.priority === 'high' ? '۱' : task.priority === 'medium' ? '۲' : '۳'}
                 </div>
              ) : (
                 <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-[#CCC] text-[#AAA] group-hover:border-[#888] transition-colors bg-white/50" title="انتخاب اولویت">
                    <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>
                 </div>
              )}
              
              {task.effortType !== 'none' ? (
                 <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px]", 
                    task.effortType === 'focused' ? "bg-purple-200 text-purple-800" : 
                    task.effortType === 'light' ? "bg-emerald-200 text-emerald-800" : 
                    "bg-amber-200 text-amber-800"
                 )} title={effortLabels[task.effortType]}>
                    {task.effortType === 'focused' ? <Brain className="w-2.5 h-2.5" /> : 
                      task.effortType === 'light' ? <Feather className="w-2.5 h-2.5" /> : 
                      <Timer className="w-2.5 h-2.5" />}
                 </div>
              ) : (
                 <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-[#CCC] text-[#AAA] group-hover:border-[#888] transition-colors bg-white/50" title="انتخاب جنس کار">
                    <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>
                 </div>
              )}
            </div>

            {/* Status Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                const nextStatus = task.status === 'completed' ? 'expired' : task.status === 'expired' ? 'todo' : 'completed';
                updateTask(task.id, { status: nextStatus });
              }}
              className={cn("w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors mt-0.5", 
                task.status === 'completed' ? "bg-green-500 border-green-500 text-white" : 
                task.status === 'expired' ? "bg-red-500 border-red-500 text-white" :
                "border-gray-300 bg-gray-50 hover:border-gray-400"
              )}
            >
              {task.status === 'completed' && <Check className="w-3 h-3" />}
              {task.status === 'expired' && <X className="w-3 h-3" />}
            </button>
            
            {children.length > 0 && (
              <button onClick={() => toggleExpand(task.id)} className="p-0.5 hover:bg-black/5 rounded shrink-0 mt-0.5">
                {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
              </button>
            )}
            {children.length === 0 && <div className="w-1 shrink-0" />}
            {task.isHardDeadline && task.status !== 'completed' && task.status !== 'expired' && (
               <TriangleAlert className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" title="ددلاین قطعی" />
            )}

            {/* Title - Extends all the way across the box without truncation */}
            <div className="flex-1 min-w-0 flex items-center flex-wrap gap-1.5">
              {inlineEditTaskId === task.id ? (
                <input
                  autoFocus
                  className={cn(
                    "font-bold text-xs w-full bg-transparent border-none outline-none focus:ring-1 focus:ring-blue-500 rounded px-1",
                    task.status === 'completed' ? "text-gray-400 line-through" : 
                    task.status === 'expired' ? "text-red-700 line-through" :
                    (colorTheme ? `text-[${colorTheme.hex}]` : "text-[#1A1A1A]")
                  )}
                  value={inlineEditTitle}
                  onChange={(e) => setInlineEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (inlineEditTitle.trim()) updateTask(task.id, { title: inlineEditTitle.trim() });
                      setInlineEditTaskId(null);
                    } else if (e.key === 'Escape') {
                      setInlineEditTaskId(null);
                    }
                  }}
                  onBlur={() => {
                    if (inlineEditTitle.trim() && inlineEditTitle.trim() !== task.title) updateTask(task.id, { title: inlineEditTitle.trim() });
                    setInlineEditTaskId(null);
                  }}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span className={cn(
                  "font-bold text-xs transition-all cursor-text leading-snug break-words flex-1 min-w-0",
                  task.status === 'completed' ? "text-gray-400 line-through" : 
                  task.status === 'expired' ? "text-red-700 line-through" :
                  (colorTheme ? `text-[${colorTheme.hex}]` : "text-[#1A1A1A]")
                )} title={task.title} onClick={(e) => { e.stopPropagation(); setInlineEditTaskId(task.id); setInlineEditTitle(task.title); }}>
                  {task.title}
                </span>
              )}
              {task.isDetailed && <span className="text-[9px] bg-black/5 px-1.5 py-0.5 rounded font-bold uppercase shrink-0">تسک خرد</span>}
              {task.isSideTask && <span className="text-[9px] bg-orange-100 text-orange-800 px-1.5 py-0.5 rounded font-bold uppercase shrink-0">کار کناره</span>}
            </div>
          </div>
          
          {/* Progress Bar (Visual representation) */}
          {task.estimatedMinutes > 0 && (
            <div className="w-full bg-black/5 h-1.5 rounded-full overflow-hidden mt-0.5 mb-0.5">
              <div className={cn("h-full transition-all", progressColorClass)} style={{ width: `${progressPercent}%` }}></div>
            </div>
          )}

          {/* Bottom Row: Metadata Chips + Action Buttons */}
          <div className={cn(
            "flex flex-wrap items-center justify-between gap-1.5 pt-1 text-[10px] text-[#717171] relative border-t border-black/[0.04]", 
            (deadlinePopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10"
          )}>
            {/* Metadata (Deadline, Estimation, Done) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {!task.isRoutine && !task.targetDate && (
                <div className="relative">
                  <div
                    className="flex items-center gap-1 bg-white/50 border border-dashed border-gray-300 px-1.5 py-0.5 rounded cursor-pointer transition-colors hover:border-gray-400 text-gray-400"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDatePickerTaskId(task.id);
                      setEstPopoverTaskId(null);
                      setPropPopoverTaskId(null);
                      setDeadlinePopoverTaskId(null);
                      setPopoverAnchorRect(null);
                    }}
                    title="افزودن تاریخ (ددلاین)"
                  >
                    <CalendarDays className="w-3 h-3 opacity-60" />
                  </div>
                </div>
              )}
              {!task.isRoutine && task.targetDate && (() => {
                const deadlineInfo = getRelativeDeadlineInfo(task.targetDate);
                if (!deadlineInfo) return null;
                
                const isPopoverOpen = deadlinePopoverTaskId === task.id;
                
                return (
                  <div className="relative">
                    <div 
                      className={cn("flex items-center gap-1 bg-white/50 border px-1.5 py-0.5 rounded font-bold cursor-pointer transition-colors", 
                        task.isHardDeadline ? "border-red-200 text-red-700 bg-red-50" : 
                        deadlineInfo.level === 'today' ? "border-amber-200 text-amber-700 bg-amber-50" :
                        deadlineInfo.isPast ? "border-orange-200 text-orange-700 bg-orange-50" :
                        deadlineInfo.level === 'days' ? "border-blue-200 text-blue-700 bg-blue-50" :
                        deadlineInfo.level === 'weeks' ? "border-emerald-200 text-emerald-700 bg-emerald-50" :
                        "border-gray-200 text-gray-700 bg-gray-50 hover:border-gray-300"
                      )}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isPopoverOpen) {
                          setDeadlinePopoverTaskId(null);
                          setPopoverAnchorRect(null);
                        } else {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setPopoverAnchorRect(rect);
                          setDeadlinePopoverTaskId(task.id);
                          setPropPopoverTaskId(null);
                          setEstPopoverTaskId(null);
                          setDatePickerTaskId(null);
                        }
                      }}
                    >
                      <span>{deadlineInfo.text}</span>
                    </div>
                  </div>
                );
              })()}
              {/* Estimation Display & Popover */}
              <div className="relative">
                <div 
                  className={cn("flex items-center gap-1 bg-white/50 border px-1.5 py-0.5 rounded cursor-pointer transition-colors hover:border-gray-300", 
                    task.estimatedMinutes > 0 ? (hasEstimationWarning ? "border-red-300 text-red-700 font-bold bg-red-50" : "border-black/5") : "border-dashed border-gray-300 text-gray-400"
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (estPopoverTaskId === task.id) {
                      setEstPopoverTaskId(null);
                      setPopoverAnchorRect(null);
                    } else {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setPopoverAnchorRect(rect);
                      setEstPopoverTaskId(task.id);
                      setPropPopoverTaskId(null);
                      setDeadlinePopoverTaskId(null);
                      setDatePickerTaskId(null);
                    }
                  }}
                >
                  {task.estimatedMinutes > 0 ? (
                    <>تخمین: {formatEstTime(task.estimatedMinutes)} {children.length > 0 && `(کل: ${formatEstTime(totalEst)})`}</>
                  ) : (
                    <Hourglass className="w-3 h-3 opacity-60" title="بدون تخمین زمانی" />
                  )}
                </div>
              </div>
              {spentTime > 0 && task.estimatedMinutes > 0 && (
                <span className={cn(
                  "border px-1.5 py-0.5 rounded font-bold",
                  isOverEst ? (overEstPercent > 30 ? "bg-red-50 text-red-700 border-red-200" : (overEstPercent > 10 ? "bg-orange-50 text-orange-700 border-orange-200" : "bg-green-50 text-green-700 border-green-200")) : "bg-green-50 text-green-700 border-green-200"
                )}>
                   انجام شده: {formatEstTime(spentTime)}
                </span>
              )}
            </div>

            {/* Action buttons (moved to bottom line) + Description button */}
            <div className="flex items-center gap-0.5 shrink-0 mr-auto">
              <button 
                type="button"
                onClick={(e) => { 
                  e.stopPropagation(); 
                  setDescModalTaskId(task.id); 
                }}
                className={cn(
                  "p-1 rounded transition-colors",
                  task.description?.trim() 
                    ? "text-blue-600 hover:bg-blue-50 bg-blue-50/70 border border-blue-200" 
                    : "text-[#AAA] hover:text-blue-600 hover:bg-blue-50"
                )}
                title={task.description?.trim() ? "مشاهده و ویرایش توضیحات تسک" : "توضیحات تسک (توضیحات ندارد)"}
              >
                <FileText className="w-3.5 h-3.5" />
              </button>
              {/* History Button */}
              <button 
                type="button"
                onClick={(e) => { 
                  e.stopPropagation(); 
                  setHistoryModalTaskId(task.id); 
                }}
                className="text-[#AAA] hover:text-purple-600 p-1 rounded hover:bg-purple-50 transition-colors"
                title="سوابق کارکرد و پایش زمانی (تاریخچه)"
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
              {/* Recurrence Rule Button for Routines */}
              {(task.isRoutine || activeTab === 'routines') && (
                <button 
                  type="button"
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    setRecurrenceModalTaskId(task.id); 
                  }}
                  className={cn(
                    "p-1 rounded transition-colors text-[9px] font-bold flex items-center gap-1",
                    task.recurrence?.frequency 
                      ? "text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200" 
                      : "text-[#AAA] hover:text-purple-600 hover:bg-purple-50"
                  )}
                  title="تنظیم قاعده تکرار روتین"
                >
                  <Repeat className="w-3.5 h-3.5" />
                  {task.recurrence?.frequency && (
                    <span className="font-sans truncate max-w-[90px]">
                      {formatRecurrenceRule(task.recurrence)}
                    </span>
                  )}
                </button>
              )}
              <button 
                onClick={(e) => { e.stopPropagation(); setInlineAddState({ parentId: task.id, categoryId: task.categoryId || null, type: "task" }); }}
                className="text-[#AAA] hover:text-green-600 p-1 rounded hover:bg-green-50 transition-colors"
                title="افزودن زیرتسک"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); setMoveModalTaskId(task.id); }}
                className="text-[#AAA] hover:text-purple-600 p-1 rounded hover:bg-purple-50 transition-colors"
                title="انتقال (تغییر دسته‌بندی یا تسک مادر)"
              >
                <FolderTree className="w-3.5 h-3.5" />
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); openTaskEdit(task); }}
                className="text-[#AAA] hover:text-blue-600 p-1 rounded hover:bg-blue-50 transition-colors"
                title="ویرایش"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); updateTask(task.id, { isArchived: !task.isArchived }); }}
                className="text-[#AAA] hover:text-amber-600 p-1 rounded hover:bg-amber-50 transition-colors"
                title={task.isArchived ? "بازگردانی از آرشیو" : "آرشیو کردن"}
              >
                {task.isArchived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
        
        {isExpanded && (children.length > 0 || (inlineAddState?.type === 'task' && inlineAddState.parentId === task.id)) && (
          <div className="mt-2 pr-2 border-r border-[#EEEEEE] border-dashed">
            {children.map(child => renderTaskNode(child, depth + 1, colorTheme, forceShowExpanded, new Set(visited)))}
            {inlineAddState?.type === 'task' && inlineAddState.parentId === task.id && (
              <InlineTaskInput onSubmit={(t) => { handleInlineAdd(t, task.id, task.categoryId || null); }} onCancel={() => setInlineAddState(null)} />
            )}
          </div>
        )}
      </div>
    );
  };

  
  const formatTimeBlock = (minutes: number) => {
    if (!minutes) return '۰ دقیقه';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    let str = '';
    if (h > 0) str += `${h} ساعت`;
    if (m > 0) str += `${str ? ' و ' : ''}${m} دقیقه`;
    return toPersianDigits(str);
  };

    // Tree Filtering Logic
  const matchedTaskIds = new Set<string>();
  const ancestorTaskIds = new Set<string>();
  let totalFilteredEstimatedMins = 0;

  tasks.forEach(t => {
    if (t.isRoutine !== (activeTab === 'routines')) return;
    
    let isMatch = true;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      if (!t.title.toLowerCase().includes(q)) {
        isMatch = false;
      }
    }

    if (showFilters) {
      if (filterCategories.length > 0) {
         if (filterCategories.includes('uncategorized')) {
             if (t.categoryId !== null && !filterCategories.includes(t.categoryId)) isMatch = false;
         } else {
             if (t.categoryId === null || !filterCategories.includes(t.categoryId)) isMatch = false;
         }
      }

      if (filterStatuses.length > 0 && !filterStatuses.includes(t.status)) isMatch = false;

      if (filterArchivedStatuses.length > 0) {
        const isActive = filterArchivedStatuses.includes('active');
        const isArchived = filterArchivedStatuses.includes('archived');
        if (!isActive && !isArchived) { isMatch = false; }
        else if (isActive && !isArchived && t.isArchived) { isMatch = false; }
        else if (!isActive && isArchived && !t.isArchived) { isMatch = false; }
      }

      if (filterPriorities.length > 0 && !filterPriorities.includes(t.priority)) isMatch = false;
      if (filterEfforts.length > 0 && !filterEfforts.includes(t.effortType)) isMatch = false;

      if (filterSideTasks.length > 0) {
         const isMain = filterSideTasks.includes('main');
         const isSide = filterSideTasks.includes('side');
         if (!isMain && !isSide) { isMatch = false; }
         else if (isMain && !isSide && t.isSideTask) { isMatch = false; }
         else if (!isMain && isSide && !t.isSideTask) { isMatch = false; }
      }

      if (filterEstRanges.length > 0) {
         const m = t.estimatedMinutes || 0;
         let estMatch = false;
         if (filterEstRanges.includes('0') && m === 0) estMatch = true;
         if (filterEstRanges.includes('<10') && m > 0 && m < 10) estMatch = true;
         if (filterEstRanges.includes('10-30') && m >= 10 && m < 30) estMatch = true;
         if (filterEstRanges.includes('30-60') && m >= 30 && m < 60) estMatch = true;
         if (filterEstRanges.includes('60-120') && m >= 60 && m < 120) estMatch = true;
         if (filterEstRanges.includes('120-240') && m >= 120 && m < 240) estMatch = true;
         if (filterEstRanges.includes('240-600') && m >= 240 && m < 600) estMatch = true;
         if (filterEstRanges.includes('>600') && m >= 600) estMatch = true;
         if (!estMatch) isMatch = false;
      }

      if (filterDateRange.from || filterDateRange.to || filterTimePresets.length > 0) {
        if (!t.targetDate && !filterTimePresets.includes('no_date')) {
            isMatch = false;
        } else if (!t.targetDate && filterTimePresets.includes('no_date')) {
            // it's a match, keep it
        } else {
          let dateMatch = false;
          let customMatch = true;
          if (filterDateRange.from || filterDateRange.to) {
              if (filterDateRange.from && t.targetDate! < filterDateRange.from) customMatch = false;
              if (filterDateRange.to && t.targetDate! > filterDateRange.to) customMatch = false;
          } else {
              customMatch = false;
          }
          
          let presetMatch = false;
          if (filterTimePresets.length > 0) {
              const presets = getDatePresets(new Date());
              presetMatch = filterTimePresets.some(presetKey => {
                  if (presetKey === 'no_date') return false;
                  const p = presets[presetKey];
                  if (!p) return false;
                  if (p.from && t.targetDate! < p.from) return false;
                  if (p.to && t.targetDate! > p.to) return false;
                  return true;
              });
          }

          if (filterDateRange.from || filterDateRange.to) {
             if (filterTimePresets.length > 0) {
                 dateMatch = customMatch || presetMatch;
             } else {
                 dateMatch = customMatch;
             }
          } else {
             dateMatch = presetMatch;
          }
          if (!dateMatch) isMatch = false;
        }
      }
      
      if (filterHardDeadlineOnly && !t.isHardDeadline) isMatch = false;
    } else {
      if (t.isArchived) isMatch = false;
    }

    if (isMatch) {
      matchedTaskIds.add(t.id);
      totalFilteredEstimatedMins += t.estimatedMinutes;
      // Mark ancestors
      let current = tasks.find(x => x.id === t.parentId);
      let filterVisited = new Set<string>();
      while (current && !filterVisited.has(current.id)) {
        filterVisited.add(current.id);
        ancestorTaskIds.add(current.id);
        current = tasks.find(x => x.id === current.parentId);
      }
    }
  });
  
  const filteredTasks = tasks.filter(t => matchedTaskIds.has(t.id));
  
  return (
    <>
    <div className="pb-24">
      <div className="bg-[#FDFDFD] sticky top-0 z-20 border-b border-[#EEEEEE] shadow-sm">
        <div className="px-6 pt-6 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-serif italic font-light text-[#1A1A1A]">تسک‌ها</h1>
            <button 
              type="button"
              onClick={() => {
                if (undoCount > 0) {
                  undo();
                  setUndoToast(true);
                  setTimeout(() => setUndoToast(false), 1200);
                }
              }}
              disabled={undoCount === 0}
              className={cn(
                "flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all",
                undoCount > 0 
                  ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600 cursor-pointer shadow-2xs" 
                  : "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-50"
              )}
              title="بازگرداندن تغییرات (میانبر Ctrl+Z)"
            >
              <RotateCcw className={cn("w-3 h-3", undoToast && "animate-spin")} />
              <span>{undoToast ? 'بازگردانده شد' : 'آندو'}</span>
            </button>
          </div>
          {!isFormOpen && (
            <div className="flex items-center gap-2">
              {(activeTab === 'tasks' || activeTab === 'routines') && (
                <>
                  <button
                    onClick={() => setShowMindMap(true)}
                    className="w-8 h-8 rounded flex items-center justify-center transition-colors shadow-sm border bg-white text-[#1A1A1A] border-[#EEEEEE] hover:bg-[#FAFAFA]"
                    title="نقشه ذهنی"
                  >
                    <Network className="w-4 h-4 text-blue-600" />
                  </button>
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={cn("w-8 h-8 rounded flex items-center justify-center transition-colors shadow-sm border", showFilters ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-white text-[#1A1A1A] border-[#EEEEEE] hover:bg-[#FAFAFA]")}
                    title="فیلتر"
                  >
                    <Filter className="w-4 h-4" />
                  </button>
                </>
              )}
              <button 
                onClick={() => {
                  setInlineAddState({ parentId: null, categoryId: null, type: 'global' });
                }}
                className="bg-black text-white w-8 h-8 rounded flex items-center justify-center hover:bg-[#1A1A1A] shadow-sm"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
        <div className="flex border-t border-[#EEEEEE]">
          <button 
            className={cn("flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'tasks' ? "border-b-2 border-black text-black" : "text-[#888] hover:bg-[#FAFAFA]")}
            onClick={() => { setActiveTab('tasks'); setIsFormOpen(false); }}
          >
            پروژه‌ها
          </button>
          <button 
            className={cn("flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'routines' ? "border-b-2 border-black text-black" : "text-[#888] hover:bg-[#FAFAFA]")}
            onClick={() => { setActiveTab('routines'); setIsFormOpen(false); }}
          >
            روتین‌ها
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        
        {/* Desktop Landscape Summary KPIs */}
        {!isFormOpen && (
          <div className="hidden md:grid grid-cols-4 gap-3 bg-white p-3 rounded-xl border border-gray-200/80 shadow-2xs">
            <div className="flex flex-col">
              <span className="text-[10px] text-gray-500 font-medium">کل تسک‌های فعال</span>
              <span className="font-mono text-base font-black text-gray-900 mt-0.5">
                {toPersianDigits(tasks.filter(t => t.isRoutine === (activeTab === 'routines') && !t.isArchived).length)} <span className="text-[10px] font-sans font-normal text-gray-400">تسک</span>
              </span>
            </div>

            <div className="flex flex-col border-r border-gray-100 pr-3">
              <span className="text-[10px] text-gray-500 font-medium">دارای اولویت ۱</span>
              <span className="font-mono text-base font-black text-red-600 mt-0.5">
                {toPersianDigits(tasks.filter(t => t.isRoutine === (activeTab === 'routines') && !t.isArchived && t.priority === 'high' && t.status !== 'completed').length)} <span className="text-[10px] font-sans font-normal text-red-400">تسک</span>
              </span>
            </div>

            <div className="flex flex-col border-r border-gray-100 pr-3">
              <span className="text-[10px] text-gray-500 font-medium">سررسیددار</span>
              <span className="font-mono text-base font-black text-indigo-600 mt-0.5">
                {toPersianDigits(tasks.filter(t => t.isRoutine === (activeTab === 'routines') && !t.isArchived && t.targetDate !== null && t.status !== 'completed').length)} <span className="text-[10px] font-sans font-normal text-indigo-400">تسک</span>
              </span>
            </div>

            <div className="flex flex-col border-r border-gray-100 pr-3">
              <span className="text-[10px] text-gray-500 font-medium">مجموع برآورد زمانی</span>
              <span className="font-mono text-sm font-black text-emerald-700 mt-0.5">
                {formatTimeBlock(tasks.filter(t => t.isRoutine === (activeTab === 'routines') && !t.isArchived && t.status !== 'completed').reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0))}
              </span>
            </div>
          </div>
        )}

        {/* SEARCH UI */}
        {!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#AAA]" />
              <input 
                type="text" 
                placeholder="جستجو در نام تسک..." 
                className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded-lg pr-9 pl-3 py-2.5 text-sm outline-none focus:border-black transition-colors"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#AAA] hover:text-[#1A1A1A]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="flex gap-1">
              <button onClick={handleExpandAll} className="p-2 border border-[#EEEEEE] rounded bg-[#FAFAFA] text-[#888] hover:text-black hover:bg-gray-100 transition-colors" title="باز کردن همه پروژه‌ها و زیرتسک‌ها">
                <ChevronsDown className="w-5 h-5" />
              </button>
              <button onClick={handleCollapseAll} className="p-2 border border-[#EEEEEE] rounded bg-[#FAFAFA] text-[#888] hover:text-black hover:bg-gray-100 transition-colors" title="بستن تا لایه پروژه‌های مادر">
                <ChevronsUp className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
        
        {/* FILTER UI */}
        {showFilters && !isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="bg-[#FAFAFA] p-5 rounded-lg border border-[#EEEEEE] shadow-sm mb-4 space-y-6">
            
            {/* Header: Saved Filters & Clear */}
            <div className="flex flex-wrap gap-2 items-center justify-between border-b border-[#E5E5E5] pb-4">
              <div className="flex flex-wrap gap-2 items-center">
                <button onClick={() => setShowSaveFilterModal(true)} className="flex items-center gap-1 bg-blue-50 text-blue-600 px-3 py-1.5 rounded text-xs font-bold hover:bg-blue-100 transition-colors border border-blue-200">
                  <Save className="w-3.5 h-3.5" />
                  ذخیره فیلتر فعلی
                </button>
                {savedFilters && savedFilters.map(sf => (
                  <div key={sf.id} className="flex items-center bg-white border border-[#EEEEEE] rounded shadow-sm overflow-hidden">
                    <button 
                      onClick={() => {
                        setSearchQuery(sf.filters.searchQuery || '');
                        setFilterCategories(sf.filters.categories || (sf.filters.category && sf.filters.category !== 'all' ? [sf.filters.category] : []));
                        setFilterArchivedStatuses(sf.filters.archivedStatuses || (sf.filters.archived !== undefined ? (sf.filters.archived ? ['archived'] : ['active']) : ['active']));
                        setFilterPriorities(sf.filters.priorities || (sf.filters.priority && sf.filters.priority !== 'all' ? [sf.filters.priority] : []));
                        setFilterEfforts(sf.filters.efforts || (sf.filters.effort && sf.filters.effort !== 'all' ? [sf.filters.effort] : []));
                        setFilterStatuses(sf.filters.statuses || []);
                        setFilterEstRanges(sf.filters.estRanges || []);
                        setFilterSideTasks(sf.filters.sideTasks || []);
                        setFilterDateRange(sf.filters.dateRange || { from: '', to: '' });
                        setFilterTimePresets(sf.filters.timePresets || []);
                      }}
                      className="px-3 py-1.5 text-xs font-bold hover:bg-gray-50 transition-colors text-[#333]"
                    >
                      {sf.name}
                    </button>
                    <button onClick={() => deleteSavedFilter(sf.id)} className="px-2 py-1.5 text-red-500 hover:bg-red-50 transition-colors border-r border-[#EEEEEE]" title="حذف فیلتر">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => {
                  setSearchQuery('');
                  setFilterCategories([]);
                  setFilterArchivedStatuses(['active']);
                  setFilterPriorities([]);
                  setFilterEfforts([]);
                  setFilterStatuses([]);
                  setFilterEstRanges([]);
                  setFilterSideTasks([]);
                  setFilterDateRange({ from: '', to: '' });
                  setFilterTimePresets([]);
                }}
                className="text-xs font-bold text-[#888] hover:text-black transition-colors flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                پاک کردن همه فیلترها
              </button>
            </div>

            {/* Time Presets */}
            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-[#888] uppercase">زمان / ددلاین</label>
              <div className="flex flex-wrap gap-2">
                {Object.entries(PRESET_LABELS).map(([key, label]) => {
                  const isActive = filterTimePresets.includes(key);
                  return (
                    <button key={key}
                      onClick={() => setFilterTimePresets(prev => isActive ? prev.filter(p => p !== key) : [...prev, key])}
                      className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? "bg-black text-white border-black" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                    >
                      {label}
                    </button>
                  );
                })}
                <button
                  onClick={() => setFilterTimePresets(prev => prev.includes('no_date') ? prev.filter(p => p !== 'no_date') : [...prev, 'no_date'])}
                  className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterTimePresets.includes('no_date') ? "bg-black text-white border-black" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                >
                  بدون زمان تعیین شده
                </button>
              </div>
              
              <div className="flex items-center gap-4 pt-2">
                <div className="flex items-center gap-2">
                  <button onClick={() => setIsFilterFromDatePickerOpen(true)} className="text-xs bg-white border border-[#E5E5E5] rounded px-3 py-1.5 text-[#555] hover:bg-gray-50 transition-colors">
                    {filterDateRange.from ? `از: ${formatJalaali(filterDateRange.from)}` : 'انتخاب تاریخ شروع...'}
                  </button>
                  {filterDateRange.from && <button onClick={() => setFilterDateRange(prev => ({...prev, from: ''}))} className="text-red-500 hover:text-red-700"><X className="w-3 h-3" /></button>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setIsFilterToDatePickerOpen(true)} className="text-xs bg-white border border-[#E5E5E5] rounded px-3 py-1.5 text-[#555] hover:bg-gray-50 transition-colors">
                    {filterDateRange.to ? `تا: ${formatJalaali(filterDateRange.to)}` : 'انتخاب تاریخ پایان...'}
                  </button>
                  {filterDateRange.to && <button onClick={() => setFilterDateRange(prev => ({...prev, to: ''}))} className="text-red-500 hover:text-red-700"><X className="w-3 h-3" /></button>}
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer mr-auto border border-[#E5E5E5] bg-white px-3 py-1.5 rounded">
                  <input type="checkbox" checked={filterHardDeadlineOnly} onChange={e => setFilterHardDeadlineOnly(e.target.checked)} className="rounded" />
                  <span className="text-xs font-bold text-[#1A1A1A]">فقط قطعی‌ها</span>
                </label>
              </div>
            </div>

            {/* Categories */}
            <div className="space-y-2 pt-4 border-t border-[#E5E5E5]">
              <label className="block text-[10px] font-bold text-[#888] uppercase">دسته‌بندی‌ها</label>
              <div className="flex flex-wrap gap-2">
                {[...categories].sort((a,b)=>(categorySortOrder[a.type]||99)-(categorySortOrder[b.type]||99)).map(c => {
                  const isActive = filterCategories.includes(c.id);
                  const theme = getColorTheme(c.color || '#3B82F6');
                  const dom = workDomains.find(d => d.id === c.type);
                  return (
                    <button key={c.id}
                      onClick={() => setFilterCategories(prev => isActive ? prev.filter(x => x !== c.id) : [...prev, c.id])}
                      className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? "border-transparent text-white" : "bg-white border-[#E5E5E5] text-[#555] hover:bg-gray-50")}
                      style={isActive ? { backgroundColor: theme.hex } : {}}
                    >
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: isActive ? 'white' : theme.hex }}></div>
                      <span>{c.name}</span>
                      {dom && (
                        <span className={cn("text-[9px] px-1 rounded", isActive ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500")}>
                          {dom.name}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  onClick={() => setFilterCategories(prev => prev.includes('uncategorized') ? prev.filter(x => x !== 'uncategorized') : [...prev, 'uncategorized'])}
                  className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterCategories.includes('uncategorized') ? "bg-black text-white border-black" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                >
                  بدون دسته
                </button>
              </div>
            </div>

            {/* Priority & Effort */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E5E5E5]">
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">اولویت</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(priorityLabels).map(([k, v]) => {
                    if (k === 'none') return null;
                    const isActive = filterPriorities.includes(k);
                    let activeClass = "bg-black text-white border-black";
                    if (k === 'high') activeClass = "bg-red-600 text-white border-red-600";
                    if (k === 'medium') activeClass = "bg-orange-500 text-white border-orange-500";
                    if (k === 'low') activeClass = "bg-blue-500 text-white border-blue-500";
                    
                    let badgeClass = "";
                    let badgeLabel = "";
                    if (k === 'high') { badgeClass = "bg-red-200 text-red-800"; badgeLabel = "۱"; }
                    if (k === 'medium') { badgeClass = "bg-orange-200 text-orange-800"; badgeLabel = "۲"; }
                    if (k === 'low') { badgeClass = "bg-blue-200 text-blue-800"; badgeLabel = "۳"; }

                    return (
                      <button key={k}
                        onClick={() => setFilterPriorities(prev => isActive ? prev.filter(x => x !== k) : [...prev, k])}
                        className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? activeClass : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", isActive ? "bg-white text-black" : badgeClass)}>
                          {badgeLabel}
                        </div>
                        {v}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setFilterPriorities(prev => prev.includes('none') ? prev.filter(x => x !== 'none') : [...prev, 'none'])}
                    className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterPriorities.includes('none') ? "bg-gray-600 text-white border-gray-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", filterPriorities.includes('none') ? "bg-white text-black" : "border border-dashed border-[#CCC] text-[#AAA]")}>
                          -
                    </div>
                    بدون اولویت
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">جنس تسک</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries({ focused: 'متمرکز', light: 'سبک', short: 'کوتاه', none: 'نامشخص' }).map(([k, v]) => {
                    const isActive = filterEfforts.includes(k);
                    
                    let activeClass = "bg-gray-600 text-white border-gray-600";
                    if (k === 'focused') activeClass = "bg-purple-600 text-white border-purple-600";
                    if (k === 'light') activeClass = "bg-emerald-600 text-white border-emerald-600";
                    if (k === 'short') activeClass = "bg-amber-500 text-white border-amber-500";
                    
                    let badgeClass = "border border-dashed border-[#CCC] text-[#AAA]";
                    if (k === 'focused') badgeClass = "bg-purple-200 text-purple-800";
                    if (k === 'light') badgeClass = "bg-emerald-200 text-emerald-800";
                    if (k === 'short') badgeClass = "bg-amber-200 text-amber-800";
                    
                    return (
                      <button key={k}
                        onClick={() => setFilterEfforts(prev => isActive ? prev.filter(x => x !== k) : [...prev, k])}
                        className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? activeClass : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        <div className={cn("w-4 h-4 flex items-center justify-center rounded-[3px]", isActive ? "bg-white/20 text-white" : badgeClass)}>
                          {k === 'focused' && <Brain className="w-3 h-3" />}
                          {k === 'light' && <Feather className="w-3 h-3" />}
                          {k === 'short' && <Timer className="w-3 h-3" />}
                          {k === 'none' && <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>}
                        </div>
                        {v}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Estimated Time & Status & Archive */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-4 border-t border-[#E5E5E5]">
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">تخمین زمانی</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: '0', label: 'ندارد' },
                    { id: '<10', label: 'زیر ۱۰ د' },
                    { id: '10-30', label: '۱۰ تا ۳۰ د' },
                    { id: '30-60', label: '۳۰ تا ۱ س' },
                    { id: '60-120', label: '۱ تا ۲ س' },
                    { id: '120-240', label: '۲ تا ۴ س' },
                    { id: '240-600', label: '۴ تا ۱۰ س' },
                    { id: '>600', label: 'بالای ۱۰ س' }
                  ].map(r => {
                    const isActive = filterEstRanges.includes(r.id);
                    return (
                      <button key={r.id}
                        onClick={() => setFilterEstRanges(prev => isActive ? prev.filter(x => x !== r.id) : [...prev, r.id])}
                        className={cn("px-2.5 py-1 rounded text-[10px] font-bold border transition-colors", isActive ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        {r.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">وضعیت انجام</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'todo', label: 'برای انجام' },
                    { id: 'pending', label: 'در انتظار' },
                    { id: 'completed', label: 'انجام شده' },
                    { id: 'expired', label: 'منقضی شده' }
                  ].map(s => {
                    const isActive = filterStatuses.includes(s.id);
                    return (
                      <button key={s.id}
                        onClick={() => setFilterStatuses(prev => isActive ? prev.filter(x => x !== s.id) : [...prev, s.id])}
                        className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? "bg-teal-600 text-white border-teal-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">وضعیت کار (اصلی / کناره)</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setFilterSideTasks(prev => prev.includes('main') ? prev.filter(x => x !== 'main') : [...prev, 'main'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterSideTasks.includes('main') ? "bg-black text-white border-black" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    اصلی
                  </button>
                  <button
                    onClick={() => setFilterSideTasks(prev => prev.includes('side') ? prev.filter(x => x !== 'side') : [...prev, 'side'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterSideTasks.includes('side') ? "bg-orange-500 text-white border-orange-500" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    کناره (مشمول ضریب)
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">وضعیت بایگانی</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setFilterArchivedStatuses(prev => prev.includes('active') ? prev.filter(x => x !== 'active') : [...prev, 'active'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterArchivedStatuses.includes('active') ? "bg-green-600 text-white border-green-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    فعال
                  </button>
                  <button
                    onClick={() => setFilterArchivedStatuses(prev => prev.includes('archived') ? prev.filter(x => x !== 'archived') : [...prev, 'archived'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterArchivedStatuses.includes('archived') ? "bg-gray-600 text-white border-gray-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    آرشیوی (کنار گذاشته شده)
                  </button>
                </div>
              </div>
            </div>

          </div>
        )}
        {/* TASK / ROUTINE FORM */}
        {isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <form onSubmit={handleTaskSubmit} className="bg-white p-5 rounded border border-[#E5E5E5] shadow-sm mb-6 flex flex-col gap-4">
            <h3 className="font-bold text-[#1A1A1A] text-sm tracking-widest">{editingTaskId ? 'ویرایش' : 'جدید'} ({activeTab === 'routines' ? 'روتین' : 'پروژه/تسک'})</h3>
            
            <div>
              <label className="block text-xs font-bold text-[#888] mb-1">عنوان</label>
              <input autoFocus type="text" className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
               <div>
                 <label className="block text-xs font-bold text-[#888] mb-1">دسته‌بندی (اختیاری)</label>
                 <button
                   type="button"
                   onClick={() => setIsCategoryModalOpen(true)}
                   className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 text-sm text-right flex justify-between items-center focus:border-black outline-none"
                 >
                   <span className={categoryId === 'null' ? 'text-[#AAA]' : 'text-black'}>
                     {categoryId === 'null' ? '-- بدون دسته --' : categories.find(c => c.id === categoryId)?.name || 'نامشخص'}
                   </span>
                   <ChevronDown className="w-4 h-4 text-[#AAA]" />
                 </button>
                 <CategorySelectModal
                   isOpen={isCategoryModalOpen}
                   onClose={() => setIsCategoryModalOpen(false)}
                   onSelect={(id) => setCategoryId(id)}
                 />
               </div>
               <div>
                 <label className="block text-xs font-bold text-[#888] mb-1">پروژه مادر (اختیاری)</label>
                 <button
                   type="button"
                   onClick={() => setIsParentTaskModalOpen(true)}
                   className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 text-sm text-right flex justify-between items-center focus:border-black outline-none"
                 >
                   <span className={parentId === 'null' ? 'text-[#AAA]' : 'text-black'}>
                     {parentId === 'null' ? '-- بالاترین سطح --' : tasks.find(t => t.id === parentId)?.title || 'نامشخص'}
                   </span>
                   <ChevronDown className="w-4 h-4 text-[#AAA]" />
                 </button>
                 <ParentTaskSelectModal
                   isOpen={isParentTaskModalOpen}
                   onClose={() => setIsParentTaskModalOpen(false)}
                   onSelect={(id) => {
                     setParentId(id);
                     if (id !== 'null') {
                       const parentTask = tasks.find(t => t.id === id);
                       if (parentTask && parentTask.categoryId) {
                         setCategoryId(parentTask.categoryId);
                       }
                     }
                   }}
                   currentTaskId={editingTaskId}
                   categoryId={categoryId}
                   isRoutine={activeTab === 'routines'}
                 />
               </div>
            </div>

            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm text-[#1A1A1A] cursor-pointer">
                <input type="checkbox" checked={isDetailed} onChange={e => setIsDetailed(e.target.checked)} className="accent-black" />
                تسک خرد (جزئی) است
              </label>
              <label className="flex items-center gap-2 text-sm text-[#1A1A1A] cursor-pointer">
                <input type="checkbox" checked={isSideTask} onChange={e => setIsSideTask(e.target.checked)} className="accent-black" />
                کار کناره (مشمول ضریب)
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#888] mb-1">نوع کار</label>
                <select className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm" value={effortType} onChange={(e) => setEffortType(e.target.value as EffortType)}>
                  {Object.entries(effortLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#888] mb-1">اولویت</label>
                <select className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                  {Object.entries(priorityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#888] mb-1">تخمین (دقیقه)</label>
                <input type="number" min="0" className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm" value={estimatedMinutes} onChange={(e) => setEstimatedMinutes(Number(e.target.value))} />
              </div>
              
              {activeTab === 'tasks' && (
                <div>
                  <label className="block text-xs font-bold text-[#888] mb-1">تاریخ هدف</label>
                  <div className="flex gap-2">
                    <input type="text" readOnly placeholder="انتخاب تاریخ" className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none text-sm text-center cursor-pointer" value={formatJalaali(targetDate)} onClick={() => setIsDatePickerOpen(true)} />
                    {targetDate && <button type="button" onClick={() => setTargetDate(null)} className="text-red-500 text-xs">حذف</button>}
                  </div>
                  {targetDate && (
                    <label className="flex items-center gap-2 text-xs mt-2 text-[#1A1A1A] cursor-pointer">
                      <input type="checkbox" checked={isHardDeadline} onChange={e => setIsHardDeadline(e.target.checked)} className="accent-red-600" /> مهلت قطعی
                    </label>
                  )}
                </div>
              )}
            </div>
            
            {activeTab === 'tasks' && (
              <div>
                <label className="block text-xs font-bold text-[#888] mb-1">وضعیت انجام</label>
                <select className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
                  {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#888] mb-1">توضیحات</label>
              <textarea rows={2} className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm resize-none" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button type="submit" className="flex-1 bg-black text-white font-bold text-xs uppercase tracking-widest py-3 rounded">ذخیره</button>
              <button type="button" onClick={resetTaskForm} className="flex-1 bg-[#FAFAFA] text-[#717171] border border-[#EEEEEE] font-bold text-xs uppercase tracking-widest py-3 rounded">انصراف</button>
              {editingTaskId && (
                <button type="button" onClick={() => { 
                  if (taskDeleteConfirm) { 
                    deleteTask(editingTaskId); 
                    resetTaskForm(); 
                    setTaskDeleteConfirm(false);
                  } else { 
                    setTaskDeleteConfirm(true); 
                    setTimeout(() => setTaskDeleteConfirm(false), 3000); 
                  } 
                }} className="bg-[#FFEFEF] text-red-600 font-bold text-xs uppercase tracking-widest py-3 px-4 rounded border border-red-100">
                  {taskDeleteConfirm ? 'برای تایید کلیک کنید' : 'حذف'}
                </button>
              )}
            </div>
          </form>
        )}




        {/* TASK / ROUTINE LIST */}
        {!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="space-y-6">

          {showFilters && filteredTasks.length > 0 && (
            <div className="bg-blue-50 text-blue-800 p-3 rounded border border-blue-100 text-xs font-bold mb-4 flex justify-between items-center">
              <span>تعداد تسک‌های فیلتر شده: {filteredTasks.length}</span>
              <span>مجموع تخمین: {formatEstTime(totalFilteredEstimatedMins)}</span>
            </div>
          )}
          {inlineAddState?.type === "global" && (
            <InlineTaskInput onSubmit={(t) => { handleInlineAdd(t, null, null); }} onCancel={() => setInlineAddState(null)} />
          )}

          {/* HIERARCHICAL TASK LIST BY WRAPPER -> WORK DOMAIN -> CATEGORY */}
          {(() => {
            const assignedDomainIds = new Set<string>();

            const renderCategoryBlock = (cat: Category) => {
              const catTasks = tasks.filter(t => 
                t.categoryId === cat.id && 
                t.parentId === null && 
                t.isRoutine === (activeTab === 'routines') &&
                (matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id))
              );
              if (catTasks.length === 0) return null;

              const theme = getColorTheme(cat.color || '#3B82F6');
              const isCatCollapsed = collapsedCategories[cat.id];

              return (
                <div 
                  key={cat.id} 
                  className="space-y-2 mt-3 first:mt-0"
                  onDragOver={(e) => {
                    if (!draggedTaskId) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setDropTargetId(cat.id);
                    setDropPosition('inside');
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (draggedTaskId) {
                       useAppStore.getState().updateTask(draggedTaskId, { categoryId: cat.id, parentId: null });
                    }
                    setDraggedTaskId(null);
                    setDropTargetId(null);
                    setDropPosition(null);
                  }}
                >
                  <div 
                    className={cn(
                      "flex items-center justify-between px-2.5 py-1.5 border-b border-gray-100 rounded-lg hover:bg-[#FAFAFA] transition-all duration-200", 
                      dropTargetId === cat.id ? "bg-blue-50 ring-2 ring-blue-500 scale-[1.01] px-3" : ""
                    )}
                  >
                    <div 
                      className="flex items-center gap-2 cursor-pointer flex-1 min-w-0"
                      onClick={() => setCollapsedCategories(prev => ({ ...prev, [cat.id]: !prev[cat.id] }))}
                    >
                      <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: theme.hex }}></div>
                      <h4 className="font-bold text-xs truncate" style={{ color: theme.hex }}>{cat.name}</h4>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCategoryExpandTasks(cat.id);
                        }}
                        className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                        title="باز کردن پروژه‌های این دسته"
                      >
                        <ChevronsDown className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCategoryCollapseTasks(cat.id);
                        }}
                        className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                        title="بستن پروژه‌های این دسته"
                      >
                        <ChevronsUp className="w-3.5 h-3.5" />
                      </button>
                      <div className="w-px h-3 bg-gray-200 mx-1"></div>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setInlineAddState({ parentId: null, categoryId: cat.id, type: 'category' });
                        }}
                        className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                        title="افزودن تسک در این دسته"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                        onClick={() => setCollapsedCategories(prev => ({ ...prev, [cat.id]: !prev[cat.id] }))}
                      >
                        <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", isCatCollapsed ? "rotate-180" : "rotate-0")} style={{ color: theme.hex }} />
                      </button>
                    </div>
                  </div>
                  {!isCatCollapsed && catTasks.map(task => renderTaskNode(task, 0, theme))}
                  {!isCatCollapsed && inlineAddState?.type === 'category' && inlineAddState.categoryId === cat.id && (
                    <div className="mt-2">
                      <InlineTaskInput onSubmit={(t) => { handleInlineAdd(t, null, cat.id); }} onCancel={() => setInlineAddState(null)} />
                    </div>
                  )}
                </div>
              );
            };

            const renderDomainBlock = (dom: WorkDomain, isInsideWrapper = false) => {
              const domCats = categories.filter(c => c.type === dom.id);
              const renderedCats = domCats.map(renderCategoryBlock).filter(Boolean);
              if (renderedCats.length === 0) return null;

              const isDomCollapsed = collapsedCategories[`dom-${dom.id}`];
              const domTheme = getColorTheme(dom.color);

              return (
                <div 
                  key={dom.id} 
                  className={cn(
                    "rounded-xl border transition-all",
                    isInsideWrapper 
                      ? "border-gray-200/90 bg-white" 
                      : "border-gray-200 bg-white shadow-xs"
                  )}
                >
                  <div 
                    className={cn(
                      "px-3.5 py-2.5 flex items-center justify-between cursor-pointer hover:opacity-90 transition-opacity rounded-t-xl",
                      isDomCollapsed && "rounded-b-xl"
                    )}
                    style={{ 
                      backgroundColor: `${domTheme.hex}14`,
                      borderBottom: isDomCollapsed ? 'none' : `1px solid ${domTheme.hex}30`
                    }}
                    onClick={() => setCollapsedCategories(prev => ({ ...prev, [`dom-${dom.id}`]: !prev[`dom-${dom.id}`] }))}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: domTheme.hex }} />
                      <h4 className="font-bold text-xs" style={{ color: domTheme.hex }}>
                        {dom.name}
                      </h4>
                    </div>
                    <div className="flex items-center gap-1">
                      <ChevronDown 
                        className={cn("w-3.5 h-3.5 transition-transform", isDomCollapsed ? "rotate-180" : "rotate-0")} 
                        style={{ color: domTheme.hex }} 
                      />
                    </div>
                  </div>
                  {!isDomCollapsed && (
                    <div className="p-3.5 space-y-3">
                      {renderedCats}
                    </div>
                  )}
                </div>
              );
            };

            const renderedWrappers = domainWrappers.map(wrap => {
              const wrapDomains = workDomains.filter(d => (wrap.domainIds || []).includes(d.id));
              wrapDomains.forEach(d => assignedDomainIds.add(d.id));

              const renderedDomains = wrapDomains.map(d => renderDomainBlock(d, true)).filter(Boolean);
              if (renderedDomains.length === 0) return null;

              const isWrapCollapsed = collapsedCategories[`wrap-${wrap.id}`];
              const wrapTheme = getColorTheme(wrap.color);

              return (
                <div 
                  key={wrap.id} 
                  className="border-2 rounded-2xl bg-[#FAFAFA] shadow-xs" 
                  style={{ borderColor: `${wrapTheme.hex}45` }}
                >
                  <div 
                    className={cn(
                      "px-4 py-3 flex items-center justify-between cursor-pointer hover:opacity-95 transition-opacity rounded-t-2xl",
                      isWrapCollapsed && "rounded-b-2xl"
                    )}
                    style={{ backgroundColor: `${wrapTheme.hex}18` }}
                    onClick={() => setCollapsedCategories(prev => ({ ...prev, [`wrap-${wrap.id}`]: !prev[`wrap-${wrap.id}`] }))}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: wrapTheme.hex }} />
                      <h3 className="font-black text-sm" style={{ color: wrapTheme.hex }}>
                        {wrap.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <ChevronDown 
                        className={cn("w-4 h-4 transition-transform", isWrapCollapsed ? "rotate-180" : "rotate-0")} 
                        style={{ color: wrapTheme.hex }} 
                      />
                    </div>
                  </div>
                  {!isWrapCollapsed && (
                    <div className="p-3 sm:p-4 space-y-3">
                      {renderedDomains}
                    </div>
                  )}
                </div>
              );
            }).filter(Boolean);

            const independentDomains = workDomains
              .filter(d => !assignedDomainIds.has(d.id))
              .map(d => renderDomainBlock(d, false))
              .filter(Boolean);

            const uncategorizedDomainsCats = categories
              .filter(c => !workDomains.some(d => d.id === c.type))
              .map(renderCategoryBlock)
              .filter(Boolean);

            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                {renderedWrappers}
                {independentDomains}
                {uncategorizedDomainsCats.length > 0 && (
                  <div className="border border-gray-200 rounded-xl bg-white p-3 space-y-3 shadow-xs">
                    <h4 className="font-bold text-xs text-gray-700 px-1">سایر دسته‌بندی‌ها</h4>
                    {uncategorizedDomainsCats}
                  </div>
                )}
              </div>
            );
          })()}
            
          {/* Uncategorized */}
          {(() => {
            let uncategorizedTasks = tasks.filter(t => t.categoryId === null && t.isRoutine === (activeTab === 'routines') && t.parentId === null);
            if (showFilters) {
              if (filterCategories.length > 0 && !filterCategories.includes('uncategorized')) return null;
              
              uncategorizedTasks = uncategorizedTasks.filter(t => matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id));
            } else {
              uncategorizedTasks = uncategorizedTasks.filter(t => (searchQuery.trim() ? (matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id)) : !t.isArchived));
            }
            if (uncategorizedTasks.length === 0) return null;
            
            const isCollapsed = collapsedCategories['uncategorized'];

            return (
              <div className="border border-[#EEEEEE] rounded-lg bg-white shadow-sm"
                onDragOver={(e) => {
                  if (!draggedTaskId) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDropTargetId('uncategorized');
                  setDropPosition('inside');
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (draggedTaskId) {
                     useAppStore.getState().updateTask(draggedTaskId, { categoryId: null, parentId: null });
                  }
                  setDraggedTaskId(null);
                  setDropTargetId(null);
                  setDropPosition(null);
                }}
              >
                <div 
                  className={cn("bg-[#FAFAFA] rounded-t-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[#F5F5F5] transition-all duration-200",
                    dropTargetId === 'uncategorized' ? "bg-blue-50 ring-2 ring-blue-500 scale-[1.01]" : ""
                  )}
                  onClick={() => setCollapsedCategories(prev => ({ ...prev, ['uncategorized']: !prev['uncategorized'] }))}
                >
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-[#717171]">غیر دسته‌بندی شده</h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCategoryExpandTasks(null);
                      }}
                      className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                      title="باز کردن پروژه‌های این بخش"
                    >
                      <ChevronsDown className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCategoryCollapseTasks(null);
                      }}
                      className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                      title="بستن پروژه‌های این بخش"
                    >
                      <ChevronsUp className="w-4 h-4" />
                    </button>
                    <div className="w-px h-4 bg-gray-200 mx-1"></div>
                    <ChevronDown className={cn("w-4 h-4 text-[#888] transition-transform", isCollapsed ? "rotate-180" : "rotate-0")} />
                  </div>
                </div>
                {!isCollapsed && (
                  <div className="p-4 pt-2 space-y-2 mt-2">
                    {uncategorizedTasks.map(task => renderTaskNode(task, 0))}
                  </div>
                )}
              </div>
            );
          })()}

            {tasks.filter(t => t.isRoutine === (activeTab === 'routines') && (!showFilters ? !t.isArchived : true)).length === 0 && (
              <div className="text-center py-16 text-[#AAA] border border-dashed border-[#CCC] rounded">
                موردی یافت نشد
              </div>
            )}
          </div>
        )}

      </div>
      
      
      {showSaveFilterModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white rounded-lg p-5 shadow-2xl border border-[#EEEEEE]">
            <h3 className="font-bold text-[#1A1A1A] mb-4">ذخیره فیلتر</h3>
            <div className="mb-4">
              <label className="block text-xs font-bold text-[#888] mb-1">نام فیلتر</label>
              <input 
                type="text" 
                value={newFilterName}
                onChange={e => setNewFilterName(e.target.value)}
                placeholder="مثلا: تسک‌های مهم کاری"
                className="w-full bg-white border border-[#EEEEEE] rounded px-3 py-2 text-sm outline-none focus:border-blue-400"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => { setShowSaveFilterModal(false); setNewFilterName(''); }} className="px-4 py-2 text-xs font-bold text-[#888] hover:bg-gray-100 rounded">
                انصراف
              </button>
              <button 
                disabled={!newFilterName.trim()}
                onClick={() => {
                  if (newFilterName.trim()) {
                    addSavedFilter({
                      name: newFilterName.trim(),
                      filters: {
                        searchQuery,
                        categories: filterCategories,
                        archivedStatuses: filterArchivedStatuses,
                        priorities: filterPriorities,
                        efforts: filterEfforts,
                        statuses: filterStatuses,
                        estRanges: filterEstRanges,
                        sideTasks: filterSideTasks,
                        dateRange: filterDateRange,
                        timePresets: filterTimePresets
                      }
                    });
                    setNewFilterName('');
                    setShowSaveFilterModal(false);
                  }
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded"
              >
                ذخیره
              </button>
            </div>
          </div>
        </div>
      )}
      
      {infoTaskId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 max-h-[80vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-bold text-[#1A1A1A]">اطلاعات و تاریخچه تسک</h2>
              <button onClick={() => setInfoTaskId(null)} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto pr-1">
              {(() => {
                const t = tasks.find(x => x.id === infoTaskId);
                if (!t) return null;
                
                const logs = [];
                Object.values(dayPlans).forEach(plan => {
                  plan.sections.forEach(sec => {
                    sec.slots.forEach(slot => {
                      if (slot.executedTaskId === t.id && slot.timeSpentMinutes) {
                        logs.push({ date: plan.date, section: sec.name, hour: slot.hour, minutes: slot.timeSpentMinutes });
                      }
                    });
                  });
                });
                
                logs.sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
                
                return (
                  <div className="space-y-4 text-xs">
                    <div>
                      <span className="font-bold text-[#888] uppercase block mb-1">توضیحات:</span>
                      <p className="text-[#1A1A1A] leading-relaxed">{t.description || 'توضیحاتی ثبت نشده'}</p>
                    </div>
                    <div>
                      <span className="font-bold text-[#888] uppercase block mb-2">لاگ فعالیت‌ها:</span>
                      {logs.length === 0 ? (
                         <div className="text-[#AAA] italic">فعالیتی ثبت نشده است.</div>
                      ) : (
                        <div className="space-y-2 border-t pt-2">
                          {logs.map((l, idx) => (
                            <div key={idx} className="flex justify-between py-1 border-b border-dashed border-[#EEE]">
                              <span className="text-[#717171]">{l.date} - {l.section} (ساعت {l.hour})</span>
                              <span className="font-bold text-[#1A1A1A]">{l.minutes} دقیقه</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      <TasksMindMap 
        isOpen={showMindMap}
        onClose={() => setShowMindMap(false)}
        tasks={tasks}
        categories={categories}
        activeTab={activeTab === 'routines' ? 'routines' : 'tasks'}
        matchedTaskIds={matchedTaskIds}
        ancestorTaskIds={ancestorTaskIds}
        onEditTask={(task) => {
            setShowMindMap(false);
            openTaskEdit(task);
        }}
      />
      {(() => {
        const dt = new Date(targetDate || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
        return (
          <DatePickerModal
            isOpen={isDatePickerOpen}
            onClose={() => setIsDatePickerOpen(false)}
            currentGy={dt.getFullYear()}
            currentGm={dt.getMonth() + 1}
            currentGd={dt.getDate()}
            onSelect={(y, m, d) => {
              setTargetDate(`${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`);
            }}
          />
        );
      })()}

      {(() => {
        const dtFrom = new Date(filterDateRange.from || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
        const dtTo = new Date(filterDateRange.to || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
        return (
          <>
            <DatePickerModal
              isOpen={isFilterFromDatePickerOpen}
              onClose={() => setIsFilterFromDatePickerOpen(false)}
              currentGy={dtFrom.getFullYear()}
              currentGm={dtFrom.getMonth() + 1}
              currentGd={dtFrom.getDate()}
              onSelect={(y, m, d) => {
                setFilterDateRange(prev => ({...prev, from: `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`}));
              }}
            />
            <DatePickerModal
              isOpen={isFilterToDatePickerOpen}
              onClose={() => setIsFilterToDatePickerOpen(false)}
              currentGy={dtTo.getFullYear()}
              currentGm={dtTo.getMonth() + 1}
              currentGd={dtTo.getDate()}
              onSelect={(y, m, d) => {
                setFilterDateRange(prev => ({...prev, to: `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`}));
              }}
            />
          </>
        );
      })()}
      {(() => {
        const dpTask = datePickerTaskId ? tasks.find(t => t.id === datePickerTaskId) : null;
        if (!dpTask) return null;
        const dpDate = dpTask.targetDate ? new Date(dpTask.targetDate) : new Date();
        return (
          <DatePickerModal
            isOpen={!!datePickerTaskId}
            onClose={() => setDatePickerTaskId(null)}
            currentGy={dpDate.getFullYear()}
            currentGm={dpDate.getMonth() + 1}
            currentGd={dpDate.getDate()}
            onSelect={(y, m, d) => {
              updateTask(datePickerTaskId!, { targetDate: `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}` });
              setDatePickerTaskId(null);
            }}
          />
        );
      })()}
      {moveModalTaskId && (
        <MoveTaskModal taskId={moveModalTaskId} onClose={() => setMoveModalTaskId(null)} />
      )}
      {descModalTaskId && (() => {
        const descTask = tasks.find(t => t.id === descModalTaskId);
        if (!descTask) return null;
        const parentPath = getParentPath(descTask.id);
        return (
          <TaskDescriptionModal
            task={descTask}
            parentPath={parentPath}
            onClose={() => setDescModalTaskId(null)}
            onSaveDescription={(newDesc) => {
              updateTask(descTask.id, { description: newDesc });
            }}
          />
        );
      })()}

      {/* Root Portal Popovers for Tasks (prevents clipping by wrappers, domains, or list overflow) */}
      {(() => {
        const activeTaskId = propPopoverTaskId || estPopoverTaskId || deadlinePopoverTaskId;
        if (!activeTaskId || !popoverAnchorRect) return null;
        const task = tasks.find(t => t.id === activeTaskId);
        if (!task) return null;

        const closeAllPopovers = () => {
          setPropPopoverTaskId(null);
          setEstPopoverTaskId(null);
          setDeadlinePopoverTaskId(null);
          setPopoverAnchorRect(null);
        };

        const isEst = estPopoverTaskId === task.id;
        const isProp = propPopoverTaskId === task.id;
        const isDeadline = deadlinePopoverTaskId === task.id;

        const popoverWidth = isEst ? 150 : (isDeadline ? 160 : 135);
        const popoverHeight = isEst ? 250 : (isDeadline ? 120 : 135);

        const spaceBelow = window.innerHeight - popoverAnchorRect.bottom;
        const spaceAbove = popoverAnchorRect.top;

        // Open upwards if not enough space below, or if near the bottom of screen/list
        const openUpwards = spaceBelow < popoverHeight && spaceAbove > 100;

        // In RTL, align right edge of popover with right edge of anchor, clamped within screen margins
        let leftPx = popoverAnchorRect.right - popoverWidth;
        if (leftPx < 8) leftPx = 8;
        if (leftPx + popoverWidth > window.innerWidth - 8) {
          leftPx = window.innerWidth - popoverWidth - 8;
        }

        const popoverStyle: React.CSSProperties = openUpwards
          ? {
              bottom: `${window.innerHeight - popoverAnchorRect.top + 6}px`,
              left: `${leftPx}px`,
              maxHeight: `${Math.min(popoverHeight, spaceAbove - 12)}px`,
            }
          : {
              top: `${popoverAnchorRect.bottom + 6}px`,
              left: `${leftPx}px`,
              maxHeight: `${Math.min(popoverHeight, spaceBelow - 12)}px`,
            };

        return ReactDOM.createPortal(
          <div className="fixed inset-0 z-[9999] pointer-events-auto">
            {/* Backdrop */}
            <div 
              className="fixed inset-0 bg-transparent" 
              onClick={(e) => {
                e.stopPropagation();
                closeAllPopovers();
              }}
            />

            {/* Priority & Effort Popover */}
            {isProp && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-lg p-2.5 w-[130px] flex flex-col gap-2.5 cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-col gap-1.5 items-center">
                  <div className="text-[9px] font-bold text-[#888] uppercase tracking-wider text-center">اولویت</div>
                  <div className="flex gap-1 justify-center">
                    <button 
                      onClick={() => { updateTask(task.id, { priority: 'none' }); closeAllPopovers(); }} 
                      className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", (!task.priority || task.priority === 'none') ? "border-[#1A1A1A] bg-[#FAFAFA] text-[#1A1A1A]" : "border-transparent text-[#AAA] hover:bg-black/5")} 
                      title="بدون اولویت"
                    >
                      <div className="w-2.5 h-[1.5px] bg-current rounded-full" />
                    </button>
                    <button 
                      onClick={() => { updateTask(task.id, { priority: 'high' }); closeAllPopovers(); }} 
                      className={cn("w-6 h-6 flex items-center justify-center rounded text-[11px] font-black transition-colors border", task.priority === 'high' ? "border-red-300 bg-red-50 text-red-700" : "border-transparent text-red-500 hover:bg-red-50")} 
                      title="بالا"
                    >
                      ۱
                    </button>
                    <button 
                      onClick={() => { updateTask(task.id, { priority: 'medium' }); closeAllPopovers(); }} 
                      className={cn("w-6 h-6 flex items-center justify-center rounded text-[11px] font-black transition-colors border", task.priority === 'medium' ? "border-orange-300 bg-orange-50 text-orange-700" : "border-transparent text-orange-500 hover:bg-orange-50")} 
                      title="متوسط"
                    >
                      ۲
                    </button>
                    <button 
                      onClick={() => { updateTask(task.id, { priority: 'low' }); closeAllPopovers(); }} 
                      className={cn("w-6 h-6 flex items-center justify-center rounded text-[11px] font-black transition-colors border", task.priority === 'low' ? "border-blue-300 bg-blue-50 text-blue-700" : "border-transparent text-blue-500 hover:bg-blue-50")} 
                      title="پایین"
                    >
                      ۳
                    </button>
                  </div>
                </div>
                <div className="border-t border-[#EEEEEE] pt-2 flex flex-col gap-1.5 items-center">
                  <div className="text-[9px] font-bold text-[#888] uppercase tracking-wider text-center">جنس کار</div>
                  <div className="flex gap-1 justify-center">
                    <button 
                      onClick={() => { updateTask(task.id, { effortType: 'none' }); closeAllPopovers(); }} 
                      className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", (!task.effortType || task.effortType === 'none') ? "border-[#1A1A1A] bg-[#FAFAFA] text-[#1A1A1A]" : "border-transparent text-[#AAA] hover:bg-black/5")} 
                      title="بدون جنس کار"
                    >
                      <div className="w-2.5 h-[1.5px] bg-current rounded-full" />
                    </button>
                    <button 
                      onClick={() => { updateTask(task.id, { effortType: 'focused' }); closeAllPopovers(); }} 
                      className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", task.effortType === 'focused' ? "border-purple-300 bg-purple-50 text-purple-700" : "border-transparent text-purple-500 hover:bg-purple-50")} 
                      title="متمرکز"
                    >
                      <Brain className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => { updateTask(task.id, { effortType: 'light' }); closeAllPopovers(); }} 
                      className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", task.effortType === 'light' ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-transparent text-emerald-500 hover:bg-emerald-50")} 
                      title="سبک"
                    >
                      <Feather className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => { updateTask(task.id, { effortType: 'short' }); closeAllPopovers(); }} 
                      className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", task.effortType === 'short' ? "border-amber-300 bg-amber-50 text-amber-700" : "border-transparent text-amber-500 hover:bg-amber-50")} 
                      title="کوتاه"
                    >
                      <Timer className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Deadline Popover */}
            {isDeadline && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-lg p-2.5 w-40 flex flex-col gap-1.5 cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center px-0.5">
                  <span className="text-xs font-bold text-[#1A1A1A] tracking-wider" dir="ltr">
                    {task.targetDate ? formatJalaali(task.targetDate).replace(/\//g, '.') : 'بدون تاریخ'}
                  </span>
                  <button 
                    onClick={() => { 
                      setDatePickerTaskId(task.id); 
                      closeAllPopovers(); 
                    }}
                    className="p-1 hover:bg-[#FAFAFA] rounded text-[#888] hover:text-[#1A1A1A] transition-colors"
                    title="تغییر تاریخ (باز کردن تقویم)"
                  >
                    <CalendarDays className="w-4 h-4" />
                  </button>
                </div>

                {/* Quick Today / Tomorrow Buttons */}
                <div className="flex items-center gap-1 pt-1 border-t border-[#EEEEEE]">
                  <button
                    type="button"
                    onClick={() => {
                      const tStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
                      updateTask(task.id, { targetDate: tStr });
                      closeAllPopovers();
                    }}
                    className={cn(
                      "flex-1 py-1 rounded text-[9.5px] font-bold transition-colors text-center border",
                      task.targetDate === new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
                        ? "bg-black text-white border-black shadow-2xs" 
                        : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
                    )}
                  >
                    امروز
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tmrw = new Date();
                      tmrw.setDate(tmrw.getDate() + 1);
                      const tmrwStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(tmrw);
                      updateTask(task.id, { targetDate: tmrwStr });
                      closeAllPopovers();
                    }}
                    className={cn(
                      "flex-1 py-1 rounded text-[9.5px] font-bold transition-colors text-center border",
                      (() => {
                        const tmrw = new Date();
                        tmrw.setDate(tmrw.getDate() + 1);
                        return task.targetDate === new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(tmrw);
                      })()
                        ? "bg-black text-white border-black shadow-2xs" 
                        : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200"
                    )}
                  >
                    فردا
                  </button>
                </div>

                <div className="border-t border-[#EEEEEE] pt-1.5 mt-0.5">
                  <label className="flex items-center gap-1.5 cursor-pointer px-0.5">
                    <input 
                      type="checkbox" 
                      className="w-3.5 h-3.5 accent-black rounded-[2px]"
                      checked={task.isHardDeadline || false} 
                      onChange={(e) => updateTask(task.id, { isHardDeadline: e.target.checked })} 
                    />
                    <span className="text-[10px] font-bold text-[#717171]">قطعی است</span>
                  </label>
                </div>
                <div className="border-t border-[#EEEEEE] pt-1 mt-0.5">
                  <button
                    onClick={() => { 
                      updateTask(task.id, { targetDate: null, isHardDeadline: false }); 
                      closeAllPopovers(); 
                    }}
                    className="text-[9px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 px-2 py-1 rounded transition-colors w-full text-center"
                  >
                    حذف ددلاین
                  </button>
                </div>
              </div>
            )}

            {/* Estimation Popover */}
            {isEst && (
              <div 
                className="fixed bg-white shadow-[0_4px_24px_rgba(0,0,0,0.18)] border border-[#E5E7EB] rounded-2xl p-2.5 w-[140px] cursor-default text-right pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
                style={popoverStyle}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-[10px] font-bold text-[#888] mb-2 text-center uppercase tracking-wider">تخمین زمان</div>
                
                <div className="relative w-full h-[160px] overflow-hidden rounded-xl bg-slate-50 border border-slate-100">
                  {/* Highlight band in the middle */}
                  <div className="absolute top-1/2 left-0 right-0 h-8 -mt-4 bg-black/5 pointer-events-none border-y border-black/10" />
                  
                  <div 
                    ref={el => {
                      if (el && !el.dataset.initialized) {
                        el.dataset.initialized = 'true';
                        if (task.estimatedMinutes > 0) {
                          const idx = estimationOptions.indexOf(task.estimatedMinutes);
                          if (idx !== -1) {
                            el.scrollTop = idx * 32;
                          }
                        }
                      }
                    }}
                    className="w-full h-full overflow-y-auto snap-y snap-mandatory scroll-smooth"
                    style={{ scrollbarWidth: 'none' }}
                  >
                    <div className="h-[64px]" /> {/* Top padding */}
                    {estimationOptions.map(opt => (
                      <button
                        key={opt}
                        onClick={() => { 
                          updateTask(task.id, { estimatedMinutes: opt }); 
                          closeAllPopovers(); 
                        }}
                        className={cn(
                          "w-full h-8 flex items-center justify-center snap-center transition-all duration-200 relative z-10",
                          task.estimatedMinutes === opt ? "text-[#1A1A1A] font-black text-sm" : "text-slate-400 font-medium text-xs hover:text-slate-600"
                        )}
                      >
                        {formatEstTime(opt)}
                      </button>
                    ))}
                    <div className="h-[64px]" /> {/* Bottom padding */}
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-gray-100">
                  <button 
                    onClick={() => { 
                      updateTask(task.id, { estimatedMinutes: 0 }); 
                      closeAllPopovers(); 
                    }} 
                    className="text-[9px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 px-3 py-1.5 rounded-lg transition-colors w-full text-center"
                  >
                    حذف تخمین
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body
        );
      })()}

      {/* Task Execution History Modal */}
      <TaskExecutionHistoryModal
        taskId={historyModalTaskId}
        isOpen={!!historyModalTaskId}
        onClose={() => setHistoryModalTaskId(null)}
      />

      {/* Recurrence Configuration Modal */}
      <RecurrenceConfigModal
        isOpen={!!recurrenceModalTaskId}
        initialRecurrence={tasks.find(t => t.id === recurrenceModalTaskId)?.recurrence}
        onClose={() => setRecurrenceModalTaskId(null)}
        onSave={(newRecurrence) => {
          if (recurrenceModalTaskId) {
            updateTask(recurrenceModalTaskId, { 
              recurrence: newRecurrence || undefined,
              isRoutine: true 
            });
          }
        }}
      />
    </div>
    </>
  );
}
