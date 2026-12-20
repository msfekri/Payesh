const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const regex = /birdseyeView === 'glance' \? \([\s\S]*?\n\s*\) : \(/;
const match = code.match(regex);
const start = match.index + match[0].length;
const end = code.lastIndexOf(')}\n      </div>\n\n      <DatePickerModal');

console.log(code.substring(start, start + 300));
console.log('--- END ---');
console.log(code.substring(end - 300, end));
