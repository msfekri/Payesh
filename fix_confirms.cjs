const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

code = code.replace(
"const [editingTaskId, setEditingTaskId] = useState<string | null>(null);",
"const [editingTaskId, setEditingTaskId] = useState<string | null>(null);\n  const [taskDeleteConfirm, setTaskDeleteConfirm] = useState(false);\n  const [categoryDeleteConfirm, setCategoryDeleteConfirm] = useState(false);"
);

// Fix category delete
const catDelOriginal = `<button type="button" onClick={() => { if (confirm('حذف دسته‌بندی؟ تسک‌های زیرمجموعه بدون دسته خواهند شد.')) { deleteCategory(editingCategoryId); resetCategoryForm(); } }} className="bg-[#FFEFEF] text-red-600 font-bold text-xs uppercase tracking-widest py-3 px-4 rounded border border-red-100">حذف</button>`;
const catDelReplacement = `<button type="button" onClick={() => { 
                  if (categoryDeleteConfirm) { 
                    deleteCategory(editingCategoryId); 
                    resetCategoryForm(); 
                    setCategoryDeleteConfirm(false); 
                  } else { 
                    setCategoryDeleteConfirm(true); 
                    setTimeout(() => setCategoryDeleteConfirm(false), 3000); 
                  } 
                }} className="bg-[#FFEFEF] text-red-600 font-bold text-xs uppercase tracking-widest py-3 px-4 rounded border border-red-100">
                  {categoryDeleteConfirm ? 'برای تایید دوباره کلیک کنید' : 'حذف'}
                </button>`;

code = code.replace(catDelOriginal, catDelReplacement);

// Fix task delete
const taskDelOriginal = `<button type="button" onClick={() => { if (confirm('حذف شود؟')) { deleteTask(editingTaskId); resetTaskForm(); } }} className="bg-[#FFEFEF] text-red-600 font-bold text-xs uppercase tracking-widest py-3 px-4 rounded border border-red-100">حذف</button>`;
const taskDelReplacement = `<button type="button" onClick={() => { 
                  if (taskDeleteConfirm) { 
                    deleteTask(editingTaskId); 
                    resetTaskForm(); 
                    setTaskDeleteConfirm(false);
                  } else { 
                    setTaskDeleteConfirm(true); 
                    setTimeout(() => setTaskDeleteConfirm(false), 3000); 
                  } 
                }} className="bg-[#FFEFEF] text-red-600 font-bold text-xs uppercase tracking-widest py-3 px-4 rounded border border-red-100">
                  {taskDeleteConfirm ? 'برای تایید کلیک کنید' : 'حذف'}
                </button>`;

code = code.replace(taskDelOriginal, taskDelReplacement);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
