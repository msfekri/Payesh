const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

code = code.replace(
  "const getRecursiveMins = (taskId: string): number => {",
  "const getRecursiveMins = (taskId: string, visited = new Set<string>()): number => {\n    if (visited.has(taskId)) return 0;\n    visited.add(taskId);"
);
code = code.replace(
  "sum += getRecursiveMins(child.id);",
  "sum += getRecursiveMins(child.id, new Set(visited));"
);

code = code.replace(
  "const renderTaskRow = (taskId: string, depth: number) => {",
  "const renderTaskRow = (taskId: string, depth: number, visited = new Set<string>()) => {\n    if (visited.has(taskId)) return null;\n    visited.add(taskId);"
);
code = code.replace(
  "(childrenMap[taskId] || []).map(child => renderTaskRow(child.id, depth + 1))",
  "(childrenMap[taskId] || []).map(child => renderTaskRow(child.id, depth + 1, new Set(visited)))"
);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
