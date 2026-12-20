const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const oldFooterMap = `                {todayDeadlineTasks.map(task => {
                    const est = task.estimatedMinutes || 60;
                    const stats = taskStats[task.id] || { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
                    const isHard = task.isHardDeadline;
                    const parentPath = getParentPath(task.id);
                    return (
                       <div key={task.id} className="flex items-center justify-between text-[10px] bg-[#FAFAFA] border border-[#E5E5E5] rounded p-1.5">
                          <div className="flex items-center gap-2 overflow-hidden flex-1">
                             <div className={cn("w-1 h-4 rounded-full shrink-0", isHard ? "bg-red-500" : "bg-orange-400")} title={isHard ? 'ددلاین سخت' : 'ددلاین نرم'}></div>
                             <div className="flex flex-col min-w-0">
                               <span className="truncate font-medium text-[#1A1A1A]">{task.title}</span>
                               {parentPath && <span className="text-[8px] text-[#717171] truncate">{parentPath}</span>}
                             </div>
                          </div>
                          <div className="flex flex-col items-end gap-0.5 shrink-0 pl-1">
                             <span className="text-[8px] font-medium text-[#1A1A1A]">{est} دقیقه نیاز است</span>
                             {stats.executedMins > 0 ? (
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
                    )
                })}`;

const newFooterMap = `                {todayDeadlineTasks.map(task => {
                    const est = task.estimatedMinutes || 60;
                    const stats = taskStats[task.id] || { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
                    const isHard = task.isHardDeadline;
                    const parentPath = getParentPath(task.id);
                    const isCompleted = task.status === 'completed';
                    
                    return (
                       <div key={task.id} className={cn("flex items-center justify-between text-[10px] border rounded p-1.5 transition-colors", isCompleted ? "bg-gray-50 border-gray-200 opacity-70" : "bg-[#FAFAFA] border-[#E5E5E5]")}>
                          <div className="flex items-center gap-2 overflow-hidden flex-1">
                             <div className={cn("w-1 h-4 rounded-full shrink-0", isCompleted ? "bg-gray-300" : isHard ? "bg-red-500" : "bg-orange-400")} title={isHard ? 'ددلاین سخت' : 'ددلاین نرم'}></div>
                             <button 
                                onClick={() => updateTask(task.id, { status: isCompleted ? 'todo' : 'completed' })}
                                className={cn("w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors", isCompleted ? "bg-green-500 border-green-500 text-white" : "border-gray-300 bg-white hover:border-gray-400")}
                             >
                               {isCompleted && <Check className="w-3 h-3" />}
                             </button>
                             <div className="flex flex-col min-w-0">
                               <span className={cn("truncate font-medium transition-all", isCompleted ? "text-gray-400 line-through" : "text-[#1A1A1A]")}>{task.title}</span>
                               {parentPath && <span className="text-[8px] text-[#717171] truncate">{parentPath}</span>}
                             </div>
                          </div>
                          <div className="flex flex-col items-end gap-0.5 shrink-0 pl-1">
                             <span className={cn("text-[8px] font-medium", isCompleted ? "text-gray-400 line-through" : "text-[#1A1A1A]")}>{est} دقیقه نیاز است</span>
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
                    )
                })}`;

code = code.replace(oldFooterMap, newFooterMap);
fs.writeFileSync('src/pages/PlannerPage.tsx', code);
console.log('Successfully updated footer map with checkboxes');
