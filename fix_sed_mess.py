with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

content = content.replace("<Minimize, Save, Download className=", "<Minimize className=")

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
