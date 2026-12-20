import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

old_destruct = "const { tasks, categories, addTask, updateTask, deleteTask, addCategory, updateCategory, deleteCategory, dayPlans, globalNavToTasks, setGlobalNavToTasks, setGlobalNavToPlanner } = useAppStore();"
new_destruct = "const { tasks, categories, addTask, updateTask, deleteTask, addCategory, updateCategory, deleteCategory, dayPlans, globalNavToTasks, setGlobalNavToTasks, setGlobalNavToPlanner, savedFilters, addSavedFilter, deleteSavedFilter } = useAppStore();"

if old_destruct in content:
    content = content.replace(old_destruct, new_destruct)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
