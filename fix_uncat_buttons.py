import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target_functions = """  const handleCategoryExpandTasks = (categoryId: string) => {
    setExpandedNodes(prev => {
      const next = { ...prev };
      tasks.forEach(t => {
        if (t.categoryId === categoryId) next[t.id] = true;
      });
      return next;
    });
  };

  const handleCategoryCollapseTasks = (categoryId: string) => {
    setExpandedNodes(prev => {
      const next = { ...prev };
      tasks.forEach(t => {
        if (t.categoryId === categoryId) delete next[t.id];
      });
      return next;
    });
  };"""

replace_functions = """  const handleCategoryExpandTasks = (categoryId: string | null) => {
    setExpandedNodes(prev => {
      const next = { ...prev };
      tasks.forEach(t => {
        if (t.categoryId === categoryId) next[t.id] = true;
      });
      return next;
    });
  };

  const handleCategoryCollapseTasks = (categoryId: string | null) => {
    setExpandedNodes(prev => {
      const next = { ...prev };
      tasks.forEach(t => {
        if (t.categoryId === categoryId) delete next[t.id];
      });
      return next;
    });
  };"""

if target_functions in content:
    content = content.replace(target_functions, replace_functions)
    print("Replaced functions")
else:
    print("Functions not found")

target_uncat = """                  <ChevronDown className={cn("w-4 h-4 text-[#888] transition-transform", isCollapsed ? "rotate-180" : "rotate-0")} />
                </div>"""

replace_uncat = """                  <div className="flex items-center gap-1">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCategoryExpandTasks(null);
                      }}
                      className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                      title="باز کردن پروژه‌های این بخش"
                    >
                      <ChevronsDown className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCategoryCollapseTasks(null);
                      }}
                      className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                      title="بستن پروژه‌های این بخش"
                    >
                      <ChevronsUp className="w-4 h-4" />
                    </button>
                    <div className="w-px h-4 bg-gray-200 mx-1"></div>
                    <ChevronDown className={cn("w-4 h-4 text-[#888] transition-transform", isCollapsed ? "rotate-180" : "rotate-0")} />
                  </div>
                </div>"""

if target_uncat in content:
    content = content.replace(target_uncat, replace_uncat)
    print("Replaced uncat UI")
else:
    print("Uncat UI not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
