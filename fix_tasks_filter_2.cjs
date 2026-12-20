const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const regex = /\/\/ Calculate total estimated time of filtered items[\s\S]*?(?=return \()/m;
const match = code.match(regex);

const newLogic = `  // Tree Filtering Logic
  const matchedTaskIds = new Set<string>();
  const ancestorTaskIds = new Set<string>();
  let totalFilteredEstimatedMins = 0;

  tasks.forEach(t => {
    if (t.isRoutine !== (activeTab === 'routines')) return;
    
    let isMatch = true;
    if (showFilters) {
      if (filterCategory !== 'all' && filterCategory !== 'null' && t.categoryId !== filterCategory) isMatch = false;
      if (filterCategory === 'null' && t.categoryId !== null) isMatch = false;
      if (filterArchived !== t.isArchived) isMatch = false;
      if (filterPriority !== 'all' && t.priority !== filterPriority) isMatch = false;
      if (filterEffort !== 'all' && t.effortType !== filterEffort) isMatch = false;
      
      if (filterDateRange.from || filterDateRange.to) {
        if (!t.targetDate) isMatch = false;
        else {
          if (filterDateRange.from && t.targetDate < filterDateRange.from) isMatch = false;
          if (filterDateRange.to && t.targetDate > filterDateRange.to) isMatch = false;
        }
      }
      
      if (filterHardDeadlineOnly && !t.isHardDeadline) isMatch = false;
    } else {
      if (t.isArchived) isMatch = false;
    }

    if (isMatch) {
      matchedTaskIds.add(t.id);
      totalFilteredEstimatedMins += t.estimatedMinutes;
      // Mark ancestors
      let current = tasks.find(x => x.id === t.parentId);
      while (current) {
        ancestorTaskIds.add(current.id);
        current = tasks.find(x => x.id === current.parentId);
      }
    }
  });
  
  const filteredTasks = tasks.filter(t => matchedTaskIds.has(t.id));
  
  `;

code = code.replace(match[0], newLogic);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
