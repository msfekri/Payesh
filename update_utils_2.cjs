const fs = require('fs');
let code = fs.readFileSync('src/lib/utils.ts', 'utf-8');
code = code.replace(
  "return `${j.jy}/${j.jm.toString().padStart(2, '0')}/${j.jd.toString().padStart(2, '0')}`;",
  "return toPersianDigits(`${j.jy}/${j.jm.toString().padStart(2, '0')}/${j.jd.toString().padStart(2, '0')}`);"
);
fs.writeFileSync('src/lib/utils.ts', code);
