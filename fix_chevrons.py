import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Replace rotate-90 with -rotate-90 or rotate-180?
# Usually, ChevronDown pointing down is OPEN. 
# Pointing LEFT (-rotate-90) is closed for RTL (left to right is LTR, RTL arrow usually points left).
# Or maybe they want it to point UP when closed (rotate-180)?
# "دکمه بالا پایین باز و بست دسته بندی" (The UP/DOWN button for category open/close).
# So they literally want it to point UP and DOWN.
# So ChevronDown (open) and ChevronUp (closed), or rotate-180 for closed (points UP).
content = content.replace('isCatCollapsed ? "rotate-90" : "rotate-0"', 'isCatCollapsed ? "rotate-180" : "rotate-0"')
content = content.replace('isCollapsed ? "rotate-90" : "rotate-0"', 'isCollapsed ? "-rotate-90" : "rotate-0"') 
# Wait, for groups I'll use -rotate-90 (left) or rotate-180 (up)? Let's use rotate-180 for all to be "Up/Down"
content = content.replace('isCollapsed ? "-rotate-90" : "rotate-0"', 'isCollapsed ? "rotate-180" : "rotate-0"')

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
