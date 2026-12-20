const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// 1. Add elapsedGlobalTotalMins and elapsedTaskMins variables
const varsOld = `  // Global time analysis
  let globalTotalMins = 0;
  const globalTaskMins: Record<string, number> = {};`;
const varsNew = `  // Global time analysis
  let globalTotalMins = 0;
  let elapsedGlobalTotalMins = 0;
  const globalTaskMins: Record<string, number> = {};
  const elapsedTaskMins: Record<string, number> = {};`;
code = code.replace(varsOld, varsNew);

// 2. Update loop to compute elapsed
const loopOld = `          if (isDone && mins > 0) {
            globalTotalMins += mins;
            if (segmentTotalMins[sec.id] !== undefined) {
              segmentTotalMins[sec.id] += mins;
            }
            if (slot.executedTaskId) {
              globalTaskMins[slot.executedTaskId] = (globalTaskMins[slot.executedTaskId] || 0) + mins;
              if (segmentTaskMins[sec.id]) {
                segmentTaskMins[sec.id][slot.executedTaskId] = (segmentTaskMins[sec.id][slot.executedTaskId] || 0) + mins;
              }
            }
          }`;
const loopNew = `          if (isDone && mins > 0) {
            globalTotalMins += mins;
            if (dateStr < todayStr) {
              elapsedGlobalTotalMins += mins;
            }
            if (segmentTotalMins[sec.id] !== undefined) {
              segmentTotalMins[sec.id] += mins;
            }
            if (slot.executedTaskId) {
              globalTaskMins[slot.executedTaskId] = (globalTaskMins[slot.executedTaskId] || 0) + mins;
              if (dateStr < todayStr) {
                elapsedTaskMins[slot.executedTaskId] = (elapsedTaskMins[slot.executedTaskId] || 0) + mins;
              }
              if (segmentTaskMins[sec.id]) {
                segmentTaskMins[sec.id][slot.executedTaskId] = (segmentTaskMins[sec.id][slot.executedTaskId] || 0) + mins;
              }
            }
          }`;
code = code.replace(loopOld, loopNew);

// 3. Update getCatGroupMins and add elapsed calculation
const catGroupOld = `    const getCatGroupMins = (types: string[]) => {
      let sum = 0;
      categories.filter(c => types.includes(c.type)).forEach(cat => {
        const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
        sum += catRoots.reduce((s, r) => s + getRecursiveMins(r.id, currentTaskMins), 0);
      });
      return sum;
    };

    const sciMins = getCatGroupMins(['scientific']);
    const workMins = getCatGroupMins(['work']);
    const profMins = sciMins + workMins;
    const genMins = getCatGroupMins(['general']);
    const perMins = getCatGroupMins(['personal']);
    const sleepMins = getCatGroupMins(['sleep']);
    const wasMins = getCatGroupMins(['waste']);

    const uncatRoots = rootTasks.filter(t => !t.categoryId);
    const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);`;

const catGroupNew = `    const getCatGroupMins = (types: string[], sourceMins = currentTaskMins) => {
      let sum = 0;
      categories.filter(c => types.includes(c.type)).forEach(cat => {
        const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
        sum += catRoots.reduce((s, r) => s + getRecursiveMins(r.id, sourceMins), 0);
      });
      return sum;
    };

    const sciMins = getCatGroupMins(['scientific']);
    const workMins = getCatGroupMins(['work']);
    const profMins = sciMins + workMins;
    const genMins = getCatGroupMins(['general']);
    const perMins = getCatGroupMins(['personal']);
    const sleepMins = getCatGroupMins(['sleep']);
    const wasMins = getCatGroupMins(['waste']);

    const elapsedSciMins = getCatGroupMins(['scientific'], elapsedTaskMins);
    const elapsedWorkMins = getCatGroupMins(['work'], elapsedTaskMins);
    const elapsedProfMins = elapsedSciMins + elapsedWorkMins;
    const elapsedGenMins = getCatGroupMins(['general'], elapsedTaskMins);
    const elapsedPerMins = getCatGroupMins(['personal'], elapsedTaskMins);
    const elapsedSleepMins = getCatGroupMins(['sleep'], elapsedTaskMins);
    const elapsedWasMins = getCatGroupMins(['waste'], elapsedTaskMins);

    const uncatRoots = rootTasks.filter(t => !t.categoryId);
    const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    const elapsedUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, elapsedTaskMins), 0);`;
code = code.replace(catGroupOld, catGroupNew);

// 4. Update renderGroup signature and calculation
const renderGroupOld = `    const renderGroup = (title: string, types: string[], mins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false) => {
      if (mins === 0) return null;
      const groupId = \`group-\${types.join('-')}\`;
      const isExpanded = expandedNodes[groupId];
      
      const avgMins = reportMode === 'weekly' ? Math.round(mins / elapsedDays) : null;`;
const renderGroupNew = `    const renderGroup = (title: string, types: string[], mins: number, elapsedMins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false) => {
      if (mins === 0) return null;
      const groupId = \`group-\${types.join('-')}\`;
      const isExpanded = expandedNodes[groupId];
      
      const avgMins = reportMode === 'weekly' ? Math.round(elapsedMins / elapsedDays) : null;`;
code = code.replace(renderGroupOld, renderGroupNew);

// 5. Update renderGroup calls
const renderGroupCallsOld = `                {renderGroup("علمی", ['scientific'], sciMins, "text-green-800", "bg-green-50", "border-green-300", true)}
                {renderGroup("کاری", ['work'], workMins, "text-blue-800", "bg-blue-50", "border-blue-300", true)}
              </div>
            )}
          </div>
        )}

        {renderGroup("عمومی", ['general'], genMins, "text-red-800", "bg-red-50", "border-red-300")}
        {renderGroup("شخصی", ['personal'], perMins, "text-yellow-800", "bg-yellow-50", "border-yellow-400")}
        {renderGroup("خواب", ['sleep'], sleepMins, "text-[#8B4513]", "bg-[#FDF8F5]", "border-[#D2B48C]")}
        {renderGroup("اتلاف", ['waste'], wasMins, "text-purple-800", "bg-purple-50", "border-purple-300")}`;
const renderGroupCallsNew = `                {renderGroup("علمی", ['scientific'], sciMins, elapsedSciMins, "text-green-800", "bg-green-50", "border-green-300", true)}
                {renderGroup("کاری", ['work'], workMins, elapsedWorkMins, "text-blue-800", "bg-blue-50", "border-blue-300", true)}
              </div>
            )}
          </div>
        )}

        {renderGroup("عمومی", ['general'], genMins, elapsedGenMins, "text-red-800", "bg-red-50", "border-red-300")}
        {renderGroup("شخصی", ['personal'], perMins, elapsedPerMins, "text-yellow-800", "bg-yellow-50", "border-yellow-400")}
        {renderGroup("خواب", ['sleep'], sleepMins, elapsedSleepMins, "text-[#8B4513]", "bg-[#FDF8F5]", "border-[#D2B48C]")}
        {renderGroup("اتلاف", ['waste'], wasMins, elapsedWasMins, "text-purple-800", "bg-purple-50", "border-purple-300")}`;
code = code.replace(renderGroupCallsOld, renderGroupCallsNew);

// 6. Update profMins usage
const profMinsHtmlOld = `              <div className="flex items-center gap-3">
                {reportMode === 'weekly' && (
                  <span className="font-medium text-[10px] text-teal-800 opacity-80">
                    میانگین روزانه: {formatTimeBlock(Math.round(profMins / elapsedDays))}
                  </span>
                )}
                <span className="font-bold text-sm text-teal-800">{formatTimeBlock(profMins)}</span>
              </div>`;
const profMinsHtmlNew = `              <div className="flex items-center gap-3">
                {reportMode === 'weekly' && (
                  <span className="font-medium text-[10px] text-teal-800 opacity-80">
                    میانگین روزانه: {formatTimeBlock(Math.round(elapsedProfMins / elapsedDays))}
                  </span>
                )}
                <span className="font-bold text-sm text-teal-800">{formatTimeBlock(profMins)}</span>
              </div>`;
code = code.replace(profMinsHtmlOld, profMinsHtmlNew);

// 7. Update uncatMins usage
const uncatMinsHtmlOld = `              <div className="flex items-center gap-3">
                {reportMode === 'weekly' && (
                  <span className="font-medium text-[10px] text-gray-700 opacity-80">
                    میانگین روزانه: {formatTimeBlock(Math.round(uncatMins / elapsedDays))}
                  </span>
                )}
                <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
              </div>`;
const uncatMinsHtmlNew = `              <div className="flex items-center gap-3">
                {reportMode === 'weekly' && (
                  <span className="font-medium text-[10px] text-gray-700 opacity-80">
                    میانگین روزانه: {formatTimeBlock(Math.round(elapsedUncatMins / elapsedDays))}
                  </span>
                )}
                <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
              </div>`;
code = code.replace(uncatMinsHtmlOld, uncatMinsHtmlNew);

// 8. Top section globalTotalMins & untrackedMins avg
const topStatsOld = `            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1">میانگین روز: {formatTimeBlock(Math.round(globalTotalMins / elapsedDays))}</div>
            )}
          </div>
          <div className="flex-1 bg-[#FAFAFA] p-2 rounded border border-[#EEE] text-center shadow-sm opacity-80">
            <div className="text-[#888] font-bold uppercase mb-0.5">خالی / پایش نشده</div>
            <div className="text-[#888] font-bold text-xs">{formatTimeBlock(untrackedMins)}</div>
            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1">میانگین روز: {formatTimeBlock(Math.round(untrackedMins / elapsedDays))}</div>
            )}`;
const topStatsNew = `            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1">میانگین روز: {formatTimeBlock(Math.round(elapsedGlobalTotalMins / elapsedDays))}</div>
            )}
          </div>
          <div className="flex-1 bg-[#FAFAFA] p-2 rounded border border-[#EEE] text-center shadow-sm opacity-80">
            <div className="text-[#888] font-bold uppercase mb-0.5">خالی / پایش نشده</div>
            <div className="text-[#888] font-bold text-xs">{formatTimeBlock(untrackedMins)}</div>
            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1">میانگین روز: {formatTimeBlock(Math.round(((elapsedDays * 24 * 60) - elapsedGlobalTotalMins) / elapsedDays))}</div>
            )}`;
code = code.replace(topStatsOld, topStatsNew);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
