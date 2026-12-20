const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

// Add icons
code = code.replace("import { Plus, Trash2, ChevronDown, ChevronLeft, Pencil, Tag, Briefcase, User, BookOpen, Clock } from 'lucide-react';", 
"import { Plus, Trash2, ChevronDown, ChevronLeft, Pencil, Archive, ArchiveRestore, Filter } from 'lucide-react';");

code = code.replace("const [activeTab, setActiveTab] = useState<Tab>('tasks');", 
`const [activeTab, setActiveTab] = useState<Tab>('tasks');
  const [showFilters, setShowFilters] = useState(false);
  const [filterArchived, setFilterArchived] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
`);

code = code.replace("status: activeTab === 'routines' ? 'todo' : status,",
"status: activeTab === 'routines' ? 'todo' : status,\n      isArchived: editingTaskId ? (tasks.find(t => t.id === editingTaskId)?.isArchived || false) : false,");

const renderFuncStart = "const renderTaskNode = (task: Task, depth = 0, colorTheme?: any) => {";
const renderFuncNew = `const renderTaskNode = (task: Task, depth = 0, colorTheme?: any, forceShowExpanded = false): React.ReactNode => {
    // If filtering is active, we might force expand
    const children = tasks.filter(t => t.parentId === task.id);
    const isExpanded = forceShowExpanded || !!expandedNodes[task.id];`;

code = code.replace(renderFuncStart, renderFuncNew);
code = code.replace(
"const children = tasks.filter(t => t.parentId === task.id);",
"// replaced above"
);
code = code.replace(
"const isExpanded = !!expandedNodes[task.id];",
"// replaced above"
);

code = code.replace(
"{children.map(child => renderTaskNode(child, depth + 1, colorTheme))}",
"{children.map(child => renderTaskNode(child, depth + 1, colorTheme, forceShowExpanded))}"
);

code = code.replace(
`<Pencil className="w-4 h-4" />
              </button>
            </div>`,
`<Pencil className="w-4 h-4" />
              </button>
              <button 
                onClick={() => updateTask(task.id, { isArchived: !task.isArchived })}
                className="text-[#AAA] hover:text-amber-600 p-1.5 rounded hover:bg-amber-50 transition-colors"
                title={task.isArchived ? "بازگردانی از آرشیو" : "آرشیو کردن"}
              >
                {task.isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              </button>
            </div>`
);

code = code.replace(
`{!isFormOpen && (
            <button`,
`{!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn("w-8 h-8 rounded flex items-center justify-center transition-colors shadow-sm border", showFilters ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-white text-[#1A1A1A] border-[#EEEEEE] hover:bg-[#FAFAFA]")}
              title="فیلتر"
            >
              <Filter className="w-4 h-4" />
            </button>
          )}
          {!isFormOpen && (
            <button`
);

// We need to inject the filter UI
const filterUI = `
        {/* FILTER UI */}
        {showFilters && !isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="bg-[#FAFAFA] p-4 rounded border border-[#EEEEEE] shadow-sm mb-4 grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">وضعیت آرشیو</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterArchived ? 'archived' : 'active'} onChange={e => setFilterArchived(e.target.value === 'archived')}>
                <option value="active">فعال</option>
                <option value="archived">آرشیوی</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">دسته‌بندی</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
                <option value="all">همه</option>
                <option value="null">بدون دسته</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">اولویت</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
                <option value="all">همه</option>
                {Object.entries(priorityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
        )}
`;

code = code.replace(
"{/* CATEGORY FORM */}",
filterUI + "\n        {/* CATEGORY FORM */}"
);


fs.writeFileSync('src/pages/TasksPage.tsx', code);
