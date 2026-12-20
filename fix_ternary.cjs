const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// I need to add `)}` right before `</div>` at the end of `<div className="p-4 space-y-4">`.
// Looking at line 440/441:
const regex = /<\/div>\n\s*<\/div>\n\s*<DatePickerModal/;
code = code.replace(regex, `</div>\n        )}\n      </div>\n\n      <DatePickerModal`);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
