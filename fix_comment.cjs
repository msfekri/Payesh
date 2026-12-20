const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

code = code.replace(/\{\/\* Compact Table \*\/\}\n\s*<div className="bg-white rounded border border-\[#E5E5E5\] shadow-sm overflow-hidden">/, '<div className="bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden">');

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
