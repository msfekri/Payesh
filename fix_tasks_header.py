import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. Import MindMap and state
if "import { TasksMindMap } from '../components/TasksMindMap';" not in content:
    content = content.replace(
        "import { cn } from '../lib/utils';",
        "import { cn } from '../lib/utils';\nimport { TasksMindMap } from '../components/TasksMindMap';\nimport { Network } from 'lucide-react';"
    )

if "const [showMindMap, setShowMindMap] = useState(false);" not in content:
    content = content.replace(
        "const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);",
        "const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);\n  const [showMindMap, setShowMindMap] = useState(false);"
    )

# 2. Fix the header
header_old = """        <div className="px-6 pt-6 pb-4 flex items-center justify-between">
          <h1 className="text-2xl font-serif italic font-light text-[#1A1A1A]">تسک‌ها</h1>
          {!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn("w-8 h-8 rounded flex items-center justify-center transition-colors shadow-sm border", showFilters ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-white text-[#1A1A1A] border-[#EEEEEE] hover:bg-[#FAFAFA]")}
              title="فیلتر"
            >
              <Filter className="w-4 h-4" />
            </button>
          )}
          {!isFormOpen && (
            <button 
              onClick={() => {
                if (activeTab === 'categories') resetCategoryForm();
                else resetTaskForm();
                setIsFormOpen(true);
              }}
              className="bg-black text-white w-8 h-8 rounded flex items-center justify-center hover:bg-[#1A1A1A] shadow-sm"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>"""

header_new = """        <div className="px-6 pt-6 pb-4 flex items-center justify-between">
          <h1 className="text-2xl font-serif italic font-light text-[#1A1A1A]">تسک‌ها</h1>
          {!isFormOpen && (
            <div className="flex items-center gap-2">
              {(activeTab === 'tasks' || activeTab === 'routines') && (
                <>
                  <button
                    onClick={() => setShowMindMap(true)}
                    className="w-8 h-8 rounded flex items-center justify-center transition-colors shadow-sm border bg-white text-[#1A1A1A] border-[#EEEEEE] hover:bg-[#FAFAFA]"
                    title="نقشه ذهنی"
                  >
                    <Network className="w-4 h-4 text-blue-600" />
                  </button>
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={cn("w-8 h-8 rounded flex items-center justify-center transition-colors shadow-sm border", showFilters ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-white text-[#1A1A1A] border-[#EEEEEE] hover:bg-[#FAFAFA]")}
                    title="فیلتر"
                  >
                    <Filter className="w-4 h-4" />
                  </button>
                </>
              )}
              <button 
                onClick={() => {
                  if (activeTab === 'categories') resetCategoryForm();
                  else resetTaskForm();
                  setIsFormOpen(true);
                }}
                className="bg-black text-white w-8 h-8 rounded flex items-center justify-center hover:bg-[#1A1A1A] shadow-sm"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>"""

if header_old in content:
    content = content.replace(header_old, header_new)
else:
    print("Header not found")

# 3. Insert component
mindmap_comp = """      {(() => {
        const dt = new Date(targetDate || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));"""

mindmap_new = """      <TasksMindMap 
        isOpen={showMindMap}
        onClose={() => setShowMindMap(false)}
        tasks={tasks}
        categories={categories}
        activeTab={activeTab === 'routines' ? 'routines' : 'tasks'}
        matchedTaskIds={matchedTaskIds}
        ancestorTaskIds={ancestorTaskIds}
        onEditTask={(task) => {
            setShowMindMap(false);
            editTask(task);
        }}
      />
      {(() => {
        const dt = new Date(targetDate || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));"""

if mindmap_comp in content:
    content = content.replace(mindmap_comp, mindmap_new)
else:
    print("Component placeholder not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
