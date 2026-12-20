import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# 1. Add states
state_hook = r"  const \[birdseyeView, setBirdseyeView\] = useState<'all_day' \| 'glance'>\('all_day'\);"
new_states = """  const [birdseyeView, setBirdseyeView] = useState<'all_day' | 'glance'>('all_day');
  const [glanceMode, setGlanceMode] = useState<'executed' | 'planned'>('executed');
  const [glanceDetail, setGlanceDetail] = useState<'dominant' | 'proportional'>('dominant');
  const [showWeeklyView, setShowWeeklyView] = useState(false);"""
content = re.sub(state_hook, new_states, content)

# 2. Add header toggles inside birdseyeView === 'glance'
old_glance_start = r"\{activeSection === 'all' && birdseyeView === 'glance' \? \([\s\S]*?<div className=\"space-y-2\">"

new_glance_start = """{activeSection === 'all' && birdseyeView === 'glance' ? (
          <div className="space-y-3">
            <div className="flex flex-col gap-2 bg-[#F9F9F9] p-2 rounded border border-[#EEEEEE]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-600">منبع داده:</span>
                <div className="flex bg-white rounded border border-gray-200 overflow-hidden">
                  <button onClick={() => setGlanceMode('executed')} className={`px-3 py-1 text-[9px] font-bold transition-colors ${glanceMode === 'executed' ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'}`}>اجرا شده</button>
                  <button onClick={() => setGlanceMode('planned')} className={`px-3 py-1 text-[9px] font-bold transition-colors border-r border-gray-200 ${glanceMode === 'planned' ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'}`}>برنامه‌ریزی</button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-600">میزان جزئیات:</span>
                <div className="flex bg-white rounded border border-gray-200 overflow-hidden">
                  <button onClick={() => setGlanceDetail('dominant')} className={`px-3 py-1 text-[9px] font-bold transition-colors ${glanceDetail === 'dominant' ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'}`}>کار غالب</button>
                  <button onClick={() => setGlanceDetail('proportional')} className={`px-3 py-1 text-[9px] font-bold transition-colors border-r border-gray-200 ${glanceDetail === 'proportional' ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'}`}>تناسبی (همه)</button>
                </div>
              </div>
            </div>
            
            <div className="space-y-2">"""
content = re.sub(old_glance_start, new_glance_start, content)

# 3. Modify the hour loop logic
old_hour_loop = r"const hourSlots = slotsByHour\[hourNum\] \|\| \[\];[\s\S]*?return \([\s\S]*?<div key=\{hourNum\} className=\"flex flex-col h-\[32px\]\">[\s\S]*?</div>\n\s*</div\>\n\s*\);\n\s*\}\)\}\n\s*</div\>"

new_hour_loop = """const hourSlots = slotsByHour[hourNum] || [];
                      
                      const taskMins: Record<string, number> = {};
                      let orderedTasks: string[] = [];
                      let totalHourMins = 0;
                      
                      if (glanceMode === 'executed') {
                        hourSlots.forEach(slot => {
                          if (slot.executedTaskId) {
                             const mins = isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || 15);
                             taskMins[slot.executedTaskId] = (taskMins[slot.executedTaskId] || 0) + mins;
                             totalHourMins += mins;
                             if (!orderedTasks.includes(slot.executedTaskId)) orderedTasks.push(slot.executedTaskId);
                          }
                        });
                      } else {
                        // planned mode
                        hourSlots.forEach(slot => {
                           if (slot.plannedTaskId) {
                              taskMins[slot.plannedTaskId] = (taskMins[slot.plannedTaskId] || 0) + 15; // default each to 15 just to count occurrences
                              if (!orderedTasks.includes(slot.plannedTaskId)) orderedTasks.push(slot.plannedTaskId);
                           }
                        });
                      }
                      
                      // Calculate Dominant
                      let dominantTaskId = null;
                      let maxMins = 0;
                      Object.entries(taskMins).forEach(([taskId, mins]) => {
                         if (mins > maxMins) {
                            maxMins = mins as number;
                            dominantTaskId = taskId;
                         }
                      });
                      
                      // Helper to get task visual props
                      const getTaskVisuals = (tid: string) => {
                         let title = "";
                         let bgClass = "bg-transparent";
                         let textClass = "text-[#AAA]";
                         const task = getTask(tid);
                         if (task) {
                           title = task.title;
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
                         return { title, bgClass, textClass };
                      };
                      
                      let renderContent = null;
                      
                      if (glanceDetail === 'dominant') {
                          if (dominantTaskId) {
                             const vis = getTaskVisuals(dominantTaskId);
                             renderContent = (
                               <div className={cn("flex-1 p-0.5 flex items-center justify-center overflow-hidden h-full", vis.bgClass)}>
                                 <span className={cn("text-[8px] font-bold text-center leading-tight line-clamp-2", vis.textClass)}>{vis.title}</span>
                               </div>
                             );
                          } else {
                             renderContent = <div className="flex-1 bg-transparent h-full"></div>;
                          }
                      } else {
                          // Proportional
                          if (orderedTasks.length === 0) {
                             renderContent = <div className="flex-1 bg-transparent h-full"></div>;
                          } else {
                             renderContent = (
                               <div className="flex flex-col h-full w-full">
                                 {orderedTasks.map((tid, idx) => {
                                    const vis = getTaskVisuals(tid);
                                    let flexBasis = "100%";
                                    if (glanceMode === 'executed') {
                                       const m = taskMins[tid];
                                       const percentage = Math.max(10, Math.round((m / Math.max(60, totalHourMins)) * 100));
                                       flexBasis = `${percentage}%`;
                                    } else {
                                       // planned weights: first is large, second is half, rest are small
                                       if (orderedTasks.length === 1) flexBasis = '100%';
                                       else if (orderedTasks.length === 2) flexBasis = idx === 0 ? '66%' : '34%';
                                       else if (orderedTasks.length === 3) flexBasis = idx === 0 ? '50%' : '25%';
                                       else {
                                          if (idx === 0) flexBasis = '40%';
                                          else if (idx === 1) flexBasis = '20%';
                                          else flexBasis = `${40 / (orderedTasks.length - 2)}%`;
                                       }
                                    }
                                    
                                    return (
                                       <div key={tid} style={{ flexBasis, minHeight: '4px' }} className={cn("p-0.5 overflow-hidden flex items-center justify-center border-b border-white/20 last:border-0 shrink-0", vis.bgClass)}>
                                          <span className={cn("text-[7px] font-bold text-center leading-tight truncate px-0.5 max-w-full", vis.textClass)}>{vis.title}</span>
                                       </div>
                                    );
                                 })}
                               </div>
                             );
                          }
                      }
                      
                      return (
                        <div key={hourNum} className="flex flex-col h-[40px] overflow-hidden bg-gray-50/30">
                          {renderContent}
                        </div>
                      );
                    })}
                  </div>"""

content = re.sub(old_hour_loop, new_hour_loop, content)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
