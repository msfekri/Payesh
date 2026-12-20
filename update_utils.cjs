const fs = require('fs');
let utils = fs.readFileSync('src/lib/utils.ts', 'utf-8');
if (!utils.includes('toPersianDigits')) {
  utils += `\nexport function toPersianDigits(num: string | number): string {\n  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];\n  return num.toString().replace(/\\d/g, x => persianDigits[parseInt(x)]);\n}\n`;
  fs.writeFileSync('src/lib/utils.ts', utils);
}
