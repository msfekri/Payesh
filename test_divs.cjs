const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const start = code.indexOf(') : (');
const end = code.lastIndexOf(')}');

const str = code.substring(start, end);

const opens = (str.match(/<div/g) || []).length;
const closes = (str.match(/<\/div/g) || []).length;

console.log('opens:', opens, 'closes:', closes);
