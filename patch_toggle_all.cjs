const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const oldToggleAll = `  const toggleAllNodes = () => {
    const hasAnyExpanded = Object.values(expandedNodes).some(v => v);
    if (hasAnyExpanded) {
      setExpandedNodes({});
    } else {
      const allWithChildren: Record<string, boolean> = {};
      tasks.forEach(t => {
        if (tasks.some(child => child.parentId === t.id)) {
          allWithChildren[t.id] = true;
        }
      });
      setExpandedNodes(allWithChildren);
    }
  };`;

const newToggleAll = `  const toggleAllNodes = () => {
    const hasAnyExpanded = Object.values(expandedNodes).some(v => v);
    if (hasAnyExpanded) {
      setExpandedNodes({});
    } else {
      const allWithChildren: Record<string, boolean> = {};
      
      // Tasks
      tasks.forEach(t => {
        if (tasks.some(child => child.parentId === t.id)) {
          allWithChildren[t.id] = true;
        }
      });
      
      // Categories
      categories.forEach(c => {
        allWithChildren[\`cat-\${c.id}\`] = true;
      });
      
      // Groups
      allWithChildren['group-prof'] = true;
      allWithChildren['group-scientific'] = true;
      allWithChildren['group-work'] = true;
      allWithChildren['group-general'] = true;
      allWithChildren['group-personal'] = true;
      allWithChildren['group-waste'] = true;
      allWithChildren['group-uncat'] = true;
      
      setExpandedNodes(allWithChildren);
    }
  };`;

code = code.replace(oldToggleAll, newToggleAll);
fs.writeFileSync('src/pages/ReportsPage.tsx', code);
