const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

// In TaskForm
code = code.replace(
  "<option value=\"none\">معمولی</option>",
  "<option value=\"none\">-</option>"
);
code = code.replace(
  "<option value=\"none\">ندارد</option>",
  "<option value=\"none\">-</option>"
);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
