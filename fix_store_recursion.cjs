const fs = require('fs');
let code = fs.readFileSync('src/store.ts', 'utf-8');

code = code.replace(
  "             const isDescendant = (taskId, targetId) => {\n                let current = state.tasks.find(x => x.id === taskId);\n                while (current && current.parentId) {\n                   if (current.parentId === targetId) return true;\n                   current = state.tasks.find(x => x.id === current.parentId);\n                }\n                return false;\n             };",
  "             const isDescendant = (taskId, targetId) => {\n                let current = state.tasks.find(x => x.id === taskId);\n                let visited = new Set();\n                while (current && current.parentId && !visited.has(current.id)) {\n                   visited.add(current.id);\n                   if (current.parentId === targetId) return true;\n                   current = state.tasks.find(x => x.id === current.parentId);\n                }\n                return false;\n             };"
);

fs.writeFileSync('src/store.ts', code);
