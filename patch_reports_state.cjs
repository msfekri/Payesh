const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// Replace local state with store state
code = code.replace(
  "const [roundTo15, setRoundTo15] = useState(false);\n  const [isEffectiveTimeMode, setIsEffectiveTimeMode] = useState(false);",
  "const [roundTo15, setRoundTo15] = useState(false);\n  const isEffectiveTimeMode = useAppStore(state => state.isEffectiveTimeMode);\n  const setIsEffectiveTimeMode = useAppStore(state => state.setIsEffectiveTimeMode);"
);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
