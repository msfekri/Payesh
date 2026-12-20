const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
code = code.replace("      isDetailed,\n      effortType,", "      isDetailed,\n      isSideTask,\n      effortType,");
fs.writeFileSync('src/pages/TasksPage.tsx', code);
