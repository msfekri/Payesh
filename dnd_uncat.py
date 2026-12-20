import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """              <div className="border border-[#EEEEEE] rounded-lg bg-white shadow-sm">
                <div 
                  className="bg-[#FAFAFA] rounded-t-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[#F5F5F5] transition-colors"
                  onClick={() => setCollapsedCategories(prev => ({ ...prev, ['uncategorized']: !prev['uncategorized'] }))}
                >"""

replace = """              <div className="border border-[#EEEEEE] rounded-lg bg-white shadow-sm"
                onDragOver={(e) => {
                  if (!draggedTaskId) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDropTargetId('uncategorized');
                  setDropPosition('inside');
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (draggedTaskId) {
                     useAppStore.getState().updateTask(draggedTaskId, { categoryId: null, parentId: null });
                  }
                  setDraggedTaskId(null);
                  setDropTargetId(null);
                  setDropPosition(null);
                }}
              >
                <div 
                  className={cn("bg-[#FAFAFA] rounded-t-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[#F5F5F5] transition-colors",
                    dropTargetId === 'uncategorized' ? "bg-blue-50 ring-2 ring-blue-500" : ""
                  )}
                  onClick={() => setCollapsedCategories(prev => ({ ...prev, ['uncategorized']: !prev['uncategorized'] }))}
                >"""

if target in content:
    content = content.replace(target, replace)
    print("Replaced uncat header")
else:
    print("Failed to find uncat header")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
