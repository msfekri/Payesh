with open('src/store.ts', 'r') as f:
    content = f.read()

content = content.replace(
"""export interface WeeklyAllocation {
  weekIndex: number;
  hours: number;
}""",
"""export interface WeeklyAllocation {
  weekIndex?: number;
  weekNumber?: number;
  hours: number;
  description?: string;
}"""
)

# Fix duplicate weeklyRoutines
content = content.replace("""        dayPlans: {},
      weeklyRoutines: [],
        annualStartDate: null,""",
"""        dayPlans: {},
        annualStartDate: null,""")

with open('src/store.ts', 'w') as f:
    f.write(content)
