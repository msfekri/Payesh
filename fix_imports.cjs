const fs = require('fs');

let modals = fs.readFileSync('src/components/Modals.tsx', 'utf-8');
modals = modals.replace(
  "import { X, Search } from 'lucide-react';",
  "import { X, Search, ChevronRight, ChevronLeft } from 'lucide-react';"
);
if (!modals.includes("ChevronRight")) {
  modals = "import { ChevronRight, ChevronLeft } from 'lucide-react';\n" + modals;
}
fs.writeFileSync('src/components/Modals.tsx', modals);

let tasks = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
if (!tasks.includes("import { X } from 'lucide-react';") && !tasks.includes(", X } from 'lucide-react'") && !tasks.includes("{ X,") && !tasks.includes("{ X }")) {
  tasks = tasks.replace("import { Plus", "import { X, Plus");
}
fs.writeFileSync('src/pages/TasksPage.tsx', tasks);
