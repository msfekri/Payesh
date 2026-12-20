import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# We need to compute `isSearchingOrFiltering` at the top of the render block
search_bool = "const isSearchingOrFiltering = !!searchQuery.trim() || showFilters;"

target_1 = "{!isCatCollapsed && catTasks.map(task => renderTaskNode(task, 0, theme))}"
replace_1 = "{!isCatCollapsed && catTasks.map(task => renderTaskNode(task, 0, theme, isSearchingOrFiltering))}"

target_2 = "{uncategorizedTasks.map(task => renderTaskNode(task, 0))}"
replace_2 = "{uncategorizedTasks.map(task => renderTaskNode(task, 0, undefined, isSearchingOrFiltering))}"

if target_1 in content:
    content = content.replace(target_1, replace_1)
if target_2 in content:
    content = content.replace(target_2, replace_2)

# Insert the boolean definition near the start of the render block
target_3 = "{!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && ("
replace_3 = target_3 + "\n        " + "{(() => { const isSearchingOrFiltering = !!searchQuery.trim() || showFilters; return ("

target_4 = "        )}        {/* FILTER UI */}"
replace_4 = "        ); })() }        {/* FILTER UI */}"
# Wait, this is getting complicated because of JSX structure.
