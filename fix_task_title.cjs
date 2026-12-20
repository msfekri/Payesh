const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
code = code.replace(
  "text-sm font-bold uppercase tracking-widest text-black/50\">پروژه‌ها</span>",
  "text-sm font-bold uppercase tracking-widest text-black/50\">پروژه‌ها و تسک‌ها</span>"
);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
