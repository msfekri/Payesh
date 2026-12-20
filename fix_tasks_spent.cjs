const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const original = `          if (slot.executedTaskId === nodeId && slot.timeSpentMinutes) {
            sum += slot.timeSpentMinutes;
          }`;

const replacement = `          if (slot.executedTaskId === nodeId) {
            sum += (slot.timeSpentMinutes || 15);
          }`;

code = code.replace(original, replacement);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
