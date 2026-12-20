const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const filterUI = `            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">اولویت</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
                <option value="all">همه</option>
                {Object.entries(priorityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>`;

const newFilterUI = `            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">اولویت</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
                <option value="all">همه</option>
                {Object.entries(priorityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">جنس تسک</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterEffort} onChange={e => setFilterEffort(e.target.value)}>
                <option value="all">همه</option>
                <option value="none">-</option>
                <option value="focused">متمرکز</option>
                <option value="light">سبک</option>
                <option value="short">کوتاه</option>
              </select>
            </div>
          </div>
          
          <div className="bg-[#FAFAFA] p-4 rounded border border-[#EEEEEE] shadow-sm mb-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">از تاریخ (YYYY-MM-DD)</label>
              <input type="text" className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" placeholder="2024-03-01" value={filterDateRange.from} onChange={e => setFilterDateRange(prev => ({...prev, from: e.target.value}))} />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">تا تاریخ (YYYY-MM-DD)</label>
              <input type="text" className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" placeholder="2024-03-30" value={filterDateRange.to} onChange={e => setFilterDateRange(prev => ({...prev, to: e.target.value}))} />
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={filterHardDeadlineOnly} onChange={e => setFilterHardDeadlineOnly(e.target.checked)} className="rounded" />
                <span className="text-xs font-bold text-[#1A1A1A]">فقط ددلاین‌های قطعی قرمز شوند</span>
              </label>
            </div>`;

code = code.replace(filterUI, newFilterUI);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
