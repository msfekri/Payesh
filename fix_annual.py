with open('src/store.ts', 'r') as f:
    content = f.read()

interfaces = """export interface WeeklyAllocation {
  weekIndex: number;
  hours: number;
}

export interface AnnualProject {
  id: string;
  name: string;
  categoryId: string;
  startDate: string;
  targetHours: number;
  allocations: WeeklyAllocation[];
  completedHours?: number;
}
"""

content = content.replace("export interface WeeklyRoutine {", interfaces + "export interface WeeklyRoutine {")

with open('src/store.ts', 'w') as f:
    f.write(content)
