const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const regex = /<div className="bg-white rounded border border-\[#E5E5E5\] shadow-sm overflow-hidden">\n\s*\{\/\* Header \*\/\}\n\s*<div className="flex bg-\[#FAFAFA\] border-b border-\[#EEEEEE\] p-2 text-center items-center">[\s\S]*?<button \n\s*onClick=\{\(\) => clearSlot\(dateStr, computedSectionId, slot.id\)\}\n\s*className="text-\[#CCC\] hover:text-\[#888\] transition-colors p-1"\n\s*>\n\s*<X className="w-3 h-3" \/>\n\s*<\/button>\n\s*\)\}\n\s*<\/div>/;

const replacement = `<div className="bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden">
          {/* Header */}
          <div className="flex bg-[#FAFAFA] border-b border-[#EEEEEE] p-2 text-center items-center">
            <div className="w-[36px] shrink-0 text-[9px] font-bold text-[#888] uppercase tracking-widest">ساعت</div>
            <div className="flex-1 grid grid-cols-[16px_1fr_1fr_32px_32px] gap-1 items-center">
              <div></div>
              <div className="text-[9px] font-bold text-[#888] uppercase tracking-widest">برنامه</div>
              <div className="text-[9px] font-bold text-[#888] uppercase tracking-widest">اجرا</div>
              <div className="text-[9px] font-bold text-[#888] uppercase tracking-widest">زمان</div>
              <div className="text-[9px] font-bold text-[#888] uppercase tracking-widest">کیفیت</div>
            </div>
          </div>
          
          {/* Rows by Hour */}
          <div className="flex flex-col gap-3 px-3 pb-6 pt-3">
            {Object.entries(slotsByHour).map(([hourStr, slots]) => {
              const hourNum = Number(hourStr);
              const computedSectionId = \`sec-\${Math.floor(hourNum / 6)}\`;
              const isCurrentHour = dateStatus === 'today' && nowTehran.getHours() === hourNum;
              const currentMinutePrecision = Math.floor(nowTehran.getMinutes() / 10) * 10;
              const topPercent = (currentMinutePrecision / 60) * 100;
              const hourBgClass = getHourColorClass(slots);
              
              const isPastHour = dateStatus === 'past' || (dateStatus === 'today' && hourNum < nowTehran.getHours());
              const totalTracked = slots.reduce((sum, slot) => sum + (isEffectiveTimeMode && slot.executedTaskId && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0))), 0);

              return (
              <div key={hourStr} className={cn("flex border border-[#E0E0E0] rounded shadow-sm overflow-hidden relative", hourBgClass)}>
                {/* Hour label */}
                <div className={cn("w-[40px] shrink-0 flex flex-col items-center py-2 border-l border-[#E0E0E0] relative", hourBgClass === 'bg-white' ? 'bg-[#FAFAFA]' : 'bg-transparent')}>
                  {isCurrentHour && (
                    <div 
                      className="absolute left-0 right-0 z-0 flex items-center pointer-events-none"
                      style={{ top: \`\${topPercent}%\`, transform: 'translateY(-50%)' }}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500 absolute -right-0.5 shadow-sm"></div>
                      <div className="h-[2px] bg-red-500 w-full opacity-70 shadow-sm"></div>
                    </div>
                  )}
                  <span className="text-[10px] font-mono font-bold text-[#666] mb-2">
                    {hourStr.padStart(2, '0')}:00
                  </span>
                  
                  <div className="flex-1 flex flex-col items-center justify-center gap-1.5 w-full">
                    {totalTracked === 0 && isPastHour && (
                      <AlertCircle className="w-3.5 h-3.5 text-red-400" title="پایش نشده" />
                    )}
                    {totalTracked > 0 && totalTracked < 60 && (
                      <span className="text-[9px] font-bold text-orange-600 bg-orange-100 px-1 py-0.5 rounded border border-orange-200" title="کسری پایش">-{60 - totalTracked}</span>
                    )}
                    {totalTracked === 60 && (
                      <CheckCircle2 className="w-4 h-4 text-green-500" title="پایش کامل" />
                    )}
                    {totalTracked > 60 && (
                      <span className="text-[9px] font-bold text-red-700 bg-red-100 px-1 py-0.5 rounded border border-red-200" title="بیش از ۶۰ دقیقه!">+{totalTracked - 60}</span>
                    )}
                  </div>
                  
                  {slots.length < 10 && (
                    <button
                      onClick={() => addSlot(dateStr, computedSectionId, Number(hourStr))}
                      className="p-1 mt-2 hover:bg-black/5 transition-colors rounded"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#888]" />
                    </button>
                  )}
                </div>

                {/* Rows for this hour */}
                <div className="flex-1 flex flex-col divide-y divide-[#F0F0F0]">
                  {slots.map((slot, index) => {
                    const plannedTask = getTask(slot.plannedTaskId);
                    const executedTask = getTask(slot.executedTaskId);
                    const isTaller = index < 2;

                    return (
                      <div key={slot.id} className={cn(
                        "grid grid-cols-[16px_1fr_1fr_32px_32px] gap-1 p-1 items-center hover:bg-black/5 transition-colors",
                        isTaller ? "min-h-[36px]" : "min-h-[28px]"
                      )}>
                        {/* Action (Clear / Delete) */}
                        <div className="flex items-center justify-center">
                          {(!plannedTask && !executedTask) ? (
                            slots.length > 2 && (
                              <button 
                                onClick={() => removeSlot(dateStr, computedSectionId, slot.id)}
                                className="text-red-300 hover:text-red-500 transition-colors p-1"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )
                          ) : (
                            <button 
                              onClick={() => clearSlot(dateStr, computedSectionId, slot.id)}
                              className="text-[#CCC] hover:text-[#888] transition-colors p-1"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>`;

if (code.match(regex)) {
   code = code.replace(regex, replacement);
   fs.writeFileSync('src/pages/PlannerPage.tsx', code);
   console.log('Restored successfully');
} else {
   console.log('Regex not matched');
}
