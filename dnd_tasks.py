import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 4. Add visual indicators based on drop states
pattern = re.compile(r'className=\{cn\(\s*"bg-white p-2 rounded shadow-sm border border-gray-100 flex flex-col gap-1\.5 transition-colors relative",\s*\(deadlinePopoverTaskId === task\.id \|\| propPopoverTaskId === task\.id \|\| estPopoverTaskId === task\.id\) \? "z-50" : "z-10",\s*task\.status === \'completed\' && "opacity-60",\s*isGrayscale && "grayscale opacity-50",\s*depth > 0 && "border-r-4",\s*!colorTheme && "border border-\[#E5E5E5\]"\s*\)\}')

new_class = """className={cn(
            "bg-white p-2 rounded shadow-sm border flex flex-col gap-1.5 transition-colors relative",
            (deadlinePopoverTaskId === task.id || propPopoverTaskId === task.id || estPopoverTaskId === task.id) ? "z-50" : "z-10",
            task.status === 'completed' && "opacity-60",
            isGrayscale && "grayscale opacity-50",
            depth > 0 && "border-r-4",
            !colorTheme && "border-gray-100",
            draggedTaskId === task.id ? "opacity-30 border-dashed border-gray-400" : "border-gray-100",
            dropTargetId === task.id && dropPosition === 'inside' ? "ring-2 ring-blue-500 bg-blue-50" : "",
            dropTargetId === task.id && dropPosition === 'before' ? "border-t-4 border-t-blue-500 rounded-t-sm" : "",
            dropTargetId === task.id && dropPosition === 'after' ? "border-b-4 border-b-blue-500 rounded-b-sm" : ""
          )}"""
          
if pattern.search(content):
    content = pattern.sub(new_class, content)
    print("Replaced class via regex")
else:
    print("Class regex failed")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
