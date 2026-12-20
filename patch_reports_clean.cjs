const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const regex = /const adjustMinsForSideTasks = \([\s\S]*?const getRecursiveMins =/m;
code = code.replace(regex, "const getRecursiveMins =");

const oldRenderTreeStart = `    const renderTree = (rawTaskMins: Record<string, number>, totalMins: number, rawElapsedTaskMins: Record<string, number> = elapsedTaskMins) => {
    if (totalMins === 0) {
      return (
        <div className="text-center py-8 text-[#AAA] border border-dashed border-[#CCC] rounded mt-2 text-xs">
          فعالیتی در این بخش ثبت نشده است.
        </div>
      );
    }
    
    const currentTaskMins = adjustMinsForSideTasks(rawTaskMins);
    const adjElapsedTaskMins = adjustMinsForSideTasks(rawElapsedTaskMins);`;

const newRenderTreeStart = `    const renderTree = (currentTaskMins: Record<string, number>, totalMins: number, adjElapsedTaskMins: Record<string, number> = elapsedTaskMins) => {
    if (totalMins === 0) {
      return (
        <div className="text-center py-8 text-[#AAA] border border-dashed border-[#CCC] rounded mt-2 text-xs">
          فعالیتی در این بخش ثبت نشده است.
        </div>
      );
    }`;

code = code.replace(oldRenderTreeStart, newRenderTreeStart);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
