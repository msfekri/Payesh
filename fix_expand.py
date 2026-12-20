import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """  const handleExpandAll = () => {
    setCollapsedCategories({});
  };

  const handleCollapseAll = () => {
    const allKeys: Record<string, boolean> = {
      'professional': true,
      'general': true,
      'personal': true,
      'other': true,
      'uncategorized': true
    };
    categories.forEach(c => {
      allKeys[c.id] = true;
    });
    setCollapsedCategories(allKeys);
  };"""

replace = """  const handleExpandAll = () => {
    setCollapsedCategories({});
    const allTaskKeys: Record<string, boolean> = {};
    tasks.forEach(t => {
      allTaskKeys[t.id] = true;
    });
    setExpandedNodes(allTaskKeys);
  };

  const handleCollapseAll = () => {
    setCollapsedCategories({});
    setExpandedNodes({});
  };"""

if target in content:
    content = content.replace(target, replace)
    print("Replaced successfully")
else:
    print("Could not find exact target")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
