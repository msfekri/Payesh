import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = "const isExpanded = forceShowExpanded || !!expandedNodes[task.id] || (inlineAddState?.type === 'task' && inlineAddState.parentId === task.id);"
replace = "const isExpanded = forceShowExpanded || !!expandedNodes[task.id] || (inlineAddState?.type === 'task' && inlineAddState.parentId === task.id) || !!searchQuery.trim() || showFilters;"

content = content.replace(target, replace)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
