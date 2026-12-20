const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

code = code.replace(
  `                })}
           )}
        </div>`,
  `                })}
             </div>
           )}
        </div>`
);
fs.writeFileSync('src/pages/PlannerPage.tsx', code);
console.log('Restored div');
