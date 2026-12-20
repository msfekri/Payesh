const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

code = code.replace(
"  const [currentDate, setCurrentDate] = useState(getTehranDate());\n  const dateStr = format(currentDate, 'yyyy-MM-dd');\n  const todayStr = format(nowTehran, 'yyyy-MM-dd');\n  \n  const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, removeSlot, clearSlot } = useAppStore();",
`  const { dayPlans, getOrCreateDayPlan, updateSlot, addSlot, tasks, removeSlot, clearSlot, plannerDate, plannerSection, setPlannerState } = useAppStore();
  
  const todayStr = format(nowTehran, 'yyyy-MM-dd');
  const dateStr = plannerDate || todayStr;
  const currentDate = new Date(dateStr);
  
  const setCurrentDate = (d) => {
     setPlannerState(format(d, 'yyyy-MM-dd'), plannerSection || activeSection);
  };
`
);

code = code.replace(
"  const [activeSection, setActiveSection] = useState<string>(dayPlan.sections[0].id);",
`  const activeSection = plannerSection || dayPlan.sections[0].id;
  const setActiveSection = (sec) => {
     setPlannerState(dateStr, sec);
  };`
);

code = code.replace(
"  // Run on mount to set initial section\n  useEffect(() => {\n    handleToday();\n    // eslint-disable-next-line react-hooks/exhaustive-deps\n  }, []);",
`  // Only set to today initially if not set
  useEffect(() => {
    if (!plannerDate || !plannerSection) {
       handleToday();
    }
  }, []);`
);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
