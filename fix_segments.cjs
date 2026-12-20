const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const targetStr = `            if (segmentTotalMins[sec.id] !== undefined) {
              segmentTotalMins[sec.id] += mins;
            }
            if (slot.executedTaskId) {
              globalTaskMins[slot.executedTaskId] = (globalTaskMins[slot.executedTaskId] || 0) + mins;`;

const newStr = `            if (segmentTotalMins[sec.id] !== undefined) {
              segmentTotalMins[sec.id] += mins;
            }
            if (slot.executedTaskId) {
              if (segmentTaskMins[sec.id] !== undefined) {
                segmentTaskMins[sec.id][slot.executedTaskId] = (segmentTaskMins[sec.id][slot.executedTaskId] || 0) + mins;
              }
              globalTaskMins[slot.executedTaskId] = (globalTaskMins[slot.executedTaskId] || 0) + mins;`;

if(code.indexOf(targetStr) !== -1) {
  code = code.replace(targetStr, newStr);
  fs.writeFileSync('src/pages/ReportsPage.tsx', code);
  console.log("Success");
} else {
  console.log("Not found");
}
