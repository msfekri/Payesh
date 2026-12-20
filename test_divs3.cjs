const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const regex = /birdseyeView === 'glance' \? \([\s\S]*?\n\s*\) : \(/;
const match = code.match(regex);
const start = match.index + match[0].length;
const end = code.lastIndexOf(')}\n      </div>\n\n      <DatePickerModal');

const str = code.substring(start, end);
const opens = (str.match(/<div/g) || []).length;
const closes = (str.match(/<\/div/g) || []).length;
console.log('opens:', opens, 'closes:', closes);
