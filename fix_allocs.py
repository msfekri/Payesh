with open('src/store.ts', 'r') as f:
    content = f.read()

content = content.replace("allocations: {} }]", "allocations: [] }]")

with open('src/store.ts', 'w') as f:
    f.write(content)

with open('src/components/AnnualProjectsTab.tsx', 'r') as f:
    content = f.read()

content = content.replace("allocations: {}", "allocations: []")

with open('src/components/AnnualProjectsTab.tsx', 'w') as f:
    f.write(content)
