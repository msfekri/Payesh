with open('src/store.ts', 'r') as f:
    content = f.read()

routine_interface = """export interface WeeklyRoutine {
  id: string;
  name: string;
  days: Record<number, { hour: number, slots: { plannedTaskId?: string }[] }[]>;
}

"""

if "export interface WeeklyRoutine" not in content:
    content = content.replace("export interface Task {", routine_interface + "export interface Task {")

state_addition = """  dayPlans: Record<string, DayPlan>;
  weeklyRoutines: WeeklyRoutine[];"""
if "weeklyRoutines:" not in content:
    content = content.replace("  dayPlans: Record<string, DayPlan>;", state_addition)

actions_addition = """  resetStore: () => void;
  addWeeklyRoutine: (routine: Omit<WeeklyRoutine, 'id'>) => void;
  deleteWeeklyRoutine: (id: string) => void;"""
if "addWeeklyRoutine:" not in content:
    content = content.replace("  resetStore: () => void;", actions_addition)

impl_addition = """      resetStore: () => set({ tasks: [], categories: [], dayPlans: {}, weeklyRoutines: [] }),
      addWeeklyRoutine: (routine) => set((state) => ({
        weeklyRoutines: [...(state.weeklyRoutines || []), { ...routine, id: `wr-${Date.now()}` }]
      })),
      deleteWeeklyRoutine: (id) => set((state) => ({
        weeklyRoutines: (state.weeklyRoutines || []).filter(r => r.id !== id)
      })),"""
if "addWeeklyRoutine: (routine)" not in content:
    content = content.replace("      resetStore: () => set({ tasks: [], categories: [], dayPlans: {} }),", impl_addition)

with open('src/store.ts', 'w') as f:
    f.write(content)
