const fs = require('fs');

let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// Add categories to useAppStore
code = code.replace(
  "const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, removeSlot",
  "const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, categories, removeSlot"
);

// Add the helper logic inside the component, near getTask
const getTaskCode = "const getTask = (id?: string) => tasks.find(t => t.id === id);";
const helperCode = `const getTask = (id?: string) => tasks.find(t => t.id === id);

  const getRootCategoryType = (taskId?: string) => {
    if (!taskId) return undefined;
    let currentTask = getTask(taskId);
    let visited = new Set<string>();
    while (currentTask && currentTask.parentId && !visited.has(currentTask.id)) {
      visited.add(currentTask.id);
      currentTask = getTask(currentTask.parentId);
    }
    if (currentTask && currentTask.categoryId) {
      const cat = categories.find(c => c.id === currentTask.categoryId);
      return cat?.type;
    }
    return undefined;
  };

  const getHourColorClass = (slots: any[]) => {
    const typeMins: Record<string, number> = {
      scientific: 0, work: 0, general: 0, personal: 0, waste: 0
    };
    
    slots.forEach(slot => {
      if (slot.executedTaskId) {
        const type = getRootCategoryType(slot.executedTaskId);
        if (type) {
          typeMins[type] += (slot.timeSpentMinutes || 15);
        }
      }
    });

    let maxType = '';
    let maxMins = 0;
    Object.entries(typeMins).forEach(([type, mins]) => {
      if (mins > maxMins) {
        maxMins = mins;
        maxType = type;
      }
    });

    if (maxMins === 0) return 'bg-white';
    
    switch(maxType) {
      case 'scientific': return 'bg-green-50';
      case 'work': return 'bg-blue-50';
      case 'general': return 'bg-red-50';
      case 'personal': return 'bg-yellow-50';
      case 'waste': return 'bg-purple-50';
      default: return 'bg-white';
    }
  };`;

code = code.replace(getTaskCode, helperCode);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
