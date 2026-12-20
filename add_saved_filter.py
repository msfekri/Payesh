import re

with open('src/store.ts', 'r') as f:
    content = f.read()

saved_filter_iface = """export interface SavedFilter {
  id: string;
  name: string;
  filters: {
    searchQuery: string;
    category: string;
    archived: boolean;
    priority: string;
    effort: string;
    dateRange: { from: string | null; to: string | null };
  };
}

"""

if "export interface SavedFilter" not in content:
    content = content.replace("export interface Task {", saved_filter_iface + "export interface Task {")

# Add to AppState
if "savedFilters: SavedFilter[];" not in content:
    content = content.replace("weeklyRoutines: WeeklyRoutine[];", "weeklyRoutines: WeeklyRoutine[];\n  savedFilters: SavedFilter[];")
    content = content.replace("addWeeklyRoutine: (routine: Omit<WeeklyRoutine, 'id'>) => void;", "addWeeklyRoutine: (routine: Omit<WeeklyRoutine, 'id'>) => void;\n  addSavedFilter: (filter: Omit<SavedFilter, 'id'>) => void;\n  deleteSavedFilter: (id: string) => void;")

# Add to initialState
if "savedFilters: []," not in content:
    content = content.replace("weeklyRoutines: [],", "weeklyRoutines: [],\n      savedFilters: [],")

# Add implementations
if "addSavedFilter: (filter)" not in content:
    impl = """
      addSavedFilter: (filter) => set((state) => ({
        savedFilters: [...(state.savedFilters || []), { ...filter, id: `sf-${Date.now()}` }]
      })),
      deleteSavedFilter: (id) => set((state) => ({
        savedFilters: (state.savedFilters || []).filter(sf => sf.id !== id)
      })),
"""
    content = content.replace("deleteWeeklyRoutine: (id) => set((state) => ({", impl + "      deleteWeeklyRoutine: (id) => set((state) => ({")

# Add to resetStore
if "savedFilters: []," not in content.split("resetStore:")[-1]:
    content = content.replace("weeklyRoutines: [],", "weeklyRoutines: [],\n        savedFilters: [],")

# Add to importData
if "savedFilters: data.savedFilters || []" not in content:
    content = content.replace("weeklyRoutines: data.weeklyRoutines || []", "weeklyRoutines: data.weeklyRoutines || [],\n        savedFilters: data.savedFilters || []")

with open('src/store.ts', 'w') as f:
    f.write(content)

print("done")
