const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

code = code.replace(
`      if (filterCategory !== 'all' && t.categoryId !== filterCategory && t.categoryId !== null) return false;`,
`      if (filterCategory !== 'all' && filterCategory !== 'null' && t.categoryId !== filterCategory) return false;`
);

fs.writeFileSync('src/pages/TasksPage.tsx', code);
