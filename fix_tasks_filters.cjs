const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

// 1. Add new filter states
code = code.replace(
  "  const [filterPriority, setFilterPriority] = useState<string>('all');",
  "  const [filterPriority, setFilterPriority] = useState<string>('all');\n  const [filterEffort, setFilterEffort] = useState<string>('all');\n  const [filterDateRange, setFilterDateRange] = useState({ from: '', to: '' });\n  const [filterHardDeadlineOnly, setFilterHardDeadlineOnly] = useState(false);"
);

// 2. Replace filteredTasks calculation
const oldFilterCalc = `  // Calculate total estimated time of filtered items
  const filteredTasks = tasks.filter(t => {
    if (t.isRoutine !== (activeTab === 'routines')) return false;
    if (showFilters) {
      if (filterCategory !== 'all' && filterCategory !== 'null' && t.categoryId !== filterCategory) return false;
      if (filterCategory === 'null' && t.categoryId !== null) return false;
      if (filterArchived !== t.isArchived) return false;
      if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    } else {
      if (t.isArchived) return false;
    }
    return true;
  });

  let totalFilteredEstimatedMins = 0;
  filteredTasks.forEach(t => {
    // Only count root level if we want to avoid double counting, 
    // but filteredTasks might not include children if we don't traverse.
    // For simplicity, we just sum them all.
    totalFilteredEstimatedMins += t.estimatedMinutes;
  });`;

const newFilterCalc = `  // Tree Filtering Logic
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

code = code.replace(oldFilterCalc, newFilterCalc);

// 3. Update renderTaskNode
const oldRenderSig = "const renderTaskNode = (task: Task, depth = 0, colorTheme?: any, forceShowExpanded = false): React.ReactNode => {";
const newRenderSig = "const renderTaskNode = (task: Task, depth = 0, colorTheme?: any, forceShowExpanded = false): React.ReactNode => {\n    const isStructural = !matchedTaskIds.has(task.id) && ancestorTaskIds.has(task.id);\n    const isGrayscale = isStructural || (showFilters && filterHardDeadlineOnly && !task.isHardDeadline);";

code = code.replace(oldRenderSig, newRenderSig);

const oldChildrenRender = "const children = tasks.filter(t => t.parentId === task.id);";
const newChildrenRender = "const children = tasks.filter(t => t.parentId === task.id && (matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id)));";
code = code.replace(oldChildrenRender, newChildrenRender);

const oldClassNames = `className={cn(
            "bg-white p-3 rounded shadow-sm flex flex-col gap-2 transition-colors relative overflow-hidden",
            task.status === 'completed' && "opacity-60",
            depth > 0 && "border-r-4",
            !colorTheme && "border border-[#E5E5E5]"
          )}`;
const newClassNames = `className={cn(
            "bg-white p-3 rounded shadow-sm flex flex-col gap-2 transition-colors relative overflow-hidden",
            task.status === 'completed' && "opacity-60",
            isGrayscale && "grayscale opacity-50",
            depth > 0 && "border-r-4",
            !colorTheme && "border border-[#E5E5E5]"
          )}`;
code = code.replace(oldClassNames, newClassNames);

// 4. Update the root mapping in the component tree
const oldCatTasksMap = `            {categories.map(cat => {
              let catTasks = tasks.filter(t => t.categoryId === cat.id && t.isRoutine === (activeTab === 'routines') && t.parentId === null);
              
              if (showFilters) {
                // If filters are active, we might want to flatten the tree or just filter the roots
                catTasks = tasks.filter(t => 
                  t.categoryId === cat.id && 
                  t.isRoutine === (activeTab === 'routines') &&
                  t.isArchived === filterArchived &&
                  (filterPriority === 'all' || t.priority === filterPriority)
                );
                // Keep only those that match
              } else {
                catTasks = catTasks.filter(t => !t.isArchived); // default don't show archived
              }
              if (catTasks.length === 0) return null;`;

const newCatTasksMap = `            {categories.map(cat => {
              const catTasks = tasks.filter(t => 
                t.categoryId === cat.id && 
                t.parentId === null && 
                t.isRoutine === (activeTab === 'routines') &&
                (matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id))
              );
              if (catTasks.length === 0) return null;`;
              
code = code.replace(oldCatTasksMap, newCatTasksMap);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
