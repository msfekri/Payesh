const fs = require('fs');
let code = fs.readFileSync('src/store.ts', 'utf-8');
code = code.replace("const generateEmptySections =", "export const generateEmptySections =");
fs.writeFileSync('src/store.ts', code);

let plannerCode = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');
plannerCode = plannerCode.replace(
  "import { useAppStore } from '../store';",
  "import { useAppStore, generateEmptySections } from '../store';"
);
plannerCode = plannerCode.replace(
  "const dayPlan = dayPlans[dateStr] || { date: dateStr, sections: [] };",
  "const dayPlan = dayPlans[dateStr] || { date: dateStr, sections: generateEmptySections() };"
);
fs.writeFileSync('src/pages/PlannerPage.tsx', plannerCode);
