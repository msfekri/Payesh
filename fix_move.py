import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. Add FolderIcon import
if 'FolderTree' not in content:
    content = content.replace('ArchiveRestore, Filter, Search, ChevronsDown, ChevronsUp , Network, Bookmark, Save, Trash } from \'lucide-react\'',
                              'ArchiveRestore, Filter, Search, ChevronsDown, ChevronsUp , Network, Bookmark, Save, Trash, FolderTree } from \'lucide-react\'')

# 2. Find states block and add moveModalTaskId
state_marker = "const [inlineAddState, setInlineAddState] = useState"
new_state = "  const [moveModalTaskId, setMoveModalTaskId] = useState<string | null>(null);\n"
content = content.replace(state_marker, new_state + "  " + state_marker)

# 3. Add MoveTaskModal component before TasksPage component or at the top of file
modal_code = """
const MoveTaskModal = ({ taskId, onClose }: { taskId: string, onClose: () => void }) => {
  const { tasks, categories, updateTask } = useAppStore();
  
  const taskToMove = tasks.find(t => t.id === taskId);
  if (!taskToMove) return null;

  // We must prevent selecting the task itself or any of its descendants
  const getDescendants = (id: string, visited = new Set<string>()): Set<string> => {
    if (visited.has(id)) return visited;
    visited.add(id);
    tasks.filter(t => t.parentId === id).forEach(child => getDescendants(child.id, visited));
    return visited;
  };
  const invalidIds = getDescendants(taskId);

  const renderTreeTask = (t: Task, depth = 0) => {
    if (invalidIds.has(t.id)) return null;
    if (t.isRoutine !== taskToMove.isRoutine) return null;

    const children = tasks.filter(child => child.parentId === t.id && !invalidIds.has(child.id));
    return (
      <div key={t.id} className="w-full">
         <button onClick={() => {
           updateTask(taskId, { parentId: t.id, categoryId: t.categoryId });
           onClose();
         }} className="w-full text-right p-2 hover:bg-black/5 rounded text-sm text-[#1A1A1A] transition-colors truncate"
         style={{ paddingRight: `${depth * 16 + 8}px` }}>
            <span className="opacity-50 ml-1">↳</span> {t.title}
         </button>
         {children.length > 0 && (
           <div className="flex flex-col mr-2 border-r border-[#EEEEEE]">
             {children.map(c => renderTreeTask(c, depth + 1))}
           </div>
         )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[300] flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 max-h-[80vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">انتقال: {taskToMove.title}</h2>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="overflow-y-auto flex-1 -mx-2 px-2 space-y-2">
          {/* Uncategorized Root */}
          <div className="border border-[#EEEEEE] rounded p-2">
            <button onClick={() => {
              updateTask(taskId, { parentId: null, categoryId: null });
              onClose();
            }} className="w-full text-right font-bold text-sm text-[#888] p-2 hover:bg-[#FAFAFA] transition-colors rounded">
              بدون دسته‌بندی (پروژه اصلی)
            </button>
            <div className="mt-1">
              {tasks.filter(t => !t.parentId && !t.categoryId && !invalidIds.has(t.id) && t.isRoutine === taskToMove.isRoutine).map(t => renderTreeTask(t, 0))}
            </div>
          </div>

          {categories.map(cat => (
             <div key={cat.id} className="border border-[#EEEEEE] rounded p-2">
               <button onClick={() => {
                 updateTask(taskId, { parentId: null, categoryId: cat.id });
                 onClose();
               }} className="w-full text-right font-bold text-sm text-[#1A1A1A] flex items-center gap-2 p-2 hover:bg-[#FAFAFA] transition-colors rounded">
                 <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                 {cat.name}
               </button>
               <div className="mt-1">
                 {tasks.filter(t => !t.parentId && t.categoryId === cat.id && !invalidIds.has(t.id) && t.isRoutine === taskToMove.isRoutine).map(t => renderTreeTask(t, 0))}
               </div>
             </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export function TasksPage() {
"""
content = content.replace("export function TasksPage() {", modal_code)

# 4. Remove the status labels row from renderTaskNode
status_marker = """          <div className={cn("flex flex-wrap items-center gap-1.5 text-[10px] text-[#717171] relative", (deadlinePopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10")}>
            {!task.isRoutine && task.status !== 'todo' && (
              <span className="bg-white/50 border border-black/5 px-1.5 py-0.5 rounded">وضعیت: {statusLabels[task.status]}</span>
            )}
            {!task.isRoutine && !task.targetDate && ("""
replace_status = """          <div className={cn("flex flex-wrap items-center gap-1.5 text-[10px] text-[#717171] relative", (deadlinePopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10")}>
            {!task.isRoutine && !task.targetDate && ("""
content = content.replace(status_marker, replace_status)

# 5. Make the action buttons compact and add FolderTree (move) button
action_btns = """            <div className="flex gap-1 shrink-0">
               <button 
                onClick={() => setInlineAddState({ parentId: task.id, categoryId: task.categoryId || null, type: "task" })}
                className="text-[#AAA] hover:text-green-600 p-1.5 rounded hover:bg-green-50 transition-colors"
                title="افزودن زیرتسک"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button 
                onClick={() => openTaskEdit(task)}
                className="text-[#AAA] hover:text-blue-600 p-1.5 rounded hover:bg-blue-50 transition-colors"
                title="ویرایش"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button 
                type="button"
                onClick={() => updateTask(task.id, { isArchived: !task.isArchived })}
                className="text-[#AAA] hover:text-amber-600 p-1.5 rounded hover:bg-amber-50 transition-colors"
                title={task.isArchived ? "بازگردانی از آرشیو" : "آرشیو کردن"}
              >
                {task.isArchived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
              </button>
            </div>"""

replace_action_btns = """            <div className="flex shrink-0">
              <button 
                onClick={() => setInlineAddState({ parentId: task.id, categoryId: task.categoryId || null, type: "task" })}
                className="text-[#AAA] hover:text-green-600 p-1 rounded hover:bg-green-50 transition-colors"
                title="افزودن زیرتسک"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button 
                onClick={() => setMoveModalTaskId(task.id)}
                className="text-[#AAA] hover:text-purple-600 p-1 rounded hover:bg-purple-50 transition-colors"
                title="انتقال (تغییر دسته‌بندی یا تسک مادر)"
              >
                <FolderTree className="w-3.5 h-3.5" />
              </button>
              <button 
                onClick={() => openTaskEdit(task)}
                className="text-[#AAA] hover:text-blue-600 p-1 rounded hover:bg-blue-50 transition-colors"
                title="ویرایش"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button 
                type="button"
                onClick={() => updateTask(task.id, { isArchived: !task.isArchived })}
                className="text-[#AAA] hover:text-amber-600 p-1 rounded hover:bg-amber-50 transition-colors"
                title={task.isArchived ? "بازگردانی از آرشیو" : "آرشیو کردن"}
              >
                {task.isArchived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
              </button>
            </div>"""
content = content.replace(action_btns, replace_action_btns)

# 6. Add modal instance at the bottom (inside TasksPage return)
modal_instance = """
      {moveModalTaskId && (
        <MoveTaskModal taskId={moveModalTaskId} onClose={() => setMoveModalTaskId(null)} />
      )}
    </div>
  );
}
"""
content = content.replace("    </div>\n  );\n}", modal_instance)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
