import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """  const handleExpandAll = () => {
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

replace = """  const handleExpandAllTasks = () => {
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

content = content.replace(target, replace)

ui_target = """            <div className="flex gap-1">
              <button onClick={handleExpandAll} className="p-2 border border-[#EEEEEE] rounded bg-[#FAFAFA] text-[#888] hover:text-black hover:bg-gray-100 transition-colors" title="باز کردن همه پروژه‌ها و زیرتسک‌ها">
                <ChevronsDown className="w-5 h-5" />
              </button>
              <button onClick={handleCollapseAll} className="p-2 border border-[#EEEEEE] rounded bg-[#FAFAFA] text-[#888] hover:text-black hover:bg-gray-100 transition-colors" title="بستن تا لایه پروژه‌های مادر">
                <ChevronsUp className="w-5 h-5" />
              </button>
            </div>"""

ui_replace = """            <div className="flex gap-2 shrink-0">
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

content = content.replace(ui_target, ui_replace)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
