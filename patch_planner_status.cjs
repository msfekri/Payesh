const fs = require('fs');

let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// Add AlertCircle to imports
code = code.replace(
  "import { ChevronRight, ChevronLeft, Plus, CheckCircle2, Clock, Check, MoreHorizontal, Trash2, X } from 'lucide-react';",
  "import { ChevronRight, ChevronLeft, Plus, CheckCircle2, Clock, Check, MoreHorizontal, Trash2, X, AlertCircle } from 'lucide-react';"
);

// Replace flex container of rows by hour
code = code.replace(
  '<div className="flex flex-col">',
  '<div className="flex flex-col gap-3 px-3 pb-6 pt-3">'
);

// Add logic to calculate tracked minutes and past status
const searchStr = `              const topPercent = (currentMinutePrecision / 60) * 100;
              const hourBgClass = getHourColorClass(slots);`;

const replaceStr = `              const topPercent = (currentMinutePrecision / 60) * 100;
              const hourBgClass = getHourColorClass(slots);
              
              const isPastHour = dateStatus === 'past' || (dateStatus === 'today' && hourNum < nowTehran.getHours());
              const totalTracked = slots.reduce((sum, slot) => sum + (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0)), 0);`;
code = code.replace(searchStr, replaceStr);

// Replace the hour div wrapper
const oldWrapper = `              <div key={hourStr} className={cn("flex border-b border-[#EEEEEE] last:border-0 relative", hourBgClass)}>
                {/* Hour label */}
                <div className={cn("w-[36px] shrink-0 flex flex-col items-center justify-between py-1.5 border-l border-[#EEEEEE] relative", hourBgClass === 'bg-white' ? 'bg-[#FAFAFA]' : 'bg-transparent')}>`;

const newWrapper = `              <div key={hourStr} className={cn("flex border border-[#E0E0E0] rounded shadow-sm overflow-hidden relative", hourBgClass)}>
                {/* Hour label */}
                <div className={cn("w-[40px] shrink-0 flex flex-col items-center py-2 border-l border-[#E0E0E0] relative", hourBgClass === 'bg-white' ? 'bg-[#FAFAFA]' : 'bg-transparent')}>`;
code = code.replace(oldWrapper, newWrapper);

// Replace inside the hour label to add status and adjust spacing
const oldHourLabelInner = `                  <span className="text-[9px] font-mono font-bold text-[#888]">
                    {hourStr.padStart(2, '0')}:00
                  </span>
                  
                  {slots.length < 10 && (
                    <button
                      onClick={() => addSlot(dateStr, activeSection, Number(hourStr))}
                      className="p-1 hover:bg-[#E5E5E5] transition-colors rounded"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#AAA]" />
                    </button>
                  )}`;

const newHourLabelInner = `                  <span className="text-[10px] font-mono font-bold text-[#666] mb-2">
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
                      onClick={() => addSlot(dateStr, activeSection, Number(hourStr))}
                      className="p-1 mt-2 hover:bg-black/5 transition-colors rounded"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#888]" />
                    </button>
                  )}`;

code = code.replace(oldHourLabelInner, newHourLabelInner);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
