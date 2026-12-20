import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. We need to add the blue line indicators inside the outer div, right before the inner div.
# Looking for `onDrop={...}} > <div className={cn("bg-white...`

target_start = """        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (draggedTaskId && draggedTaskId !== task.id && dropPosition) {
            useAppStore.getState().moveTask(draggedTaskId, task.id, dropPosition);
          }
          setDraggedTaskId(null);
          setDropTargetId(null);
          setDropPosition(null);
        }}
      >
        <div 
          className={cn("""

replace_start = """        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (draggedTaskId && draggedTaskId !== task.id && dropPosition) {
            useAppStore.getState().moveTask(draggedTaskId, task.id, dropPosition);
          }
          setDraggedTaskId(null);
          setDropTargetId(null);
          setDropPosition(null);
        }}
      >
        {/* Drop Indicators */}
        {dropTargetId === task.id && dropPosition === 'before' && (
          <div className="absolute -top-1 left-0 right-0 h-1 bg-blue-500 rounded-full z-50 pointer-events-none" style={{ marginRight: depth > 0 ? `${depth * 12}px` : '0' }}></div>
        )}
        {dropTargetId === task.id && dropPosition === 'after' && (
          <div className="absolute -bottom-1 left-0 right-0 h-1 bg-blue-500 rounded-full z-50 pointer-events-none" style={{ marginRight: depth > 0 ? `${depth * 12}px` : '0' }}></div>
        )}
        
        <div 
          className={cn("""

if target_start in content:
    content = content.replace(target_start, replace_start)
    print("Replaced start")
else:
    print("Failed to replace start")

# 2. Update the classes for inner div
class_target = """"bg-white p-2 rounded shadow-sm border flex flex-col gap-1.5 transition-colors relative",
            (deadlinePopoverTaskId === task.id || propPopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10",
            task.status === 'completed' && "opacity-60",
            isGrayscale && "grayscale opacity-50",
            depth > 0 && "border-r-4",
            !colorTheme && "border-gray-100",
            draggedTaskId === task.id ? "opacity-30 border-dashed border-gray-400" : "border-gray-100",
            dropTargetId === task.id && dropPosition === 'inside' ? "ring-2 ring-blue-500 bg-blue-50" : "",
            dropTargetId === task.id && dropPosition === 'before' ? "border-t-4 border-t-blue-500 rounded-t-sm" : "",
            dropTargetId === task.id && dropPosition === 'after' ? "border-b-4 border-b-blue-500 rounded-b-sm" : ""
          )}"""

class_replace = """"bg-white p-2 rounded shadow-sm border flex flex-col gap-1.5 transition-all duration-200 relative",
            (deadlinePopoverTaskId === task.id || propPopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10",
            task.status === 'completed' && "opacity-60",
            isGrayscale && "grayscale opacity-50",
            depth > 0 && "border-r-4",
            !colorTheme && "border-gray-100",
            draggedTaskId === task.id ? "opacity-30 border-dashed border-gray-400 scale-[0.98]" : "border-gray-100",
            dropTargetId === task.id && dropPosition === 'inside' ? "ring-2 ring-blue-500 bg-blue-50 scale-[1.02]" : ""
          )}"""

if class_target in content:
    content = content.replace(class_target, class_replace)
    print("Replaced classes")
else:
    print("Failed to replace classes")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
