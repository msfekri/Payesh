import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

content = content.replace(
    '(deadlinePopoverTaskId === task.id || propPopoverTaskId === task.id) ? "z-50" : "z-10",',
    '(deadlinePopoverTaskId === task.id || propPopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10",'
)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
