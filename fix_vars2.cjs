const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const regex = /const elapsedSciMins = getCatGroupMins\(\['scientific'\], adjElapsedTaskMins\);\n\s*const elapsedWorkMins = getCatGroupMins\(\['work'\], adjElapsedTaskMins\);\n\s*const elapsedProfMins = elapsedSciMins \+ elapsedWorkMins;\n\s*const elapsedGenMins = getCatGroupMins\(\['general'\], adjElapsedTaskMins\);\n\s*const elapsedPerMins = getCatGroupMins\(\['personal'\], adjElapsedTaskMins\);\n\s*const elapsedSleepMins = getCatGroupMins\(\['sleep'\], adjElapsedTaskMins\);\n\s*const elapsedWasMins = getCatGroupMins\(\['waste'\], adjElapsedTaskMins\);\n\s*const uncatRoots = rootTasks\.filter\(t => !t\.categoryId\);\n\s*const uncatMins = uncatRoots\.reduce\(\(sum, r\) => sum \+ getRecursiveMins\(r\.id, currentTaskMins\), 0\);\n\s*const elapsedUncatMins = uncatRoots\.reduce\(\(sum, r\) => sum \+ getRecursiveMins\(r\.id, adjElapsedTaskMins\), 0\);/;

const newStr = `    const elapsedSciMins = getCatGroupMins(['scientific'], adjElapsedTaskMins);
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

if(code.match(regex)) {
  code = code.replace(regex, newStr);
  fs.writeFileSync('src/pages/ReportsPage.tsx', code);
  console.log("Success");
} else {
  console.log("Not found");
}
