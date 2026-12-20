const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const oldParentSelect = `onChange={(e) => setParentId(e.target.value)}`;
const newParentSelect = `onChange={(e) => {
                   const newParentId = e.target.value;
                   setParentId(newParentId);
                   if (newParentId !== 'null') {
                     const parentTask = tasks.find(t => t.id === newParentId);
                     if (parentTask && parentTask.categoryId) {
                       setCategoryId(parentTask.categoryId);
                     }
                   }
                 }}`;

code = code.replace(oldParentSelect, newParentSelect);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
