const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');
const start = code.indexOf(') : (\n<div className="bg-white rounded');
const end = code.indexOf('        )}\n      </div>', start);
const segment = code.substring(start, end);
const opens = (segment.match(/<div/g) || []).length;
const closes = (segment.match(/<\/div/g) || []).length;
console.log('opens:', opens, 'closes:', closes);
