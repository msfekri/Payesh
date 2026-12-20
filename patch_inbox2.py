import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# 1. Add states
states_hook = r"  const \[inboxInput, setInboxInput\] = useState\(''\);"
new_states = """  const [inboxInput, setInboxInput] = useState('');
  const [draggedInboxTask, setDraggedInboxTask] = useState<string | null>(null);
  const [dropTargetInbox, setDropTargetInbox] = useState<{ id: string | null; position: 'before' | 'after' | 'inside' } | null>(null);"""
content = re.sub(states_hook, new_states, content)

# 2. Add renderInboxTask function
render_hook = r"  const renderPlannerTask = \(task: any, depth = 0\) => \{"
render_inbox_task = """  const renderInboxTask = (task: any, depth = 0) => {
    const children = tasks.filter(t => t.parentId === task.id && !t.isArchived && t.status !== 'completed' && t.status !== 'expired');
    const isExpanded = !!expandedPlannerTasks[task.id] || children.length > 0;
    
    const isDragged = draggedInboxTask === task.id;
    const isDropTarget = dropTargetInbox?.id === task.id;
    const dropPosition = dropTargetInbox?.position;

    const handleDragStart = (e: React.DragEvent) => {
      e.stopPropagation();
      setDraggedInboxTask(task.id);
      e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!draggedInboxTask || draggedInboxTask === task.id) {
        setDropTargetInbox(null);
        return;
      }
      
      const isDescendant = (taskId: string, targetId: string) => {
        let current = tasks.find(x => x.id === targetId);
        let visited = new Set();
        while (current && current.parentId && !visited.has(current.id)) {
           visited.add(current.id);
           if (current.parentId === taskId) return true;
           current = tasks.find(x => x.id === current.parentId);
        }
        return false;
      };
      
      if (isDescendant(draggedInboxTask, task.id)) {
        setDropTargetInbox(null);
        return;
      }

      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const y = e.clientY - rect.top;
      let position: 'before' | 'after' | 'inside' = 'inside';
      if (y < rect.height * 0.25) position = 'before';
      else if (y > rect.height * 0.75) position = 'after';
      
      setDropTargetInbox({ id: task.id, position });
    };

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (draggedInboxTask && dropTargetInbox && dropTargetInbox.id === task.id) {
        const dragged = tasks.find(t => t.id === draggedInboxTask);
        const target = tasks.find(t => t.id === task.id);
        if (dragged && target) {
          if (dropTargetInbox.position === 'inside') {
            if (depth >= 3) {
              const siblings = tasks.filter(t => t.parentId === target.parentId && !t.isArchived && t.status !== 'completed' && t.status !== 'expired');
              const targetIndex = siblings.findIndex(t => t.id === task.id);
              reorderTask(draggedInboxTask, target.parentId, targetIndex + 1);
            } else {
              reorderTask(draggedInboxTask, task.id, 0);
            }
          } else {
            const siblings = tasks.filter(t => t.parentId === target.parentId && !t.isArchived && t.status !== 'completed' && t.status !== 'expired');
            const targetIndex = siblings.findIndex(t => t.id === task.id);
            reorderTask(draggedInboxTask, target.parentId, dropTargetInbox.position === 'before' ? targetIndex : targetIndex + 1);
          }
        }
      }
      setDraggedInboxTask(null);
      setDropTargetInbox(null);
    };

    return (
      <div key={task.id} className="flex flex-col w-full relative">
        {isDropTarget && dropPosition === 'before' && (
          <div className="absolute -top-1 left-0 right-0 h-0.5 bg-purple-500 z-10" />
        )}
        <div 
          draggable
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onDragEnd={() => { setDraggedInboxTask(null); setDropTargetInbox(null); }}
          className={cn(
            "bg-white border rounded p-1.5 flex flex-col gap-1.5 shadow-sm transition-all mb-1.5 cursor-grab active:cursor-grabbing",
            isDragged ? "opacity-50" : "opacity-100",
            isDropTarget && dropPosition === 'inside' ? "border-purple-500 bg-purple-50" : "border-gray-200"
          )}
          style={{ marginLeft: depth > 0 ? `${depth * 12}px` : '0' }}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="flex items-center gap-1.5 overflow-hidden flex-1">
              <button 
                 onClick={() => toggleStatus(task)}
                 className={cn("w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors", 
                    task.status === 'completed' ? "bg-green-500 border-green-500 text-white" : 
                    task.status === 'expired' ? "bg-red-500 border-red-500 text-white" :
                    "border-gray-300 bg-gray-50 hover:border-gray-400"
                 )}
              >
                {task.status === 'completed' && <Check className="w-3 h-3" />}
                {task.status === 'expired' && <X className="w-3 h-3" />}
              </button>
              <span className={cn("text-[10px] font-bold truncate pr-1 flex-1", 
                task.status === 'completed' ? "line-through text-gray-400" :
                task.status === 'expired' ? "line-through text-red-700" : "text-[#1A1A1A]"
              )}>{task.title}</span>
            </div>
            <button 
              onClick={() => setGlobalNavToTasks({ editTaskId: task.id, returnToPlanner: true, plannerDate: dateStr })}
              className="flex items-center gap-1 text-[9px] text-purple-700 bg-purple-50 px-2 py-1 rounded border border-purple-200 hover:bg-purple-100 transition-colors shrink-0"
            >
              <Pencil className="w-3 h-3" /> ویرایش
            </button>
          </div>
        </div>
        {isDropTarget && dropPosition === 'after' && (
          <div className="absolute -bottom-0.5 left-0 right-0 h-0.5 bg-purple-500 z-10" />
        )}
        
        {isExpanded && children.length > 0 && (
          <div className="flex flex-col relative w-full">
            <div className="absolute right-[5px] top-[-6px] bottom-0 w-px bg-gray-200" />
            {children.map(child => renderInboxTask(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const renderPlannerTask = (task: any, depth = 0) => {"""
content = re.sub(render_hook, render_inbox_task, content)

# 3. Handle root drag zone
root_drag_zone = r'<div className="p-2\.5 overflow-y-auto flex-1 bg-gray-50/50">'
root_drag_zone_new = """<div 
             className="p-2.5 overflow-y-auto flex-1 bg-gray-50/50"
             onDragOver={(e) => {
                e.preventDefault();
                if (draggedInboxTask) {
                  // Only set root drop target if we are not hovering over a specific task
                  if ((e.target as HTMLElement).closest('[draggable]')) return;
                  setDropTargetInbox({ id: 'root', position: 'inside' });
                }
             }}
             onDrop={(e) => {
                e.preventDefault();
                if (draggedInboxTask && dropTargetInbox?.id === 'root') {
                  reorderTask(draggedInboxTask, null, inboxTasks.length);
                }
                setDraggedInboxTask(null);
                setDropTargetInbox(null);
             }}
             >"""
content = re.sub(root_drag_zone, root_drag_zone_new, content)

# 4. Replace inbox mapping
inbox_map_old = r"\{inboxTasks\.map\(task => \([\s\S]*?<div key=\{task\.id\}[\s\S]*?</button>\n\s*</div>\n\s*\)\)\}"
inbox_map_new = "{inboxTasks.map(task => renderInboxTask(task, 0))}"
content = re.sub(inbox_map_old, inbox_map_new, content)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

