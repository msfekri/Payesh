import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

weekly_component = """
function WeeklyView({ currentDate, onClose }: { currentDate: Date, onClose: () => void }) {
  const { dayPlans, tasks, categories, isEffectiveTimeMode } = useAppStore();
  
  // Get start of jalali week (Saturday)
  const startOfWeek = new Date(currentDate);
  while (startOfWeek.getDay() !== 6) {
    startOfWeek.setDate(startOfWeek.getDate() - 1);
  }
  
  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(d.getDate() + i);
    return d;
  });

  const getTaskVisuals = (tid: string) => {
     let bgClass = "bg-transparent";
     const task = tasks.find(t => t.id === tid);
     if (task) {
       let currentTask = task;
       let visited = new Set();
       while (currentTask && currentTask.parentId && !visited.has(currentTask.id)) {
          visited.add(currentTask.id);
          currentTask = tasks.find(t => t.id === currentTask.parentId) || currentTask;
       }
       if (currentTask && currentTask.categoryId) {
          const cat = categories.find(c => c.id === currentTask.categoryId);
          if (cat && cat.color) {
             switch(cat.color) {
               case 'red': bgClass = 'bg-red-500'; break;
               case 'green': bgClass = 'bg-green-500'; break;
               case 'blue': bgClass = 'bg-blue-500'; break;
               case 'yellow': bgClass = 'bg-yellow-400'; break;
               case 'purple': bgClass = 'bg-purple-500'; break;
               case 'brown': bgClass = 'bg-[#8B4513]'; break;
               case 'cream': bgClass = 'bg-[#C2A878]'; break;
               case 'black': bgClass = 'bg-gray-800'; break;
               default: bgClass = 'bg-gray-400';
             }
          }
       }
     }
     return bgClass;
  };

  return (
    <div className="fixed inset-0 bg-white z-[100] flex flex-col overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50 shrink-0">
        <h2 className="text-lg font-bold">برنامه هفتگی</h2>
        <button onClick={onClose} className="p-2 bg-gray-200 rounded-full hover:bg-gray-300">
          <X className="w-5 h-5" />
        </button>
      </div>
      
      {/* Landscape container with scrolling if needed */}
      <div className="flex-1 overflow-auto p-4 bg-gray-100">
         <div className="min-w-[700px] h-full flex flex-col bg-white rounded-lg shadow border border-gray-300">
            {/* Header row (Days) */}
            <div className="flex border-b border-gray-300 bg-gray-50 h-10">
               <div className="w-12 shrink-0 border-l border-gray-300"></div>
               {days.map((d, i) => {
                  const parts = getJalaliParts(d);
                  const dateStr = format(d, 'yyyy-MM-dd');
                  const isToday = dateStr === format(getTehranDate(), 'yyyy-MM-dd');
                  return (
                    <div key={i} className={`flex-1 flex flex-col items-center justify-center border-l border-gray-200 last:border-l-0 ${isToday ? 'bg-blue-50 text-blue-800' : ''}`}>
                       <span className="text-[10px] font-bold">{parts.weekday}</span>
                       <span className="text-[9px] opacity-70">{parts.day} {parts.month}</span>
                    </div>
                  );
               })}
            </div>
            {/* Hours grid */}
            <div className="flex-1 flex flex-col overflow-y-auto">
               {Array.from({ length: 24 }).map((_, h) => {
                  return (
                    <div key={h} className="flex border-b border-gray-100 last:border-b-0 h-12 shrink-0 hover:bg-gray-50">
                       <div className="w-12 shrink-0 flex items-center justify-center border-l border-gray-300 bg-gray-50 text-[10px] text-gray-500 font-mono">
                         {h.toString().padStart(2, '0')}:00
                       </div>
                       {days.map((d, i) => {
                          const dateStr = format(d, 'yyyy-MM-dd');
                          const plan = dayPlans[dateStr];
                          
                          let dominantBg = "bg-transparent";
                          if (plan) {
                             const secIdx = Math.floor(h / 6);
                             const section = plan.sections[secIdx];
                             if (section) {
                                const slots = section.slots.filter(s => s.hour === h);
                                if (slots.length > 0) {
                                   // Calculate max minutes
                                   const taskMins: Record<string, number> = {};
                                   slots.forEach(slot => {
                                      if (slot.executedTaskId || slot.plannedTaskId) {
                                         const tid = slot.executedTaskId || slot.plannedTaskId;
                                         taskMins[tid] = (taskMins[tid] || 0) + (slot.timeSpentMinutes || 15);
                                      }
                                   });
                                   let maxMins = 0;
                                   let domId = null;
                                   Object.entries(taskMins).forEach(([tid, mins]) => {
                                      if (mins > maxMins) {
                                         maxMins = mins;
                                         domId = tid;
                                      }
                                   });
                                   if (domId) {
                                      dominantBg = getTaskVisuals(domId);
                                   }
                                }
                             }
                          }

                          return (
                            <div key={i} className={`flex-1 border-l border-gray-200 last:border-l-0 p-0.5`}>
                               <div className={`w-full h-full rounded opacity-60 ${dominantBg}`}></div>
                            </div>
                          );
                       })}
                    </div>
                  );
               })}
            </div>
         </div>
      </div>
    </div>
  );
}
"""

if "function WeeklyView" not in content:
    # Append the WeeklyView component above `export function PlannerPage`
    content = content.replace("export function PlannerPage", weekly_component + "\nexport function PlannerPage")

# Ensure showWeeklyView state is handled at bottom of PlannerPage
# Check if {showWeeklyView && <WeeklyView ... />} is in the return
if "showWeeklyView && <WeeklyView" not in content:
    old_end = r"(</div\>\n\s*\)\;\n\})"
    new_end = """
      {showWeeklyView && (
        <WeeklyView 
          currentDate={currentDate} 
          onClose={() => setShowWeeklyView(false)} 
        />
      )}
    </div>
  );
}"""
    content = re.sub(old_end, new_end, content)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

