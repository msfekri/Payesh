import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = "انجام شده: {spentTime} د"
replace = "انجام شده: {formatEstTime(spentTime)}"

if target in content:
    content = content.replace(target, replace)
    print("Replaced successfully")
else:
    print("Target not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
