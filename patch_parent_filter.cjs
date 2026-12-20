const fs = require('fs');
let code = fs.readFileSync('src/components/Modals.tsx', 'utf-8');

const oldInterface = `interface ParentTaskSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (taskId: string) => void;
  currentTaskId?: string | null;
}`;

const newInterface = `interface ParentTaskSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (taskId: string) => void;
  currentTaskId?: string | null;
  categoryId?: string | null;
  isRoutine?: boolean;
}`;

code = code.replace(oldInterface, newInterface);

const oldFunctionSig = `export function ParentTaskSelectModal({ isOpen, onClose, onSelect, currentTaskId }: ParentTaskSelectModalProps) {
  const { tasks } = useAppStore();`;

const newFunctionSig = `export function ParentTaskSelectModal({ isOpen, onClose, onSelect, currentTaskId, categoryId, isRoutine = false }: ParentTaskSelectModalProps) {
  const { tasks } = useAppStore();`;

code = code.replace(oldFunctionSig, newFunctionSig);

const oldFiltering = `const excludedIds = currentTaskId ? getDescendants(currentTaskId) : new Set<string>();
  
  // Basic tree rendering
  const rootTasks = tasks.filter(t => !t.parentId && !excludedIds.has(t.id));
  const filteredTasks = tasks.filter(t => !excludedIds.has(t.id) && t.title.toLowerCase().includes(search.toLowerCase()));`;

const newFiltering = `const excludedIds = currentTaskId ? getDescendants(currentTaskId) : new Set<string>();
  
  const isValidParent = (t: any) => {
    if (excludedIds.has(t.id)) return false;
    if (t.isDetailed) return false;
    if (t.isRoutine !== isRoutine) return false;
    if (categoryId && categoryId !== 'null' && t.categoryId !== categoryId) return false;
    return true;
  };

  // Basic tree rendering
  const rootTasks = tasks.filter(t => !t.parentId && isValidParent(t));
  const filteredTasks = tasks.filter(t => isValidParent(t) && t.title.toLowerCase().includes(search.toLowerCase()));`;

code = code.replace(oldFiltering, newFiltering);

// we also need to fix renderTreeTask to only include children that are valid parents
const oldRenderTreeTask = `const children = tasks.filter(t => t.parentId === task.id && !excludedIds.has(t.id));`;
const newRenderTreeTask = `const children = tasks.filter(t => t.parentId === task.id && isValidParent(t));`;

code = code.replace(oldRenderTreeTask, newRenderTreeTask);

fs.writeFileSync('src/components/Modals.tsx', code);
