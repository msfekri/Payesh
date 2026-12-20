const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
console.log(code.match(/const filteredTasks = (.*);/));
