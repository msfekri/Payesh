import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Add to setPropPopoverTaskId toggles
content = content.replace('setPropPopoverTaskId(propPopoverTaskId === task.id ? null : task.id); setDeadlinePopoverTaskId(null); setDatePickerTaskId(null);',
                          'setPropPopoverTaskId(propPopoverTaskId === task.id ? null : task.id); setDeadlinePopoverTaskId(null); setDatePickerTaskId(null); setEstPopoverTaskId(null);')

content = content.replace('setDeadlinePopoverTaskId(isPopoverOpen ? null : task.id);\n                      setPropPopoverTaskId(null);',
                          'setDeadlinePopoverTaskId(isPopoverOpen ? null : task.id);\n                      setPropPopoverTaskId(null);\n                      setEstPopoverTaskId(null);')

# Also fix the z-index on the metadata row
content = content.replace('<div className={cn("flex flex-wrap items-center gap-1.5 text-[10px] text-[#717171] relative", deadlinePopoverTaskId === task.id ? "z-50" : "z-10")}>',
                          '<div className={cn("flex flex-wrap items-center gap-1.5 text-[10px] text-[#717171] relative", (deadlinePopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10")}>')

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
