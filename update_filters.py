import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. State Replacement
old_state = """  const [filterArchived, setFilterArchived] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterEffort, setFilterEffort] = useState<string>('all');"""

new_state = """  const [filterCategories, setFilterCategories] = useState<string[]>([]);
  const [filterPriorities, setFilterPriorities] = useState<string[]>([]);
  const [filterEfforts, setFilterEfforts] = useState<string[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<string[]>([]);
  const [filterArchivedStatuses, setFilterArchivedStatuses] = useState<string[]>(['active']);
  const [filterEstRanges, setFilterEstRanges] = useState<string[]>([]);"""

if old_state in content:
    content = content.replace(old_state, new_state)
    print("State replaced")
else:
    print("State block not found")

# 2. Saved Filter Application
old_saved = """                        setFilterCategory(sf.filters.category);
                        setFilterArchived(sf.filters.archived);
                        setFilterPriority(sf.filters.priority);
                        setFilterEffort(sf.filters.effort);"""

new_saved = """                        setFilterCategories(sf.filters.categories || (sf.filters.category && sf.filters.category !== 'all' ? [sf.filters.category] : []));
                        setFilterArchivedStatuses(sf.filters.archivedStatuses || (sf.filters.archived !== undefined ? (sf.filters.archived ? ['archived'] : ['active']) : ['active']));
                        setFilterPriorities(sf.filters.priorities || (sf.filters.priority && sf.filters.priority !== 'all' ? [sf.filters.priority] : []));
                        setFilterEfforts(sf.filters.efforts || (sf.filters.effort && sf.filters.effort !== 'all' ? [sf.filters.effort] : []));
                        setFilterStatuses(sf.filters.statuses || []);
                        setFilterEstRanges(sf.filters.estRanges || []);"""

if old_saved in content:
    content = content.replace(old_saved, new_saved)
    print("Saved filters replaced")
else:
    print("Saved filters block not found")

# 3. New Saved Filter Creation
old_create = """                    addSavedFilter({
                      name: newFilterName.trim(),
                      filters: {
                        searchQuery,
                        category: filterCategory,
                        archived: filterArchived,
                        priority: filterPriority,
                        effort: filterEffort,
                        dateRange: filterDateRange,
                        timePresets: filterTimePresets
                      }
                    });"""

new_create = """                    addSavedFilter({
                      name: newFilterName.trim(),
                      filters: {
                        searchQuery,
                        categories: filterCategories,
                        archivedStatuses: filterArchivedStatuses,
                        priorities: filterPriorities,
                        efforts: filterEfforts,
                        statuses: filterStatuses,
                        estRanges: filterEstRanges,
                        dateRange: filterDateRange,
                        timePresets: filterTimePresets
                      }
                    });"""

if old_create in content:
    content = content.replace(old_create, new_create)
    print("Create saved filters replaced")
else:
    print("Create saved filters block not found")

# 4. Tree filtering logic
old_logic = """    if (showFilters) {
      if (filterCategory !== 'all' && filterCategory !== 'null' && t.categoryId !== filterCategory) isMatch = false;
      if (filterCategory === 'null' && t.categoryId !== null) isMatch = false;
      if (filterArchived !== t.isArchived) isMatch = false;
      if (filterPriority !== 'all' && t.priority !== filterPriority) isMatch = false;
      if (filterEffort !== 'all' && t.effortType !== filterEffort) isMatch = false;
      
      if (filterDateRange.from || filterDateRange.to || filterTimePresets.length > 0) {
        if (!t.targetDate) isMatch = false;
        else {
          let dateMatch = false;
          // Check custom date range
          let customMatch = true;
          if (filterDateRange.from || filterDateRange.to) {
              if (filterDateRange.from && t.targetDate < filterDateRange.from) customMatch = false;
              if (filterDateRange.to && t.targetDate > filterDateRange.to) customMatch = false;
          } else {
              customMatch = false;
          }
          
          let presetMatch = false;
          if (filterTimePresets.length > 0) {
              const presets = getDatePresets(new Date());
              presetMatch = filterTimePresets.some(presetKey => {
                  const p = presets[presetKey];
                  if (!p) return false;
                  if (p.from && t.targetDate! < p.from) return false;
                  if (p.to && t.targetDate! > p.to) return false;
                  return true;
              });
          }

          if (filterDateRange.from || filterDateRange.to) {
             if (filterTimePresets.length > 0) {
                 dateMatch = customMatch || presetMatch;
             } else {
                 dateMatch = customMatch;
             }
          } else {
             dateMatch = presetMatch;
          }

          if (!dateMatch) isMatch = false;
        }
      }
      
      if (filterHardDeadlineOnly && !t.isHardDeadline) isMatch = false;
    } else {
      if (t.isArchived) isMatch = false;
    }"""

new_logic = """    if (showFilters) {
      if (filterCategories.length > 0) {
         if (filterCategories.includes('uncategorized')) {
             if (t.categoryId !== null && !filterCategories.includes(t.categoryId)) isMatch = false;
         } else {
             if (t.categoryId === null || !filterCategories.includes(t.categoryId)) isMatch = false;
         }
      }

      if (filterStatuses.length > 0 && !filterStatuses.includes(t.status)) isMatch = false;

      if (filterArchivedStatuses.length > 0) {
        const isActive = filterArchivedStatuses.includes('active');
        const isArchived = filterArchivedStatuses.includes('archived');
        if (!isActive && !isArchived) { isMatch = false; }
        else if (isActive && !isArchived && t.isArchived) { isMatch = false; }
        else if (!isActive && isArchived && !t.isArchived) { isMatch = false; }
      }

      if (filterPriorities.length > 0 && !filterPriorities.includes(t.priority)) isMatch = false;
      if (filterEfforts.length > 0 && !filterEfforts.includes(t.effortType)) isMatch = false;

      if (filterEstRanges.length > 0) {
         const m = t.estimatedMinutes || 0;
         let estMatch = false;
         if (filterEstRanges.includes('<10') && m < 10) estMatch = true;
         if (filterEstRanges.includes('10-30') && m >= 10 && m < 30) estMatch = true;
         if (filterEstRanges.includes('30-60') && m >= 30 && m < 60) estMatch = true;
         if (filterEstRanges.includes('60-120') && m >= 60 && m < 120) estMatch = true;
         if (filterEstRanges.includes('120-240') && m >= 120 && m < 240) estMatch = true;
         if (filterEstRanges.includes('240-600') && m >= 240 && m < 600) estMatch = true;
         if (filterEstRanges.includes('>600') && m >= 600) estMatch = true;
         if (!estMatch) isMatch = false;
      }

      if (filterDateRange.from || filterDateRange.to || filterTimePresets.length > 0) {
        if (!t.targetDate && !filterTimePresets.includes('no_date')) {
            isMatch = false;
        } else if (!t.targetDate && filterTimePresets.includes('no_date')) {
            // it's a match, keep it
        } else {
          let dateMatch = false;
          let customMatch = true;
          if (filterDateRange.from || filterDateRange.to) {
              if (filterDateRange.from && t.targetDate! < filterDateRange.from) customMatch = false;
              if (filterDateRange.to && t.targetDate! > filterDateRange.to) customMatch = false;
          } else {
              customMatch = false;
          }
          
          let presetMatch = false;
          if (filterTimePresets.length > 0) {
              const presets = getDatePresets(new Date());
              presetMatch = filterTimePresets.some(presetKey => {
                  if (presetKey === 'no_date') return false;
                  const p = presets[presetKey];
                  if (!p) return false;
                  if (p.from && t.targetDate! < p.from) return false;
                  if (p.to && t.targetDate! > p.to) return false;
                  return true;
              });
          }

          if (filterDateRange.from || filterDateRange.to) {
             if (filterTimePresets.length > 0) {
                 dateMatch = customMatch || presetMatch;
             } else {
                 dateMatch = customMatch;
             }
          } else {
             dateMatch = presetMatch;
          }
          if (!dateMatch) isMatch = false;
        }
      }
      
      if (filterHardDeadlineOnly && !t.isHardDeadline) isMatch = false;
    } else {
      if (t.isArchived) isMatch = false;
    }"""

if old_logic in content:
    content = content.replace(old_logic, new_logic)
    print("Filtering logic replaced")
else:
    print("Filtering logic block not found")

# 5. Uncategorized category check logic
old_cat_check = "if (filterCategory !== 'all' && filterCategory !== 'null') return null;"
new_cat_check = "if (filterCategories.length > 0 && !filterCategories.includes('uncategorized')) return null;"

if old_cat_check in content:
    content = content.replace(old_cat_check, new_cat_check)
    print("Cat check replaced")
else:
    print("Cat check block not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
