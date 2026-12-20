import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

old_logic = """                        setFilterEffort(sf.filters.effort);
                        setFilterDateRange(sf.filters.dateRange);
                      }}"""

new_logic = """                        setFilterEffort(sf.filters.effort);
                        setFilterDateRange(sf.filters.dateRange);
                        setFilterTimePresets(sf.filters.timePresets || []);
                      }}"""

if old_logic in content:
    content = content.replace(old_logic, new_logic)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
