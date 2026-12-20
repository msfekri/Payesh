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

// Add it before `return (`
code = code.replace("return (", logic + "\n  return (");

fs.writeFileSync('src/pages/TasksPage.tsx', code);
