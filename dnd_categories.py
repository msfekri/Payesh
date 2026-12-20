import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# I need to find the category header wrapper.
target = """                catElements.push(
                  <div key={cat.id} className="space-y-2 mt-4 first:mt-0">
                    <div 
                      className="flex items-center justify-between px-1 mb-2 border-b border-gray-100 pb-2 hover:bg-[#FAFAFA] rounded transition-colors"
                    >"""

replace = """                catElements.push(
                  <div key={cat.id} className="space-y-2 mt-4 first:mt-0"
                    onDragOver={(e) => {
                      if (!draggedTaskId) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setDropTargetId(cat.id);
                      setDropPosition('inside');
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggedTaskId) {
                         // move to this category's root
                         useAppStore.getState().updateTask(draggedTaskId, { categoryId: cat.id, parentId: null });
                      }
                      setDraggedTaskId(null);
                      setDropTargetId(null);
                      setDropPosition(null);
                    }}
                  >
                    <div 
                      className={cn("flex items-center justify-between px-1 mb-2 border-b border-gray-100 pb-2 hover:bg-[#FAFAFA] rounded transition-colors", 
                        dropTargetId === cat.id ? "bg-blue-50 ring-2 ring-blue-500" : ""
                      )}
                    >"""

if target in content:
    content = content.replace(target, replace)
    print("Replaced category header")
else:
    print("Failed to find category header")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
