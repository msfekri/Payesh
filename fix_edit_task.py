import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Replace editTask(task) with openEditTask(task) if it exists, wait, let's see what the function is named
