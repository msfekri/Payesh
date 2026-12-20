const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const importRegex = /import \{ cn \} from '\.\.\/lib\/utils';/;
code = code.replace(importRegex, "import { cn } from '../lib/utils';\nimport { getAdjustedDayMins } from '../lib/effectiveTime';");

const storeRegex = /const \{ dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, categories, removeSlot, clearSlot, plannerDate, plannerSection, setPlannerState \} = useAppStore\(\);/;
const storeReplace = `const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, categories, removeSlot, clearSlot, plannerDate, plannerSection, setPlannerState, isEffectiveTimeMode } = useAppStore();`;
code = code.replace(storeRegex, storeReplace);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
