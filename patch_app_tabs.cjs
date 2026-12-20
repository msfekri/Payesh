const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf-8');

const mainRegex = /<main className="flex-1 w-full">[\s\S]*?<\/main>/;
const newMain = `<main className="flex-1 w-full">
        <div style={{ display: activeTab === 'planner' ? 'block' : 'none' }}>
          <PlannerPage />
        </div>
        <div style={{ display: activeTab === 'tasks' ? 'block' : 'none' }}>
          <TasksPage />
        </div>
        <div style={{ display: activeTab === 'reports' ? 'block' : 'none' }}>
          <ReportsPage />
        </div>
        <div style={{ display: activeTab === 'settings' ? 'block' : 'none' }}>
          <SettingsPage />
        </div>
      </main>`;
code = code.replace(mainRegex, newMain);

fs.writeFileSync('src/App.tsx', code);
