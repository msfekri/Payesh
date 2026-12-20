import re

with open('src/components/TasksMindMap.tsx', 'r') as f:
    content = f.read()

content = content.replace(
    "const TreeNode = ({ data, onEditTask }: { data: MindMapNodeData, onEditTask: (task: Task) => void }) => {",
    "const TreeNode = ({ data, onEditTask }: { key?: any, data: MindMapNodeData, onEditTask: (task: Task) => void }) => {"
)

with open('src/components/TasksMindMap.tsx', 'w') as f:
    f.write(content)

print("done")
