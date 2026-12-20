const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const regex = /\{isEffectiveTimeMode && slotAdjustments\[slot\.id\] !== undefined && slotAdjustments\[slot\.id\] !== \(slot\.timeSpentMinutes \|\| \(slot\.executedTaskId \? 15 : 0\)\) && \([\s\S]*?<div className="absolute -top-1 -right-1\.5 bg-black text-white text-\[7px\] leading-none px-1 py-0\.5 rounded shadow-sm z-10 font-bold">\n\s*\{slotAdjustments\[slot\.id\]\}\n\s*<\/div>\n\s*\)\}/;

const replacement = `{isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined && slotAdjustments[slot.id] !== (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0)) && (() => {
                            const rawMins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
                            const adjMins = slotAdjustments[slot.id];
                            const badgeColor = adjMins > rawMins ? 'bg-green-700' : 'bg-rose-800';
                            return (
                              <div className={\`absolute -top-1 -right-1.5 \${badgeColor} text-white text-[7px] leading-none px-1 py-0.5 rounded shadow-sm z-10 font-bold\`}>
                                {adjMins}
                              </div>
                            );
                          })()}`;

if (code.match(regex)) {
   code = code.replace(regex, replacement);
   fs.writeFileSync('src/pages/PlannerPage.tsx', code);
   console.log('Badge patched successfully');
} else {
   console.log('Regex not matched');
}
