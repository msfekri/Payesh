const fs = require('fs');
let code = fs.readFileSync('src/components/Modals.tsx', 'utf-8');

const importTarget = "import { X, Search, ChevronDown, Check } from 'lucide-react';";
const importNew = "import { X, Search, ChevronDown, Check, Plus, Pencil } from 'lucide-react';";
code = code.replace(importTarget, importNew);

const modalBodyTarget = `export function TaskSelectModal({ isOpen, onClose, onSelect, title = "انتخاب تسک" }: TaskSelectModalProps) {
  const { tasks } = useAppStore();
  const [search, setSearch] = useState('');`;

const modalBodyNew = `export function TaskSelectModal({ isOpen, onClose, onSelect, title = "انتخاب تسک" }: TaskSelectModalProps) {
  const { tasks, setGlobalNavToTasks } = useAppStore();
  const [search, setSearch] = useState('');
  const [showAddOptions, setShowAddOptions] = useState(false);`;

code = code.replace(modalBodyTarget, modalBodyNew);

// Add the "Add Task" buttons after the search input
const searchContainerTarget = `        <div className="relative mb-6">
          <Search className="w-4 h-4 absolute right-3 top-3 text-[#AAA]" />
          <input 
            type="text" 
            placeholder="جستجو..." 
            className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded py-2.5 pr-9 pl-4 outline-none focus:border-black focus:ring-1 focus:ring-black text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>`;

const searchContainerNew = `        <div className="relative mb-4">
          <Search className="w-4 h-4 absolute right-3 top-3 text-[#AAA]" />
          <input 
            type="text" 
            placeholder="جستجو..." 
            className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded py-2.5 pr-9 pl-4 outline-none focus:border-black focus:ring-1 focus:ring-black text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <div className="mb-4">
          {!showAddOptions ? (
            <button 
              onClick={() => setShowAddOptions(true)}
              className="w-full flex items-center justify-center gap-2 py-2 text-xs font-bold uppercase tracking-widest border border-dashed border-[#CCC] rounded text-[#717171] hover:text-black hover:border-black transition-colors"
            >
              <Plus className="w-4 h-4" /> تعریف تسک جدید
            </button>
          ) : (
            <div className="flex gap-2">
              <button 
                onClick={() => { setGlobalNavToTasks({ isRoutine: false }); onClose(); setShowAddOptions(false); }}
                className="flex-1 py-2 text-xs font-bold uppercase tracking-widest bg-black text-white rounded hover:bg-gray-800 transition-colors"
              >
                پروژه
              </button>
              <button 
                onClick={() => { setGlobalNavToTasks({ isRoutine: true }); onClose(); setShowAddOptions(false); }}
                className="flex-1 py-2 text-xs font-bold uppercase tracking-widest bg-white text-black border border-black rounded hover:bg-gray-50 transition-colors"
              >
                روتین
              </button>
            </div>
          )}
        </div>`;
code = code.replace(searchContainerTarget, searchContainerNew);


// Add the "Edit" button to each task
const mapTarget = `              {filteredTasks.map(task => (
                <button
                  key={task.id}
                  onClick={() => {
                    onSelect(task.id);
                    onClose();
                  }}
                  className="w-full text-right p-3 rounded border border-[#E5E5E5] hover:border-black hover:bg-[#FAFAFA] transition-colors"
                >
                  <p className="font-medium text-sm text-[#1A1A1A]">{task.title}</p>
                  <p className="text-[9px] text-[#717171] mt-1.5 uppercase tracking-widest font-bold">
                    {task.isDetailed ? 'تسک خرد' : 'پروژه'} 
                    {task.effortType !== 'none' && \` - \${
                      task.effortType === 'focused' ? 'متمرکز' :
                      task.effortType === 'light' ? 'سبک' :
                      task.effortType === 'short' ? 'کوتاه' : ''
                    }\`}
                  </p>
                </button>
              ))}`;

const mapNew = `              {filteredTasks.map(task => (
                <div key={task.id} className="w-full flex border border-[#E5E5E5] rounded overflow-hidden hover:border-black hover:bg-[#FAFAFA] transition-colors group">
                  <button
                    onClick={() => {
                      onSelect(task.id);
                      onClose();
                    }}
                    className="flex-1 text-right p-3"
                  >
                    <p className="font-medium text-sm text-[#1A1A1A]">{task.title}</p>
                    <p className="text-[9px] text-[#717171] mt-1.5 uppercase tracking-widest font-bold">
                      {task.isDetailed ? 'تسک خرد' : 'پروژه'} 
                      {task.effortType !== 'none' && \` - \${
                        task.effortType === 'focused' ? 'متمرکز' :
                        task.effortType === 'light' ? 'سبک' :
                        task.effortType === 'short' ? 'کوتاه' : ''
                      }\`}
                    </p>
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setGlobalNavToTasks({ editTaskId: task.id });
                      onClose();
                    }}
                    className="px-3 border-r border-[#E5E5E5] flex items-center justify-center text-[#AAA] hover:text-black hover:bg-[#F0F0F0] transition-colors group-hover:border-black"
                    title="ویرایش تسک"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              ))}`;

code = code.replace(mapTarget, mapNew);

fs.writeFileSync('src/components/Modals.tsx', code);
console.log('Success');
