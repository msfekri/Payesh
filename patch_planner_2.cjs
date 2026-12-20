const fs = require('fs');

let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// Change the outer div
code = code.replace(
  /<div key=\{hourStr\} className="flex border-b border-\[#EEEEEE\] last:border-0 relative">/,
  `{
    const hourBgClass = getHourColorClass(slots);
    return (
  <div key={hourStr} className={cn("flex border-b border-[#EEEEEE] last:border-0 relative", hourBgClass)}>`
);

// Close the wrapper brace after the outer div block ends
// We know it returns `<div key={hourStr}...` and the `return (` was already above.
// Oh wait, the previous code had `return (` inside the map.
// Let's see:
