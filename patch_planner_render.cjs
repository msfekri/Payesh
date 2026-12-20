const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const timeBlock = `                        <button
                          onClick={() => executedTask && setTimeModal({ isOpen: true, sectionId: activeSection, slotId: slot.id })}
                          disabled={!executedTask}
                          className={cn(
                            "h-full rounded border flex items-center justify-center text-[9px] font-mono",
                            slot.timeSpentMinutes 
                              ? "bg-green-50 border-green-200 text-green-700 font-bold" 
                              : executedTask ? "bg-white border-[#E5E5E5] text-[#888] hover:bg-[#FAFAFA]" : "bg-transparent border-transparent text-transparent"
                          )}
                        >
                          {slot.timeSpentMinutes ? slot.timeSpentMinutes : executedTask ? '--' : ''}
                        </button>`;

const newTimeBlock = `                        <div className="relative h-full flex items-stretch">
                          <button
                            onClick={() => executedTask && setTimeModal({ isOpen: true, sectionId: activeSection, slotId: slot.id })}
                            disabled={!executedTask}
                            className={cn(
                              "w-full h-full rounded border flex items-center justify-center text-[9px] font-mono relative",
                              slot.timeSpentMinutes 
                                ? "bg-green-50 border-green-200 text-green-700 font-bold" 
                                : executedTask ? "bg-white border-[#E5E5E5] text-[#888] hover:bg-[#FAFAFA]" : "bg-transparent border-transparent text-transparent"
                            )}
                          >
                            {slot.timeSpentMinutes ? slot.timeSpentMinutes : executedTask ? '--' : ''}
                          </button>
                          {isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined && slotAdjustments[slot.id] !== (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0)) && (
                            <div className="absolute -top-1 -right-1.5 bg-black text-white text-[7px] leading-none px-1 py-0.5 rounded shadow-sm z-10 font-bold">
                              {slotAdjustments[slot.id]}
                            </div>
                          )}
                        </div>`;

code = code.replace(timeBlock, newTimeBlock);

// Wait, the PlannerPage also calculates total tracked time inside an hour.
// Should I adjust it based on isEffectiveTimeMode too?
const totalTrackedRegex = /const totalTracked = slots\.reduce\(\(sum, slot\) => sum \+ \(slot\.timeSpentMinutes \|\| \(slot\.executedTaskId \? 15 : 0\)\), 0\);/g;
const totalTrackedNew = `const totalTracked = slots.reduce((sum, slot) => sum + (isEffectiveTimeMode && slot.executedTaskId && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0))), 0);`;
code = code.replace(totalTrackedRegex, totalTrackedNew);

const typeMinsRegex = /typeMins\[type\] \+= \(slot\.timeSpentMinutes \|\| 15\);/g;
const typeMinsNew = `typeMins[type] += (isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || 15));`;
code = code.replace(typeMinsRegex, typeMinsNew);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
