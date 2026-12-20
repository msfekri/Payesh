const fs = require('fs');
let code = fs.readFileSync('src/components/Modals.tsx', 'utf-8');
code = code.replace("              {t}\n            </button>", "              {toPersianDigits(t)}\n            </button>");
fs.writeFileSync('src/components/Modals.tsx', code);
