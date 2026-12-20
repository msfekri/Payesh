import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# 1. Add states
state_hook = r"  const \[draggedInboxTask, setDraggedInboxTask\] = useState<string \| null>\(null\);"
new_states = """  const [draggedInboxTask, setDraggedInboxTask] = useState<string | null>(null);
  const [replyingToTask, setReplyingToTask] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');"""
content = re.sub(state_hook, new_states, content)

# 2. Add plus button
old_btn = """            <button 
              onClick={() => setGlobalNavToTasks({ editTaskId: task.id, returnToPlanner: true, plannerDate: dateStr })}
              className="flex items-center gap-1 text-[9px] text-purple-700 bg-purple-50 px-2 py-1 rounded border border-purple-200 hover:bg-purple-100 transition-colors shrink-0"
            >
              <Pencil className="w-3 h-3" /> ویرایش
            </button>"""
            
new_btn = """            <div className="flex gap-1 shrink-0">
              {depth < 3 && (
                <button
                  onClick={(e) => { e.stopPropagation(); setReplyingToTask(task.id); setReplyInput(''); }}
                  className="flex items-center justify-center w-6 h-6 text-gray-500 bg-gray-50 rounded border border-gray-200 hover:bg-purple-50 hover:text-purple-600 hover:border-purple-200 transition-colors"
                  title="افزودن زیرتسک"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
              <button 
                onClick={() => setGlobalNavToTasks({ editTaskId: task.id, returnToPlanner: true, plannerDate: dateStr })}
                className="flex items-center gap-1 text-[9px] text-purple-700 bg-purple-50 px-2 py-1 rounded border border-purple-200 hover:bg-purple-100 transition-colors"
              >
                <Pencil className="w-3 h-3" /> ویرایش
              </button>
            </div>"""
content = content.replace(old_btn, new_btn)

# 3. Add Reply Form above children
old_children = """        {isExpanded && children.length > 0 && (
          <div className="flex flex-col relative w-full">
            <div className="absolute right-[14px] top-[-6px] bottom-0 w-px bg-gray-200" />
            {children.map(child => renderInboxTask(child, depth + 1))}
          </div>
        )}"""
        
new_children = """        {(children.length > 0 || replyingToTask === task.id) && (
          <div className="flex flex-col relative w-full">
            <div className="absolute right-[14px] top-[-6px] bottom-0 w-px bg-gray-200" />
            {children.map(child => renderInboxTask(child, depth + 1))}
            {replyingToTask === task.id && (
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyInput.trim()) return;
                  addTask({
                    title: replyInput.trim(),
                    categoryId: null,
                    parentId: task.id,
                    isRoutine: false,
                    isDetailed: false,
                    effortType: 'none',
                    status: 'todo',
                    priority: 'none',
                    description: '',
                    targetDate: null,
                    isHardDeadline: false,
                    estimatedMinutes: 0
                  });
                  setReplyInput('');
                }}
                className="flex gap-1 mb-1.5 relative z-10"
                style={{ marginRight: `${(depth + 1) * 16}px` }}
              >
                <div className="absolute right-[-14px] top-[14px] w-[14px] h-px bg-gray-200" />
                <input 
                  autoFocus
                  type="text" 
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Escape') setReplyingToTask(null); }}
                  onBlur={() => { if(!replyInput.trim()) setReplyingToTask(null); }}
                  placeholder="تسک زیرمجموعه (Enter برای ثبت)..." 
                  className="flex-1 bg-white border border-purple-300 rounded p-1.5 text-[10px] focus:outline-none focus:border-purple-500 shadow-sm"
                />
              </form>
            )}
          </div>
        )}"""
content = content.replace(old_children, new_children)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

