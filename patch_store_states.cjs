const fs = require('fs');
let code = fs.readFileSync('src/store.ts', 'utf-8');

const anchor1 = `  reportsDate: string | null;`;
const insert1 = `  tasksActiveTab: 'planned' | 'routines' | 'archived';
  setTasksActiveTab: (tab: 'planned' | 'routines' | 'archived') => void;
  reportsMode: 'daily' | 'weekly';
  setReportsMode: (mode: 'daily' | 'weekly') => void;
  reportsViewMode: 'grouped' | 'segments';
  setReportsViewMode: (mode: 'grouped' | 'segments') => void;
  `;
code = code.replace(anchor1, insert1 + anchor1);

const anchor2 = `      reportsDate: null,`;
const insert2 = `      tasksActiveTab: 'planned',
      setTasksActiveTab: (tab) => set({ tasksActiveTab: tab }),
      reportsMode: 'daily',
      setReportsMode: (mode) => set({ reportsMode: mode }),
      reportsViewMode: 'grouped',
      setReportsViewMode: (mode) => set({ reportsViewMode: mode }),
      `;
code = code.replace(anchor2, insert2 + anchor2);

fs.writeFileSync('src/store.ts', code);
