const fs = require('fs');
let code = fs.readFileSync('src/store.ts', 'utf-8');

// 1. Add Annual Types
const typesInjection = `export interface DayPlan {
  date: string;
  sections: DaySection[];
}

export interface WeeklyAllocation {
  weekNumber: number;
  hours: number;
  description: string;
}

export interface AnnualProject {
  id: string;
  categoryId: string;
  targetHours: number;
  overallGoal: string;
  allocations: Record<number, WeeklyAllocation>;
}`;

code = code.replace(`export interface DayPlan {
  date: string;
  sections: DaySection[];
}`, typesInjection);

// 2. Add to AppState
const stateInjection = `  reportsDate: string | null;
  setReportsDate: (date: string) => void;
  
  // Annual Planning
  annualStartDate: string | null;
  setAnnualStartDate: (date: string) => void;
  annualProjects: AnnualProject[];
  addAnnualProject: (project: Omit<AnnualProject, 'id'>) => void;
  updateAnnualProject: (id: string, updates: Partial<AnnualProject>) => void;
  deleteAnnualProject: (id: string) => void;
  updateWeeklyAllocation: (projectId: string, weekNumber: number, allocation: Partial<WeeklyAllocation>) => void;
}`;

code = code.replace(`  reportsDate: string | null;
  setReportsDate: (date: string) => void;
}`, stateInjection);

// 3. Add to store defaults
const defaultsInjection = `      reportsDate: null,
      setReportsDate: (date) => set({ reportsDate: date }),
      
      annualStartDate: null,
      setAnnualStartDate: (date) => set({ annualStartDate: date }),
      annualProjects: [],
      addAnnualProject: (project) => set((state) => ({
        annualProjects: [...state.annualProjects, { ...project, id: crypto.randomUUID(), allocations: {} }]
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
      }),`;

code = code.replace(`      reportsDate: null,
      setReportsDate: (date) => set({ reportsDate: date }),`, defaultsInjection);

// 4. Add to resetStore and importData
code = code.replace(`        dayPlans: {}
      })),`, `        dayPlans: {},
        annualStartDate: null,
        annualProjects: []
      })),`);
      
code = code.replace(`        dayPlans: data.dayPlans || {}
      }))`, `        dayPlans: data.dayPlans || {},
        annualStartDate: data.annualStartDate || null,
        annualProjects: data.annualProjects || []
      }))`);

fs.writeFileSync('src/store.ts', code);
