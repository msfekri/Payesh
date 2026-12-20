const fs = require('fs');
let code = fs.readFileSync('src/store.ts', 'utf-8');

code = code.replace(
  "  resetStore: () => void;\n}",
  "  resetStore: () => void;\n\n  plannerDate: string | null;\n  plannerSection: string | null;\n  setPlannerState: (date: string, section: string) => void;\n  reportsDate: string | null;\n  setReportsDate: (date: string) => void;\n}"
);

code = code.replace(
  "      dayPlans: {},\n      \n      addCategory:",
  "      dayPlans: {},\n      plannerDate: null,\n      plannerSection: null,\n      setPlannerState: (date, section) => set({ plannerDate: date, plannerSection: section }),\n      reportsDate: null,\n      setReportsDate: (date) => set({ reportsDate: date }),\n      \n      addCategory:"
);

const originalUpdate = "tasks: state.tasks.map(t => t.id === id ? { ...t, ...updates } : t)";
const replaceUpdate = `tasks: state.tasks.map(t => {
          if (t.id === id) return { ...t, ...updates };
          if (updates.isArchived !== undefined) {
             const isDescendant = (taskId, targetId) => {
                let current = state.tasks.find(x => x.id === taskId);
                while (current && current.parentId) {
                   if (current.parentId === targetId) return true;
                   current = state.tasks.find(x => x.id === current.parentId);
                }
                return false;
             };
             if (isDescendant(t.id, id)) {
                return { ...t, isArchived: updates.isArchived };
             }
          }
          return t;
        })`;
        
code = code.replace(originalUpdate, replaceUpdate);

fs.writeFileSync('src/store.ts', code);
