import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

old_logic = """                  setFilterEffort('all');
                  setFilterDateRange({ from: '', to: '' });
                }}
                className="text-xs text-[#888] hover:text-black transition-colors\""""

new_logic = """                  setFilterEffort('all');
                  setFilterDateRange({ from: '', to: '' });
                  setFilterTimePresets([]);
                }}
                className="text-xs text-[#888] hover:text-black transition-colors\""""

if old_logic in content:
    content = content.replace(old_logic, new_logic)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
