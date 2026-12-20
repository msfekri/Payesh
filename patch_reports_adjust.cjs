const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// 1. Remove the old adjustMinsForSideTasks
const oldAdjustFuncRegex = /const adjustMinsForSideTasks = \(sourceMins: Record<string, number>\) => \{[\s\S]*?const getRecursiveMins =/m;

// 2. Add import for getAdjustedDayMins (I'll put it in utils instead to avoid new file)
