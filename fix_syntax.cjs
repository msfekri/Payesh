const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const regex = /birdseyeView === 'glance' \? \([\s\S]*?\n\s*\) : \(/;
console.log(regex.test(code));

