import re

with open('src/store.ts', 'r') as f:
    content = f.read()

interface_marker = "  reorderTask: (taskId: string, newParentId: string | null, targetIndex: number) => void;"
new_interface = interface_marker + "\n  moveTask: (taskId: string, targetId: string, position: 'before' | 'after' | 'inside') => void;"
content = content.replace(interface_marker, new_interface)


impl_marker = """      reorderTask: (taskId, newParentId, targetIndex) => set((state) => {"""
new_impl = """      moveTask: (taskId, targetId, position) => set((state) => {
        const tasks = [...state.tasks];
        const taskIndex = tasks.findIndex(t => t.id === taskId);
        const targetIndex = tasks.findIndex(t => t.id === targetId);
        
        if (taskIndex === -1 || targetIndex === -1) return state;
        if (taskId === targetId) return state; // cannot move into itself
        
        // Prevent moving into a descendant
        const getDescendants = (id: string, visited = new Set<string>()): Set<string> => {
          if (visited.has(id)) return visited;
          visited.add(id);
          tasks.filter(t => t.parentId === id).forEach(child => getDescendants(child.id, visited));
          return visited;
        };
        const invalidIds = getDescendants(taskId);
        if (invalidIds.has(targetId)) return state;

        const taskToMove = { ...tasks[taskIndex] };
        const targetTask = tasks[targetIndex];

        // Remove the task from its old position
        tasks.splice(taskIndex, 1);
        
        // Find new index (array length may have changed by -1 if target was after task)
        const newTargetIndex = tasks.findIndex(t => t.id === targetId);

        if (position === 'inside') {
          taskToMove.parentId = targetId;
          taskToMove.categoryId = targetTask.categoryId;
          taskToMove.isRoutine = targetTask.isRoutine;
          // insert at the end of the children, or right after the target.
          tasks.splice(newTargetIndex + 1, 0, taskToMove);
        } else {
          taskToMove.parentId = targetTask.parentId;
          taskToMove.categoryId = targetTask.categoryId;
          taskToMove.isRoutine = targetTask.isRoutine;
          if (position === 'before') {
            tasks.splice(newTargetIndex, 0, taskToMove);
          } else {
            tasks.splice(newTargetIndex + 1, 0, taskToMove);
          }
        }
        return { tasks };
      }),
"""

content = content.replace(impl_marker, new_impl + impl_marker)

with open('src/store.ts', 'w') as f:
    f.write(content)
