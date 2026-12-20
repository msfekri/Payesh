const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

code = code.replace(
  "if (isEffectiveTimeMode) return sourceMins;",
  "if (!isEffectiveTimeMode) return sourceMins;"
);
fs.writeFileSync('src/pages/ReportsPage.tsx', code);
