import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """                      <div className="flex items-center gap-1">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setInlineAddState({ parentId: null, categoryId: cat.id, type: 'category' });
                          }}
                          className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                          title="افزودن تسک در این دسته"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>"""

replace = """                      <div className="flex items-center gap-1">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCategoryExpandTasks(cat.id);
                          }}
                          className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                          title="باز کردن پروژه‌های این دسته"
                        >
                          <ChevronsDown className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCategoryCollapseTasks(cat.id);
                          }}
                          className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                          title="بستن پروژه‌های این دسته"
                        >
                          <ChevronsUp className="w-3.5 h-3.5" />
                        </button>
                        <div className="w-px h-3 bg-gray-200 mx-1"></div>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setInlineAddState({ parentId: null, categoryId: cat.id, type: 'category' });
                          }}
                          className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                          title="افزودن تسک در این دسته"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>"""

if target in content:
    content = content.replace(target, replace)
    print("Replaced successfully")
else:
    print("Target not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
