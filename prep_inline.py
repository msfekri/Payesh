import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. Add states to TasksPage
states = """  const [inlineEditTaskId, setInlineEditTaskId] = useState<string | null>(null);
  const [inlineEditTitle, setInlineEditTitle] = useState('');
  const [inlineAddState, setInlineAddState] = useState<{ parentId: string | null, categoryId: string | null, type: 'task' | 'category' | 'global' } | null>(null);

  const handleInlineAdd = (titleStr: string, parentId: string | null, categoryId: string | null) => {
    if (!titleStr.trim()) return;
    let finalTitle = titleStr.trim();
    const exists = tasks.find(t => t.title === finalTitle && t.isRoutine === (activeTab === 'routines'));
    if (exists) {
      finalTitle = finalTitle + ' (1)';
    }
    addTask({
      title: finalTitle,
      categoryId: categoryId,
      parentId: parentId,
      isRoutine: activeTab === 'routines',
      isDetailed: false,
      isSideTask: false,
      effortType: 'none',
      priority: 'none',
      description: '',
      targetDate: null,
      isHardDeadline: false,
      estimatedMinutes: 0,
      status: 'todo',
      isArchived: false,
    });
    if (parentId) {
      setExpandedNodes(prev => ({ ...prev, [parentId]: true }));
    }
  };

  const InlineTaskInput = ({ onSubmit, onCancel, placeholder = "عنوان تسک جدید..." }: { onSubmit: (t: string) => void, onCancel: () => void, placeholder?: string }) => {
    const [val, setVal] = useState('');
    return (
      <div className="bg-white p-2 rounded shadow-sm border border-blue-300 flex flex-col gap-1.5 mb-2 relative z-50">
        <input 
          autoFocus
          className="w-full font-bold text-xs bg-transparent border-none outline-none focus:ring-0"
          placeholder={placeholder}
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              onSubmit(val);
              setVal('');
            } else if (e.key === 'Escape') {
              onCancel();
            }
          }}
          onBlur={() => {
             if (val.trim()) onSubmit(val);
             onCancel();
          }}
        />
      </div>
    );
  };
"""
content = content.replace("  const [infoTaskId, setInfoTaskId] = useState<string | null>(null);", states + "\n  const [infoTaskId, setInfoTaskId] = useState<string | null>(null);")

# 2. Add global inline add triggering
# In the plus button:
target_global_plus = """              <button 
                onClick={() => {
                  if (activeTab === 'categories') resetCategoryForm();
                  else resetTaskForm();
                  setIsFormOpen(true);
                }}
                className="bg-black text-white w-8 h-8 rounded flex items-center justify-center hover:bg-[#1A1A1A] shadow-sm"
              >
                <Plus className="w-4 h-4" />
              </button>"""
replace_global_plus = """              <button 
                onClick={() => {
                  if (activeTab === 'categories') resetCategoryForm();
                  else setInlineAddState({ parentId: null, categoryId: null, type: 'global' });
                }}
                className="bg-black text-white w-8 h-8 rounded flex items-center justify-center hover:bg-[#1A1A1A] shadow-sm"
              >
                <Plus className="w-4 h-4" />
              </button>"""
content = content.replace(target_global_plus, replace_global_plus)

# Add inlineAdd rendering to top of task list
target_filtered = """          {showFilters && (
            <div className="bg-blue-50 text-blue-800 p-3 rounded border border-blue-100 text-xs font-bold mb-4 flex justify-between items-center">
              <span>تعداد تسک‌های فیلتر شده: {filteredTasks.length}</span>
              <span>مجموع تخمین: {formatEstTime(totalFilteredEstimatedMins)}</span>
            </div>
          )}"""
replace_filtered = target_filtered + """
          
          {inlineAddState?.type === 'global' && activeTab !== 'categories' && (
            <InlineTaskInput onSubmit={(t) => { handleInlineAdd(t, null, null); setInlineAddState(null); }} onCancel={() => setInlineAddState(null)} />
          )}"""
content = content.replace(target_filtered, replace_filtered)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

