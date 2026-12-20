const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const oldMins = `    const perMins = getCatGroupMins(['personal']);
    const wasMins = getCatGroupMins(['waste']);`;

const newMins = `    const perMins = getCatGroupMins(['personal']);
    const sleepMins = getCatGroupMins(['sleep']);
    const wasMins = getCatGroupMins(['waste']);`;

code = code.replace(oldMins, newMins);

const oldGroups = `        {renderGroup("عمومی", ['general'], genMins, "text-red-800", "bg-red-50", "border-red-300")}
        {renderGroup("شخصی", ['personal'], perMins, "text-yellow-800", "bg-yellow-50", "border-yellow-400")}
        {renderGroup("اتلاف", ['waste'], wasMins, "text-purple-800", "bg-purple-50", "border-purple-300")}`;

const newGroups = `        {renderGroup("عمومی", ['general'], genMins, "text-red-800", "bg-red-50", "border-red-300")}
        {renderGroup("شخصی", ['personal'], perMins, "text-yellow-800", "bg-yellow-50", "border-yellow-400")}
        {renderGroup("خواب", ['sleep'], sleepMins, "text-[#8B4513]", "bg-[#FDF8F5]", "border-[#D2B48C]")}
        {renderGroup("اتلاف", ['waste'], wasMins, "text-purple-800", "bg-purple-50", "border-purple-300")}`;

code = code.replace(oldGroups, newGroups);

const oldToggle = `      allWithChildren['group-general'] = true;
      allWithChildren['group-personal'] = true;
      allWithChildren['group-waste'] = true;`;

const newToggle = `      allWithChildren['group-general'] = true;
      allWithChildren['group-personal'] = true;
      allWithChildren['group-sleep'] = true;
      allWithChildren['group-waste'] = true;`;

code = code.replace(oldToggle, newToggle);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
