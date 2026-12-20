import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# 1. Insert weekDays useMemo before return
hook_target = r"  const handleToday = \(\) => \{"
weekdays_code = """  const weekDays = useMemo(() => {
    const start = new Date(currentDate);
    while (start.getDay() !== 6) {
      start.setDate(start.getDate() - 1);
    }
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() - 1 * -i); // to avoid any negative 0 issues
      return d;
    });
  }, [currentDate]);

  const handleToday = () => {"""
content = content.replace("  const handleToday = () => {", weekdays_code)


# 2. Find the whole ternary starting from `{activeSection === 'all' && birdseyeView === 'glance' ? (`
# It ends right before `) : (<div className="bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden">`
start_marker = "{activeSection === 'all' && birdseyeView === 'glance' ? ("
end_marker = '          </div>\n        ) : (<div className="bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden">'

if start_marker in content and end_marker in content:
    idx_start = content.index(start_marker)
    idx_end = content.index(end_marker)
    
    glance_block = content[idx_start + len(start_marker):idx_end]
    
    # We want to change the top condition
    new_start = "{activeSection === 'all' && (birdseyeView === 'glance' || birdseyeView === 'weekly') ? ("
    
    # Inside glance_block, we have the filter UI followed by `<div className="space-y-2">` which is the glance list.
    list_marker = '<div className="space-y-2">'
    list_idx = glance_block.index(list_marker)
    
    header_block = glance_block[:list_idx]
    glance_list_block = glance_block[list_idx:]
    
    weekly_list_block = """
            {birdseyeView === 'weekly' && (
              <div className="bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden flex flex-col relative w-full touch-pan-x touch-pan-y" style={{ height: '65vh' }}>
                <div className="flex bg-[#FAFAFA] border-b border-[#EEEEEE] shrink-0 sticky top-0 z-20">
                   <div className="w-8 shrink-0 border-l border-[#EEEEEE]"></div>
                   {weekDays.map((d, i) => {
                      const isToday = format(d, 'yyyy-MM-dd') === format(getTehranDate(), 'yyyy-MM-dd');
                      const dayName = new Intl.DateTimeFormat('fa-IR', { weekday: 'short' }).format(d);
                      return (
                         <div key={i} className={`flex-1 flex flex-col items-center justify-center p-1 border-l border-[#EEEEEE] last:border-l-0 ${isToday ? 'bg-blue-50 text-blue-700' : 'text-gray-600'}`}>
                           <span className="text-[9px] font-bold">{dayName}</span>
                         </div>
                      );
                   })}
                </div>
                
                <div className="flex-1 overflow-auto relative">
                   <div className="min-w-full flex flex-col relative">
                      {Array.from({ length: 24 }).map((_, h) => {
                         return (
                           <div key={h} className="flex border-b border-[#EEEEEE] last:border-b-0 min-h-[24px]">
                             <div className="w-8 shrink-0 border-l border-[#EEEEEE] flex items-center justify-center bg-[#FAFAFA] text-[8px] font-mono text-gray-500 sticky right-0 z-10">
                               {h}:00
                             </div>
                             {weekDays.map((d, i) => {
                                const dateStr = format(d, 'yyyy-MM-dd');
                                const plan = dayPlans[dateStr];
                                
                                let taskMins: Record<string, number> = {};
                                let orderedTasks: string[] = [];
                                let totalMins = 0;
                                
                                if (plan) {
                                   const secIdx = Math.floor(h / 6);
                                   const section = plan.sections[secIdx];
                                   if (section) {
                                      const slots = section.slots.filter(s => s.hour === h);
                                      if (glanceMode === 'executed') {
                                         slots.forEach(slot => {
                                            if (slot.executedTaskId) {
                                               const mins = slot.timeSpentMinutes || 15;
                                               taskMins[slot.executedTaskId] = (taskMins[slot.executedTaskId] || 0) + mins;
                                               totalMins += mins;
                                               if (!orderedTasks.includes(slot.executedTaskId)) orderedTasks.push(slot.executedTaskId);
                                            }
                                         });
                                      } else {
                                         slots.forEach(slot => {
                                            if (slot.plannedTaskId) {
                                               taskMins[slot.plannedTaskId] = (taskMins[slot.plannedTaskId] || 0) + 15;
                                               if (!orderedTasks.includes(slot.plannedTaskId)) orderedTasks.push(slot.plannedTaskId);
                                            }
                                         });
                                      }
                                   }
                                }
                                
                                const getTaskVisuals = (tid: string) => {
                                   let title = "";
                                   let bgClass = "bg-transparent";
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
                                   return { title, bgClass };
                                };
                                
                                let renderContent = null;
                                let hoverText = "";
                                
                                if (glanceDetail === 'dominant') {
                                   let domId = null;
                                   let maxM = 0;
                                   Object.entries(taskMins).forEach(([tid, m]) => {
                                      if (m > maxM) { maxM = m; domId = tid; }
                                   });
                                   if (domId) {
                                      const vis = getTaskVisuals(domId);
                                      hoverText = vis.title;
                                      renderContent = <div className={`flex-1 w-full h-full ${vis.bgClass}`}></div>;
                                   }
                                } else {
                                   if (orderedTasks.length > 0) {
                                      hoverText = orderedTasks.map(tid => getTaskVisuals(tid).title).join(" | ");
                                      renderContent = (
                                        <div className="flex flex-col w-full h-full">
                                          {orderedTasks.map((tid, idx) => {
                                             const vis = getTaskVisuals(tid);
                                             let fb = "100%";
                                             if (glanceMode === 'executed') {
                                                const p = Math.max(10, Math.round((taskMins[tid] / Math.max(60, totalMins)) * 100));
                                                fb = `${p}%`;
                                             } else {
                                                if (orderedTasks.length === 1) fb = '100%';
                                                else if (orderedTasks.length === 2) fb = idx === 0 ? '66%' : '34%';
                                                else if (orderedTasks.length === 3) fb = idx === 0 ? '50%' : '25%';
                                                else fb = idx === 0 ? '40%' : (idx === 1 ? '20%' : `${40/(orderedTasks.length-2)}%`);
                                             }
                                             return <div key={tid} style={{ flexBasis: fb, minHeight: '4px' }} className={`w-full border-b border-white/20 last:border-b-0 ${vis.bgClass}`}></div>;
                                          })}
                                        </div>
                                      );
                                   }
                                }
                                
                                return (
                                  <div 
                                    key={i} 
                                    className="flex-1 border-l border-[#EEEEEE] last:border-l-0 p-0.5 relative"
                                    onClick={(e) => {
                                      if (hoverText) {
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        setWeeklyTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: hoverText });
                                      } else {
                                        setWeeklyTooltip(null);
                                      }
                                    }}
                                  >
                                    <div className="w-full h-full rounded-[1px] overflow-hidden bg-gray-50/50">
                                      {renderContent}
                                    </div>
                                  </div>
                                );
                             })}
                           </div>
                         );
                      })}
                   </div>
                </div>
              </div>
            )}
            """
    
    new_block = new_start + header_block + "{birdseyeView === 'glance' && (\n" + glance_list_block + "\n)}\n" + weekly_list_block
    
    content = content[:idx_start] + new_block + content[idx_end:]

# 3. Add Tooltip Render
tooltip_code = """
      {weeklyTooltip && (
        <div 
           className="fixed z-[200] bg-gray-900 text-white text-[10px] p-2 rounded shadow-xl whitespace-pre-wrap pointer-events-none transform -translate-x-1/2 -translate-y-full max-w-[200px] text-center leading-tight"
           style={{ left: weeklyTooltip.x, top: weeklyTooltip.y - 8 }}
        >
          {weeklyTooltip.text}
          <div className="absolute left-1/2 -bottom-1 -translate-x-1/2 border-[4px] border-transparent border-t-gray-900"></div>
        </div>
      )}
"""
content = content.replace("      <DatePickerModal", tooltip_code + "\n      <DatePickerModal")

# 4. Global click to dismiss tooltip
content = content.replace('<div className="pb-40">', '<div className="pb-40" onClick={() => setWeeklyTooltip(null)}>')


with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
