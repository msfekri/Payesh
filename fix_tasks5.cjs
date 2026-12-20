const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const logic = `  // Calculate total estimated time of filtered items
  const filteredTasks = tasks.filter(t => {
    if (t.isRoutine !== (activeTab === 'routines')) return false;
    if (showFilters) {
      if (filterCategory !== 'all' && filterCategory !== 'null' && t.categoryId !== filterCategory) return false;
      if (filterCategory === 'null' && t.categoryId !== null) return false;
      if (filterArchived !== t.isArchived) return false;
      if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
      return true;
    }
    return !t.isArchived;
  });
  
  const totalFilteredEstimatedMins = filteredTasks.reduce((acc, t) => acc + (t.estimatedMinutes || 0), 0);`;

// Remove it from where it was
code = code.replace(logic, "");

// Add it to the main function body
// Let's find "const formatTimeBlock = " and insert it after the function
const formatMins = `
  const formatTimeBlock = (minutes: number) => {
    if (!minutes) return '۰ دقیقه';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    let str = '';
    if (h > 0) str += \`\${h} ساعت\`;
    if (m > 0) str += \`\${str ? ' و ' : ''}\${m} دقیقه\`;
    return str;
  };
`;
code = code.replace(formatMins, formatMins + "\n" + logic);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
