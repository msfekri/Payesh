const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const oldBtns = `            <button
              onClick={() => setRoundTo15(!roundTo15)}
              className={cn("text-[9px] font-bold px-2 py-1 rounded transition-colors border", roundTo15 ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-[#AAA] border-[#EEE]")}
              title="گرد کردن به ۱۵ دقیقه"
            >
              ۱۵ دقیقه‌ای
            </button>`;

const newBtns = `            <button
              onClick={() => setRoundTo15(!roundTo15)}
              className={cn("text-[9px] font-bold px-2 py-1 rounded transition-colors border", roundTo15 ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-[#AAA] border-[#EEE]")}
              title="گرد کردن به ۱۵ دقیقه"
            >
              ۱۵ دقیقه‌ای
            </button>
            <button
              onClick={() => setIsEffectiveTimeMode(!isEffectiveTimeMode)}
              className={cn("text-[9px] font-bold px-2 py-1 rounded transition-colors border", isEffectiveTimeMode ? "bg-black text-white border-black" : "bg-white text-[#AAA] border-[#EEE]")}
              title={isEffectiveTimeMode ? "نمایش گزارش واقعی و بدون ضریب" : "محاسبه حرفه‌ای با ضریب (زمان مفید)"}
            >
              زمان مفید
            </button>`;

code = code.replace(oldBtns, newBtns);
fs.writeFileSync('src/pages/ReportsPage.tsx', code);
