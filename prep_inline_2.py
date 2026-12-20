import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target_span = """              <span className={cn(
                "font-bold text-xs truncate transition-all flex-1 min-w-0",
                task.status === 'completed' ? "text-gray-400 line-through" : 
                task.status === 'expired' ? "text-red-700 line-through" :
                (colorTheme ? `text-[${colorTheme.hex}]` : "text-[#1A1A1A]")
              )} title={task.title}>
                {task.title}
              </span>"""

replace_span = """              {inlineEditTaskId === task.id ? (
                <input
                  autoFocus
                  className={cn(
                    "font-bold text-xs flex-1 min-w-0 bg-transparent border-none outline-none focus:ring-1 focus:ring-blue-500 rounded px-1",
                    task.status === 'completed' ? "text-gray-400 line-through" : 
                    task.status === 'expired' ? "text-red-700 line-through" :
                    (colorTheme ? `text-[${colorTheme.hex}]` : "text-[#1A1A1A]")
                  )}
                  value={inlineEditTitle}
                  onChange={(e) => setInlineEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (inlineEditTitle.trim()) updateTask(task.id, { title: inlineEditTitle.trim() });
                      setInlineEditTaskId(null);
                    } else if (e.key === 'Escape') {
                      setInlineEditTaskId(null);
                    }
                  }}
                  onBlur={() => {
                    if (inlineEditTitle.trim() && inlineEditTitle.trim() !== task.title) updateTask(task.id, { title: inlineEditTitle.trim() });
                    setInlineEditTaskId(null);
                  }}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span className={cn(
                  "font-bold text-xs truncate transition-all flex-1 min-w-0 cursor-text",
                  task.status === 'completed' ? "text-gray-400 line-through" : 
                  task.status === 'expired' ? "text-red-700 line-through" :
                  (colorTheme ? `text-[${colorTheme.hex}]` : "text-[#1A1A1A]")
                )} title={task.title} onClick={(e) => { e.stopPropagation(); setInlineEditTaskId(task.id); setInlineEditTitle(task.title); }}>
                  {task.title}
                </span>
              )}"""

if target_span in content:
    content = content.replace(target_span, replace_span)
    print("Task title replaced")
else:
    print("Task title not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
