import re
with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()
    print("pending in content:", "pending" in content)
