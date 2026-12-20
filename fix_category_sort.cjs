const fs = require('fs');
let code = fs.readFileSync('src/store.ts', 'utf-8');

code = code.replace(
"export const generateEmptySections = (): DaySection[] => {",
`export const categorySortOrder: Record<string, number> = {
  scientific: 1,
  work: 2,
  general: 3,
  personal: 4,
  waste: 5
};

export const generateEmptySections = (): DaySection[] => {`
);

fs.writeFileSync('src/store.ts', code);
