const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// 1. Add elapsedDays
const targetDatesCode = `  const targetDates = useMemo(() => {
    if (reportMode === 'daily') return [selectedDate];
    const d = new Date(selectedDate);
    const day = d.getDay();
    const offset = day === 6 ? 0 : day + 1; // 6 is Saturday
    const startOfWeek = subDays(d, offset);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      dates.push(format(addDays(startOfWeek, i), 'yyyy-MM-dd'));
    }
    return dates;
  }, [selectedDate, reportMode]);`;

const targetDatesNewCode = `  const targetDates = useMemo(() => {
    if (reportMode === 'daily') return [selectedDate];
    const d = new Date(selectedDate);
    const day = d.getDay();
    const offset = day === 6 ? 0 : day + 1; // 6 is Saturday
    const startOfWeek = subDays(d, offset);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      dates.push(format(addDays(startOfWeek, i), 'yyyy-MM-dd'));
    }
    return dates;
  }, [selectedDate, reportMode]);

  const elapsedDays = useMemo(() => {
    if (reportMode !== 'weekly') return 1;
    let passedCount = 0;
    for (const d of targetDates) {
      if (d < todayStr) passedCount++;
    }
    return Math.max(1, passedCount);
  }, [targetDates, reportMode, todayStr]);`;

code = code.replace(targetDatesCode, targetDatesNewCode);

// 2. Update renderGroup
const renderGroupOld = `    const renderGroup = (title: string, types: string[], mins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false) => {
      if (mins === 0) return null;
      const groupId = \`group-\${types.join('-')}\`;
      const isExpanded = expandedNodes[groupId];
      
      return (
        <div className={\`\${isNested ? 'mb-0' : 'mb-6'} border-2 rounded-lg overflow-hidden \${borderClass}\`}>
          <div 
            className={\`px-3 py-2 flex justify-between items-center cursor-pointer hover:opacity-90 transition-opacity \${bgClass} \${isExpanded ? \`border-b \${borderClass}\` : ''}\`}
            onClick={() => setExpandedNodes(prev => ({ ...prev, [groupId]: !prev[groupId] }))}
          >
            <div className="flex items-center gap-2">
              {isExpanded ? <ChevronDown className={\`w-4 h-4 \${colorClass}\`} /> : <ChevronLeft className={\`w-4 h-4 \${colorClass}\`} />}
              <span className={\`font-black text-sm \${colorClass}\`}>{title}</span>
            </div>
            <span className={\`font-bold text-xs \${colorClass}\`}>{formatTimeBlock(mins)}</span>
          </div>
          {isExpanded && (
            <div className="p-3 bg-white">
              {categories.filter(c => types.includes(c.type)).map(cat => renderCategoryBlock(cat, currentTaskMins))}
            </div>
          )}
        </div>
      );
    };`;

const renderGroupNew = `    const renderGroup = (title: string, types: string[], mins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false) => {
      if (mins === 0) return null;
      const groupId = \`group-\${types.join('-')}\`;
      const isExpanded = expandedNodes[groupId];
      
      const avgMins = reportMode === 'weekly' ? Math.round(mins / elapsedDays) : null;
      
      return (
        <div className={\`\${isNested ? 'mb-0' : 'mb-6'} border-2 rounded-lg overflow-hidden \${borderClass}\`}>
          <div 
            className={\`px-3 py-2 flex justify-between items-center cursor-pointer hover:opacity-90 transition-opacity \${bgClass} \${isExpanded ? \`border-b \${borderClass}\` : ''}\`}
            onClick={() => setExpandedNodes(prev => ({ ...prev, [groupId]: !prev[groupId] }))}
          >
            <div className="flex items-center gap-2">
              {isExpanded ? <ChevronDown className={\`w-4 h-4 \${colorClass}\`} /> : <ChevronLeft className={\`w-4 h-4 \${colorClass}\`} />}
              <span className={\`font-black text-sm \${colorClass}\`}>{title}</span>
            </div>
            <div className="flex items-center gap-3">
              {reportMode === 'weekly' && (
                <span className={\`font-medium text-[10px] \${colorClass} opacity-80\`}>
                  میانگین روزانه: {formatTimeBlock(avgMins!)}
                </span>
              )}
              <span className={\`font-bold text-xs \${colorClass}\`}>{formatTimeBlock(mins)}</span>
            </div>
          </div>
          {isExpanded && (
            <div className="p-3 bg-white">
              {categories.filter(c => types.includes(c.type)).map(cat => renderCategoryBlock(cat, currentTaskMins))}
            </div>
          )}
        </div>
      );
    };`;

code = code.replace(renderGroupOld, renderGroupNew);

// 3. Update profMins
const profMinsOld = `              <div className="flex items-center gap-2">
                {expandedNodes['group-prof'] ? <ChevronDown className="w-5 h-5 text-teal-800" /> : <ChevronLeft className="w-5 h-5 text-teal-800" />}
                <span className="font-black text-[15px] text-teal-800">حرفه‌ای (مجموع علمی و کاری)</span>
              </div>
              <span className="font-bold text-sm text-teal-800">{formatTimeBlock(profMins)}</span>
            </div>`;

const profMinsNew = `              <div className="flex items-center gap-2">
                {expandedNodes['group-prof'] ? <ChevronDown className="w-5 h-5 text-teal-800" /> : <ChevronLeft className="w-5 h-5 text-teal-800" />}
                <span className="font-black text-[15px] text-teal-800">حرفه‌ای (مجموع علمی و کاری)</span>
              </div>
              <div className="flex items-center gap-3">
                {reportMode === 'weekly' && (
                  <span className="font-medium text-[10px] text-teal-800 opacity-80">
                    میانگین روزانه: {formatTimeBlock(Math.round(profMins / elapsedDays))}
                  </span>
                )}
                <span className="font-bold text-sm text-teal-800">{formatTimeBlock(profMins)}</span>
              </div>
            </div>`;
            
code = code.replace(profMinsOld, profMinsNew);

// 4. Update uncatMins
const uncatMinsOld = `              <div className="flex items-center gap-2">
                {expandedNodes['group-uncat'] ? <ChevronDown className="w-4 h-4 text-gray-700" /> : <ChevronLeft className="w-4 h-4 text-gray-700" />}
                <span className="font-black text-sm text-gray-700">بدون دسته</span>
              </div>
              <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
            </div>`;

const uncatMinsNew = `              <div className="flex items-center gap-2">
                {expandedNodes['group-uncat'] ? <ChevronDown className="w-4 h-4 text-gray-700" /> : <ChevronLeft className="w-4 h-4 text-gray-700" />}
                <span className="font-black text-sm text-gray-700">بدون دسته</span>
              </div>
              <div className="flex items-center gap-3">
                {reportMode === 'weekly' && (
                  <span className="font-medium text-[10px] text-gray-700 opacity-80">
                    میانگین روزانه: {formatTimeBlock(Math.round(uncatMins / elapsedDays))}
                  </span>
                )}
                <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
              </div>
            </div>`;
            
code = code.replace(uncatMinsOld, uncatMinsNew);

// 5. Update top stats block
const topStatsOld = `        <div className="flex gap-2 text-[10px]">
          <div className="flex-1 bg-white p-2 rounded border border-[#EEE] text-center shadow-sm">
            <div className="text-[#888] font-bold uppercase mb-0.5">ثبت شده</div>
            <div className="text-black font-bold text-xs">{formatTimeBlock(globalTotalMins)}</div>
          </div>
          <div className="flex-1 bg-[#FAFAFA] p-2 rounded border border-[#EEE] text-center shadow-sm opacity-80">
            <div className="text-[#888] font-bold uppercase mb-0.5">خالی / پایش نشده</div>
            <div className="text-[#888] font-bold text-xs">{formatTimeBlock(untrackedMins)}</div>
          </div>
        </div>`;
        
const topStatsNew = `        <div className="flex gap-2 text-[10px]">
          <div className="flex-1 bg-white p-2 rounded border border-[#EEE] text-center shadow-sm">
            <div className="text-[#888] font-bold uppercase mb-0.5">ثبت شده</div>
            <div className="text-black font-bold text-xs">{formatTimeBlock(globalTotalMins)}</div>
            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1">میانگین روز: {formatTimeBlock(Math.round(globalTotalMins / elapsedDays))}</div>
            )}
          </div>
          <div className="flex-1 bg-[#FAFAFA] p-2 rounded border border-[#EEE] text-center shadow-sm opacity-80">
            <div className="text-[#888] font-bold uppercase mb-0.5">خالی / پایش نشده</div>
            <div className="text-[#888] font-bold text-xs">{formatTimeBlock(untrackedMins)}</div>
            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1">میانگین روز: {formatTimeBlock(Math.round(untrackedMins / elapsedDays))}</div>
            )}
          </div>
        </div>`;

code = code.replace(topStatsOld, topStatsNew);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
