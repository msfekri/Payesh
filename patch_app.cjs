const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf-8');

const importTarget = "import { SettingsPage } from './pages/SettingsPage';";
const importNew = "import { SettingsPage } from './pages/SettingsPage';\nimport { useAppStore } from './store';";
code = code.replace(importTarget, importNew);

// we can import React, { useState, useEffect }
code = code.replace("import React, { useState } from 'react';", "import React, { useState, useEffect } from 'react';");

const appBodyTarget = "  const [activeTab, setActiveTab] = useState<Tab>('planner');";
const appBodyNew = "  const [activeTab, setActiveTab] = useState<Tab>('planner');\n  const globalNavToTasks = useAppStore(state => state.globalNavToTasks);\n\n  useEffect(() => {\n    if (globalNavToTasks) {\n      setActiveTab('tasks');\n    }\n  }, [globalNavToTasks]);";
code = code.replace(appBodyTarget, appBodyNew);

fs.writeFileSync('src/App.tsx', code);
console.log('Success');
