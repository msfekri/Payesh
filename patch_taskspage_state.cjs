const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

// 1. Add state
code = code.replace(
  "const [isDetailed, setIsDetailed] = useState(false);",
  "const [isDetailed, setIsDetailed] = useState(false);\n  const [isSideTask, setIsSideTask] = useState(false);"
);

// 2. Add to resetTaskForm
code = code.replace(
  "setIsDetailed(false);",
  "setIsDetailed(false);\n    setIsSideTask(false);"
);

// 3. Add to openTaskEdit
code = code.replace(
  "setIsDetailed(task.isDetailed);",
  "setIsDetailed(task.isDetailed);\n    setIsSideTask(!!task.isSideTask);"
);

// 4. Add to openTaskCreateForParent
// Wait, resetTaskForm handles this there.

// 5. Add to handleCreateOrUpdateTask payload
code = code.replace(
  "isDetailed,",
  "isDetailed,\n      isSideTask,"
);

// 6. Add checkbox to form UI
const isDetailedHtml = `<label className="flex items-center gap-2 text-xs font-bold text-[#1A1A1A] cursor-pointer bg-[#FAFAFA] border border-[#EEEEEE] px-3 py-2 rounded hover:bg-[#F0F0F0] transition-colors">
                      <input type="checkbox" checked={isDetailed} onChange={e => setIsDetailed(e.target.checked)} className="accent-black" />
                      این یک تسک خرد است (چک‌لیست)
                    </label>`;
const isDetailedHtmlNew = `<label className="flex items-center gap-2 text-xs font-bold text-[#1A1A1A] cursor-pointer bg-[#FAFAFA] border border-[#EEEEEE] px-3 py-2 rounded hover:bg-[#F0F0F0] transition-colors">
                      <input type="checkbox" checked={isDetailed} onChange={e => setIsDetailed(e.target.checked)} className="accent-black" />
                      این یک تسک خرد است (چک‌لیست)
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-[#1A1A1A] cursor-pointer bg-[#FAFAFA] border border-[#EEEEEE] px-3 py-2 rounded hover:bg-[#F0F0F0] transition-colors">
                      <input type="checkbox" checked={isSideTask} onChange={e => setIsSideTask(e.target.checked)} className="accent-black" />
                      کار کناره (Side Task)
                    </label>`;
code = code.replace(isDetailedHtml, isDetailedHtmlNew);

// 7. Add tag to task row
const tagOld = `{task.isDetailed && <span className="text-[9px] bg-black/5 px-1.5 py-0.5 rounded font-bold uppercase">تسک خرد</span>}`;
const tagNew = `{task.isDetailed && <span className="text-[9px] bg-black/5 px-1.5 py-0.5 rounded font-bold uppercase">تسک خرد</span>}
              {task.isSideTask && <span className="text-[9px] bg-orange-100 text-orange-800 px-1.5 py-0.5 rounded font-bold uppercase">کار کناره</span>}`;
code = code.replace(tagOld, tagNew);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
