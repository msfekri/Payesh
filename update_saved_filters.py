import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# LOADING
target_load = """                        setFilterStatuses(sf.filters.statuses || []);
                        setFilterEstRanges(sf.filters.estRanges || []);"""
                        
replace_load = """                        setFilterStatuses(sf.filters.statuses || []);
                        setFilterEstRanges(sf.filters.estRanges || []);
                        setFilterSideTasks(sf.filters.sideTasks || []);"""
                        
if target_load in content and "setFilterSideTasks(sf.filters.sideTasks || []);" not in content:
    content = content.replace(target_load, replace_load)
    print("Loading updated")

# SAVING
target_save = """                        statuses: filterStatuses,
                        estRanges: filterEstRanges,
                        dateRange: filterDateRange,"""

replace_save = """                        statuses: filterStatuses,
                        estRanges: filterEstRanges,
                        sideTasks: filterSideTasks,
                        dateRange: filterDateRange,"""

if target_save in content and "sideTasks: filterSideTasks," not in content:
    content = content.replace(target_save, replace_save)
    print("Saving updated")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
