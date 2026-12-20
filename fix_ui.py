import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# 1. Update weekly getTaskVisuals to include textClass
weekly_getTaskVisuals_old = """                                const getTaskVisuals = (tid: string) => {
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
                                };"""

weekly_getTaskVisuals_new = """                                const getTaskVisuals = (tid: string) => {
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
                                };"""
content = content.replace(weekly_getTaskVisuals_old, weekly_getTaskVisuals_new)

# 2. Add min-w-0 to daily view container
daily_container_old = '<div key={hourNum} className="flex flex-col h-[40px] overflow-hidden bg-gray-50/30">'
daily_container_new = '<div key={hourNum} className="flex flex-col h-[40px] overflow-hidden bg-gray-50/30 min-w-0">'
content = content.replace(daily_container_old, daily_container_new)

# 3. Add min-w-0 to weekly view container
weekly_container_old = 'className="flex-1 border-l border-[#EEEEEE] last:border-l-0 p-0.5 relative"'
weekly_container_new = 'className="flex-1 border-l border-[#EEEEEE] last:border-l-0 p-0.5 relative min-w-0"'
content = content.replace(weekly_container_old, weekly_container_new)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

print("done")
