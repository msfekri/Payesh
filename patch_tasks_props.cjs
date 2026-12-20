const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const oldModalUsage = `<ParentTaskSelectModal
                   isOpen={isParentTaskModalOpen}
                   onClose={() => setIsParentTaskModalOpen(false)}
                   onSelect={(id) => {
                     setParentId(id);
                     if (id !== 'null') {
                       const parentTask = tasks.find(t => t.id === id);
                       if (parentTask && parentTask.categoryId) {
                         setCategoryId(parentTask.categoryId);
                       }
                     }
                   }}
                   currentTaskId={editingTaskId}
                 />`;

const newModalUsage = `<ParentTaskSelectModal
                   isOpen={isParentTaskModalOpen}
                   onClose={() => setIsParentTaskModalOpen(false)}
                   onSelect={(id) => {
                     setParentId(id);
                     if (id !== 'null') {
                       const parentTask = tasks.find(t => t.id === id);
                       if (parentTask && parentTask.categoryId) {
                         setCategoryId(parentTask.categoryId);
                       }
                     }
                   }}
                   currentTaskId={editingTaskId}
                   categoryId={categoryId}
                   isRoutine={activeTab === 'routines'}
                 />`;

code = code.replace(oldModalUsage, newModalUsage);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
