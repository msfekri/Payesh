with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

content = content.replace("useStore.getState().dayPlans", "dayPlans")

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
