const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const idx = code.indexOf('<div className="bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden">');
console.log(code.substring(idx - 100, idx + 100));
