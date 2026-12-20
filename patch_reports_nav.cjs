const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// Add handlePrev and handleNext functions
const handleFuncs = `  const handleDateSelect = (d: string) => {
    setSelectedDate(d);
    setReportsDate(d);
  };

  const handlePrev = () => {
    const amount = reportMode === 'daily' ? 1 : 7;
    const newDate = subDays(new Date(selectedDate), amount);
    handleDateSelect(format(newDate, 'yyyy-MM-dd'));
  };

  const handleNext = () => {
    const amount = reportMode === 'daily' ? 1 : 7;
    const newDate = addDays(new Date(selectedDate), amount);
    handleDateSelect(format(newDate, 'yyyy-MM-dd'));
  };

  const handleToday = () => {
    handleDateSelect(todayStr);
  };`;

code = code.replace(/  const handleDateSelect = \(d: string\) => \{\n    setSelectedDate\(d\);\n    setReportsDate\(d\);\n  \};/, handleFuncs);

// Replace nav UI
const oldNavRegex = /          <div className="flex items-center gap-2">\n            <div className="text-left flex flex-col items-end">\n              <span className="text-xs font-bold text-\[#1A1A1A\]">\n                \{reportMode === 'daily' \? \(selectedDate === todayStr \? 'امروز \(' \+ formatJalaali\(selectedDate\) \+ '\)' : formatJalaali\(selectedDate\)\) : 'هفته انتخابی'\}\n              <\/span>\n              \{reportMode === 'weekly' && \(\n                <span className="text-\[9px\] text-\[#717171\]">\{formatJalaali\(targetDates\[0\]\)\} الی \{formatJalaali\(targetDates\[6\]\)\}<\/span>\n              \)\}\n            <\/div>\n            <button \n              onClick=\{\(\) => setIsDatePickerOpen\(true\)\}\n              className="w-10 h-10 flex shrink-0 items-center justify-center bg-\[#FAFAFA\] border border-\[#EEEEEE\] rounded-full hover:border-\[#CCC\] transition-colors"\n            >\n              <CalIcon className="w-4 h-4 text-\[#1A1A1A\]" \/>\n            <\/button>\n          <\/div>/;

const newNav = `          <div className="flex items-center gap-1 bg-white border border-[#E5E5E5] rounded shadow-sm px-1 py-1">
            <button onClick={handlePrev} className="p-1.5 text-black hover:bg-black/5 rounded">
              <ChevronRight className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setIsDatePickerOpen(true)}
              className="flex flex-col items-center justify-center px-2 min-w-[80px] hover:opacity-70 transition-opacity"
            >
              <span className="text-[11px] font-bold text-[#1A1A1A]">
                {reportMode === 'daily' 
                  ? (selectedDate === todayStr ? 'امروز (' + formatJalaali(selectedDate) + ')' : formatJalaali(selectedDate)) 
                  : (selectedDate === todayStr ? 'این هفته' : 'هفته انتخابی')} 
              </span>
              {reportMode === 'weekly' && (
                <span className="text-[9px] text-[#717171]">{formatJalaali(targetDates[0])} الی {formatJalaali(targetDates[6])}</span>
              )}
            </button>
            <button onClick={handleNext} className="p-1.5 text-black hover:bg-black/5 rounded">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button 
              onClick={handleToday} 
              className={cn("p-1.5 ml-1 rounded transition-colors", selectedDate === todayStr ? "text-indigo-600 bg-indigo-50" : "text-[#717171] hover:bg-black/5")}
              title="بازگشت به امروز"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>`;

code = code.replace(oldNavRegex, newNav);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
