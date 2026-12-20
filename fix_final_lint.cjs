const fs = require('fs');

let modals = fs.readFileSync('src/components/Modals.tsx', 'utf-8');
modals = modals.replace(
  "import { Search, X, ChevronRight, ChevronLeft } from 'lucide-react';",
  "import { Search, X, ChevronRight, ChevronLeft } from 'lucide-react';"
);
if (!modals.includes("ChevronRight,")) {
  modals = modals.replace("import { Search, X", "import { Search, X, ChevronRight, ChevronLeft");
}
fs.writeFileSync('src/components/Modals.tsx', modals);


let tasks = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
if (!tasks.includes(" X } from 'lucide-react'")) {
  tasks = tasks.replace("Info } from 'lucide-react'", "Info, X } from 'lucide-react'");
}

const dtFix = `const dt = new Date(targetDate || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
      <DatePickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        currentGy={dt.getFullYear()}
        currentGm={dt.getMonth() + 1}
        currentGd={dt.getDate()}
        onSelect={(y, m, d) => {
          setTargetDate(\`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`);
        }}
      />`;

const oldDatePicker = /<DatePickerModal[\s\S]*?\/>/;
tasks = tasks.replace(oldDatePicker, dtFix);

fs.writeFileSync('src/pages/TasksPage.tsx', tasks);
