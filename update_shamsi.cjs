const fs = require('fs');

// 1. Update utils.ts
let utils = fs.readFileSync('src/lib/utils.ts', 'utf-8');
if (!utils.includes('formatJalaali')) {
  utils = `import * as jalaali from 'jalaali-js';\n` + utils + `\nexport function formatJalaali(dateStr: string | null | undefined): string {\n  if (!dateStr) return '';\n  const [y, m, d] = dateStr.split('-').map(Number);\n  if (!y || !m || !d) return dateStr;\n  const j = jalaali.toJalaali(y, m, d);\n  return \`\${j.jy}/\${j.jm.toString().padStart(2, '0')}/\${j.jd.toString().padStart(2, '0')}\`;\n}\n`;
  fs.writeFileSync('src/lib/utils.ts', utils);
}

// 2. Update TasksPage.tsx
let tasks = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');
tasks = tasks.replace("import { cn } from '../lib/utils';", "import { cn, formatJalaali } from '../lib/utils';");

// Replace filterDateRange inputs
const filterOldFrom = `<input type="text" className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" placeholder="2024-03-01" value={filterDateRange.from} onChange={e => setFilterDateRange(prev => ({...prev, from: e.target.value}))} />`;
const filterNewFrom = `<input type="text" readOnly className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none cursor-pointer" placeholder="انتخاب تاریخ" value={formatJalaali(filterDateRange.from)} onClick={() => setIsFilterFromDatePickerOpen(true)} />\n              {filterDateRange.from && <button type="button" onClick={() => setFilterDateRange(prev => ({...prev, from: ''}))} className="text-red-500 text-[10px] mt-1">حذف فیلتر</button>}`;
tasks = tasks.replace(filterOldFrom, filterNewFrom);

const filterOldTo = `<input type="text" className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" placeholder="2024-03-30" value={filterDateRange.to} onChange={e => setFilterDateRange(prev => ({...prev, to: e.target.value}))} />`;
const filterNewTo = `<input type="text" readOnly className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none cursor-pointer" placeholder="انتخاب تاریخ" value={formatJalaali(filterDateRange.to)} onClick={() => setIsFilterToDatePickerOpen(true)} />\n              {filterDateRange.to && <button type="button" onClick={() => setFilterDateRange(prev => ({...prev, to: ''}))} className="text-red-500 text-[10px] mt-1">حذف فیلتر</button>}`;
tasks = tasks.replace(filterOldTo, filterNewTo);

// Fix Labels
tasks = tasks.replace("از تاریخ (YYYY-MM-DD)", "از تاریخ");
tasks = tasks.replace("تا تاریخ (YYYY-MM-DD)", "تا تاریخ");

// Replace targetDate display
tasks = tasks.replace("هدف: {task.targetDate}", "هدف: {formatJalaali(task.targetDate)}");

// Replace targetDate form input
tasks = tasks.replace("value={targetDate || ''}", "value={formatJalaali(targetDate)}");

// Add state variables for the new date pickers
tasks = tasks.replace(
  "const [filterDateRange, setFilterDateRange] = useState({ from: '', to: '' });",
  "const [filterDateRange, setFilterDateRange] = useState({ from: '', to: '' });\n  const [isFilterFromDatePickerOpen, setIsFilterFromDatePickerOpen] = useState(false);\n  const [isFilterToDatePickerOpen, setIsFilterToDatePickerOpen] = useState(false);"
);

// Add the DatePickerModal elements at the end
const datePickers = `
      <DatePickerModal
        isOpen={isFilterFromDatePickerOpen}
        onClose={() => setIsFilterFromDatePickerOpen(false)}
        currentGy={new Date(filterDateRange.from || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' })).getFullYear()}
        currentGm={new Date(filterDateRange.from || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' })).getMonth() + 1}
        currentGd={new Date(filterDateRange.from || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' })).getDate()}
        onSelect={(y, m, d) => {
          setFilterDateRange(prev => ({...prev, from: \`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`}));
        }}
      />
      <DatePickerModal
        isOpen={isFilterToDatePickerOpen}
        onClose={() => setIsFilterToDatePickerOpen(false)}
        currentGy={new Date(filterDateRange.to || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' })).getFullYear()}
        currentGm={new Date(filterDateRange.to || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' })).getMonth() + 1}
        currentGd={new Date(filterDateRange.to || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' })).getDate()}
        onSelect={(y, m, d) => {
          setFilterDateRange(prev => ({...prev, to: \`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`}));
        }}
      />
    </div>
  );
}`;

tasks = tasks.replace(/    <\/div>\n  \);\n}$/, datePickers);
fs.writeFileSync('src/pages/TasksPage.tsx', tasks);

// 3. Update ReportsPage.tsx
let reports = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');
reports = reports.replace("import { cn } from '../lib/utils';", "import { cn, formatJalaali } from '../lib/utils';");

reports = reports.replace(
  "{reportMode === 'daily' ? (selectedDate === todayStr ? 'امروز' : selectedDate) : 'هفته انتخابی'}",
  "{reportMode === 'daily' ? (selectedDate === todayStr ? 'امروز (' + formatJalaali(selectedDate) + ')' : formatJalaali(selectedDate)) : 'هفته انتخابی'}"
);
reports = reports.replace(
  "{targetDates[0]} الی {targetDates[6]}",
  "{formatJalaali(targetDates[0])} الی {formatJalaali(targetDates[6])}"
);

fs.writeFileSync('src/pages/ReportsPage.tsx', reports);
