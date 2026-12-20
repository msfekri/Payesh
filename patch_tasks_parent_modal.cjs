const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const oldParentTaskSelect = `<select className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm" value={parentId} onChange={(e) => {
                   const newParentId = e.target.value;
                   setParentId(newParentId);
                   if (newParentId !== 'null') {
                     const parentTask = tasks.find(t => t.id === newParentId);
                     if (parentTask && parentTask.categoryId) {
                       setCategoryId(parentTask.categoryId);
                     }
                   }
                 }}>
                   <option value="null">-- بالاترین سطح --</option>
                   {tasks.filter(t => {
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
                   }).map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                 </select>`;

const newParentTaskSelect = `<button
                   type="button"
                   onClick={() => setIsParentTaskModalOpen(true)}
                   className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 text-sm text-right flex justify-between items-center focus:border-black outline-none"
                 >
                   <span className={parentId === 'null' ? 'text-[#AAA]' : 'text-black'}>
                     {parentId === 'null' ? '-- بالاترین سطح --' : tasks.find(t => t.id === parentId)?.title || 'نامشخص'}
                   </span>
                   <ChevronDown className="w-4 h-4 text-[#AAA]" />
                 </button>
                 <ParentTaskSelectModal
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

code = code.replace(oldParentTaskSelect, newParentTaskSelect);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
