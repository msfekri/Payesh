const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const anchor = `  const dayPlan = dayPlans[dateStr] || { date: dateStr, sections: generateEmptySections() };`;
const toInsert = `  const dayPlan = dayPlans[dateStr] || { date: dateStr, sections: generateEmptySections() };
  const { slotAdjustments } = useMemo(() => getAdjustedDayMins(dayPlan, tasks, categories), [dayPlan, tasks, categories]);`;

code = code.replace(anchor, toInsert);
fs.writeFileSync('src/pages/PlannerPage.tsx', code);
