const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

code = code.replace(
  "const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, categories, removeSlot, clearSlot, plannerDate, plannerSection, setPlannerState, isEffectiveTimeMode } = useAppStore();",
  "const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, categories, removeSlot, clearSlot, plannerDate, plannerSection, setPlannerState, isEffectiveTimeMode, updateTask } = useAppStore();"
);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
console.log('Successfully updated useAppStore destructuring');
