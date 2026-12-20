import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Category drop indicator
cat_target = """className={cn("flex items-center justify-between px-1 mb-2 border-b border-gray-100 pb-2 hover:bg-[#FAFAFA] rounded transition-colors", 
                        dropTargetId === cat.id ? "bg-blue-50 ring-2 ring-blue-500" : ""
                      )}"""

cat_replace = """className={cn("flex items-center justify-between px-1 mb-2 border-b border-gray-100 pb-2 hover:bg-[#FAFAFA] rounded transition-all duration-200", 
                        dropTargetId === cat.id ? "bg-blue-50 ring-2 ring-blue-500 scale-[1.01] px-3" : ""
                      )}"""
if cat_target in content:
    content = content.replace(cat_target, cat_replace)

# Uncategorized drop indicator
uncat_target = """className={cn("bg-[#FAFAFA] rounded-t-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[#F5F5F5] transition-colors",
                    dropTargetId === 'uncategorized' ? "bg-blue-50 ring-2 ring-blue-500" : ""
                  )}"""

uncat_replace = """className={cn("bg-[#FAFAFA] rounded-t-lg px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[#F5F5F5] transition-all duration-200",
                    dropTargetId === 'uncategorized' ? "bg-blue-50 ring-2 ring-blue-500 scale-[1.01]" : ""
                  )}"""
if uncat_target in content:
    content = content.replace(uncat_target, uncat_replace)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
