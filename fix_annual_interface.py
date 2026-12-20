with open('src/store.ts', 'r') as f:
    content = f.read()

content = content.replace(
"""export interface AnnualProject {
  id: string;
  name: string;
  categoryId: string;
  startDate: string;
  targetHours: number;
  overallGoal?: number;
  allocations: WeeklyAllocation[];
  completedHours?: number;
}""",
"""export interface AnnualProject {
  id: string;
  name?: string;
  categoryId: string;
  startDate?: string;
  targetHours: number;
  overallGoal?: number;
  allocations: WeeklyAllocation[];
  completedHours?: number;
}"""
)

with open('src/store.ts', 'w') as f:
    f.write(content)
