import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. Revert the functions
target_functions = """  const handleExpandAllTasks = () => {
    const allTaskKeys: Record<string, boolean> = {};
    tasks.forEach(t => {
      allTaskKeys[t.id] = true;
    });
    setExpandedNodes(allTaskKeys);
  };

  const handleCollapseAllTasks = () => {
    setExpandedNodes({});
  };

  const handleExpandAllCategories = () => {
    setCollapsedCategories({});
  };

  const handleCollapseAllCategories = () => {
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

replace_functions = """  const handleExpandAll = () => {
    setCollapsedCategories({});
    const allTaskKeys: Record<string, boolean> = {};
    tasks.forEach(t => {
      allTaskKeys[t.id] = true;
    });
    setExpandedNodes(allTaskKeys);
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
    setExpandedNodes({});
  };

  const handleCategoryExpandTasks = (categoryId: string) => {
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

if target_functions in content:
    content = content.replace(target_functions, replace_functions)
else:
    print("Failed to find target functions")

# 2. Revert the UI
target_ui = """            <div className="flex gap-2 shrink-0">
              <div className="flex bg-[#FAFAFA] border border-[#EEEEEE] rounded text-xs font-bold text-[#717171] overflow-hidden">
                <div className="px-2 py-2 border-l border-[#EEEEEE] bg-gray-50 flex items-center">پروژه‌ها</div>
                <button onClick={handleExpandAllTasks} className="px-3 py-2 hover:bg-white hover:text-black transition-colors border-l border-[#EEEEEE]" title="باز کردن همه پروژه‌ها و زیرتسک‌ها">
                  باز کردن
                </button>
                <button onClick={handleCollapseAllTasks} className="px-3 py-2 hover:bg-white hover:text-black transition-colors" title="بستن تا لایه پروژه‌های مادر">
                  بستن
                </button>
              </div>
              <div className="flex bg-[#FAFAFA] border border-[#EEEEEE] rounded text-xs font-bold text-[#717171] overflow-hidden">
                <div className="px-2 py-2 border-l border-[#EEEEEE] bg-gray-50 flex items-center">دسته‌بندی‌ها</div>
                <button onClick={handleExpandAllCategories} className="px-3 py-2 hover:bg-white hover:text-black transition-colors border-l border-[#EEEEEE]" title="باز کردن همه دسته‌بندی‌ها">
                  باز کردن
                </button>
                <button onClick={handleCollapseAllCategories} className="px-3 py-2 hover:bg-white hover:text-black transition-colors" title="بستن همه دسته‌بندی‌ها">
                  بستن
                </button>
              </div>
            </div>"""

replace_ui = """            <div className="flex gap-1">
              <button onClick={handleExpandAll} className="p-2 border border-[#EEEEEE] rounded bg-[#FAFAFA] text-[#888] hover:text-black hover:bg-gray-100 transition-colors" title="باز کردن همه پروژه‌ها و زیرتسک‌ها">
                <ChevronsDown className="w-5 h-5" />
              </button>
              <button onClick={handleCollapseAll} className="p-2 border border-[#EEEEEE] rounded bg-[#FAFAFA] text-[#888] hover:text-black hover:bg-gray-100 transition-colors" title="بستن تا لایه پروژه‌های مادر">
                <ChevronsUp className="w-5 h-5" />
              </button>
            </div>"""

if target_ui in content:
    content = content.replace(target_ui, replace_ui)
else:
    print("Failed to find UI target")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
