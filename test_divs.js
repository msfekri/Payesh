const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const str = code.substring(code.indexOf(') : ('), code.indexOf(')}', code.indexOf(') : (')));

const opens = (str.match(/<div/g) || []).length;
const closes = (str.match(/<\/div/g) || []).length;

console.log('opens:', opens, 'closes:', closes);
