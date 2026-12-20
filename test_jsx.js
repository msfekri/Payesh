import fs from 'fs';
const code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');
const lines = code.split('\n');
let opened = 0;
for(let i=0; i<lines.length; i++) {
  const line = lines[i];
  const o = (line.match(/<div/g) || []).length;
  const c = (line.match(/<\/div/g) || []).length;
  opened += o - c;
  if (i > 370 && i < 550) {
    console.log(i + 1, opened, line);
  }
}
