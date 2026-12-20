const { readFileSync } = require('fs');
const content = readFileSync('src/pages/PlannerPage.tsx', 'utf-8');
if(content.includes('taskModal.hour !== undefined')) {
    console.log("Success");
} else {
    console.log("Failed");
}
