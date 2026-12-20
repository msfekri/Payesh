import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# 1. State & Effect
states_hook = r"  const \[draggedInboxTask, setDraggedInboxTask\] = useState<string \| null>\(null\);"
new_states = """  const [completedInSession, setCompletedInSession] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!showInboxTasks) {
      setCompletedInSession(new Set());
    }
  }, [showInboxTasks]);
  const [draggedInboxTask, setDraggedInboxTask] = useState<string | null>(null);"""
content = re.sub(states_hook, new_states, content)

# 2. Update inboxTasks
old_inbox = r"return tasks\.filter\(t => !t\.isArchived && t\.status !== 'completed' && t\.status !== 'expired' && t\.categoryId === null && t\.parentId === null && t\.targetDate === null\);"
new_inbox = "return tasks.filter(t => !t.isArchived && (t.status === 'todo' || completedInSession.has(t.id)) && t.categoryId === null && t.parentId === null && t.targetDate === null);"
content = re.sub(old_inbox, new_inbox, content)
content = content.replace("}, [tasks]);", "}, [tasks, completedInSession]);")

# 3. Update renderInboxTask filters
old_children = r"const children = tasks\.filter\(t => t\.parentId === task\.id && !t\.isArchived && t\.status !== 'completed' && t\.status !== 'expired'\);"
new_children = "const children = tasks.filter(t => t.parentId === task.id && !t.isArchived && (t.status === 'todo' || completedInSession.has(t.id)));"
content = re.sub(old_children, new_children, content)

# Update drop handler siblings filter
content = content.replace("tasks.filter(t => t.parentId === target.parentId && !t.isArchived && t.status !== 'completed' && t.status !== 'expired')", "tasks.filter(t => t.parentId === target.parentId && !t.isArchived && (t.status === 'todo' || completedInSession.has(t.id)))")

# 4. RTL Indentation
content = content.replace("style={{ marginLeft: depth > 0 ? `${depth * 12}px` : '0' }}", "style={{ marginRight: depth > 0 ? `${depth * 16}px` : '0' }}")

# 5. Fix vertical line position
content = content.replace('className="absolute right-[5px] top-[-6px] bottom-0 w-px bg-gray-200"', 'className="absolute right-[14px] top-[-6px] bottom-0 w-px bg-gray-200"')

# 6. Click handler for toggleStatus
old_button = r"onClick=\{\(\) => toggleStatus\(task\)\}"
new_button = """onClick={(e) => {
                 e.stopPropagation();
                 const nextStatus = task.status === 'completed' ? 'expired' : task.status === 'expired' ? 'todo' : 'completed';
                 if (nextStatus !== 'todo') {
                   setCompletedInSession(prev => new Set(prev).add(task.id));
                 }
                 toggleStatus(task);
               }}"""
content = re.sub(old_button, new_button, content)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

