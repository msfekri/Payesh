const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

// replace the useAppStore destructuring to include globalNavToTasks and setGlobalNavToTasks
const hookTarget = "  const { tasks, categories, addTask, updateTask, deleteTask, addCategory, updateCategory, deleteCategory, dayPlans } = useAppStore();";
const hookNew = "  const { tasks, categories, addTask, updateTask, deleteTask, addCategory, updateCategory, deleteCategory, dayPlans, globalNavToTasks, setGlobalNavToTasks } = useAppStore();";
code = code.replace(hookTarget, hookNew);

// we need useEffect
code = code.replace("import React, { useState } from 'react';", "import React, { useState, useEffect } from 'react';");

const stateTarget = "  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);";
const stateNew = "  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);\n\n  useEffect(() => {\n    if (globalNavToTasks) {\n      if (globalNavToTasks.editTaskId) {\n        setEditingTaskId(globalNavToTasks.editTaskId);\n        setIsFormOpen(true);\n        setActiveTab('tasks');\n      } else {\n        setEditingTaskId(null);\n        setIsFormOpen(true);\n        setActiveTab(globalNavToTasks.isRoutine ? 'routines' : 'tasks');\n      }\n      setGlobalNavToTasks(null);\n    }\n  }, [globalNavToTasks, setGlobalNavToTasks]);";
code = code.replace(stateTarget, stateNew);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
console.log('Success');
