const fs = require('fs');

['src/pages/ReportsPage.tsx', 'src/pages/TasksPage.tsx'].forEach(file => {
  let code = fs.readFileSync(file, 'utf-8');
  if (!code.includes('toPersianDigits')) {
    code = code.replace("import { cn, formatJalaali } from '../lib/utils';", "import { cn, formatJalaali, toPersianDigits } from '../lib/utils';");
  }
  
  // Update formatTimeBlock
  code = code.replace("return str;", "return toPersianDigits(str);");
  
  fs.writeFileSync(file, code);
});
