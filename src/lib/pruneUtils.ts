import type { DayPlan } from '../store';

/**
 * Checks whether a time slot contains any meaningful user data.
 * Empty placeholder slots make up ~35% of historical backups and slow down mobile rendering.
 */
export function isSlotEmpty(slot: {
  plannedTaskId?: string;
  executedTaskId?: string;
  timeSpentMinutes?: number;
  isCompleted?: boolean;
}): boolean {
  return (
    !slot.plannedTaskId &&
    !slot.executedTaskId &&
    !slot.timeSpentMinutes &&
    !slot.isCompleted
  );
}

/**
 * Removes completely empty placeholder slots from dayPlans while keeping non-empty slots
 * and routine instances intact. Returns cleaned map and count of removed slots.
 */
export function pruneEmptyDayPlanSlots(dayPlans: Record<string, DayPlan>): {
  cleaned: Record<string, DayPlan>;
  removedSlots: number;
  removedDays: number;
} {
  const cleaned: Record<string, DayPlan> = {};
  let removedSlots = 0;
  let removedDays = 0;

  for (const [date, plan] of Object.entries(dayPlans || {})) {
    if (!plan) continue;
    let hasAnyData =
      (Array.isArray(plan.routineInstances) && plan.routineInstances.length > 0) ||
      (Array.isArray(plan.dismissedRoutineTaskIds) && plan.dismissedRoutineTaskIds.length > 0);

    const nextSections = (plan.sections || []).map((sec) => {
      const slots = sec.slots || [];
      const kept = slots.filter((sl) => !isSlotEmpty(sl));
      removedSlots += slots.length - kept.length;
      if (kept.length > 0) hasAnyData = true;
      return { ...sec, slots: kept };
    });

    if (hasAnyData) {
      cleaned[date] = { ...plan, sections: nextSections };
    } else {
      removedDays++;
    }
  }

  return { cleaned, removedSlots, removedDays };
}

/**
 * Normalizes Persian text for tolerant matching (Arabic Kaf/Ya, ZWNJ, extra spaces, diacritics).
 */
export function normalizePersianText(input: string): string {
  return (input || '')
    .replace(/\u200c/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Computes a simple similarity score [0..1] between two Persian strings.
 */
export function persianSimilarity(a: string, b: string): number {
  const na = normalizePersianText(a);
  const nb = normalizePersianText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) {
    const ratio = Math.min(na.length, nb.length) / Math.max(na.length, nb.length);
    return Math.max(0.75, ratio);
  }
  const tokensA = new Set(na.split(' ').filter((w) => w.length > 1));
  const tokensB = new Set(nb.split(' ').filter((w) => w.length > 1));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let overlap = 0;
  tokensA.forEach((t) => {
    if (tokensB.has(t)) overlap++;
  });
  return overlap / Math.max(tokensA.size, tokensB.size);
}
