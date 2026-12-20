const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const oldCalc = `  const calcTotalEst = (nodeId: string): number => {
    const nodeChildren = tasks.filter(t => t.parentId === nodeId);
    let sum = tasks.find(t => t.id === nodeId)?.estimatedMinutes || 0;
    nodeChildren.forEach(c => sum += calcTotalEst(c.id));
    return sum;
  };`;
  
const newCalc = `  const calcTotalEst = (nodeId: string): number => {
    const nodeChildren = tasks.filter(t => t.parentId === nodeId);
    if (nodeChildren.length > 0) {
      let sum = 0;
      nodeChildren.forEach(c => sum += calcTotalEst(c.id));
      return sum;
    }
    return tasks.find(t => t.id === nodeId)?.estimatedMinutes || 0;
  };`;

code = code.replace(oldCalc, newCalc);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
