import re

with open('src/pages/SettingsPage.tsx', 'r') as f:
    content = f.read()

# Add to export
old_export = """      weeklyRoutines: store.weeklyRoutines,
      annualStartDate: store.annualStartDate,
      annualProjects: store.annualProjects
    };"""

new_export = """      weeklyRoutines: store.weeklyRoutines,
      annualStartDate: store.annualStartDate,
      annualProjects: store.annualProjects,
      savedFilters: store.savedFilters
    };"""

if old_export in content:
    content = content.replace(old_export, new_export)

with open('src/pages/SettingsPage.tsx', 'w') as f:
    f.write(content)

print("done settings")
