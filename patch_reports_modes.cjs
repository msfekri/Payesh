const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const storeRegex = /const \{ tasks, categories: rawCategories = \[\], dayPlans, reportsDate, setReportsDate \} = useAppStore\(\);/;
const storeReplace = `const { tasks, categories: rawCategories = [], dayPlans, reportsDate, setReportsDate, reportsMode, setReportsMode, reportsViewMode, setReportsViewMode } = useAppStore();`;
code = code.replace(storeRegex, storeReplace);

const stateRegex = /const \[reportMode, setReportMode\] = useState<\'daily\' \| \'weekly\'\>\(\'daily\'\);\n  const \[viewMode, setViewMode\] = useState<\'grouped\' \| \'segments\'\>\(\'grouped\'\);/;
const stateReplace = `const reportMode = reportsMode;\n  const reportViewMode = reportsViewMode;\n  const setReportMode = setReportsMode;\n  const setViewMode = setReportsViewMode;`;
code = code.replace(stateRegex, stateReplace);

// wait, I used "reportViewMode" in the replace, but the old name was "viewMode"
code = code.replace(/reportViewMode/g, 'viewMode'); // Fix it back

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
