import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

old_logic = """      if (filterDateRange.from || filterDateRange.to) {
        if (!t.targetDate) isMatch = false;
        else {
          if (filterDateRange.from && t.targetDate < filterDateRange.from) isMatch = false;
          if (filterDateRange.to && t.targetDate > filterDateRange.to) isMatch = false;
        }
      }"""

new_logic = """      if (filterDateRange.from || filterDateRange.to || filterTimePresets.length > 0) {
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
      }"""

if old_logic in content:
    content = content.replace(old_logic, new_logic)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
