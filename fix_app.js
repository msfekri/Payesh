const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf-8');

code = code.replace("import { Calendar, CheckSquare, BarChart2 } from 'lucide-react';", 
"import { Calendar, CheckSquare, BarChart2, Settings } from 'lucide-react';");

code = code.replace("import { ReportsPage } from './pages/ReportsPage';", 
"import { ReportsPage } from './pages/ReportsPage';\nimport { SettingsPage } from './pages/SettingsPage';");

code = code.replace("type Tab = 'planner' | 'tasks' | 'reports';", 
"type Tab = 'planner' | 'tasks' | 'reports' | 'settings';");

code = code.replace("{activeTab === 'reports' && <ReportsPage />}", 
"{activeTab === 'reports' && <ReportsPage />}\n        {activeTab === 'settings' && <SettingsPage />}");

const navSettings = `        <button 
          onClick={() => setActiveTab('settings')}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 transition-colors p-3 rounded-2xl min-w-[72px]",
            activeTab === 'settings' ? "text-black bg-[#FAFAFA]" : "text-[#AAA] hover:text-[#717171] hover:bg-[#FCFCFC]"
          )}
        >
          <Settings className={cn("w-5 h-5", activeTab === 'settings' && "text-black")} strokeWidth={activeTab === 'settings' ? 2.5 : 2} />
          <span className="text-[10px] uppercase tracking-widest font-bold">تنظیمات</span>
        </button>`;

code = code.replace("</nav>", navSettings + "\n      </nav>");

// Change min-w-[72px] to min-w-[64px] because we now have 4 buttons
code = code.replaceAll("min-w-[72px]", "min-w-[64px]");

fs.writeFileSync('src/App.tsx', code);
