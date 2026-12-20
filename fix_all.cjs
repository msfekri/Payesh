const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// Undo fix_ternary.cjs
code = code.replace(/<\/div>\n\s*\)\}\n\s*<\/div>\n\n\s*<DatePickerModal/, `</div>\n      </div>\n\n      <DatePickerModal`);

// 1. Add state
const stateRegex = /const \[qualityModal, setQualityModal\] = useState[^;]+;/;
if (!code.includes("const [birdseyeView")) {
  code = code.replace(stateRegex, match => match + "\n  const [birdseyeView, setBirdseyeView] = useState<'all_day' | 'glance'>('all_day');");
}

// 2. Change "کل روز" to "دید از بالا"
code = code.replace(/کل روز<\/button>/, "دید از بالا</button>");

// 3. Add submenu
const tabsEndRegex = /\{\s*dayPlan\.sections\.map\(\(section, idx\) => \{[\s\S]*?<span className="relative z-20">\{section\.name\}<\/span>\n\s*<\/button>\n\s*\);\n\s*\}\)\}\n\s*<\/div>/;
const submenuCode = `
        {activeSection === 'all' && (
          <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 justify-center mt-3 pb-1">
            <button
              onClick={() => setBirdseyeView('all_day')}
              className={cn(
                "relative flex-1 max-w-[120px] px-2 py-1.5 rounded text-[10px] font-bold transition-colors border text-center",
                birdseyeView === 'all_day' ? "bg-gray-800 text-white border-gray-800 shadow-sm" : "border-[#E5E5E5] bg-white text-[#717171] hover:bg-[#FAFAFA]"
              )}
            >
              کل روز
            </button>
            <button
              onClick={() => setBirdseyeView('glance')}
              className={cn(
                "relative flex-1 max-w-[120px] px-2 py-1.5 rounded text-[10px] font-bold transition-colors border text-center",
                birdseyeView === 'glance' ? "bg-gray-800 text-white border-gray-800 shadow-sm" : "border-[#E5E5E5] bg-white text-[#717171] hover:bg-[#FAFAFA]"
              )}
            >
              در یک نگاه
            </button>
          </div>
        )}
`;
if (!code.includes("birdseyeView === 'all_day'")) {
  code = code.replace(tabsEndRegex, match => match + submenuCode);
}

// 4. Conditional rendering of main content
const compactTableStartRegex = /\{\/\* Compact Table \*\/\}\n\s*<div className="bg-white rounded border border-\[#E5E5E5\] shadow-sm overflow-hidden">/;
const glanceViewCode = `
        {activeSection === 'all' && birdseyeView === 'glance' ? (
          <div className="space-y-4">
            {dayPlan.sections.map((section, secIdx) => {
              const startHour = secIdx * 6;
              return (
                <div key={section.id} className="bg-white rounded-lg border border-[#E5E5E5] shadow-sm overflow-hidden flex flex-col">
                  <div className="bg-[#FAFAFA] border-b border-[#EEEEEE] p-2 text-center text-[10px] font-bold text-[#888] uppercase tracking-widest">
                    {section.name}
                  </div>
                  <div className="grid grid-cols-6 divide-x divide-x-reverse divide-[#EEEEEE]">
                    {Array.from({ length: 6 }).map((_, i) => {
                      const hourNum = startHour + i;
                      const hourStr = hourNum.toString();
                      
                      const hourSlots = slotsByHour[hourNum] || [];
                      
                      const taskMins = {};
                      hourSlots.forEach(slot => {
                        if (slot.executedTaskId) {
                           const mins = isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || 15);
                           taskMins[slot.executedTaskId] = (taskMins[slot.executedTaskId] || 0) + mins;
                        }
                      });
                      
                      let dominantTaskId = null;
                      let maxMins = 0;
                      Object.entries(taskMins).forEach(([taskId, mins]) => {
                         if (mins > maxMins) {
                            maxMins = mins;
                            dominantTaskId = taskId;
                         }
                      });
                      
                      let dominantTaskTitle = "";
                      let bgClass = "bg-transparent";
                      let textClass = "text-[#AAA]";
                      
                      if (dominantTaskId) {
                         const task = getTask(dominantTaskId);
                         if (task) {
                           dominantTaskTitle = task.title;
                           
                           let currentTask = task;
                           let visited = new Set();
                           while (currentTask && currentTask.parentId && !visited.has(currentTask.id)) {
                              visited.add(currentTask.id);
                              currentTask = getTask(currentTask.parentId) || currentTask;
                           }
                           if (currentTask && currentTask.categoryId) {
                              const cat = categories.find(c => c.id === currentTask.categoryId);
                              if (cat && cat.color) {
                                 switch(cat.color) {
                                   case 'red': bgClass = 'bg-red-500'; textClass = 'text-white'; break;
                                   case 'green': bgClass = 'bg-green-500'; textClass = 'text-white'; break;
                                   case 'blue': bgClass = 'bg-blue-500'; textClass = 'text-white'; break;
                                   case 'yellow': bgClass = 'bg-yellow-400'; textClass = 'text-black'; break;
                                   case 'purple': bgClass = 'bg-purple-500'; textClass = 'text-white'; break;
                                   case 'brown': bgClass = 'bg-[#8B4513]'; textClass = 'text-white'; break;
                                   case 'cream': bgClass = 'bg-[#C2A878]'; textClass = 'text-black'; break;
                                   case 'black': bgClass = 'bg-gray-800'; textClass = 'text-white'; break;
                                   default: bgClass = 'bg-gray-400'; textClass = 'text-white';
                                 }
                              }
                           }
                         }
                      }
                      
                      return (
                        <div key={hourNum} className="flex flex-col h-[70px]">
                          <div className="text-center py-1 text-[9px] font-mono font-bold text-[#AAA] border-b border-[#EEEEEE] bg-[#FCFCFC]">
                            {hourStr.padStart(2, '0')}:00
                          </div>
                          <div className={cn("flex-1 p-1 flex items-center justify-center overflow-hidden", bgClass)}>
                            {dominantTaskTitle ? (
                              <span className={cn("text-[9px] font-bold text-center leading-tight line-clamp-3", textClass)}>
                                {dominantTaskTitle}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#E0E0E0]">-</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
`;
if (!code.includes("birdseyeView === 'glance' ? (")) {
  code = code.replace(compactTableStartRegex, match => glanceViewCode + match);
}

// 5. Close the conditional at the end of the `compactTable`
// The `compactTable` ends with `</div>` (the closing tag of `<div className="bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden">`)
// Then `</div>` (the closing tag of `<div className="p-4 space-y-4">`)
// Then `<DatePickerModal`
const compactTableEndRegex = /<\/div>\n\s*<\/div>\n\n\s*<DatePickerModal/;
if (!code.includes(")}\n      </div>\n\n      <DatePickerModal")) {
  code = code.replace(compactTableEndRegex, `</div>\n        )}\n      </div>\n\n      <DatePickerModal`);
}

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
console.log("Fixed!");
