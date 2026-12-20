import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

old_logic = """                        effort: filterEffort,
                        dateRange: filterDateRange
                      }"""

new_logic = """                        effort: filterEffort,
                        dateRange: filterDateRange,
                        timePresets: filterTimePresets
                      }"""

if old_logic in content:
    content = content.replace(old_logic, new_logic)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
