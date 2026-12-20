const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// Remove reset button
code = code.replace(
`<button 
          onClick={() => {
            if (confirm('آیا از ریست کامل کل سیستم و پاک کردن تمام دیتاها اطمینان دارید؟ این عمل غیرقابل بازگشت است!')) {
              resetStore();
            }
          }}
          className="text-red-600 p-2 hover:bg-red-50 rounded transition-colors"
          title="ریست کل برنامه"
        >
          <RotateCcw className="w-5 h-5" />
        </button>`,
""
);

code = code.replace(
"const { dayPlans, tasks, categories, resetStore } = useAppStore();",
"const { dayPlans, tasks, categories } = useAppStore();"
);

// Fix reports logic
// change: if (slot.isCompleted && slot.timeSpentMinutes) 
// to: if (slot.executedTaskId || (slot.isCompleted && slot.timeSpentMinutes))
// and time is: slot.timeSpentMinutes || 15
const reportLogicStart = `      sec.slots.forEach(slot => {
        if (slot.isCompleted && slot.timeSpentMinutes) {
          totalMins += slot.timeSpentMinutes;
          secMins += slot.timeSpentMinutes;
          
          if (slot.executedTaskId) {
            taskBreakdown[slot.executedTaskId] = (taskBreakdown[slot.executedTaskId] || 0) + slot.timeSpentMinutes;
            
            const meta = getTaskHierarchy(slot.executedTaskId);
            const catId = meta?.category?.id || 'uncategorized';
            categoryBreakdown[catId] = (categoryBreakdown[catId] || 0) + slot.timeSpentMinutes;
          }
        }
      });`;

const reportLogicNew = `      sec.slots.forEach(slot => {
        const isDone = slot.isCompleted || !!slot.executedTaskId;
        const mins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
        
        if (isDone && mins > 0) {
          totalMins += mins;
          secMins += mins;
          
          if (slot.executedTaskId) {
            taskBreakdown[slot.executedTaskId] = (taskBreakdown[slot.executedTaskId] || 0) + mins;
            
            const meta = getTaskHierarchy(slot.executedTaskId);
            const catId = meta?.category?.id || 'uncategorized';
            categoryBreakdown[catId] = (categoryBreakdown[catId] || 0) + mins;
          }
        }
      });`;

code = code.replace(reportLogicStart, reportLogicNew);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
