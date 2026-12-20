const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// 1. elapsedDays useMemo
const oldElapsed = /  const elapsedDays = useMemo\(\(\) => \{[\s\S]*?\}, \[targetDates, reportMode, todayStr\]\);/;
const newElapsed = `  const { elapsedDays, wdCount, weCount } = useMemo(() => {
    if (reportMode !== 'weekly') return { elapsedDays: 1, wdCount: 1, weCount: 1 };
    let passed = 0;
    let wd = 0;
    let we = 0;
    targetDates.forEach((d, i) => {
      if (d < todayStr) {
        passed++;
        if (i < 5) wd++;
        else we++;
      }
    });
    return { 
      elapsedDays: Math.max(1, passed), 
      wdCount: Math.max(1, wd), 
      weCount: Math.max(1, we)
    };
  }, [targetDates, reportMode, todayStr]);`;

code = code.replace(oldElapsed, newElapsed);

// 2. Global Mins
const oldGlobalMins = /  let globalTotalMins = 0;\n  let elapsedGlobalTotalMins = 0;\n  const globalTaskMins: Record<string, number> = \{\};\n  const elapsedTaskMins: Record<string, number> = \{\};/;
const newGlobalMins = `  let globalTotalMins = 0;
  let elapsedGlobalTotalMins = 0;
  let elapsedWdGlobalMins = 0;
  let elapsedWeGlobalMins = 0;
  const globalTaskMins: Record<string, number> = {};
  const elapsedTaskMins: Record<string, number> = {};
  const elapsedWdTaskMins: Record<string, number> = {};
  const elapsedWeTaskMins: Record<string, number> = {};`;
code = code.replace(oldGlobalMins, newGlobalMins);

// 3. For loop modifications
const oldTargetDatesLoop = /            if \(dateStr < todayStr\) \{\n              elapsedGlobalTotalMins \+= mins;\n            \}\n            if \(segmentTotalMins\[sec\.id\] !== undefined\) \{\n              segmentTotalMins\[sec\.id\] \+= mins;\n            \}\n            if \(slot\.executedTaskId\) \{\n              globalTaskMins\[slot\.executedTaskId\] = \(globalTaskMins\[slot\.executedTaskId\] \|\| 0\) \+ mins;\n              if \(dateStr < todayStr\) \{\n                elapsedTaskMins\[slot\.executedTaskId\] = \(elapsedTaskMins\[slot\.executedTaskId\] \|\| 0\) \+ mins;\n              \}\n            \}/;

const newTargetDatesLoop = `            if (dateStr < todayStr) {
              elapsedGlobalTotalMins += mins;
              if (i < 5) elapsedWdGlobalMins += mins;
              else elapsedWeGlobalMins += mins;
            }
            if (segmentTotalMins[sec.id] !== undefined) {
              segmentTotalMins[sec.id] += mins;
            }
            if (slot.executedTaskId) {
              globalTaskMins[slot.executedTaskId] = (globalTaskMins[slot.executedTaskId] || 0) + mins;
              if (dateStr < todayStr) {
                elapsedTaskMins[slot.executedTaskId] = (elapsedTaskMins[slot.executedTaskId] || 0) + mins;
                if (i < 5) elapsedWdTaskMins[slot.executedTaskId] = (elapsedWdTaskMins[slot.executedTaskId] || 0) + mins;
                else elapsedWeTaskMins[slot.executedTaskId] = (elapsedWeTaskMins[slot.executedTaskId] || 0) + mins;
              }
            }`;
code = code.replace(oldTargetDatesLoop, newTargetDatesLoop);

// 4. renderTree arguments
const oldRenderTreeSig = /const renderTree = \(currentTaskMins: Record<string, number>, totalMins: number, adjElapsedTaskMins: Record<string, number> = elapsedTaskMins\) => \{/;
const newRenderTreeSig = `const renderTree = (currentTaskMins: Record<string, number>, totalMins: number, adjElapsedTaskMins: Record<string, number> = elapsedTaskMins, adjElapsedWdTaskMins: Record<string, number> = elapsedWdTaskMins, adjElapsedWeTaskMins: Record<string, number> = elapsedWeTaskMins) => {`;
code = code.replace(oldRenderTreeSig, newRenderTreeSig);


// 5. getCatGroupMins elapsed assignments
const oldCatGroupMins = /    const elapsedSciMins = getCatGroupMins\(\['scientific'\], adjElapsedTaskMins\);\n    const elapsedWorkMins = getCatGroupMins\(\['work'\], adjElapsedTaskMins\);\n    const elapsedProfMins = elapsedSciMins \+ elapsedWorkMins;\n    const elapsedGenMins = getCatGroupMins\(\['general'\], adjElapsedTaskMins\);\n    const elapsedPerMins = getCatGroupMins\(\['personal'\], adjElapsedTaskMins\);\n    const elapsedSleepMins = getCatGroupMins\(\['sleep'\], adjElapsedTaskMins\);\n    const elapsedWasMins = getCatGroupMins\(\['waste'\], adjElapsedTaskMins\);\n    const uncatRoots = rootTasks\.filter\(t => !t\.categoryId\);\n    const uncatMins = uncatRoots\.reduce\(\(sum, r\) => sum \+ getRecursiveMins\(r\.id, currentTaskMins\), 0\);\n    const elapsedUncatMins = uncatRoots\.reduce\(\(sum, r\) => sum \+ getRecursiveMins\(r\.id, adjElapsedTaskMins\), 0\);/;

const newCatGroupMins = `    const elapsedSciMins = getCatGroupMins(['scientific'], adjElapsedTaskMins);
    const elapsedWdSciMins = getCatGroupMins(['scientific'], adjElapsedWdTaskMins);
    const elapsedWeSciMins = getCatGroupMins(['scientific'], adjElapsedWeTaskMins);

    const elapsedWorkMins = getCatGroupMins(['work'], adjElapsedTaskMins);
    const elapsedWdWorkMins = getCatGroupMins(['work'], adjElapsedWdTaskMins);
    const elapsedWeWorkMins = getCatGroupMins(['work'], adjElapsedWeTaskMins);

    const elapsedProfMins = elapsedSciMins + elapsedWorkMins;
    const elapsedWdProfMins = elapsedWdSciMins + elapsedWdWorkMins;
    const elapsedWeProfMins = elapsedWeSciMins + elapsedWeWorkMins;

    const elapsedGenMins = getCatGroupMins(['general'], adjElapsedTaskMins);
    const elapsedWdGenMins = getCatGroupMins(['general'], adjElapsedWdTaskMins);
    const elapsedWeGenMins = getCatGroupMins(['general'], adjElapsedWeTaskMins);

    const elapsedPerMins = getCatGroupMins(['personal'], adjElapsedTaskMins);
    const elapsedWdPerMins = getCatGroupMins(['personal'], adjElapsedWdTaskMins);
    const elapsedWePerMins = getCatGroupMins(['personal'], adjElapsedWeTaskMins);

    const elapsedSleepMins = getCatGroupMins(['sleep'], adjElapsedTaskMins);
    const elapsedWdSleepMins = getCatGroupMins(['sleep'], adjElapsedWdTaskMins);
    const elapsedWeSleepMins = getCatGroupMins(['sleep'], adjElapsedWeTaskMins);

    const elapsedWasMins = getCatGroupMins(['waste'], adjElapsedTaskMins);
    const elapsedWdWasMins = getCatGroupMins(['waste'], adjElapsedWdTaskMins);
    const elapsedWeWasMins = getCatGroupMins(['waste'], adjElapsedWeTaskMins);

    const uncatRoots = rootTasks.filter(t => !t.categoryId);
    const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    const elapsedUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, adjElapsedTaskMins), 0);
    const elapsedWdUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, adjElapsedWdTaskMins), 0);
    const elapsedWeUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, adjElapsedWeTaskMins), 0);`;
code = code.replace(oldCatGroupMins, newCatGroupMins);


// 6. renderGroup
const oldRenderGroupSig = /const renderGroup = \(title: string, types: string\[\], mins: number, elapsedMins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false\) => \{/;
const newRenderGroupSig = `const renderGroup = (title: string, types: string[], mins: number, elapsedMins: number, elapsedWdMins: number, elapsedWeMins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false) => {`;
code = code.replace(oldRenderGroupSig, newRenderGroupSig);

const oldAvgMins = /const avgMins = reportMode === 'weekly' \? Math\.round\(elapsedMins \/ elapsedDays\) : null;/;
const newAvgMins = `const avgWdMins = reportMode === 'weekly' ? Math.round(elapsedWdMins / wdCount) : null;
      const avgWeMins = reportMode === 'weekly' ? Math.round(elapsedWeMins / weCount) : null;`;
code = code.replace(oldAvgMins, newAvgMins);

const oldRenderGroupUI = /              \{reportMode === 'weekly' && \(\n                <span className=\{\`font-medium text-\[10px\] \$\{colorClass\} opacity-80\`\}>\n                  میانگین روزانه: \{formatTimeBlock\(avgMins!\)\}\n                <\/span>\n              \)\}/;
const newRenderGroupUI = `              {reportMode === 'weekly' && (
                <div className={\`flex flex-col items-end gap-0.5 font-medium text-[9px] \${colorClass} opacity-80\`}>
                  <span>میانگین (شنبه تا ۴شنبه): {formatTimeBlock(avgWdMins!)}</span>
                  <span>میانگین (۵شنبه و جمعه): {formatTimeBlock(avgWeMins!)}</span>
                </div>
              )}`;
code = code.replace(oldRenderGroupUI, newRenderGroupUI);

// 7. Group calls
const oldGroupCalls = /\{renderGroup\("علمی", \['scientific'\], sciMins, elapsedSciMins, "text-green-800", "bg-green-50", "border-green-300", true\)\}\n                \{renderGroup\("کاری", \['work'\], workMins, elapsedWorkMins, "text-blue-800", "bg-blue-50", "border-blue-300", true\)\}\n              <\/div>\n            \)\}\n          <\/div>\n        \)\}\n\n        \{renderGroup\("عمومی", \['general'\], genMins, elapsedGenMins, "text-red-800", "bg-red-50", "border-red-300"\)\}\n        \{renderGroup\("شخصی", \['personal'\], perMins, elapsedPerMins, "text-yellow-800", "bg-yellow-50", "border-yellow-400"\)\}\n        \{renderGroup\("خواب", \['sleep'\], sleepMins, elapsedSleepMins, "text-\[#8B4513\]", "bg-\[#FDF8F5\]", "border-\[#D2B48C\]"\)\}\n        \{renderGroup\("اتلاف", \['waste'\], wasMins, elapsedWasMins, "text-purple-800", "bg-purple-50", "border-purple-300"\)\}/;

const newGroupCalls = `{renderGroup("علمی", ['scientific'], sciMins, elapsedSciMins, elapsedWdSciMins, elapsedWeSciMins, "text-green-800", "bg-green-50", "border-green-300", true)}
                {renderGroup("کاری", ['work'], workMins, elapsedWorkMins, elapsedWdWorkMins, elapsedWeWorkMins, "text-blue-800", "bg-blue-50", "border-blue-300", true)}
              </div>
            )}
          </div>
        )}

        {renderGroup("عمومی", ['general'], genMins, elapsedGenMins, elapsedWdGenMins, elapsedWeGenMins, "text-red-800", "bg-red-50", "border-red-300")}
        {renderGroup("شخصی", ['personal'], perMins, elapsedPerMins, elapsedWdPerMins, elapsedWePerMins, "text-yellow-800", "bg-yellow-50", "border-yellow-400")}
        {renderGroup("خواب", ['sleep'], sleepMins, elapsedSleepMins, elapsedWdSleepMins, elapsedWeSleepMins, "text-[#8B4513]", "bg-[#FDF8F5]", "border-[#D2B48C]")}
        {renderGroup("اتلاف", ['waste'], wasMins, elapsedWasMins, elapsedWdWasMins, elapsedWeWasMins, "text-purple-800", "bg-purple-50", "border-purple-300")}`;
code = code.replace(oldGroupCalls, newGroupCalls);

// 8. Prof and Uncat UI manually rendered
const oldProfUI = /                \{reportMode === 'weekly' && \(\n                  <span className="font-medium text-\[10px\] text-teal-800 opacity-80">\n                    میانگین روزانه: \{formatTimeBlock\(Math\.round\(elapsedProfMins \/ elapsedDays\)\)\}\n                  <\/span>\n                \)\}/;
const newProfUI = `                {reportMode === 'weekly' && (
                  <div className="flex flex-col items-end gap-0.5 font-medium text-[9px] text-teal-800 opacity-80">
                    <span>میانگین (شنبه تا ۴شنبه): {formatTimeBlock(Math.round(elapsedWdProfMins / wdCount))}</span>
                    <span>میانگین (۵شنبه و جمعه): {formatTimeBlock(Math.round(elapsedWeProfMins / weCount))}</span>
                  </div>
                )}`;
code = code.replace(oldProfUI, newProfUI);

const oldUncatUI = /                \{reportMode === 'weekly' && \(\n                  <span className="font-medium text-\[10px\] text-gray-700 opacity-80">\n                    میانگین روزانه: \{formatTimeBlock\(Math\.round\(elapsedUncatMins \/ elapsedDays\)\)\}\n                  <\/span>\n                \)\}/;
const newUncatUI = `                {reportMode === 'weekly' && (
                  <div className="flex flex-col items-end gap-0.5 font-medium text-[9px] text-gray-700 opacity-80">
                    <span>میانگین (شنبه تا ۴شنبه): {formatTimeBlock(Math.round(elapsedWdUncatMins / wdCount))}</span>
                    <span>میانگین (۵شنبه و جمعه): {formatTimeBlock(Math.round(elapsedWeUncatMins / weCount))}</span>
                  </div>
                )}`;
code = code.replace(oldUncatUI, newUncatUI);

// 9. Global Totals UI
const oldGlobalTotalUI = /            \{reportMode === 'weekly' && \(\n              <div className="text-\[#888\] font-medium text-\[9px\] mt-1 border-t border-\[#EEE\] pt-1">میانگین روز: \{formatTimeBlock\(Math\.round\(elapsedGlobalTotalMins \/ elapsedDays\)\)\}<\/div>\n            \)\}/;
const newGlobalTotalUI = `            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1 flex flex-col gap-0.5">
                <span>میانگین ش تا ۴: {formatTimeBlock(Math.round(elapsedWdGlobalMins / wdCount))}</span>
                <span>میانگین ۵ و ج: {formatTimeBlock(Math.round(elapsedWeGlobalMins / weCount))}</span>
              </div>
            )}`;
code = code.replace(oldGlobalTotalUI, newGlobalTotalUI);

const oldUntrackedUI = /            \{reportMode === 'weekly' && \(\n              <div className="text-\[#888\] font-medium text-\[9px\] mt-1 border-t border-\[#EEE\] pt-1">میانگین روز: \{formatTimeBlock\(Math\.round\(\(\(elapsedDays \* 24 \* 60\) - elapsedGlobalTotalMins\) \/ elapsedDays\)\)\}<\/div>\n            \)\}/;
const newUntrackedUI = `            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1 flex flex-col gap-0.5">
                <span>میانگین ش تا ۴: {formatTimeBlock(Math.round(((wdCount * 24 * 60) - elapsedWdGlobalMins) / wdCount))}</span>
                <span>میانگین ۵ و ج: {formatTimeBlock(Math.round(((weCount * 24 * 60) - elapsedWeGlobalMins) / weCount))}</span>
              </div>
            )}`;
code = code.replace(oldUntrackedUI, newUntrackedUI);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
console.log('Script updated.');
