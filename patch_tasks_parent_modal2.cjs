const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const regex = /<select className="w-full bg-\[#FAFAFA\] border border-\[#EEEEEE\] rounded px-3 py-2 outline-none focus:border-black text-sm" value=\{parentId\} onChange=\{\(e\) => \{[\s\S]*?<\/select>/;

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

code = code.replace(regex, newParentTaskSelect);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
