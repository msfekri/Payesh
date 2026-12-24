// Pure slot-level merge & idempotent delta helpers for Payesh Sync v2.
// Prevents editing hour 10 on mobile and hour 16 on Windows from overwriting each other.

import type { DayPlan, DaySection, Slot } from '../store';

const DEVICE_CLIENT_ID_KEY = 'payesh-device-client-id-v1';

let cachedClientId: string | null = null;

/**
 * Persistent unique ID for this browser/device instance so Supabase Realtime
 * cleanly skips echoed events originated by this exact device.
 */
export function getDeviceClientId(): string {
  if (cachedClientId) return cachedClientId;
  try {
    const existing = localStorage.getItem(DEVICE_CLIENT_ID_KEY);
    if (existing && existing.length >= 8) {
      cachedClientId = existing;
      return existing;
    }
    const created = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_CLIENT_ID_KEY, created);
    cachedClientId = created;
    return created;
  } catch {
    cachedClientId = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    return cachedClientId;
  }
}

const DEFAULT_SECTION_NAMES = ['صبح', 'ظهر', 'عصر', 'شب'];

export function generateDefaultDaySections(date: string): DayPlan {
  const sections: DaySection[] = [];
  for (let i = 0; i < 4; i++) {
    const startHour = i * 6;
    const slots: Slot[] = [];
    for (let h = startHour; h < startHour + 6; h++) {
      slots.push({ id: `slot-${date}-${h}-0`, hour: h, isCompleted: false });
      slots.push({ id: `slot-${date}-${h}-1`, hour: h, isCompleted: false });
    }
    sections.push({
      id: `sec-${i}`,
      name: DEFAULT_SECTION_NAMES[i] || `بخش ${i + 1}`,
      slots,
    });
  }
  return { date, sections };
}

function parseTs(val?: string | number): number {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const ms = Date.parse(val);
  return Number.isFinite(ms) ? ms : 0;
}

function isSlotPopulated(slot?: Slot): boolean {
  if (!slot) return false;
  return Boolean(
    slot.plannedTaskId ||
      slot.executedTaskId ||
      slot.plannedMinutes ||
      slot.timeSpentMinutes ||
      slot.isCompleted ||
      slot.quality
  );
}

/**
 * Merges two DayPlans at the individual SLOT level instead of overwriting the whole day!
 * - If mobile edited hour 10 and Windows edited hour 16, BOTH changes survive.
 * - If both edited the exact same slot.id, the newer slot.updatedAt (falling back to day updatedAt) wins.
 * - Preserves routineInstances and dismissedRoutineTaskIds by union.
 */
export function mergeDayPlanSlots(
  local: DayPlan,
  cloud: DayPlan,
  deletedSlotTimes: Record<string, number> = {}
): { merged: DayPlan; localWonAny: boolean } {
  const localDayTs = parseTs(local.updatedAt);
  const cloudDayTs = parseTs(cloud.updatedAt);
  let localWonAny = false;

  const sectionIds = new Set<string>([
    ...(local.sections || []).map((s) => s.id),
    ...(cloud.sections || []).map((s) => s.id),
  ]);

  const localSecMap = new Map((local.sections || []).map((s) => [s.id, s]));
  const cloudSecMap = new Map((cloud.sections || []).map((s) => [s.id, s]));

  const mergedSections: DaySection[] = Array.from(sectionIds)
    .sort((a, b) => a.localeCompare(b))
    .map((secId) => {
      const lSec = localSecMap.get(secId);
      const cSec = cloudSecMap.get(secId);
      if (lSec && !cSec) {
        localWonAny = true;
        return lSec;
      }
      if (cSec && !lSec) return cSec;
      const baseSec = (cSec || lSec)!;
      if (!lSec || !cSec) return baseSec;

      const lSlotMap = new Map((lSec.slots || []).map((sl) => [sl.id, sl]));
      const cSlotMap = new Map((cSec.slots || []).map((sl) => [sl.id, sl]));
      const allSlotIds = new Set<string>([
        ...(lSec.slots || []).map((sl) => sl.id),
        ...(cSec.slots || []).map((sl) => sl.id),
      ]);

      const mergedSlots: Slot[] = [];
      allSlotIds.forEach((slotId) => {
        const lSlot = lSlotMap.get(slotId);
        const cSlot = cSlotMap.get(slotId);
        const delKey = `${local.date}:${secId}:${slotId}`;
        const delAt = deletedSlotTimes[delKey] || deletedSlotTimes[slotId] || 0;

        if (lSlot && !cSlot) {
          const lTs = parseTs(lSlot.updatedAt) || localDayTs;
          if (delAt && delAt >= lTs) return;
          mergedSlots.push(lSlot);
          localWonAny = true;
          return;
        }
        if (cSlot && !lSlot) {
          const cTs = parseTs(cSlot.updatedAt) || cloudDayTs;
          if (delAt && delAt >= cTs) return;
          mergedSlots.push(cSlot);
          return;
        }
        if (lSlot && cSlot) {
          const lTs = parseTs(lSlot.updatedAt) || localDayTs;
          const cTs = parseTs(cSlot.updatedAt) || cloudDayTs;
          if (delAt && delAt >= lTs && delAt >= cTs) return;

          if (JSON.stringify(lSlot) === JSON.stringify(cSlot)) {
            mergedSlots.push(lSlot);
            return;
          }

          const lPop = isSlotPopulated(lSlot);
          const cPop = isSlotPopulated(cSlot);
          if (parseTs(lSlot.updatedAt) !== parseTs(cSlot.updatedAt)) {
            if (lTs > cTs) {
              mergedSlots.push(lSlot);
              localWonAny = true;
            } else {
              mergedSlots.push(cSlot);
            }
          } else if (lPop && !cPop && localDayTs >= cloudDayTs) {
            mergedSlots.push(lSlot);
            localWonAny = true;
          } else if (cPop && !lPop && cloudDayTs >= localDayTs) {
            mergedSlots.push(cSlot);
          } else if (localDayTs > cloudDayTs) {
            mergedSlots.push(lSlot);
            localWonAny = true;
          } else {
            mergedSlots.push(cSlot);
          }
        }
      });

      mergedSlots.sort((a, b) => (a.hour ?? 0) - (b.hour ?? 0));

      return {
        ...baseSec,
        name: localDayTs > cloudDayTs ? lSec.name || cSec.name : cSec.name || lSec.name,
        slots: mergedSlots,
      };
    });

  // Union routineInstances by id
  const riMap = new Map<string, any>();
  (cloud.routineInstances || []).forEach((r) => riMap.set(r.id, r));
  (local.routineInstances || []).forEach((r) => {
    if (!riMap.has(r.id)) {
      riMap.set(r.id, r);
      localWonAny = true;
    }
  });

  // Union dismissedRoutineTaskIds
  const dismissedSet = new Set<string>([
    ...(cloud.dismissedRoutineTaskIds || []),
    ...(local.dismissedRoutineTaskIds || []),
  ]);

  const bestTs = new Date(Math.max(localDayTs, cloudDayTs, Date.now())).toISOString();
  return {
    merged: {
      date: local.date,
      sections: mergedSections,
      routineInstances: riMap.size > 0 ? Array.from(riMap.values()) : undefined,
      dismissedRoutineTaskIds: dismissedSet.size > 0 ? Array.from(dismissedSet) : undefined,
      updatedAt: localWonAny ? bestTs : cloud.updatedAt || bestTs,
    },
    localWonAny,
  };
}

export interface SlotDelta {
  date: string;
  sectionId: string;
  slotId: string;
  op: 'upsert' | 'delete';
  slot?: Slot;
  updatedAt: string;
}

/**
 * Computes exact slot-level differences between two DayPlan snapshots.
 */
export function diffDayPlanSlots(
  date: string,
  prevPlan: DayPlan | undefined,
  nextPlan: DayPlan,
  nowIso: string
): SlotDelta[] {
  const deltas: SlotDelta[] = [];
  const prevMap = new Map<string, { sectionId: string; slot: Slot }>();
  const nextMap = new Map<string, { sectionId: string; slot: Slot }>();

  (prevPlan?.sections || []).forEach((sec) => {
    (sec.slots || []).forEach((slot) => prevMap.set(slot.id, { sectionId: sec.id, slot }));
  });
  (nextPlan?.sections || []).forEach((sec) => {
    (sec.slots || []).forEach((slot) => nextMap.set(slot.id, { sectionId: sec.id, slot }));
  });

  nextMap.forEach(({ sectionId, slot }, slotId) => {
    const prev = prevMap.get(slotId);
    if (!prev || prev.slot !== slot) {
      deltas.push({
        date,
        sectionId,
        slotId,
        op: 'upsert',
        slot: { ...slot, updatedAt: slot.updatedAt || nowIso },
        updatedAt: slot.updatedAt || nowIso,
      });
    }
  });

  prevMap.forEach(({ sectionId }, slotId) => {
    if (!nextMap.has(slotId)) {
      deltas.push({
        date,
        sectionId,
        slotId,
        op: 'delete',
        updatedAt: nowIso,
      });
    }
  });

  return deltas;
}

/**
 * Applies a single slot-level delta event idempotently to a DayPlan.
 */
export function applySlotDelta(
  existingPlan: DayPlan | undefined,
  delta: SlotDelta
): DayPlan {
  const basePlan = existingPlan || generateDefaultDaySections(delta.date);
  const deltaTs = parseTs(delta.updatedAt);

  let foundSection = false;
  const sections: DaySection[] = basePlan.sections.map((sec) => {
    if (sec.id !== delta.sectionId) return sec;
    foundSection = true;

    if (delta.op === 'delete') {
      return {
        ...sec,
        slots: sec.slots.filter((s) => s.id !== delta.slotId),
      };
    }

    if (!delta.slot) return sec;
    const idx = sec.slots.findIndex((s) => s.id === delta.slotId);
    if (idx === -1) {
      const nextSlots = [...sec.slots, { ...delta.slot, updatedAt: delta.updatedAt }];
      nextSlots.sort((a, b) => (a.hour ?? 0) - (b.hour ?? 0));
      return { ...sec, slots: nextSlots };
    }
    const existingTs = parseTs(sec.slots[idx].updatedAt);
    if (existingTs && deltaTs && existingTs > deltaTs) {
      return sec; // Ignore older out-of-order delta
    }
    const nextSlots = [...sec.slots];
    nextSlots[idx] = { ...delta.slot, updatedAt: delta.updatedAt };
    return { ...sec, slots: nextSlots };
  });

  if (!foundSection && delta.op === 'upsert' && delta.slot) {
    const idx = Number(delta.sectionId.replace('sec-', '')) || 0;
    sections.push({
      id: delta.sectionId,
      name: DEFAULT_SECTION_NAMES[idx] || `بخش ${idx + 1}`,
      slots: [{ ...delta.slot, updatedAt: delta.updatedAt }],
    });
  }

  return {
    ...basePlan,
    sections,
    updatedAt:
      parseTs(basePlan.updatedAt) > deltaTs ? basePlan.updatedAt : delta.updatedAt,
  };
}
