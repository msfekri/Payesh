const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

code = code.replace(
  "import { useAppStore, CategoryType, categoryColors, categoryTypeLabels } from '../store';",
  "import { useAppStore, CategoryType, categoryColors, categoryTypeLabels, categorySortOrder } from '../store';"
);

code = code.replace(
  "  const { categories, tasks, dayPlans, addCategory, updateCategory, deleteCategory, addTask, updateTask, deleteTask } = useAppStore();",
  `  const { categories: rawCategories, tasks, dayPlans, addCategory, updateCategory, deleteCategory, addTask, updateTask, deleteTask } = useAppStore();
  const categories = [...rawCategories].sort((a, b) => (categorySortOrder[a.type] || 99) - (categorySortOrder[b.type] || 99));`
);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
