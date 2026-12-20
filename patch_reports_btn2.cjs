const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const oldBtn = `<button
              onClick={() => setIsEffectiveTimeMode(!isEffectiveTimeMode)}
              className={cn("text-[9px] font-bold px-2 py-1 rounded transition-colors border flex items-center gap-1", isEffectiveTimeMode ? "bg-black text-white border-black" : "bg-white text-[#AAA] border-[#EEE] hover:bg-[#F5F5F5]")}
            >
              زمان مفید
            </button>`;
            
const newBtn = `<button
              onClick={() => setIsEffectiveTimeMode(!isEffectiveTimeMode)}
              className={cn("text-[9px] font-bold px-2 py-1 rounded transition-colors border flex items-center gap-1", isEffectiveTimeMode ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-[#AAA] border-[#EEE] hover:bg-[#F5F5F5]")}
              title={isEffectiveTimeMode ? "نمایش گزارش استاندارد و بدون ضریب" : "فعال‌سازی مدل زمان مفید (محاسبه ضریب حرفه‌ای)"}
            >
              زمان مفید (حرفه‌ای)
            </button>`;

code = code.replace(oldBtn, newBtn);
fs.writeFileSync('src/pages/ReportsPage.tsx', code);
