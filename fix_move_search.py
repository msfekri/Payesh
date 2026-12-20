import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

pattern = re.compile(r'const MoveTaskModal = .*?return \(\s*<div.*?</div>\s*</div>\s*</div>\s*\);\s*\};?', re.DOTALL)

replace = """const MoveTaskModal = ({ taskId, onClose }: { taskId: string, onClose: () => void }) => {
  const { tasks, categories, updateTask } = useAppStore();
  const [search, setSearch] = useState('');
  
  const taskToMove = tasks.find(t => t.id === taskId);
  if (!taskToMove) return null;

  // We must prevent selecting the task itself or any of its descendants
  const getDescendants = (id: string, visited = new Set<string>()): Set<string> => {
    if (visited.has(id)) return visited;
    visited.add(id);
    tasks.filter(t => t.parentId === id).forEach(child => getDescendants(child.id, visited));
    return visited;
  };
  const invalidIds = getDescendants(taskId);

  const filteredCategories = categories.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
  const filteredTasks = tasks.filter(t => !invalidIds.has(t.id) && t.isRoutine === taskToMove.isRoutine && t.title.toLowerCase().includes(search.toLowerCase()));

  const renderTreeTask = (t: Task, depth = 0) => {
    if (invalidIds.has(t.id)) return null;
    if (t.isRoutine !== taskToMove.isRoutine) return null;

    const children = tasks.filter(child => child.parentId === t.id && !invalidIds.has(child.id));
    return (
      <div key={t.id} className="w-full">
         <button onClick={() => {
           updateTask(taskId, { parentId: t.id, categoryId: t.categoryId });
           onClose();
         }} className="w-full text-right p-2 hover:bg-black/5 rounded text-sm text-[#1A1A1A] transition-colors truncate"
         style={{ paddingRight: `${depth * 16 + 8}px` }}>
            <span className="opacity-50 ml-1">↳</span> {t.title}
         </button>
         {children.length > 0 && (
           <div className="flex flex-col mr-2 border-r border-[#EEEEEE]">
             {children.map(c => renderTreeTask(c, depth + 1))}
           </div>
         )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[300] flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 max-h-[80vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">انتقال: {taskToMove.title}</h2>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="relative mb-4 shrink-0">
          <Search className="w-4 h-4 absolute right-3 top-3 text-[#AAA]" />
          <input 
            type="text" 
            placeholder="جستجو در دسته‌بندی‌ها و تسک‌ها..." 
            className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded py-2.5 pr-9 pl-4 outline-none focus:border-black focus:ring-1 focus:ring-black text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="overflow-y-auto flex-1 -mx-2 px-2 space-y-2">
          {search.trim() !== '' ? (
            <>
              {filteredCategories.length === 0 && filteredTasks.length === 0 ? (
                <p className="text-center text-[#AAA] py-10 text-xs uppercase tracking-widest border border-dashed border-[#CCC] rounded m-2">نتیجه‌ای یافت نشد</p>
              ) : (
                <div className="space-y-2 pb-2">
                  {filteredCategories.length > 0 && (
                    <div className="mb-4">
                      <h3 className="text-xs font-bold text-[#888] mb-2 px-2">دسته‌بندی‌ها</h3>
                      {filteredCategories.map(cat => (
                        <button key={cat.id} onClick={() => {
                          updateTask(taskId, { parentId: null, categoryId: cat.id });
                          onClose();
                        }} className="w-full text-right font-bold text-sm text-[#1A1A1A] flex items-center gap-2 p-3 hover:bg-[#FAFAFA] border border-[#EEEEEE] transition-colors rounded mb-1">
                          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                          {cat.name}
                        </button>
                      ))}
                    </div>
                  )}
                  {filteredTasks.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-[#888] mb-2 px-2">تسک‌ها (به عنوان تسک مادر)</h3>
                      {filteredTasks.map(t => {
                        const cat = categories.find(c => c.id === t.categoryId);
                        return (
                          <button key={t.id} onClick={() => {
                            updateTask(taskId, { parentId: t.id, categoryId: t.categoryId });
                            onClose();
                          }} className="w-full text-right p-3 hover:bg-[#FAFAFA] border border-[#EEEEEE] rounded text-sm text-[#1A1A1A] transition-colors flex flex-col gap-1 mb-1">
                            <div className="font-bold">{t.title}</div>
                            {cat && <div className="text-[10px] text-[#888] flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} /> {cat.name}</div>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Uncategorized Root */}
              <div className="border border-[#EEEEEE] rounded p-2">
                <button onClick={() => {
                  updateTask(taskId, { parentId: null, categoryId: null });
                  onClose();
                }} className="w-full text-right font-bold text-sm text-[#888] p-2 hover:bg-[#FAFAFA] transition-colors rounded">
                  بدون دسته‌بندی (پروژه اصلی)
                </button>
                <div className="mt-1">
                  {tasks.filter(t => !t.parentId && !t.categoryId && !invalidIds.has(t.id) && t.isRoutine === taskToMove.isRoutine).map(t => renderTreeTask(t, 0))}
                </div>
              </div>

              {categories.map(cat => (
                 <div key={cat.id} className="border border-[#EEEEEE] rounded p-2">
                   <button onClick={() => {
                     updateTask(taskId, { parentId: null, categoryId: cat.id });
                     onClose();
                   }} className="w-full text-right font-bold text-sm text-[#1A1A1A] flex items-center gap-2 p-2 hover:bg-[#FAFAFA] transition-colors rounded">
                     <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                     {cat.name}
                   </button>
                   <div className="mt-1">
                     {tasks.filter(t => !t.parentId && t.categoryId === cat.id && !invalidIds.has(t.id) && t.isRoutine === taskToMove.isRoutine).map(t => renderTreeTask(t, 0))}
                   </div>
                 </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};"""

if pattern.search(content):
    content = pattern.sub(replace, content)
    print("Regex replaced successfully")
else:
    print("Regex failed")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
