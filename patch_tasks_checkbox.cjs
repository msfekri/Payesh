const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const oldCheck = `<label className="flex items-center gap-2 text-sm text-[#1A1A1A] cursor-pointer">
                <input type="checkbox" checked={isDetailed} onChange={e => setIsDetailed(e.target.checked)} className="accent-black" />
                تسک خرد (جزئی) است
              </label>`;

const newCheck = `<label className="flex items-center gap-2 text-sm text-[#1A1A1A] cursor-pointer">
                <input type="checkbox" checked={isDetailed} onChange={e => setIsDetailed(e.target.checked)} className="accent-black" />
                تسک خرد (جزئی) است
              </label>
              <label className="flex items-center gap-2 text-sm text-[#1A1A1A] cursor-pointer">
                <input type="checkbox" checked={isSideTask} onChange={e => setIsSideTask(e.target.checked)} className="accent-black" />
                کار کناره (مشمول ضریب)
              </label>`;

code = code.replace(oldCheck, newCheck);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
