const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const idx1 = code.indexOf('          </div>\n        ) : (\n                              <span className="text-[10px] text-[#E0E0E0]">-</span>');

if (idx1 !== -1) {
    const endStr = '          </div>\n        ) : (';
    const idx2 = code.indexOf(endStr, idx1 + 10);
    if (idx2 !== -1) {
       code = code.substring(0, idx1 + 29) + code.substring(idx2 + endStr.length);
       fs.writeFileSync('src/pages/PlannerPage.tsx', code);
       console.log('Fixed');
    } else {
       console.log('idx2 not found');
    }
} else {
    console.log('idx1 not found');
}
