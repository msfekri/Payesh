const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const filterLogic = `tasks.filter(t => t.id !== editingTaskId && !t.isDetailed && t.isRoutine === (activeTab === 'routines') && (categoryId === 'null' || t.categoryId === categoryId))`;

const newFilterLogic = `tasks.filter(t => {
                     if (t.id === editingTaskId || t.isDetailed || t.isRoutine !== (activeTab === 'routines')) return false;
                     if (categoryId !== 'null' && t.categoryId !== categoryId) return false;
                     if (editingTaskId) {
                       // prevent descendant selection
                       let current = t;
                       let visited = new Set();
                       while (current && current.parentId && !visited.has(current.id)) {
                         visited.add(current.id);
                         if (current.parentId === editingTaskId) return false;
                         current = tasks.find(x => x.id === current.parentId);
                       }
                     }
                     return true;
                   })`;

code = code.replace(filterLogic, newFilterLogic);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
