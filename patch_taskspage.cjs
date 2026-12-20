const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const oldUseEffect = `  useEffect(() => {
    if (globalNavToTasks) {
      if (globalNavToTasks.editTaskId) {
        setEditingTaskId(globalNavToTasks.editTaskId);
        setIsFormOpen(true);
        setActiveTab('tasks');
      } else {
        setEditingTaskId(null);
        setIsFormOpen(true);
        setActiveTab(globalNavToTasks.isRoutine ? 'routines' : 'tasks');
      }
      setGlobalNavToTasks(null);
    }
  }, [globalNavToTasks, setGlobalNavToTasks]);`;

const newUseEffect = `  useEffect(() => {
    if (globalNavToTasks) {
      if (globalNavToTasks.editTaskId) {
        const taskToEdit = tasks.find(t => t.id === globalNavToTasks.editTaskId);
        if (taskToEdit) {
          setTitle(taskToEdit.title);
          setCategoryId(taskToEdit.categoryId || 'null');
          setParentId(taskToEdit.parentId || 'null');
          setIsDetailed(taskToEdit.isDetailed);
          setIsSideTask(taskToEdit.isSideTask || false);
          setEffortType(taskToEdit.effortType || 'none');
          setPriority(taskToEdit.priority || 'none');
          setDescription(taskToEdit.description || '');
          setTargetDate(taskToEdit.targetDate || null);
          setIsHardDeadline(taskToEdit.isHardDeadline || false);
          setEstimatedMinutes(taskToEdit.estimatedMinutes || 0);
          setStatus(taskToEdit.status);
          setEditingTaskId(taskToEdit.id);
          setIsFormOpen(true);
          setActiveTab('tasks');
        }
      } else {
        setEditingTaskId(null);
        setIsFormOpen(true);
        setActiveTab(globalNavToTasks.isRoutine ? 'routines' : 'tasks');
      }
      setGlobalNavToTasks(null);
    }
  }, [globalNavToTasks, setGlobalNavToTasks, tasks]);`;

code = code.replace(oldUseEffect, newUseEffect);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
console.log('Patched TasksPage routing.');
