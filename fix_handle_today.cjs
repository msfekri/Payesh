const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');
code = code.replace(
  "  const handleToday = () => {\n    setCurrentDate(getTehranDate());\n    setActiveSection(`sec-${currentSectionIdx}`);\n  };",
  "  const handleToday = () => {\n    setPlannerState(format(getTehranDate(), 'yyyy-MM-dd'), `sec-${currentSectionIdx}`);\n  };"
);
fs.writeFileSync('src/pages/PlannerPage.tsx', code);
