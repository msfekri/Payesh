const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const oldRenderTree = `    const renderTree = (currentTaskMins: Record<string, number>, totalMins: number) => {
    if (totalMins === 0) {
      return (
        <div className="text-center py-8 text-[#AAA] border border-dashed border-[#CCC] rounded mt-2 text-xs">
          فعالیتی در این بخش ثبت نشده است.
        </div>
      );
    }

    const getCatGroupMins = (types: string[], sourceMins = currentTaskMins) => {`;

const newRenderTree = `    const renderTree = (rawTaskMins: Record<string, number>, totalMins: number, rawElapsedTaskMins: Record<string, number> = elapsedTaskMins) => {
    if (totalMins === 0) {
      return (
        <div className="text-center py-8 text-[#AAA] border border-dashed border-[#CCC] rounded mt-2 text-xs">
          فعالیتی در این بخش ثبت نشده است.
        </div>
      );
    }
    
    const currentTaskMins = adjustMinsForSideTasks(rawTaskMins);
    const adjElapsedTaskMins = adjustMinsForSideTasks(rawElapsedTaskMins);

    const getCatGroupMins = (types: string[], sourceMins = currentTaskMins) => {`;
code = code.replace(oldRenderTree, newRenderTree);

// Fix elapsed calls in getCatGroupMins calls inside renderTree:
const callsOld = `    const elapsedSciMins = getCatGroupMins(['scientific'], elapsedTaskMins);
    const elapsedWorkMins = getCatGroupMins(['work'], elapsedTaskMins);
    const elapsedProfMins = elapsedSciMins + elapsedWorkMins;
    const elapsedGenMins = getCatGroupMins(['general'], elapsedTaskMins);
    const elapsedPerMins = getCatGroupMins(['personal'], elapsedTaskMins);
    const elapsedSleepMins = getCatGroupMins(['sleep'], elapsedTaskMins);
    const elapsedWasMins = getCatGroupMins(['waste'], elapsedTaskMins);

    const uncatRoots = rootTasks.filter(t => !t.categoryId);
    const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    const elapsedUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, elapsedTaskMins), 0);`;

const callsNew = `    const elapsedSciMins = getCatGroupMins(['scientific'], adjElapsedTaskMins);
    const elapsedWorkMins = getCatGroupMins(['work'], adjElapsedTaskMins);
    const elapsedProfMins = elapsedSciMins + elapsedWorkMins;
    const elapsedGenMins = getCatGroupMins(['general'], adjElapsedTaskMins);
    const elapsedPerMins = getCatGroupMins(['personal'], adjElapsedTaskMins);
    const elapsedSleepMins = getCatGroupMins(['sleep'], adjElapsedTaskMins);
    const elapsedWasMins = getCatGroupMins(['waste'], adjElapsedTaskMins);

    const uncatRoots = rootTasks.filter(t => !t.categoryId);
    const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    const elapsedUncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, adjElapsedTaskMins), 0);`;
code = code.replace(callsOld, callsNew);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
