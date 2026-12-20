with open('src/store.ts', 'r') as f:
    content = f.read()

content = content.replace("      dayPlans: {},", "      dayPlans: {},\n      weeklyRoutines: [],")

with open('src/store.ts', 'w') as f:
    f.write(content)
