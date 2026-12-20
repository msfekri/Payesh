import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. State updates
old_state = "  const [filterEstRanges, setFilterEstRanges] = useState<string[]>([]);"
new_state = "  const [filterEstRanges, setFilterEstRanges] = useState<string[]>([]);\n  const [filterSideTasks, setFilterSideTasks] = useState<string[]>([]);"

if old_state in content and "filterSideTasks" not in content:
    content = content.replace(old_state, new_state)
    print("State updated")

# 2. Add to clear filters
old_clear = """                  setFilterStatuses([]);
                  setFilterEstRanges([]);"""
new_clear = """                  setFilterStatuses([]);
                  setFilterEstRanges([]);
                  setFilterSideTasks([]);"""
if old_clear in content and "setFilterSideTasks([]);" not in content:
    content = content.replace(old_clear, new_clear)
    print("Clear filters updated")

# 3. Add to logic
old_logic = """      if (filterEstRanges.length > 0) {
         const m = t.estimatedMinutes || 0;
         let estMatch = false;
         if (filterEstRanges.includes('<10') && m < 10) estMatch = true;"""
new_logic = """      if (filterSideTasks.length > 0) {
         const isMain = filterSideTasks.includes('main');
         const isSide = filterSideTasks.includes('side');
         if (!isMain && !isSide) { isMatch = false; }
         else if (isMain && !isSide && t.isSideTask) { isMatch = false; }
         else if (!isMain && isSide && !t.isSideTask) { isMatch = false; }
      }

      if (filterEstRanges.length > 0) {
         const m = t.estimatedMinutes || 0;
         let estMatch = false;
         if (filterEstRanges.includes('0') && m === 0) estMatch = true;
         if (filterEstRanges.includes('<10') && m > 0 && m < 10) estMatch = true;"""
if old_logic in content and "filterSideTasks.length > 0" not in content:
    content = content.replace(old_logic, new_logic)
    print("Logic updated")


with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
