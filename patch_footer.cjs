const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const oldMinsMemo = `  const scheduledMinsForTasks = useMemo(() => {
    const mins = {};
    dayPlan.sections.forEach(sec => {
      sec.slots.forEach(slot => {
        if (slot.plannedTaskId) {
          mins[slot.plannedTaskId] = (mins[slot.plannedTaskId] || 0) + 15;
        }
      });
    });
    return mins;
  }, [dayPlan]);`;

const newTaskStatsMemo = `  const taskStats = useMemo(() => {
    const stats = {};
    dayPlan.sections.forEach(sec => {
      sec.slots.forEach(slot => {
        if (slot.plannedTaskId) {
          if (!stats[slot.plannedTaskId]) stats[slot.plannedTaskId] = { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
          stats[slot.plannedTaskId].scheduledMins += 15;
          stats[slot.plannedTaskId].scheduledSlots += 1;
        }
        if (slot.executedTaskId) {
          if (!stats[slot.executedTaskId]) stats[slot.executedTaskId] = { scheduledMins: 0, scheduledSlots: 0, executedMins: 0, executedSlots: 0 };
          const mins = isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || 15);
          stats[slot.executedTaskId].executedMins += mins;
          stats[slot.executedTaskId].executedSlots += 1;
        }
      });
    });
    return stats;
  }, [dayPlan, isEffectiveTimeMode, slotAdjustments]);`;

code = code.replace(oldMinsMemo, newTaskStatsMemo);

const oldFooter = `                {todayDeadlineTasks.map(task => {
                    const est = task.estimatedMinutes || 60;
                    const scheduled = scheduledMinsForTasks[task.id] || 0;
                    const percent = Math.min(100, Math.round((scheduled / est) * 100));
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
                          <div className="flex items-center gap-2 shrink-0 pl-1">
                             <div className="flex flex-col items-end gap-1">
                               <span className="text-[8px] text-[#717171]">{est} دقیقه</span>
                               <div className="w-12 h-1.5 bg-[#EEEEEE] rounded-full overflow-hidden shrink-0">
                                  <div className={cn("h-full", isHard ? "bg-red-500" : "bg-orange-500")} style={{ width: \`\${percent}%\` }}></div>
                               </div>
                             </div>
                             <span className={cn("text-[9px] font-bold w-6 text-left", isHard ? "text-red-700" : "text-orange-700")}>{percent}%</span>
                          </div>
                       </div>
                    )
                })}`;

const newFooter = `                {todayDeadlineTasks.map(task => {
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

code = code.replace(oldFooter, newFooter);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
console.log('Success');
