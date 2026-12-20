const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const regex = /targetDates\.forEach\(dateStr => \{[\s\S]*?\}\);\n      \}\);\n    \}\n  \}\);/m;
const match = code.match(regex);
if (match) {
  const newLoop = `targetDates.forEach(dateStr => {
    const plan = dayPlans[dateStr];
    if (plan) {
      const { slotAdjustments } = getAdjustedDayMins(plan, tasks, categories);
      plan.sections.forEach(sec => {
        sec.slots.forEach(slot => {
          const isDone = slot.isCompleted || !!slot.executedTaskId;
          let mins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
          
          if (isDone && mins > 0) {
            if (isEffectiveTimeMode && slot.executedTaskId) {
              mins = slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : mins;
            }

            globalTotalMins += mins;
            if (dateStr < todayStr) {
              elapsedGlobalTotalMins += mins;
            }
            if (segmentTotalMins[sec.id] !== undefined) {
              segmentTotalMins[sec.id] += mins;
            }
            if (slot.executedTaskId) {
              globalTaskMins[slot.executedTaskId] = (globalTaskMins[slot.executedTaskId] || 0) + mins;
              if (dateStr < todayStr) {
                elapsedTaskMins[slot.executedTaskId] = (elapsedTaskMins[slot.executedTaskId] || 0) + mins;
              }
            }
          }
        });
      });
    }
  });`;
  code = code.replace(regex, newLoop);
  fs.writeFileSync('src/pages/ReportsPage.tsx', code);
  console.log('patched');
} else {
  console.log('not found');
}
