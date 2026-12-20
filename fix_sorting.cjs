const fs = require('fs');

// TasksPage
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
if (!code.includes('categorySortOrder')) {
  code = code.replace("import { useAppStore, Category, Task, CategoryType, EffortType, Priority, TaskStatus } from '../store';", "import { useAppStore, Category, Task, CategoryType, EffortType, Priority, TaskStatus, categorySortOrder } from '../store';");
}
// Find: {categories.map(cat => {
// and {categories.filter
code = code.replace(/\{categories\.map/g, "{[...categories].sort((a,b)=>(categorySortOrder[a.type]||99)-(categorySortOrder[b.type]||99)).map");
code = code.replace(/\{categories\.filter/g, "{[...categories].sort((a,b)=>(categorySortOrder[a.type]||99)-(categorySortOrder[b.type]||99)).filter");
fs.writeFileSync('src/pages/TasksPage.tsx', code);

// SettingsPage
let settings = fs.readFileSync('src/pages/SettingsPage.tsx', 'utf-8');
if (!settings.includes('categorySortOrder')) {
  settings = settings.replace("import { useAppStore, CategoryType } from '../store';", "import { useAppStore, CategoryType, categorySortOrder } from '../store';");
}
settings = settings.replace(/\{categories\.map/g, "{[...categories].sort((a,b)=>(categorySortOrder[a.type]||99)-(categorySortOrder[b.type]||99)).map");
fs.writeFileSync('src/pages/SettingsPage.tsx', settings);

