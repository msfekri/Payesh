const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// Using standard local date formatting for YYYY-MM-DD
code = code.replace(
  "const todayStr = `${_d.getFullYear()}/${String(_d.getMonth()+1).padStart(2, '0')}/${String(_d.getDate()).padStart(2, '0')}`;",
  "const todayStr = `${_d.getFullYear()}-${String(_d.getMonth()+1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`;"
);

code = code.replace(
  "setSelectedDate(`${y}/${m.toString().padStart(2, '0')}/${d.toString().padStart(2, '0')}`);",
  "setSelectedDate(`${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`);"
);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
