with open('src/pages/SettingsPage.tsx', 'r') as f:
    content = f.read()

content = content.replace(
"  const { resetStore, importData } = store;",
"  const { resetStore, importData, weeklyRoutines, deleteWeeklyRoutine } = store;"
)

with open('src/pages/SettingsPage.tsx', 'w') as f:
    f.write(content)
