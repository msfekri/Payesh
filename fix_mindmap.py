import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

content = content.replace("editTask(task);", "openTaskEdit(task);")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
