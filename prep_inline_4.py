import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            resetTaskForm();
                            setCategoryId(cat.id);
                            setParentId(null);
                            setActiveTab(activeTab); // Keep current tab (routine or task)
                            setIsFormOpen(true);
                          }}
                          className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                          title="افزودن تسک در این دسته"
                        >"""

replace = """                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setInlineAddState({ parentId: null, categoryId: cat.id, type: 'category' });
                          }}
                          className="p-1 hover:bg-black/5 rounded text-[#888] transition-colors"
                          title="افزودن تسک در این دسته"
                        >"""

if target in content:
    content = content.replace(target, replace)
    print("Category add updated")
else:
    print("Category add not found")

# Insert InlineTaskInput into category rendering
target_cat_tasks = """                    {!isCatCollapsed && catTasks.map(task => renderTaskNode(task, 0, theme))}
                  </div>"""

replace_cat_tasks = """                    {!isCatCollapsed && catTasks.map(task => renderTaskNode(task, 0, theme))}
                    {!isCatCollapsed && inlineAddState?.type === 'category' && inlineAddState.categoryId === cat.id && (
                      <div className="mt-2">
                        <InlineTaskInput onSubmit={(t) => { handleInlineAdd(t, null, cat.id); setInlineAddState(null); }} onCancel={() => setInlineAddState(null)} />
                      </div>
                    )}
                  </div>"""

if target_cat_tasks in content:
    content = content.replace(target_cat_tasks, replace_cat_tasks)
    print("Category inline render updated")
else:
    print("Category inline render not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
