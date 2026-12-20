const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const regex = /const \{ getOrCreateDayPlan, (.*?) \} = useAppStore\(\);\s+const dayPlan = getOrCreateDayPlan\(dateStr\);/s;
const match = code.match(regex);

let newCode = code.replace(
  "const { getOrCreateDayPlan, updateSlot, addSlot, tasks, removeSlot, clearSlot } = useAppStore();\n  const dayPlan = getOrCreateDayPlan(dateStr);",
  `const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, removeSlot, clearSlot } = useAppStore();
  const dayPlan = dayPlans[dateStr] || { date: dateStr, sections: [] };

  useEffect(() => {
    if (!dayPlans[dateStr]) {
      getOrCreateDayPlan(dateStr);
    }
  }, [dateStr, dayPlans, getOrCreateDayPlan]);`
);

fs.writeFileSync('src/pages/PlannerPage.tsx', newCode);
