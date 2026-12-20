const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

code = code.replace(
  "type Tab = 'categories' | 'routines' | 'tasks';",
  "type Tab = 'categories' | 'routines' | 'tasks' | 'annual';"
);

// Add Import
code = code.replace(
  "import { DatePickerModal, CategorySelectModal, ParentTaskSelectModal } from '../components/Modals';",
  "import { DatePickerModal, CategorySelectModal, ParentTaskSelectModal } from '../components/Modals';\nimport { AnnualProjectsTab } from '../components/AnnualProjectsTab';"
);

// Add 'annual' tab button
const oldTabs = `          <button 
            onClick={() => { setActiveTab('tasks'); resetTaskForm(); }}
            className={cn("text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded transition-colors", activeTab === 'tasks' ? "bg-black text-white" : "text-[#717171] hover:bg-[#F0F0F0]")}
          >
            پروژه‌ها و تسک‌ها
          </button>
          <button 
            onClick={() => { setActiveTab('routines'); resetTaskForm(); }}
            className={cn("text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded transition-colors", activeTab === 'routines' ? "bg-black text-white" : "text-[#717171] hover:bg-[#F0F0F0]")}
          >
            روتین‌ها
          </button>`;

const newTabs = `          <button 
            onClick={() => { setActiveTab('tasks'); resetTaskForm(); }}
            className={cn("text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded transition-colors", activeTab === 'tasks' ? "bg-black text-white" : "text-[#717171] hover:bg-[#F0F0F0]")}
          >
            پروژه‌ها و تسک‌ها
          </button>
          <button 
            onClick={() => { setActiveTab('annual'); resetTaskForm(); }}
            className={cn("text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded transition-colors", activeTab === 'annual' ? "bg-black text-white" : "text-[#717171] hover:bg-[#F0F0F0]")}
          >
            پروژه‌های سالانه
          </button>
          <button 
            onClick={() => { setActiveTab('routines'); resetTaskForm(); }}
            className={cn("text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded transition-colors", activeTab === 'routines' ? "bg-black text-white" : "text-[#717171] hover:bg-[#F0F0F0]")}
          >
            روتین‌ها
          </button>`;

code = code.replace(oldTabs, newTabs);

// Render AnnualProjectsTab component
const oldRender = `        {/* TASK / ROUTINE LIST */}
        {!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="space-y-6">`;

const newRender = `        {activeTab === 'annual' && <AnnualProjectsTab />}

        {/* TASK / ROUTINE LIST */}
        {!isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="space-y-6">`;

code = code.replace(oldRender, newRender);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
