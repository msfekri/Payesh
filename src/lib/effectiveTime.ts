import { DayPlan, Task, Category } from '../store';

export function getAdjustedDayMins(
  plan: DayPlan,
  tasks: Task[],
  categories: Category[]
) {
  // 1. Executed Task Adjustments
  let totalBonus = 0;
  const profExecutions: { slotId: string; taskId: string; mins: number; bonus: number }[] = [];
  const sideExecutions: { slotId: string; taskId: string; mins: number; deducted: number }[] = [];
  const slotAdjustments: Record<string, number> = {};

  const getRootId = (t: Task): Task => {
    if (!t.parentId) return t;
    const p = tasks.find(x => x.id === t.parentId);
    return p ? getRootId(p) : t;
  };

  plan.sections.forEach(sec => {
    sec.slots.forEach(slot => {
      const isDone = slot.isCompleted || !!slot.executedTaskId;
      const mins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);

      if (isDone && mins > 0 && slot.executedTaskId) {
        const task = tasks.find(t => t.id === slot.executedTaskId);
        if (!task) return;

        if (task.isSideTask) {
          sideExecutions.push({ slotId: slot.id, taskId: slot.executedTaskId, mins, deducted: 0 });
        } else {
          const root = getRootId(task);
          const cat = categories.find(c => c.id === root.categoryId);
          if (cat && (cat.type === 'scientific' || cat.type === 'work')) {
            const bonus = Math.round(mins * 0.2);
            totalBonus += bonus;
            profExecutions.push({ slotId: slot.id, taskId: slot.executedTaskId, mins, bonus });
            slotAdjustments[slot.id] = mins + bonus;
          } else {
            slotAdjustments[slot.id] = mins;
          }
        }
      }
    });
  });

  let remainingBonus = totalBonus;
  sideExecutions.forEach(exec => {
    if (remainingBonus <= 0) {
      slotAdjustments[exec.slotId] = exec.mins;
      return;
    }

    if (exec.mins >= remainingBonus) {
      exec.deducted = remainingBonus;
      slotAdjustments[exec.slotId] = exec.mins - remainingBonus;
      remainingBonus = 0;
    } else {
      exec.deducted = exec.mins;
      slotAdjustments[exec.slotId] = 0;
      remainingBonus -= exec.mins;
    }
  });

  const adjustedTaskMins: Record<string, number> = {};
  plan.sections.forEach(sec => {
    sec.slots.forEach(slot => {
      const isDone = slot.isCompleted || !!slot.executedTaskId;
      if (isDone && slot.executedTaskId) {
        const adjustedMins = slotAdjustments[slot.id] || 0;
        if (adjustedMins > 0) {
          adjustedTaskMins[slot.executedTaskId] = (adjustedTaskMins[slot.executedTaskId] || 0) + adjustedMins;
        }
      }
    });
  });

  // 2. Planned Task Adjustments (Task 1: 1.2x for work/scientific categories, deduct side tasks)
  let plannedTotalBonus = 0;
  const profPlanned: { slotId: string; taskId: string; mins: number; bonus: number }[] = [];
  const sidePlanned: { slotId: string; taskId: string; mins: number; deducted: number }[] = [];
  const slotPlannedAdjustments: Record<string, number> = {};

  plan.sections.forEach(sec => {
    sec.slots.forEach(slot => {
      if (slot.plannedTaskId) {
        const hourSlots = sec.slots.filter(s => s.hour === slot.hour);
        const plannedSlots = hourSlots.filter(s => !!s.plannedTaskId);
        const count = plannedSlots.length;
        let baseMins = 0;
        if (slot.plannedMinutes && slot.plannedMinutes > 0) {
          baseMins = slot.plannedMinutes;
        } else if (count <= 1) {
          baseMins = 60;
        } else {
          const slotIdx = plannedSlots.findIndex(s => s.id === slot.id);
          const idx = slotIdx >= 0 ? slotIdx : 0;
          const explicitCustomMins = plannedSlots.reduce((sum, s) => sum + (s.plannedMinutes || 0), 0);
          const unassignedCount = plannedSlots.filter(s => !s.plannedMinutes).length;
          if (explicitCustomMins > 0 && explicitCustomMins < 60 && unassignedCount === 1) {
            baseMins = 60 - explicitCustomMins;
          } else if (count === 2) {
            baseMins = idx === 0 ? 40 : 20;
          } else if (count === 3) {
            baseMins = idx === 0 ? 30 : 15;
          } else {
            baseMins = Math.floor(60 / count);
          }
        }

        if (baseMins > 0) {
          const task = tasks.find(t => t.id === slot.plannedTaskId);
          if (!task) {
            slotPlannedAdjustments[slot.id] = baseMins;
            return;
          }

          if (task.isSideTask) {
            sidePlanned.push({ slotId: slot.id, taskId: slot.plannedTaskId, mins: baseMins, deducted: 0 });
          } else {
            const root = getRootId(task);
            const cat = categories.find(c => c.id === root.categoryId);
            if (cat && (cat.type === 'scientific' || cat.type === 'work')) {
              const bonus = Math.round(baseMins * 0.2);
              plannedTotalBonus += bonus;
              profPlanned.push({ slotId: slot.id, taskId: slot.plannedTaskId, mins: baseMins, bonus });
              slotPlannedAdjustments[slot.id] = baseMins + bonus;
            } else {
              slotPlannedAdjustments[slot.id] = baseMins;
            }
          }
        }
      }
    });
  });

  let remainingPlannedBonus = plannedTotalBonus;
  sidePlanned.forEach(item => {
    if (remainingPlannedBonus <= 0) {
      slotPlannedAdjustments[item.slotId] = item.mins;
      return;
    }
    if (item.mins >= remainingPlannedBonus) {
      item.deducted = remainingPlannedBonus;
      slotPlannedAdjustments[item.slotId] = item.mins - remainingPlannedBonus;
      remainingPlannedBonus = 0;
    } else {
      item.deducted = item.mins;
      slotPlannedAdjustments[item.slotId] = 0;
      remainingPlannedBonus -= item.mins;
    }
  });

  const adjustedPlannedTaskMins: Record<string, number> = {};
  plan.sections.forEach(sec => {
    sec.slots.forEach(slot => {
      if (slot.plannedTaskId) {
        const adjustedMins = slotPlannedAdjustments[slot.id] || 0;
        if (adjustedMins > 0) {
          adjustedPlannedTaskMins[slot.plannedTaskId] = (adjustedPlannedTaskMins[slot.plannedTaskId] || 0) + adjustedMins;
        }
      }
    });
  });

  return { slotAdjustments, adjustedTaskMins, slotPlannedAdjustments, adjustedPlannedTaskMins };
}
