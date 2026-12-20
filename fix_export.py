import re

with open('src/pages/SettingsPage.tsx', 'r') as f:
    content = f.read()

old_export = """    const dataToExport = {
      categories: store.categories,
      tasks: store.tasks,
      dayPlans: store.dayPlans,
      weeklyRoutines: store.weeklyRoutines
    };"""

new_export = """    const dataToExport = {
      categories: store.categories,
      tasks: store.tasks,
      dayPlans: store.dayPlans,
      weeklyRoutines: store.weeklyRoutines,
      annualStartDate: store.annualStartDate,
      annualProjects: store.annualProjects
    };"""

if old_export in content:
    content = content.replace(old_export, new_export)
    with open('src/pages/SettingsPage.tsx', 'w') as f:
        f.write(content)
    print("Success")
else:
    print("Not found")

