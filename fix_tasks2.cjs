const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

// Function to format minutes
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

code = code.replace(
"const dt = new Date();",
formatMins + "\n  const dt = new Date();"
);

// We need to calculate total estimated minutes of the currently shown tasks.
// Since tasks are rendered per category or uncategorized, it's easier to just compute it for the whole list.

const sumLogic = `
  // Calculate total estimated time of filtered items
  const filteredTasks = tasks.filter(t => {
    if (t.isRoutine !== (activeTab === 'routines')) return false;
    if (showFilters) {
      if (filterCategory !== 'all' && t.categoryId !== filterCategory && t.categoryId !== null) return false;
      if (filterCategory === 'null' && t.categoryId !== null) return false;
      if (filterArchived !== t.isArchived) return false;
      if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
      return true;
    }
    return !t.isArchived;
  });
  
  const totalFilteredEstimatedMins = filteredTasks.reduce((acc, t) => acc + (t.estimatedMinutes || 0), 0);
`;

code = code.replace(
"        {/* TASK / ROUTINE LIST */}",
sumLogic + "\n        {/* TASK / ROUTINE LIST */}"
);

const filterSummary = `
          {showFilters && filteredTasks.length > 0 && (
            <div className="bg-blue-50 text-blue-800 p-3 rounded border border-blue-100 text-xs font-bold mb-4 flex justify-between items-center">
              <span>تعداد تسک‌های فیلتر شده: {filteredTasks.length}</span>
              <span>مجموع تخمین: {formatTimeBlock(totalFilteredEstimatedMins)}</span>
            </div>
          )}
`;

code = code.replace(
`{!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="space-y-6">`,
`{!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="space-y-6">
` + filterSummary
);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
