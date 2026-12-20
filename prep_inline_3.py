import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """        {isExpanded && children.length > 0 && (
          <div className="mt-2 pr-2 border-r border-[#EEEEEE] border-dashed">
            {children.map(child => renderTaskNode(child, depth + 1, colorTheme, forceShowExpanded, new Set(visited)))}
          </div>
        )}"""

replace = """        {isExpanded && (children.length > 0 || (inlineAddState?.type === 'task' && inlineAddState.parentId === task.id)) && (
          <div className="mt-2 pr-2 border-r border-[#EEEEEE] border-dashed">
            {children.map(child => renderTaskNode(child, depth + 1, colorTheme, forceShowExpanded, new Set(visited)))}
            {inlineAddState?.type === 'task' && inlineAddState.parentId === task.id && (
              <InlineTaskInput onSubmit={(t) => { handleInlineAdd(t, task.id, task.categoryId || null); setInlineAddState(null); }} onCancel={() => setInlineAddState(null)} />
            )}
          </div>
        )}"""

if target in content:
    content = content.replace(target, replace)
    print("Children render updated")
else:
    print("Children render not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
