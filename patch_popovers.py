import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. Update the property popover toggle to also clear deadline popover
target1 = """              <div className="flex flex-col items-center justify-center gap-0.5 shrink-0 cursor-pointer group relative z-50" onClick={(e) => { e.stopPropagation(); setPropPopoverTaskId(propPopoverTaskId === task.id ? null : task.id); }}>"""
replacement1 = """              <div className="flex flex-col items-center justify-center gap-0.5 shrink-0 cursor-pointer group relative z-50" onClick={(e) => { e.stopPropagation(); setPropPopoverTaskId(propPopoverTaskId === task.id ? null : task.id); setDeadlinePopoverTaskId(null); }}>"""
content = content.replace(target1, replacement1)

# 2. Update the deadline popover toggle to also clear prop popover
target2 = """                    onClick={(e) => {
                      e.stopPropagation();
                      setDeadlinePopoverTaskId(isPopoverOpen ? null : task.id);
                    }}"""
replacement2 = """                    onClick={(e) => {
                      e.stopPropagation();
                      setDeadlinePopoverTaskId(isPopoverOpen ? null : task.id);
                      setPropPopoverTaskId(null);
                    }}"""
content = content.replace(target2, replacement2)

# 3. Update the popover contents to be the horizontal icon-based design
import re
target3_pattern = re.compile(r'\{propPopoverTaskId === task\.id && \(\s*<>\s*<div className="fixed inset-0 z-\[50\]".*?<\/div>\s*<\/div>\s*<>\s*\)\}', re.DOTALL)

# Let's use string replace for the specific block, it's safer.
start_str = '{propPopoverTaskId === task.id && ('
end_str = '              </div>\n'
start_idx = content.find(start_str)

if start_idx != -1:
    end_idx = content.find(end_str, start_idx)
    # Actually wait, we need to find the matching closing tag.
    # The end_str occurs after the popover closing tag.
    
    # We can just construct a regex that matches from {propPopoverTaskId === task.id && ( to exactly where we expect.
