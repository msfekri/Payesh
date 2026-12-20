import re

with open('src/store.ts', 'r') as f:
    content = f.read()

target = """    estRanges?: string[];
    dateRange: { from: string | null; to: string | null };"""

replace = """    estRanges?: string[];
    sideTasks?: string[];
    dateRange: { from: string | null; to: string | null };"""

if target in content:
    content = content.replace(target, replace)
    print("Store updated")
else:
    print("Store target not found")

with open('src/store.ts', 'w') as f:
    f.write(content)
