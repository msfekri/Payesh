import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { format } from 'date-fns';
import { safeAsyncStorage } from './lib/safeStorage';
import { enqueueSync } from './lib/syncQueue';
import { diffDayPlanSlots } from './lib/slotMerge';
import { pruneEmptyDayPlanSlots } from './lib/pruneUtils';

// One-time cleanup of bloated historical undo snapshots from previous localStorage versions
try {
  const raw = localStorage.getItem('daily-planner-storage-v2');
  if (raw && raw.includes('"undoHistory"')) {
    const data = JSON.parse(raw);
    if (data?.state?.undoHistory) {
      delete data.state.undoHistory;
      localStorage.setItem('daily-planner-storage-v2', JSON.stringify(data));
    }
  }
} catch {
  // ignore cleanup errors on restricted storage environments
}

export type EffortType = 'focused' | 'light' | 'short' | 'none';
export type TaskStatus = 'todo' | 'completed' | 'expired' | 'pending';
export type Priority = 'low' | 'medium' | 'high' | 'none';
export type Quality = 'bad' | 'medium' | 'good';
export type PlannerColorMode = 'category' | 'domain' | 'wrapper';

export type CategoryType = string;

export interface WorkDomain {
  id: string;
  name: string;
  color: string;
  description?: string;
}

export interface DomainWrapper {
  id: string;
  name: string;
  color: string;
  domainIds: string[];
  description?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  type: string;
}

export interface WeeklyAllocation {
  weekIndex?: number;
  weekNumber?: number;
  hours: number;
  description?: string;
}

export interface AnnualProject {
  id: string;
  name?: string;
  categoryId: string;
  startDate?: string;
  targetHours: number;
  overallGoal?: number;
  allocations: WeeklyAllocation[];
  completedHours?: number;
}
export type SegmentTargetType = 'category' | 'domain' | 'wrapper' | 'custom';

export interface TimeSegment {
  id: string;
  title?: string;
  targetType: SegmentTargetType;
  targetId?: string; // categoryId, domainId, or wrapperId
  customColor?: string;
  date?: string; // YYYY-MM-DD for specific day plan
  dayOfWeek?: number; // 0-6 for weekly routine templates (0=شنبه, ..., 6=جمعه)
  startHour: number; // 0 to 23
  startMinute?: number; // 0, 15, 30, 45 (defaults to 0)
  endHour: number; // 1 to 24
  endMinute?: number; // 0, 15, 30, 45 (defaults to 0)
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AppUndoSnapshot {
  categories: Category[];
  tasks: Task[];
  dayPlans: Record<string, DayPlan>;
  weeklyRoutines: WeeklyRoutine[];
  segments: TimeSegment[];
  savedFilters: SavedFilter[];
  annualProjects: AnnualProject[];
  workDomains: WorkDomain[];
  domainWrappers: DomainWrapper[];
}

export interface WeeklyRoutine {
  id: string;
  name: string;
  days: Record<number, { hour: number, slots: { plannedTaskId?: string; plannedMinutes?: number }[] }[]>;
  segments?: TimeSegment[];
}

export interface SavedFilter {
  id: string;
  name: string;
  filters: {
    searchQuery: string;
    category?: string;
    categories?: string[];
    archived?: boolean;
    archivedStatuses?: string[];
    priority?: string;
    priorities?: string[];
    effort?: string;
    efforts?: string[];
    statuses?: string[];
    estRanges?: string[];
    sideTasks?: string[];
    dateRange: { from: string | null; to: string | null };
    timePresets?: string[];
    hardDeadlineOnly?: boolean;
  };
}

import { TaskRecurrence } from './lib/recurrence';

export interface RoutineInstance {
  id: string;
  taskId: string;
  date: string; // target date YYYY-MM-DD
  isCompleted: boolean;
  timeSpentMinutes?: number;
  quality?: Quality;
  notes?: string;
  order?: number;
  estimatedMinutes?: number;
  priority?: Priority;
  effortType?: EffortType;
}

export interface Task {
  id: string;
  title: string;
  categoryId: string | null;
  parentId: string | null;
  isRoutine: boolean;
  recurrence?: TaskRecurrence;
  isDetailed: boolean;
  isArchived: boolean;
  effortType: EffortType;
  status: TaskStatus;
  priority: Priority;
  description: string;
  targetDate: string | null; // YYYY-MM-DD
  isHardDeadline: boolean;
  estimatedMinutes: number;
  createdAt: string;
  updatedAt?: string;
  isSideTask?: boolean;
}

export interface Slot {
  id: string;
  hour?: number;
  plannedTaskId?: string;
  executedTaskId?: string;
  timeSpentMinutes?: number;
  quality?: Quality;
  isCompleted: boolean;
  plannedMinutes?: number;
  updatedAt?: string;
}

export interface DaySection {
  id: string;
  name: string;
  slots: Slot[];
}

export interface DayPlan {
  date: string; // YYYY-MM-DD
  sections: DaySection[];
  routineInstances?: RoutineInstance[];
  dismissedRoutineTaskIds?: string[];
  updatedAt?: string;
}

interface AppState {
  categories: Category[];
  tasks: Task[];
  dayPlans: Record<string, DayPlan>;
  weeklyRoutines: WeeklyRoutine[];
  savedFilters: SavedFilter[];
  segments: TimeSegment[];
  
  // Actions
  addCategory: (category: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, updates: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'isArchived'>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  reorderTask: (taskId: string, newParentId: string | null, targetIndex: number) => void;
  moveTask: (taskId: string, targetId: string, position: 'before' | 'after' | 'inside') => void;
  
  getOrCreateDayPlan: (date: string) => DayPlan;
  updateSlot: (date: string, sectionId: string, slotId: string, updates: Partial<Slot>) => void;
  addSlot: (date: string, sectionId: string, hour: number) => void;
  removeSlot: (date: string, sectionId: string, slotId: string) => void;
  clearSlot: (date: string, sectionId: string, slotId: string) => void;

  // Routine Instances (Daily Due Independent Routines)
  addRoutineInstance: (date: string, taskId: string, initialProps?: Partial<RoutineInstance>) => void;
  removeRoutineInstance: (date: string, instanceId: string, taskId?: string) => void;
  dismissRoutine: (date: string, taskId: string) => void;
  toggleRoutineInstance: (date: string, instanceId: string) => void;
  updateRoutineInstance: (date: string, instanceId: string, updates: Partial<RoutineInstance>) => void;
  moveRoutineInstanceDate: (fromDate: string, instanceId: string, toDate: string, taskId?: string) => void;
  clearWeekSchedule: (weekDateStrs: string[]) => void;

  resetStore: () => void;
  addWeeklyRoutine: (routine: Omit<WeeklyRoutine, 'id'> & { id?: string }) => void;
  updateWeeklyRoutine: (id: string, updates: Partial<WeeklyRoutine>) => void;
  duplicateWeeklyRoutine: (id: string, newName?: string) => WeeklyRoutine | null;
  applyWeeklyRoutineToDates: (routineOrId: string | WeeklyRoutine, weekDateStrs: string[]) => void;
  addSavedFilter: (filter: Omit<SavedFilter, 'id'>) => void;
  deleteSavedFilter: (id: string) => void;
  deleteWeeklyRoutine: (id: string) => void;
  importData: (data: any) => void;
  pruneEmptySlotsNow: () => { removedSlots: number; removedDays: number };

  addSegment: (segment: Omit<TimeSegment, 'id' | 'createdAt'>) => void;
  updateSegment: (id: string, updates: Partial<TimeSegment>) => void;
  deleteSegment: (id: string) => void;
  undoHistory: AppUndoSnapshot[];
  undo: () => void;

  plannerDate: string | null;
  plannerSection: string | null;
  setPlannerState: (date: string, section: string) => void;
  tasksActiveTab: 'planned' | 'routines' | 'archived';
  setTasksActiveTab: (tab: 'planned' | 'routines' | 'archived') => void;
  reportsMode: 'daily' | 'weekly';
  setReportsMode: (mode: 'daily' | 'weekly') => void;
  reportsViewMode: 'grouped' | 'segments' | 'charts';
  setReportsViewMode: (mode: 'grouped' | 'segments' | 'charts') => void;
    reportsDate: string | null;
  setReportsDate: (date: string) => void;
  globalNavToTasks: { isRoutine?: boolean, editTaskId?: string, returnToPlanner?: boolean, plannerDate?: string } | null;
  setGlobalNavToTasks: (data: { isRoutine?: boolean, editTaskId?: string, returnToPlanner?: boolean, plannerDate?: string } | null) => void;
  globalNavToPlanner: { showTodayTasks?: boolean } | null;
  setGlobalNavToPlanner: (data: { showTodayTasks?: boolean } | null) => void;
  isEffectiveTimeMode: boolean;
  setIsEffectiveTimeMode: (v: boolean) => void;
  plannerColorMode: PlannerColorMode;
  setPlannerColorMode: (mode: PlannerColorMode) => void;
  
  // Annual Planning
  annualStartDate: string | null;
  setAnnualStartDate: (date: string) => void;
  annualProjects: AnnualProject[];
  addAnnualProject: (project: Omit<AnnualProject, 'id'>) => void;
  updateAnnualProject: (id: string, updates: Partial<AnnualProject>) => void;
  deleteAnnualProject: (id: string) => void;
  updateWeeklyAllocation: (projectId: string, weekNumber: number, allocation: Partial<WeeklyAllocation>) => void;

  // Selected Active Year
  selectedYear: number;
  setSelectedYear: (year: number) => void;

  // Work Domains & Wrappers
  workDomains: WorkDomain[];
  domainWrappers: DomainWrapper[];
  addWorkDomain: (domain: Omit<WorkDomain, 'id'>) => void;
  updateWorkDomain: (id: string, updates: Partial<WorkDomain>) => void;
  deleteWorkDomain: (id: string) => void;
  addDomainWrapper: (wrapper: Omit<DomainWrapper, 'id'>) => void;
  updateDomainWrapper: (id: string, updates: Partial<DomainWrapper>) => void;
  deleteDomainWrapper: (id: string) => void;
}

export const DEFAULT_WORK_DOMAINS: WorkDomain[] = [
  { id: 'scientific', name: 'علمی', color: '#3B82F6' },
  { id: 'work', name: 'کاری', color: '#22C55E' },
  { id: 'general', name: 'عمومی', color: '#EAB308' },
  { id: 'personal', name: 'شخصی', color: '#9333EA' },
  { id: 'sleep', name: 'خواب', color: '#6366F1' },
  { id: 'waste', name: 'اتلاف', color: '#EF4444' },
];

export const DEFAULT_DOMAIN_WRAPPERS: DomainWrapper[] = [
  { id: 'professional', name: 'حرفه‌ای', color: '#2563EB', domainIds: ['scientific', 'work'] },
  { id: 'lifestyle', name: 'فردی و عمومی', color: '#A855F7', domainIds: ['general', 'personal'] },
  { id: 'rest_waste', name: 'استراحت و اتلاف', color: '#F97316', domainIds: ['sleep', 'waste'] },
];

export const categoryTypeLabels: Record<string, string> = { 
  scientific: 'علمی', 
  work: 'کاری', 
  general: 'عمومی', 
  personal: 'شخصی', 
  waste: 'اتلاف', 
  sleep: 'خواب' 
};
export const categorySortOrder: Record<string, number> = {
  scientific: 1,
  work: 2,
  general: 3,
  personal: 4,
  sleep: 5,
  waste: 6
};

export const generateEmptySections = (): DaySection[] => {
  const sections = [
    { name: 'بامداد', startHour: 0 },
    { name: 'صبح', startHour: 6 },
    { name: 'بعد از ظهر', startHour: 12 },
    { name: 'شب', startHour: 18 },
  ];
  return sections.map((sec, i) => {
    const slots: Slot[] = [];
    for (let h = 0; h < 6; h++) {
      for (let s = 0; s < 2; s++) {
        slots.push({
          id: `slot-${i}-${h}-${s}`,
          hour: sec.startHour + h,
          isCompleted: false,
        });
      }
    }
    return {
      id: `sec-${i}`,
      name: sec.name,
      slots,
    };
  });
};


// Lightweight immutable reference snapshot — eliminates heavy JSON deep-cloning
// on every mobile tap while keeping full undo accuracy across Zustand immutable updates.
const takeSnapshot = (state: any): AppUndoSnapshot => ({
  categories: state.categories || [],
  tasks: state.tasks || [],
  dayPlans: state.dayPlans || {},
  weeklyRoutines: state.weeklyRoutines || [],
  segments: state.segments || [],
  savedFilters: state.savedFilters || [],
  annualProjects: state.annualProjects || [],
  workDomains: state.workDomains || DEFAULT_WORK_DOMAINS,
  domainWrappers: state.domainWrappers || DEFAULT_DOMAIN_WRAPPERS,
});

const pushHistory = (state: any): AppUndoSnapshot[] => {
  const current = takeSnapshot(state);
  const prev = state.undoHistory || [];
  return [...prev, current].slice(-15);
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      categories: [],
      tasks: [],
      dayPlans: {},
      weeklyRoutines: [],
      savedFilters: [],
      segments: [],
      undoHistory: [],
      plannerDate: null,
      plannerSection: null,
      setPlannerState: (date, section) => set({ plannerDate: date, plannerSection: section }),
      tasksActiveTab: 'planned',
      setTasksActiveTab: (tab) => set({ tasksActiveTab: tab }),
      reportsMode: 'daily',
      setReportsMode: (mode) => set({ reportsMode: mode }),
      reportsViewMode: 'grouped',
      setReportsViewMode: (mode) => set({ reportsViewMode: mode }),
            reportsDate: null,
      setReportsDate: (date) => set({ reportsDate: date }),
      globalNavToTasks: null,
      globalNavToPlanner: null,
      setGlobalNavToPlanner: (data) => set({ globalNavToPlanner: data }),
      setGlobalNavToTasks: (data) => set({ globalNavToTasks: data }),
      isEffectiveTimeMode: false,
      setIsEffectiveTimeMode: (v) => set({ isEffectiveTimeMode: v }),
      plannerColorMode: 'category',
      setPlannerColorMode: (mode) => set({ plannerColorMode: mode }),
      
      annualStartDate: null,
      setAnnualStartDate: (date) => set({ annualStartDate: date }),
      annualProjects: [],
      selectedYear: 1405,
      setSelectedYear: (year) => set({ selectedYear: year }),

      workDomains: DEFAULT_WORK_DOMAINS,
      domainWrappers: DEFAULT_DOMAIN_WRAPPERS,

      addWorkDomain: (domain) => set((state) => ({
        workDomains: [...(state.workDomains || DEFAULT_WORK_DOMAINS), { ...domain, id: `wd-${Date.now()}` }]
      })),

      updateWorkDomain: (id, updates) => set((state) => ({
        workDomains: (state.workDomains || DEFAULT_WORK_DOMAINS).map(d => d.id === id ? { ...d, ...updates } : d)
      })),

      deleteWorkDomain: (id) => set((state) => ({
        workDomains: (state.workDomains || DEFAULT_WORK_DOMAINS).filter(d => d.id !== id),
        domainWrappers: (state.domainWrappers || DEFAULT_DOMAIN_WRAPPERS).map(w => ({
          ...w,
          domainIds: w.domainIds.filter(did => did !== id)
        })),
        categories: state.categories.map(c => c.type === id ? { ...c, type: 'general' } : c)
      })),

      addDomainWrapper: (wrapper) => set((state) => ({
        domainWrappers: [...(state.domainWrappers || DEFAULT_DOMAIN_WRAPPERS), { ...wrapper, id: `wrap-${Date.now()}` }]
      })),

      updateDomainWrapper: (id, updates) => set((state) => ({
        domainWrappers: (state.domainWrappers || DEFAULT_DOMAIN_WRAPPERS).map(w => w.id === id ? { ...w, ...updates } : w)
      })),

      deleteDomainWrapper: (id) => set((state) => ({
        domainWrappers: (state.domainWrappers || DEFAULT_DOMAIN_WRAPPERS).filter(w => w.id !== id)
      })),

      addAnnualProject: (project) => set((state) => ({
        annualProjects: [...state.annualProjects, { ...project, id: crypto.randomUUID(), allocations: [] }]
      })),
      updateAnnualProject: (id, updates) => set((state) => ({
        annualProjects: state.annualProjects.map(p => p.id === id ? { ...p, ...updates } : p)
      })),
      deleteAnnualProject: (id) => set((state) => ({
        annualProjects: state.annualProjects.filter(p => p.id !== id)
      })),
      updateWeeklyAllocation: (projectId, weekNumber, allocation) => set((state) => {
        return {
          annualProjects: state.annualProjects.map(p => {
            if (p.id === projectId) {
              const prevAlloc = p.allocations[weekNumber] || { weekNumber, hours: 0, description: '' };
              return {
                ...p,
                allocations: {
                  ...p.allocations,
                  [weekNumber]: { ...prevAlloc, ...allocation }
                }
              };
            }
            return p;
          })
        };
      }),
      
      addCategory: (categoryData) => set((state) => ({
        undoHistory: pushHistory(state),
        categories: [
          ...state.categories,
          { ...categoryData, id: crypto.randomUUID() }
        ]
      })),

      updateCategory: (id, updates) => set((state) => ({
        undoHistory: pushHistory(state),
        categories: state.categories.map(c => c.id === id ? { ...c, ...updates } : c)
      })),

      deleteCategory: (id) => set((state) => ({
        undoHistory: pushHistory(state),
        categories: state.categories.filter(c => c.id !== id),
        tasks: state.tasks.map(t => t.categoryId === id ? { ...t, categoryId: null } : t)
      })),

      addTask: (taskData) => set((state) => {
        const nowIso = new Date().toISOString();
        return {
          undoHistory: pushHistory(state),
          tasks: [
            ...state.tasks,
            {
              ...taskData,
              id: crypto.randomUUID(),
              createdAt: nowIso,
              updatedAt: nowIso,
              isArchived: false
            }
          ]
        };
      }),
      
      updateTask: (id, updates) => set((state) => {
        const nowIso = new Date().toISOString();
        return {
          undoHistory: pushHistory(state),
          tasks: state.tasks.map(t => {
            if (t.id === id) return { ...t, ...updates, updatedAt: nowIso };
          if (updates.isArchived !== undefined) {
             const isDescendant = (taskId, targetId) => {
                let current = state.tasks.find(x => x.id === taskId);
                let visited = new Set();
                while (current && current.parentId && !visited.has(current.id)) {
                   visited.add(current.id);
                   if (current.parentId === targetId) return true;
                   current = state.tasks.find(x => x.id === current.parentId);
                }
                return false;
             };
             if (isDescendant(t.id, id)) {
                return { ...t, isArchived: updates.isArchived, updatedAt: nowIso };
             }
          }
          return t;
        })
        };
      }),
      
      deleteTask: (id) => set((state) => ({
        undoHistory: pushHistory(state),
        tasks: state.tasks.filter(t => t.id !== id)
      })),
      
      moveTask: (taskId, targetId, position) => set((state) => {
        const tasks = [...state.tasks];
        const taskIndex = tasks.findIndex(t => t.id === taskId);
        const targetIndex = tasks.findIndex(t => t.id === targetId);
        
        if (taskIndex === -1 || targetIndex === -1) return state;
        if (taskId === targetId) return state; // cannot move into itself
        
        // Prevent moving into a descendant
        const getDescendants = (id: string, visited = new Set<string>()): Set<string> => {
          if (visited.has(id)) return visited;
          visited.add(id);
          tasks.filter(t => t.parentId === id).forEach(child => getDescendants(child.id, visited));
          return visited;
        };
        const invalidIds = getDescendants(taskId);
        if (invalidIds.has(targetId)) return state;

        const taskToMove = { ...tasks[taskIndex] };
        const targetTask = tasks[targetIndex];

        // Remove the task from its old position
        tasks.splice(taskIndex, 1);
        
        // Find new index (array length may have changed by -1 if target was after task)
        const newTargetIndex = tasks.findIndex(t => t.id === targetId);

        if (position === 'inside') {
          taskToMove.parentId = targetId;
          taskToMove.categoryId = targetTask.categoryId;
          taskToMove.isRoutine = targetTask.isRoutine;
          // insert at the end of the children, or right after the target.
          tasks.splice(newTargetIndex + 1, 0, taskToMove);
        } else {
          taskToMove.parentId = targetTask.parentId;
          taskToMove.categoryId = targetTask.categoryId;
          taskToMove.isRoutine = targetTask.isRoutine;
          if (position === 'before') {
            tasks.splice(newTargetIndex, 0, taskToMove);
          } else {
            tasks.splice(newTargetIndex + 1, 0, taskToMove);
          }
        }
        return { tasks };
      }),
      reorderTask: (taskId, newParentId, targetIndex) => set((state) => {
        const tasks = [...state.tasks];
        const taskIndex = tasks.findIndex(t => t.id === taskId);
        if (taskIndex === -1) return state;
        
        const task = { ...tasks[taskIndex], parentId: newParentId };
        tasks.splice(taskIndex, 1);
        
        // Find all tasks that should be in the same list (same parentId, not archived, not completed, etc.)
        // But since we just want to insert it at a specific position relative to the filtered inbox list,
        // it's easier to just insert it after the item that is currently at targetIndex-1 in the filtered list.
        // Actually, the targetIndex provided will be the index in the *filtered* children list.
        const siblings = tasks.filter(t => t.parentId === newParentId && !t.isArchived && t.status !== 'completed' && t.status !== 'expired' && t.categoryId === null && t.targetDate === null);
        
        if (targetIndex >= siblings.length) {
          tasks.push(task);
        } else {
          const targetSiblingId = siblings[targetIndex].id;
          const targetRealIndex = tasks.findIndex(t => t.id === targetSiblingId);
          tasks.splice(targetRealIndex, 0, task);
        }
        
        return { tasks };
      }),
      
      getOrCreateDayPlan: (date) => {
        const { dayPlans } = get();
        if (dayPlans[date]) return dayPlans[date];
        
        const newPlan: DayPlan = {
          date,
          sections: generateEmptySections()
        };
        
        // Save it immediately so it exists in state
        set((state) => ({
          dayPlans: { ...state.dayPlans, [date]: newPlan }
        }));
        
        return newPlan;
      },
      
      updateSlot: (date, sectionId, slotId, updates) => set((state) => {
        const history = pushHistory(state);
        const nowIso = new Date().toISOString();
        const plan = state.dayPlans[date] || { date, sections: generateEmptySections() };
        
        const updatedSections = plan.sections.map(sec => {
          if (sec.id !== sectionId) return sec;
          return {
            ...sec,
            slots: sec.slots.map(slot => {
              if (slot.id !== slotId) return slot;
              return { ...slot, ...updates, updatedAt: nowIso };
            })
          };
        });
        
        return {
          undoHistory: history,
          dayPlans: {
            ...state.dayPlans,
            [date]: { ...plan, sections: updatedSections, updatedAt: nowIso }
          }
        };
      }),
      
      addSlot: (date, sectionId, hour) => set((state) => {
        const history = pushHistory(state);
        const plan = state.dayPlans[date];
        if (!plan) return state;
        
        const updatedSections = plan.sections.map(sec => {
          if (sec.id !== sectionId) return sec;
          
          const nowIso = new Date().toISOString();
          const newSlot: Slot = {
            id: `slot-${crypto.randomUUID()}`,
            hour,
            isCompleted: false,
            updatedAt: nowIso,
          };
          
          // insert it after the last slot of that hour
          const newSlots = [...sec.slots];
          let lastIdx = -1;
          for (let i = 0; i < newSlots.length; i++) {
            if (newSlots[i].hour === hour) {
              lastIdx = i;
            }
          }
          if (lastIdx !== -1) {
            newSlots.splice(lastIdx + 1, 0, newSlot);
          } else {
            newSlots.push(newSlot);
          }
          
          return { ...sec, slots: newSlots };
        });
        
        return {
          dayPlans: {
            ...state.dayPlans,
            [date]: { ...plan, sections: updatedSections, updatedAt: new Date().toISOString() }
          }
        };
      }),
      
      removeSlot: (date, sectionId, slotId) => set((state) => {
        const history = pushHistory(state);
        const plan = state.dayPlans[date];
        if (!plan) return state;
        
        const updatedSections = plan.sections.map(sec => {
          if (sec.id !== sectionId) return sec;
          
          const slot = sec.slots.find(s => s.id === slotId);
          if (!slot) return sec;

          let countInHour = 0;
          for (let i = 0; i < sec.slots.length; i++) {
            if (sec.slots[i].hour === slot.hour) {
              countInHour++;
            }
          }

          if (countInHour > 2) {
             return { ...sec, slots: sec.slots.filter(s => s.id !== slotId) };
          }
          
          return sec;
        });
        
        return {
          dayPlans: {
            ...state.dayPlans,
            [date]: { ...plan, sections: updatedSections, updatedAt: new Date().toISOString() }
          }
        };
      }),

      clearSlot: (date, sectionId, slotId) => set((state) => {
        const history = pushHistory(state);
        const plan = state.dayPlans[date];
        if (!plan) return state;
        
        const updatedSections = plan.sections.map(sec => {
          if (sec.id !== sectionId) return sec;
          
          return {
            ...sec,
            slots: sec.slots.map(slot => {
              if (slot.id !== slotId) return slot;
              return {
                id: slot.id,
                hour: slot.hour,
                isCompleted: false,
              };
            })
          };
        });
        
        return {
          dayPlans: {
            ...state.dayPlans,
            [date]: { ...plan, sections: updatedSections }
          }
        };
      }),

      addRoutineInstance: (date, taskId, initialProps) => set((state) => {
        const history = pushHistory(state);
        const plan = state.dayPlans[date] || { date, sections: generateEmptySections() };
        const existing = plan.routineInstances || [];
        const dismissed = (plan.dismissedRoutineTaskIds || []).filter(id => id !== taskId);
        const newInstance: RoutineInstance = {
          id: `ri-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          taskId,
          date,
          isCompleted: false,
          order: existing.length,
          ...initialProps
        };
        return {
          undoHistory: history,
          dayPlans: {
            ...state.dayPlans,
            [date]: {
              ...plan,
              routineInstances: [...existing, newInstance],
              dismissedRoutineTaskIds: dismissed
            }
          }
        };
      }),

      removeRoutineInstance: (date, instanceId, taskId) => set((state) => {
        const history = pushHistory(state);
        const plan = state.dayPlans[date];
        if (!plan) return state;
        const currentInstances = plan.routineInstances || [];
        const target = currentInstances.find(ri => ri.id === instanceId);
        const targetTaskId = taskId || target?.taskId;
        const dismissed = plan.dismissedRoutineTaskIds || [];
        const newDismissed = targetTaskId && !dismissed.includes(targetTaskId) ? [...dismissed, targetTaskId] : dismissed;
        return {
          undoHistory: history,
          dayPlans: {
            ...state.dayPlans,
            [date]: {
              ...plan,
              routineInstances: currentInstances.filter(ri => ri.id !== instanceId),
              dismissedRoutineTaskIds: newDismissed
            }
          }
        };
      }),

      dismissRoutine: (date, taskId) => set((state) => {
        const history = pushHistory(state);
        const plan = state.dayPlans[date] || { date, sections: generateEmptySections() };
        const currentInstances = plan.routineInstances || [];
        const dismissed = plan.dismissedRoutineTaskIds || [];
        const newDismissed = !dismissed.includes(taskId) ? [...dismissed, taskId] : dismissed;
        return {
          undoHistory: history,
          dayPlans: {
            ...state.dayPlans,
            [date]: {
              ...plan,
              routineInstances: currentInstances.filter(ri => ri.taskId !== taskId),
              dismissedRoutineTaskIds: newDismissed
            }
          }
        };
      }),

      toggleRoutineInstance: (date, instanceId) => set((state) => {
        const history = pushHistory(state);
        const plan = state.dayPlans[date];
        if (!plan || !plan.routineInstances) return state;
        return {
          undoHistory: history,
          dayPlans: {
            ...state.dayPlans,
            [date]: {
              ...plan,
              routineInstances: plan.routineInstances.map(ri => 
                ri.id === instanceId ? { ...ri, isCompleted: !ri.isCompleted } : ri
              )
            }
          }
        };
      }),

      updateRoutineInstance: (date, instanceId, updates) => set((state) => {
        const history = pushHistory(state);
        const plan = state.dayPlans[date];
        if (!plan || !plan.routineInstances) return state;
        return {
          undoHistory: history,
          dayPlans: {
            ...state.dayPlans,
            [date]: {
              ...plan,
              routineInstances: plan.routineInstances.map(ri => 
                ri.id === instanceId ? { ...ri, ...updates } : ri
              )
            }
          }
        };
      }),

      moveRoutineInstanceDate: (fromDate, instanceId, toDate, taskId) => set((state) => {
        const history = pushHistory(state);
        const fromPlan = state.dayPlans[fromDate] || { date: fromDate, sections: generateEmptySections() };
        const fromInstances = fromPlan.routineInstances || [];
        const targetInstance = fromInstances.find(ri => ri.id === instanceId);
        const targetTaskId = taskId || targetInstance?.taskId;

        const updatedFromInstances = fromInstances.filter(ri => ri.id !== instanceId && (targetTaskId ? ri.taskId !== targetTaskId : true));
        const fromDismissed = fromPlan.dismissedRoutineTaskIds || [];
        const newFromDismissed = targetTaskId && !fromDismissed.includes(targetTaskId) ? [...fromDismissed, targetTaskId] : fromDismissed;

        const toPlan = state.dayPlans[toDate] || { date: toDate, sections: generateEmptySections() };
        const toExisting = toPlan.routineInstances || [];
        const toDismissed = (toPlan.dismissedRoutineTaskIds || []).filter(id => id !== targetTaskId);

        const movedInstance: RoutineInstance = {
          ...(targetInstance || {
            id: `ri-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            taskId: targetTaskId!,
            isCompleted: false,
          }),
          date: toDate,
          order: toExisting.length
        };

        return {
          undoHistory: history,
          dayPlans: {
            ...state.dayPlans,
            [fromDate]: {
              ...fromPlan,
              routineInstances: updatedFromInstances,
              dismissedRoutineTaskIds: newFromDismissed
            },
            [toDate]: {
              ...toPlan,
              routineInstances: [...toExisting, movedInstance],
              dismissedRoutineTaskIds: toDismissed
            }
          }
        };
      }),

      clearWeekSchedule: (weekDateStrs) => set((state) => {
        const history = pushHistory(state);
        const dateSet = new Set(weekDateStrs);
        
        const newDayPlans = { ...state.dayPlans };
        weekDateStrs.forEach(dateStr => {
          if (newDayPlans[dateStr]) {
            newDayPlans[dateStr] = {
              ...newDayPlans[dateStr],
              sections: generateEmptySections(),
              routineInstances: [],
              dismissedRoutineTaskIds: []
            };
          }
        });

        const newSegments = (state.segments || []).filter(s => {
          if (s.date && dateSet.has(s.date)) return false;
          return true;
        });

        return {
          undoHistory: history,
          dayPlans: newDayPlans,
          segments: newSegments
        };
      }),


      undo: () => set((state) => {
        if (!state.undoHistory || state.undoHistory.length === 0) return state;
        const history = [...state.undoHistory];
        const last = history.pop();
        if (!last) return state;
        return {
          categories: last.categories,
          tasks: last.tasks,
          dayPlans: last.dayPlans,
          weeklyRoutines: last.weeklyRoutines,
          segments: last.segments,
          savedFilters: last.savedFilters,
          annualProjects: last.annualProjects,
          workDomains: last.workDomains,
          domainWrappers: last.domainWrappers,
          undoHistory: history
        };
      }),
      addWeeklyRoutine: (routine) => set((state) => {
        const history = pushHistory(state);
        const id = (routine as any).id || `wr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        return {
          undoHistory: history,
          weeklyRoutines: [...(state.weeklyRoutines || []), { ...routine, id }]
        };
      }),
      updateWeeklyRoutine: (id, updates) => set((state) => ({
        undoHistory: pushHistory(state),
        weeklyRoutines: (state.weeklyRoutines || []).map(r => r.id === id ? { ...r, ...updates } : r)
      })),
      duplicateWeeklyRoutine: (id, newName) => {
        let clonedRoutine: WeeklyRoutine | null = null;
        set((state) => {
          const source = (state.weeklyRoutines || []).find(r => r.id === id);
          if (!source) return state;

          const clonedId = `wr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
          const clonedName = newName?.trim() || `${source.name} (کپی)`;

          // Deep clone days 0 to 6
          const clonedDays: Record<number, { hour: number; slots: { plannedTaskId?: string }[] }[]> = {};
          for (let d = 0; d < 7; d++) {
            const daySource = source.days ? (source.days[d] || (source.days as any)[String(d)]) : [];
            const hours = Array.isArray(daySource) ? daySource : [];
            clonedDays[d] = hours.map(h => ({
              hour: h.hour,
              slots: (h.slots || []).map(s => ({ plannedTaskId: s.plannedTaskId, plannedMinutes: (s as any).plannedMinutes }))
            }));
          }

          // Deep clone segments
          const clonedSegments = (source.segments || []).map(seg => ({
            ...seg,
            id: `seg-r-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
          }));

          clonedRoutine = {
            id: clonedId,
            name: clonedName,
            days: clonedDays,
            segments: clonedSegments
          };

          return {
            weeklyRoutines: [...(state.weeklyRoutines || []), clonedRoutine]
          };
        });
        return clonedRoutine;
      },
      applyWeeklyRoutineToDates: (routineOrId, weekDateStrs) => set((state) => {
        const routine = typeof routineOrId === 'string'
          ? (state.weeklyRoutines || []).find(r => r.id === routineOrId)
          : routineOrId;
        if (!routine) return state;

        const newDayPlans = { ...state.dayPlans };

        weekDateStrs.forEach((dateStr, dayIndex) => {
          const dayData = routine.days ? routine.days[dayIndex] : undefined;
          if (!dayData) return;

          let plan = newDayPlans[dateStr];
          if (!plan) {
            plan = { date: dateStr, sections: generateEmptySections() };
          }

          const updatedSections = plan.sections.map((sec, secIdx) => {
            const startH = secIdx * 6;
            const endH = startH + 6;
            const secHours = dayData.filter(hd => hd.hour >= startH && hd.hour < endH);
            if (secHours.length === 0) return sec;

            const hourMap = new Map(secHours.map(hd => [hd.hour, hd.slots]));

            // Build reconstructed slots for this section to ensure all slots are populated
            const newSlotsForSection: Slot[] = [];
            for (let h = startH; h < endH; h++) {
              const routineHourSlots = hourMap.get(h) || [];
              const existingSlotsForHour = sec.slots.filter(s => (s.hour ?? 0) === h);
              const countNeeded = Math.max(2, existingSlotsForHour.length, routineHourSlots.length);

              for (let k = 0; k < countNeeded; k++) {
                const existing = existingSlotsForHour[k];
                const rSlot = routineHourSlots[k];
                const plannedTaskId = rSlot ? (rSlot.plannedTaskId || undefined) : undefined;
                const plannedMinutes = rSlot ? ((rSlot as any).plannedMinutes || undefined) : undefined;

                if (existing) {
                  newSlotsForSection.push({
                    ...existing,
                    plannedTaskId,
                    plannedMinutes
                  });
                } else {
                  newSlotsForSection.push({
                    id: `slot-${secIdx}-${h}-${k}-${crypto.randomUUID().slice(0, 4)}`,
                    hour: h,
                    plannedTaskId,
                    plannedMinutes,
                    isCompleted: false
                  });
                }
              }
            }

            return { ...sec, slots: newSlotsForSection };
          });

          newDayPlans[dateStr] = { ...plan, sections: updatedSections };
        });

        // Sync segments if routine contains segments
        let newSegments = [...(state.segments || [])];
        if (routine.segments && routine.segments.length > 0) {
          // Filter out existing segments on these dates to overwrite cleanly
          newSegments = newSegments.filter(s => !s.date || !weekDateStrs.includes(s.date));
          weekDateStrs.forEach((dateStr, dayIndex) => {
            const daySegs = routine.segments?.filter(s => s.dayOfWeek === dayIndex) || [];
            daySegs.forEach(ds => {
              newSegments.push({
                ...ds,
                id: `seg-app-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                date: dateStr,
                dayOfWeek: undefined
              });
            });
          });
        }

        return { dayPlans: newDayPlans, segments: newSegments };
      }),
      
      addSegment: (segment) => set((state) => {
        const nowIso = new Date().toISOString();
        return {
          undoHistory: pushHistory(state),
          segments: [...(state.segments || []), {
            ...segment,
            id: `seg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            createdAt: nowIso,
            updatedAt: nowIso
          }]
        };
      }),
      updateSegment: (id, updates) => set((state) => ({
        undoHistory: pushHistory(state),
        segments: (state.segments || []).map(s => s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s)
      })),
      deleteSegment: (id) => set((state) => ({
        undoHistory: pushHistory(state),
        segments: (state.segments || []).filter(s => s.id !== id)
      })),

      addSavedFilter: (filter) => set((state) => ({
        savedFilters: [...(state.savedFilters || []), { ...filter, id: `sf-${Date.now()}` }]
      })),
      deleteSavedFilter: (id) => set((state) => ({
        savedFilters: (state.savedFilters || []).filter(sf => sf.id !== id)
      })),
      deleteWeeklyRoutine: (id) => set((state) => ({
        undoHistory: pushHistory(state),
        weeklyRoutines: (state.weeklyRoutines || []).filter(r => r.id !== id)
      })),
      resetStore: () => set(() => ({
        weeklyRoutines: [],
        savedFilters: [],
        segments: [],
        categories: [],
        tasks: [],
        dayPlans: {},
        annualStartDate: null,
        annualProjects: [],
        selectedYear: 1405,
        workDomains: DEFAULT_WORK_DOMAINS,
        domainWrappers: DEFAULT_DOMAIN_WRAPPERS,
      })),
      importData: (data) => {
        const { cleaned } = pruneEmptyDayPlanSlots(data.dayPlans || {});
        const prevSuppress = suppressCloudSync;
        suppressCloudSync = true;
        try {
          set(() => ({
            categories: data.categories || [],
            tasks: data.tasks || [],
            dayPlans: cleaned,
            annualStartDate: data.annualStartDate || null,
            annualProjects: data.annualProjects || [],
            weeklyRoutines: data.weeklyRoutines || [],
            savedFilters: data.savedFilters || [],
            segments: data.segments || [],
            selectedYear: data.selectedYear || 1405,
            workDomains: data.workDomains || DEFAULT_WORK_DOMAINS,
            domainWrappers: data.domainWrappers || DEFAULT_DOMAIN_WRAPPERS,
          }));
        } finally {
          suppressCloudSync = prevSuppress;
        }
      },
      pruneEmptySlotsNow: () => {
        const current = get().dayPlans || {};
        const result = pruneEmptyDayPlanSlots(current);
        if (result.removedSlots > 0 || result.removedDays > 0) {
          runWithoutCloudSync(() => {
            set({ dayPlans: result.cleaned });
          });
        }
        return { removedSlots: result.removedSlots, removedDays: result.removedDays };
      }
    }),
    {
      name: 'daily-planner-storage-v2',
      storage: createJSONStorage(() => safeAsyncStorage),
      partialize: (state) => {
        // Exclude in-memory undo history and transient UI navigation state so switching tabs/days never writes to disk
        const {
          undoHistory,
          globalNavToTasks,
          globalNavToPlanner,
          plannerDate,
          plannerSection,
          tasksActiveTab,
          reportsMode,
          reportsViewMode,
          reportsDate,
          ...rest
        } = state;
        void undoHistory;
        void globalNavToTasks;
        void globalNavToPlanner;
        void plannerDate;
        void plannerSection;
        void tasksActiveTab;
        void reportsMode;
        void reportsViewMode;
        void reportsDate;
        return rest as any;
      },
    }
  )
);

// Wait until Zustand persist finishes reading IndexedDB before first cloud sync runs!
export function waitForStoreHydration(): Promise<void> {
  if (useAppStore.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const timeout = window.setTimeout(() => {
      unsub();
      resolve();
    }, 5000);
    const unsub = useAppStore.persist.onFinishHydration(() => {
      window.clearTimeout(timeout);
      unsub();
      resolve();
    });
  });
}

// Flag to suppress echoing cloud-pulled data right back to Supabase
let suppressCloudSync = false;
export function runWithoutCloudSync(fn: () => void) {
  suppressCloudSync = true;
  try {
    fn();
  } finally {
    suppressCloudSync = false;
  }
}

// Incremental record-level sync subscriber: only queues the exact modified rows
useAppStore.subscribe((state, prev) => {
  if (suppressCloudSync) return;

  const nowIso = new Date().toISOString();

  // Track any record whose local updatedAt wasn't bumped by its action (e.g. routines, undo, drag/drop)
  const taskStampUpdates = new Map<string, string>();
  const dayStampUpdates = new Map<string, string>();
  const segStampUpdates = new Map<string, string>();

  // Tasks diff
  if (state.tasks !== prev.tasks) {
    const prevMap = new Map(prev.tasks.map((t) => [t.id, t]));
    const nextMap = new Map(state.tasks.map((t) => [t.id, t]));
    nextMap.forEach((task, id) => {
      const prevTask = prevMap.get(id);
      if (prevTask !== task) {
        const stamped = !task.updatedAt || task.updatedAt === prevTask?.updatedAt ? nowIso : task.updatedAt;
        if (stamped !== task.updatedAt) taskStampUpdates.set(id, stamped);
        enqueueSync({ type: 'task_upsert', id, data: { ...task, updatedAt: stamped } });
      }
    });
    prevMap.forEach((_, id) => {
      if (!nextMap.has(id)) {
        enqueueSync({ type: 'task_delete', id });
      }
    });
  }

  // Day plans diff (only changed dates + exact slot-level deltas!)
  if (state.dayPlans !== prev.dayPlans) {
    const nextDates = Object.keys(state.dayPlans || {});
    for (const date of nextDates) {
      const nextPlan = state.dayPlans[date];
      const prevPlan = prev.dayPlans?.[date];
      if (nextPlan !== prevPlan) {
        const stamped = !nextPlan.updatedAt || nextPlan.updatedAt === prevPlan?.updatedAt ? nowIso : nextPlan.updatedAt;
        if (stamped !== nextPlan.updatedAt) dayStampUpdates.set(date, stamped);
        const slotDeltas = diffDayPlanSlots(date, prevPlan, nextPlan, stamped);
        enqueueSync({
          type: 'day_upsert',
          date,
          data: { ...nextPlan, updatedAt: stamped },
          slotDeltas,
        });
      }
    }
  }

  // Segments diff
  if (state.segments !== prev.segments) {
    const prevMap = new Map((prev.segments || []).map((s) => [s.id, s]));
    const nextMap = new Map((state.segments || []).map((s) => [s.id, s]));
    nextMap.forEach((seg, id) => {
      const prevSeg = prevMap.get(id);
      if (prevSeg !== seg) {
        const stamped = !seg.updatedAt || seg.updatedAt === prevSeg?.updatedAt ? nowIso : seg.updatedAt;
        if (stamped !== seg.updatedAt) segStampUpdates.set(id, stamped);
        enqueueSync({ type: 'segment_upsert', id, data: { ...seg, updatedAt: stamped } });
      }
    });
    prevMap.forEach((_, id) => {
      if (!nextMap.has(id)) {
        enqueueSync({ type: 'segment_delete', id });
      }
    });
  }

  // Persist stamped updatedAt into local state so mergeSnapshots NEVER sees stale local timestamps
  if (taskStampUpdates.size > 0 || dayStampUpdates.size > 0 || segStampUpdates.size > 0) {
    runWithoutCloudSync(() => {
      useAppStore.setState((cur) => {
        const patch: Partial<AppState> = {};
        if (taskStampUpdates.size > 0) {
          patch.tasks = cur.tasks.map((t) => {
            const ts = taskStampUpdates.get(t.id);
            return ts ? { ...t, updatedAt: ts } : t;
          });
        }
        if (dayStampUpdates.size > 0) {
          const nextDays = { ...cur.dayPlans };
          dayStampUpdates.forEach((ts, date) => {
            if (nextDays[date]) nextDays[date] = { ...nextDays[date], updatedAt: ts };
          });
          patch.dayPlans = nextDays;
        }
        if (segStampUpdates.size > 0) {
          patch.segments = (cur.segments || []).map((s) => {
            const ts = segStampUpdates.get(s.id);
            return ts ? { ...s, updatedAt: ts } : s;
          });
        }
        return patch;
      });
    });
  }

  // Settings / metadata diff
  if (
    state.categories !== prev.categories ||
    state.workDomains !== prev.workDomains ||
    state.domainWrappers !== prev.domainWrappers ||
    state.weeklyRoutines !== prev.weeklyRoutines ||
    state.savedFilters !== prev.savedFilters ||
    state.annualProjects !== prev.annualProjects ||
    state.annualStartDate !== prev.annualStartDate ||
    state.selectedYear !== prev.selectedYear ||
    state.isEffectiveTimeMode !== prev.isEffectiveTimeMode ||
    state.plannerColorMode !== prev.plannerColorMode
  ) {
    enqueueSync({
      type: 'settings_upsert',
      data: {
        categories: state.categories,
        work_domains: state.workDomains,
        domain_wrappers: state.domainWrappers,
        weekly_routines: state.weeklyRoutines,
        saved_filters: state.savedFilters,
        annual_projects: state.annualProjects,
        annual_start_date: state.annualStartDate,
        selected_year: state.selectedYear,
        is_effective_time_mode: state.isEffectiveTimeMode,
        planner_color_mode: state.plannerColorMode,
      },
    });
  }
});
