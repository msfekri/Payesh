const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// Sort children in renderTaskRow
const oldChildren = `    const children = childrenMap[taskId] || [];`;
const newChildren = `    const children = [...(childrenMap[taskId] || [])].sort((a, b) => getRecursiveMins(b.id, currentTaskMins) - getRecursiveMins(a.id, currentTaskMins));`;
code = code.replace(oldChildren, newChildren);

// Sort catRoots in renderCategoryBlock
const oldCatRootsRender = `            {catRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0, new Set(), theme))}`;
const newCatRootsRender = `            {[...catRoots].sort((a, b) => getRecursiveMins(b.id, currentTaskMins) - getRecursiveMins(a.id, currentTaskMins)).map(t => renderTaskRow(t.id, currentTaskMins, 0, new Set(), theme))}`;
code = code.replace(oldCatRootsRender, newCatRootsRender);

// Sort uncatRoots rendering
const oldUncatRootsRender = `                    {uncatRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0))}`;
const newUncatRootsRender = `                    {[...uncatRoots].sort((a, b) => getRecursiveMins(b.id, currentTaskMins) - getRecursiveMins(a.id, currentTaskMins)).map(t => renderTaskRow(t.id, currentTaskMins, 0))}`;
code = code.replace(oldUncatRootsRender, newUncatRootsRender);

// Sort categories in renderGroup
const oldRenderGroupCats = `{categories.filter(c => types.includes(c.type)).map(cat => renderCategoryBlock(cat, currentTaskMins))}`;
const newRenderGroupCats = `{categories.filter(c => types.includes(c.type))
                .sort((a, b) => {
                  const getCatMins = (catId) => rootTasks.filter(t => t.categoryId === catId).reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
                  return getCatMins(b.id) - getCatMins(a.id);
                })
                .map(cat => renderCategoryBlock(cat, currentTaskMins))}`;
code = code.replace(oldRenderGroupCats, newRenderGroupCats);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
