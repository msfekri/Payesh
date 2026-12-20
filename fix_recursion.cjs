const fs = require('fs');

// TasksPage.tsx
let tasks = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
tasks = tasks.replace(
  /const calcTotalEst = \(nodeId: string, visited = new Set<string>\(\)\): number => \{/g,
  "const calcTotalEst = (nodeId: string, visited = new Set<string>()): number => {\n    if (visited.size > 50) return 0;"
);
tasks = tasks.replace(
  /const calcSpentTime = \(nodeId: string, visited = new Set<string>\(\)\): number => \{/g,
  "const calcSpentTime = (nodeId: string, visited = new Set<string>()): number => {\n    if (visited.size > 50) return 0;"
);
tasks = tasks.replace(
  /const renderTaskNode = \(task: Task, depth = 0, colorTheme\?: any, forceShowExpanded = false, visited = new Set<string>\(\)\): React.ReactNode => \{/g,
  "const renderTaskNode = (task: Task, depth = 0, colorTheme?: any, forceShowExpanded = false, visited = new Set<string>()): React.ReactNode => {\n    if (visited.size > 50) return null;"
);
fs.writeFileSync('src/pages/TasksPage.tsx', tasks);

// ReportsPage.tsx
let reports = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');
reports = reports.replace(
  /const getRecursiveMins = \(taskId: string, visited = new Set<string>\(\)\): number => \{/g,
  "const getRecursiveMins = (taskId: string, visited = new Set<string>()): number => {\n    if (visited.size > 50) return 0;"
);
reports = reports.replace(
  /const renderTaskRow = \(taskId: string, depth: number, visited = new Set<string>\(\)\) => \{/g,
  "const renderTaskRow = (taskId: string, depth: number, visited = new Set<string>()) => {\n    if (visited.size > 50) return null;"
);
fs.writeFileSync('src/pages/ReportsPage.tsx', reports);
