const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const oldTabs = `          <button 
            className={cn("flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'tasks' ? "border-b-2 border-black text-black" : "text-[#888] hover:bg-[#FAFAFA]")}
            onClick={() => { setActiveTab('tasks'); setIsFormOpen(false); }}
          >
            پروژه‌ها
          </button>
          <button 
            className={cn("flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'routines' ? "border-b-2 border-black text-black" : "text-[#888] hover:bg-[#FAFAFA]")}
            onClick={() => { setActiveTab('routines'); setIsFormOpen(false); }}
          >
            روتین‌ها
          </button>`;

const newTabs = `          <button 
            className={cn("flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'tasks' ? "border-b-2 border-black text-black" : "text-[#888] hover:bg-[#FAFAFA]")}
            onClick={() => { setActiveTab('tasks'); setIsFormOpen(false); }}
          >
            پروژه‌ها
          </button>
          <button 
            className={cn("flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'annual' ? "border-b-2 border-black text-black" : "text-[#888] hover:bg-[#FAFAFA]")}
            onClick={() => { setActiveTab('annual'); setIsFormOpen(false); }}
          >
            سالانه
          </button>
          <button 
            className={cn("flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'routines' ? "border-b-2 border-black text-black" : "text-[#888] hover:bg-[#FAFAFA]")}
            onClick={() => { setActiveTab('routines'); setIsFormOpen(false); }}
          >
            روتین‌ها
          </button>`;

code = code.replace(oldTabs, newTabs);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
