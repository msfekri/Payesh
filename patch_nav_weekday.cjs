const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const target = `<span className="text-[11px] font-bold text-[#1A1A1A]">
                {reportMode === 'daily' 
                  ? (selectedDate === todayStr ? 'امروز (' + formatJalaali(selectedDate) + ')' : formatJalaali(selectedDate)) 
                  : (selectedDate === todayStr ? 'این هفته' : 'هفته انتخابی')} 
              </span>
              {reportMode === 'weekly' && (`;

const newBlock = `<span className="text-[11px] font-bold text-[#1A1A1A]">
                {reportMode === 'daily' 
                  ? (selectedDate === todayStr ? 'امروز (' + formatJalaali(selectedDate) + ')' : formatJalaali(selectedDate)) 
                  : (selectedDate === todayStr ? 'این هفته' : 'هفته انتخابی')} 
              </span>
              {reportMode === 'daily' && (
                <span className="text-[9px] text-[#717171] opacity-80">
                  {new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', weekday: 'long' }).format(new Date(selectedDate + 'T12:00:00'))}
                </span>
              )}
              {reportMode === 'weekly' && (`;

const idx = code.indexOf(target);
if (idx !== -1) {
  code = code.substring(0, idx) + newBlock + code.substring(idx + target.length);
  fs.writeFileSync('src/pages/ReportsPage.tsx', code);
  console.log('Success');
} else {
  console.log('Not found');
}
