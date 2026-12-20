const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const oldGetParentPath = `    const getParentPath = (taskId) => {
    let path = [];
    let current = tasks.find(t => t.id === taskId);
    let visited = new Set();
    while (current && current.parentId && !visited.has(current.id)) {
      visited.add(current.id);
      const parent = tasks.find(t => t.id === current.parentId);
      if (parent) {
        path.unshift(parent.title);
        current = parent;
      } else {
        break;
      }
    }
    return path.join(' / ');
  };`;

const newGetParentPath = `  const getParentPath = (taskId: string) => {
    let path: string[] = [];
    let current = tasks.find(t => t.id === taskId);
    let visited = new Set<string>();
    
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      
      if (current.parentId) {
        const parent = tasks.find(t => t.id === current.parentId);
        if (parent) {
          path.unshift(parent.title);
          current = parent;
        } else {
          if (current.categoryId) {
            const cat = categories.find(c => c.id === current.categoryId);
            if (cat) {
              path.unshift(\`[\${cat.name}]\`);
            }
          }
          break;
        }
      } else {
        if (current.categoryId) {
          const cat = categories.find(c => c.id === current.categoryId);
          if (cat) {
            path.unshift(\`[\${cat.name}]\`);
          }
        }
        break;
      }
    }
    return path.join(' ‹ ');
  };`;

if (code.includes(oldGetParentPath)) {
  code = code.replace(oldGetParentPath, newGetParentPath);
  fs.writeFileSync('src/pages/PlannerPage.tsx', code);
  console.log('Successfully replaced getParentPath');
} else {
  console.log('oldGetParentPath not found');
}
