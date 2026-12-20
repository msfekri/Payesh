import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """                  {[
                    { id: 'todo', label: 'برای انجام' },
                    { id: 'in_progress', label: 'در حال انجام' },
                    { id: 'completed', label: 'انجام شده' }
                  ].map(s => {"""

replace = """                  {[
                    { id: 'todo', label: 'برای انجام' },
                    { id: 'pending', label: 'در انتظار' },
                    { id: 'completed', label: 'انجام شده' },
                    { id: 'expired', label: 'منقضی شده' }
                  ].map(s => {"""

if target in content:
    content = content.replace(target, replace)
    print("Statuses fixed")
else:
    print("Statuses not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
