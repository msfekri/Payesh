const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
code = code.replace("const [isDetailed,\n      isSideTask, setIsDetailed] = useState(false);\n  const [isSideTask, setIsSideTask] = useState(false);", "const [isDetailed, setIsDetailed] = useState(false);\n  const [isSideTask, setIsSideTask] = useState(false);");
fs.writeFileSync('src/pages/TasksPage.tsx', code);
