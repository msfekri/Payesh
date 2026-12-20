const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// 1. Add Pencil to lucide-react imports
code = code.replace(
  "import { ChevronRight, ChevronLeft, Plus, CheckCircle2, Clock, Check, MoreHorizontal, Trash2, X, AlertCircle, Layers } from 'lucide-react';",
  "import { ChevronRight, ChevronLeft, Plus, CheckCircle2, Clock, Check, MoreHorizontal, Trash2, X, AlertCircle, Layers, Pencil } from 'lucide-react';"
);

// 2. Add setGlobalNavToTasks
code = code.replace(
  "const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, categories, removeSlot, clearSlot, plannerDate, plannerSection, setPlannerState, isEffectiveTimeMode, updateTask } = useAppStore();",
  "const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, categories, removeSlot, clearSlot, plannerDate, plannerSection, setPlannerState, isEffectiveTimeMode, updateTask, setGlobalNavToTasks } = useAppStore();"
);

// 3. Replace the entire sticky footer div
const oldFooterTarget = `<div className="fixed bottom-[71px] left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-[#EEEEEE] shadow-[0_-10px_20px_rgba(0,0,0,0.04)] z-40 p-2.5 max-h-[160px] overflow-y-auto">`;

const oldFooterStartIdx = code.indexOf(oldFooterTarget);
if (oldFooterStartIdx === -1) {
  console.log("Could not find sticky footer target");
  process.exit(1);
}

const endComment = "{/* Sticky Header / Date Selector / Sections Tabs */}";
const endFooterIdx = code.indexOf(endComment);
if (endFooterIdx === -1) {
  console.log("Could not find end of sticky footer target");
  process.exit(1);
}

const oldFooterFull = code.substring(oldFooterStartIdx, endFooterIdx);

const newFooterFull = `<div className="fixed bottom-[71px] left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-[#EEEEEE] shadow-[0_-10px_20px_rgba(0,0,0,0.04)] z-40 p-2.5 max-h-[260px] overflow-y-auto">
           <div className="text-[10px] font-bold text-[#1A1A1A] mb-2 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-red-500" /> سررسیدهای امروز
           </div>
           {todayDeadlineTasks.length === 0 ? (
              <p className="text-[9px] text-[#717171] font-medium px-1 pb-1">امروز هیچ تسکی سررسید نمی‌شود.</p>
           ) : (
             <div className="flex flex-col gap-1.5">
                {todayDeadlineTasks.map(task => {
                    const stats = taskStats[task.id] || { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
                    const isHard = task.isHardDeadline;
                    const parentPath = getParentPath(task.id);
                    const isCompleted = task.status === 'completed';
                    
                    const priorityLabels: any = { high: 'اولویت بالا', medium: 'اولویت متوسط', low: 'اولویت پایین' };
                    const effortLabels: any = { focused: 'عمیق', light: 'سبک', short: 'کوتاه' };
                    
                    return (
                       <div key={task.id} className={cn("flex flex-col gap-1.5 text-[10px] border rounded p-1.5 transition-colors group", isCompleted ? "bg-gray-50 border-gray-200 opacity-70" : "bg-[#FAFAFA] border-[#E5E5E5]")}>
                          <div className="flex items-start justify-between gap-2 w-full">
                            <div className="flex items-start gap-2 overflow-hidden flex-1">
                               <div className={cn("w-1 h-4 rounded-full shrink-0 mt-0.5", isCompleted ? "bg-gray-300" : isHard ? "bg-red-500" : "bg-orange-400")} title={isHard ? 'ددلاین سخت' : 'ددلاین نرم'}></div>
                               <button 
                                  onClick={() => updateTask(task.id, { status: isCompleted ? 'todo' : 'completed' })}
                                  className={cn("w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors mt-0.5", isCompleted ? "bg-green-500 border-green-500 text-white" : "border-gray-300 bg-white hover:border-gray-400")}
                               >
                                 {isCompleted && <Check className="w-3 h-3" />}
                               </button>
                               <div className="flex flex-col min-w-0">
                                 <span className={cn("truncate font-bold transition-all", isCompleted ? "text-gray-400 line-through" : "text-[#1A1A1A]")}>{task.title}</span>
                                 {parentPath && <span className="text-[8px] text-[#717171] truncate mt-0.5">{parentPath}</span>}
                                 
                                 <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                   {task.priority && task.priority !== 'none' && (
                                     <span className={cn("text-[8px] px-1 py-0.5 rounded border", 
                                        task.priority === 'high' ? "bg-red-50 text-red-700 border-red-100" : 
                                        task.priority === 'medium' ? "bg-yellow-50 text-yellow-700 border-yellow-100" : 
                                        "bg-blue-50 text-blue-700 border-blue-100")}>
                                        {priorityLabels[task.priority]}
                                     </span>
                                   )}
                                   {task.effortType && task.effortType !== 'none' && (
                                     <span className="text-[8px] px-1 py-0.5 rounded border bg-purple-50 text-purple-700 border-purple-100">
                                        {effortLabels[task.effortType]}
                                     </span>
                                   )}
                                 </div>
                               </div>
                            </div>
                            
                            <button 
                               onClick={() => setGlobalNavToTasks({ editTaskId: task.id })}
                               className="shrink-0 p-1 rounded hover:bg-gray-200 text-gray-400 hover:text-gray-700 transition-colors"
                               title="ویرایش تسک"
                            >
                               <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          
                          <div className="flex items-center justify-between border-t border-gray-100 pt-1.5 w-full">
                             <span className={cn("text-[8.5px] font-medium", isCompleted ? "text-gray-400 line-through" : "text-[#444]")}>
                               {task.estimatedMinutes ? \`\${task.estimatedMinutes} دقیقه نیاز است\` : 'زمان اختصاص داده نشده'}
                             </span>
                             <div className="flex flex-col items-end shrink-0 pl-1">
                               {isCompleted ? (
                                 <span className="text-[8px] font-bold text-gray-500 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded">
                                   انجام شده
                                 </span>
                               ) : stats.executedMins > 0 ? (
                                 <span className="text-[8px] font-bold text-green-700 bg-green-100 border border-green-200 px-1.5 py-0.5 rounded">
                                   اجرا شده: {stats.executedMins} دقیقه
                                 </span>
                               ) : stats.scheduledSlots > 0 ? (
                                 <span className="text-[8px] font-medium text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                                   در {stats.scheduledSlots} اسلات تنظیم شده
                                 </span>
                               ) : (
                                 <span className="text-[8px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
                                   برنامه‌ریزی نشده!
                                 </span>
                               )}
                             </div>
                          </div>
                       </div>
                    )
                })}
             </div>
           )}
        </div>
      )}

      `;

code = code.replace(oldFooterFull, newFooterFull);
fs.writeFileSync('src/pages/PlannerPage.tsx', code);
console.log('Success');
