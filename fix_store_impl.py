with open('src/store.ts', 'r') as f:
    content = f.read()

addition = """
      addWeeklyRoutine: (routine) => set((state) => ({
        weeklyRoutines: [...(state.weeklyRoutines || []), { ...routine, id: `wr-${Date.now()}` }]
      })),
      deleteWeeklyRoutine: (id) => set((state) => ({
        weeklyRoutines: (state.weeklyRoutines || []).filter(r => r.id !== id)
      })),
"""

if "addWeeklyRoutine: (routine) => set" not in content:
    content = content.replace("      resetStore: () => set(() => ({", addition + "      resetStore: () => set(() => ({\n        weeklyRoutines: [],")

with open('src/store.ts', 'w') as f:
    f.write(content)
