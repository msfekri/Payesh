const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const storeRegex = /const \{ tasks, categories, addCategory, updateCategory, deleteCategory, addTask, updateTask, deleteTask \} = useAppStore\(\);/;
const storeReplace = `const { tasks, categories, addCategory, updateCategory, deleteCategory, addTask, updateTask, deleteTask, tasksActiveTab, setTasksActiveTab } = useAppStore();`;
code = code.replace(storeRegex, storeReplace);

const stateRegex = /const \[activeTab, setActiveTab\] = useState<\'planned\' \| \'routines\' \| \'archived\'\>\(\'planned\'\);/;
const stateReplace = `const activeTab = tasksActiveTab;\n  const setActiveTab = setTasksActiveTab;`;
code = code.replace(stateRegex, stateReplace);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
