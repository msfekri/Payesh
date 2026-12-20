const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

code = code.replace(
  "{showFilters && !isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (",
  "{showFilters && !isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (<>"
);

code = code.replace(
  "                <span className=\"text-xs font-bold text-[#1A1A1A]\">فقط ددلاین‌های قطعی قرمز شوند</span>\n              </label>\n            </div>\n          </div>\n        )}",
  "                <span className=\"text-xs font-bold text-[#1A1A1A]\">فقط ددلاین‌های قطعی قرمز شوند</span>\n              </label>\n            </div>\n          </div>\n        </>)}"
);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
