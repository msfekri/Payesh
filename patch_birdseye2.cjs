const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// 1. Top button replacement
const topBtnRegex = /<button\n\s*onClick=\{\(\) => setActiveSection\('all'\)\}\n\s*className=\{cn\(\n\s*"relative flex-1 max-w-\[80px\] min-w-0 px-2 py-2 rounded text-\[11px\] font-bold whitespace-nowrap transition-colors border text-center overflow-hidden",\n\s*activeSection === 'all' \? "bg-black text-white border-black shadow-sm" : "border-\[#E5E5E5\] bg-white text-\[#717171\] hover:bg-\[#FAFAFA\]"\n\s*\)\}\n\s*>\n\s*کل روز\n\s*<\/button>/;

const topBtnNew = `<button
            onClick={() => setActiveSection('all')}
            className={cn(
              "relative flex items-center justify-center max-w-[48px] min-w-[48px] px-2 py-2 rounded transition-colors border overflow-hidden",
              activeSection === 'all' ? "bg-indigo-600 text-white border-indigo-600 shadow-sm" : "border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
            )}
            title="دید از بالا"
          >
            <Layers className="w-4 h-4" />
          </button>`;

code = code.replace(topBtnRegex, topBtnNew);

// 2. Change "کل روز" to "نمایش عادی"
code = code.replace(/کل روز\n\s*<\/button>/, "نمایش عادی\n            </button>");

// 3. Update glance view
const glanceRegex = /\{activeSection === 'all' && birdseyeView === 'glance' \? \([\s\S]*?\) : \(/;

const glanceNew = `{activeSection === 'all' && birdseyeView === 'glance' ? (
          <div className="space-y-2">
            {dayPlan.sections.map((section, secIdx) => {
              const startHour = secIdx * 6;
              return (
                <div key={section.id} className="bg-white rounded-md border border-[#E5E5E5] shadow-sm overflow-hidden flex flex-col">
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
                        <div key={hourNum} className="flex flex-col h-[32px]">
                          <div className={cn("flex-1 p-0.5 flex items-center justify-center overflow-hidden", bgClass)}>
                            {dominantTaskTitle ? (
                              <span className={cn("text-[8px] font-bold text-center leading-tight line-clamp-2", textClass)}>
                                {dominantTaskTitle}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (`;

code = code.replace(glanceRegex, glanceNew);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
