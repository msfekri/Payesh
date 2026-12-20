const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const oldLabels = `const categoryTypeLabels: Record<CategoryType, string> = {
  scientific: 'علمی',
  work: 'کاری',
  general: 'عمومی',
  personal: 'شخصی',
  waste: 'اتلاف'
};`;

const newLabels = `const categoryTypeLabels: Record<CategoryType, string> = {
  scientific: 'علمی',
  work: 'کاری',
  general: 'عمومی',
  personal: 'شخصی',
  sleep: 'خواب',
  waste: 'اتلاف'
};`;

code = code.replace(oldLabels, newLabels);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
