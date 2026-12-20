const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

// Add to imports
code = code.replace(
  "import { DatePickerModal } from '../components/Modals';",
  "import { DatePickerModal, CategorySelectModal, ParentTaskSelectModal } from '../components/Modals';"
);

// Add state for these modals
code = code.replace(
  "const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);",
  "const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);\n  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);\n  const [isParentTaskModalOpen, setIsParentTaskModalOpen] = useState(false);"
);

// Replace Category Select HTML
const oldCategorySelect = `<select className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                   <option value="null">-- بدون دسته --</option>
                   {[...categories].sort((a,b)=>(categorySortOrder[a.type]||99)-(categorySortOrder[b.type]||99)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                 </select>`;

const newCategorySelect = `<button
                   type="button"
                   onClick={() => setIsCategoryModalOpen(true)}
                   className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 text-sm text-right flex justify-between items-center focus:border-black outline-none"
                 >
                   <span className={categoryId === 'null' ? 'text-[#AAA]' : 'text-black'}>
                     {categoryId === 'null' ? '-- بدون دسته --' : categories.find(c => c.id === categoryId)?.name || 'نامشخص'}
                   </span>
                   <ChevronDown className="w-4 h-4 text-[#AAA]" />
                 </button>
                 <CategorySelectModal
                   isOpen={isCategoryModalOpen}
                   onClose={() => setIsCategoryModalOpen(false)}
                   onSelect={(id) => setCategoryId(id)}
                 />`;

code = code.replace(oldCategorySelect, newCategorySelect);

// Replace Parent Task Select HTML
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
                       while (current && current.parentId) {
                         if (current.parentId === editingTaskId) return false;
                         current = tasks.find(pt => pt.id === current.parentId)!;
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
                 />`;

code = code.replace(oldParentTaskSelect, newParentTaskSelect);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
