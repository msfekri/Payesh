const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const oldHeaderRegex = /\{\/\* Header \*\/\}.*?<\/div>\s*<\/div>\s*<\/div>/s;
const newHeader = `{/* Header */}
      <div className="bg-[#FDFDFD] px-4 py-4 sm:px-6 sm:py-6 sticky top-0 z-10 border-b border-[#EEEEEE] flex flex-col gap-4">
        {/* Top Row: Title and Calendar */}
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-serif italic font-light text-[#1A1A1A]">گزارشات</h1>
          
          <div className="flex items-center gap-2">
            <div className="text-left flex flex-col items-end">
              <span className="text-xs font-bold text-[#1A1A1A]">
                {reportMode === 'daily' ? (selectedDate === todayStr ? 'امروز (' + formatJalaali(selectedDate) + ')' : formatJalaali(selectedDate)) : 'هفته انتخابی'}
              </span>
              {reportMode === 'weekly' && (
                <span className="text-[9px] text-[#717171]">{formatJalaali(targetDates[0])} الی {formatJalaali(targetDates[6])}</span>
              )}
            </div>
            <button 
              onClick={() => setIsDatePickerOpen(true)}
              className="w-10 h-10 flex shrink-0 items-center justify-center bg-[#FAFAFA] border border-[#EEEEEE] rounded-full hover:border-[#CCC] transition-colors"
            >
              <CalIcon className="w-4 h-4 text-[#1A1A1A]" />
            </button>
          </div>
        </div>

        {/* Bottom Row: Controls */}
        <div className="flex flex-wrap gap-2 items-center">
          {/* Main Mode Toggle */}
          <div className="flex bg-[#F0F0F0] rounded p-1">
            <button 
              onClick={() => setReportMode('daily')}
              className={cn("text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded transition-colors", reportMode === 'daily' ? "bg-white text-black shadow-sm" : "text-[#717171]")}
            >
              روزانه
            </button>
            <button 
              onClick={() => {
                setReportMode('weekly');
                setViewMode('grouped');
              }}
              className={cn("text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded transition-colors", reportMode === 'weekly' ? "bg-white text-black shadow-sm" : "text-[#717171]")}
            >
              هفتگی
            </button>
          </div>
          
          <div className="w-[1px] h-4 bg-[#EEE] mx-1 hidden sm:block"></div>

          {/* Settings Toggles */}
          <button
            onClick={toggleAllNodes}
            className="text-[10px] font-bold px-2 py-1.5 rounded transition-colors border bg-white text-[#AAA] border-[#EEE] flex items-center gap-1 hover:bg-[#F5F5F5]"
            title={isAnyExpanded ? "بستن همه" : "باز کردن همه"}
          >
            {isAnyExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          
          <button
            onClick={() => setRoundTo15(!roundTo15)}
            className={cn("text-[10px] font-bold px-2 py-1.5 rounded transition-colors border", roundTo15 ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-[#AAA] border-[#EEE]")}
            title="گرد کردن به ۱۵ دقیقه"
          >
            ۱۵ دقیقه‌ای
          </button>
          
          <button
            onClick={() => setIsEffectiveTimeMode(!isEffectiveTimeMode)}
            className={cn("text-[10px] font-bold px-2 py-1.5 rounded transition-colors border", isEffectiveTimeMode ? "bg-black text-white border-black" : "bg-white text-[#AAA] border-[#EEE]")}
            title={isEffectiveTimeMode ? "نمایش گزارش واقعی و بدون ضریب" : "محاسبه حرفه‌ای با ضریب (زمان مفید)"}
          >
            زمان مفید
          </button>
        </div>
      </div>`;

// Manual replacement using fixed strings to be safe
const startIndex = code.indexOf('{/* Header */}');
if (startIndex !== -1) {
  const endIndex = code.indexOf('<div className="p-4 space-y-4 max-w-2xl mx-auto">', startIndex);
  if (endIndex !== -1) {
    code = code.substring(0, startIndex) + newHeader + '\n\n      ' + code.substring(endIndex);
    fs.writeFileSync('src/pages/ReportsPage.tsx', code);
    console.log("Successfully replaced header.");
  } else {
    console.log("Could not find end of header.");
  }
} else {
  console.log("Could not find {/* Header */}.");
}
