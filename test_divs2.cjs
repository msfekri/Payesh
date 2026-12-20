const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');
const start = code.indexOf(') : (');
const end = code.indexOf(')}', start);
console.log(code.substring(start, start + 300));
console.log('--- END ---');
console.log(code.substring(end - 300, end));
