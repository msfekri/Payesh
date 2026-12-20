const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// 1. Fix the filter to just targetDate === dateStr
code = code.replace(
  "return tasks.filter(t => !t.isArchived && (t.targetDate === dateStr || t.isHardDeadline));", 
  "return tasks.filter(t => !t.isArchived && t.targetDate === dateStr);"
);
code = code.replace(
  "return tasks.filter(t => !t.isArchived && t.targetDate === dateStr && t.isHardDeadline);", 
  "return tasks.filter(t => !t.isArchived && t.targetDate === dateStr);"
);

// 2. Make the bubble always render in 'all' view, with an empty state
const oldUi = `{todayDeadlineTasks.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded p-3 mb-2 relative overflow-hidden shadow-sm">
            <div className="absolute top-0 right-0 w-1 h-full bg-red-400"></div>
            <div className="flex items-center gap-2 text-red-800 font-bold text-xs mb-3">
              <AlertCircle className="w-4 h-4" />
              <span>کارهای دارای ددلاین امروز:</span>
            </div>
            <div className="space-y-3">
              {todayDeadlineTasks.map(task => {
                const est = task.estimatedMinutes || 60;
                const scheduled = scheduledMinsForTasks[task.id] || 0;
                const percent = Math.min(100, Math.round((scheduled / est) * 100));
                return (
                  <div key={task.id} className="flex flex-col gap-1.5">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="font-bold text-gray-900 truncate max-w-[150px]">{task.title}</span>
                      <span className="font-medium text-gray-600 bg-white px-1.5 py-0.5 rounded border border-gray-200 shadow-sm">{est} دقیقه</span>
                    </div>
                    <div className="flex items-center gap-2 text-[9px]">
                      <span className="text-gray-500 whitespace-nowrap">برنامه شده:</span>
                      <div className="flex-1 h-2.5 bg-red-200/50 rounded-full overflow-hidden border border-red-200">
                        <div className="h-full bg-red-500 transition-all" style={{ width: \`\${percent}%\` }}></div>
                      </div>
                      <span className="font-bold text-red-700 whitespace-nowrap w-8 text-left">{percent}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}`;

const newUi = `{(activeSection === 'all') && (
          <div className="bg-red-50 border border-red-200 rounded p-3 mb-2 relative overflow-hidden shadow-sm">
            <div className="absolute top-0 right-0 w-1 h-full bg-red-400"></div>
            <div className="flex items-center gap-2 text-red-800 font-bold text-xs mb-3">
              <AlertCircle className="w-4 h-4" />
              <span>کارهای دارای سررسید (ددلاین) امروز:</span>
            </div>
            {todayDeadlineTasks.length === 0 ? (
              <p className="text-[10px] text-red-700/80 font-medium">امروز هیچ تسکی سررسید نمی‌شود.</p>
            ) : (
              <div className="space-y-3">
                {todayDeadlineTasks.map(task => {
                  const est = task.estimatedMinutes || 60;
                  const scheduled = scheduledMinsForTasks[task.id] || 0;
                  const percent = Math.min(100, Math.round((scheduled / est) * 100));
                  return (
                    <div key={task.id} className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="font-bold text-gray-900 truncate max-w-[150px]">{task.title}</span>
                        <span className="font-medium text-gray-600 bg-white px-1.5 py-0.5 rounded border border-gray-200 shadow-sm">{est} دقیقه</span>
                      </div>
                      <div className="flex items-center gap-2 text-[9px]">
                        <span className="text-gray-500 whitespace-nowrap">برنامه شده:</span>
                        <div className="flex-1 h-2.5 bg-red-200/50 rounded-full overflow-hidden border border-red-200">
                          <div className="h-full bg-red-500 transition-all" style={{ width: \`\${percent}%\` }}></div>
                        </div>
                        <span className="font-bold text-red-700 whitespace-nowrap w-8 text-left">{percent}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}`;

if (code.includes('کارهای دارای ددلاین امروز:')) {
  code = code.replace(oldUi, newUi);
  fs.writeFileSync('src/pages/PlannerPage.tsx', code);
  console.log('Success');
} else {
  console.log('Target UI not found');
}
