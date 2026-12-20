import * as jalaali from 'jalaali-js';
import { toJalaliFromGregorianStr } from './annualWeeks';
import { toPersianDigits } from './utils';

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'seasonal';

export interface TaskRecurrence {
  frequency: RecurrenceFrequency;
  daysOfWeek?: number[]; // 0=شنبه, 1=یکشنبه, 2=دوشنبه, 3=سه‌شنبه, 4=چهارشنبه, 5=پنج‌شنبه, 6=جمعه
  monthlyType?: 'dayOfMonth' | 'firstFriday' | 'lastFriday';
  dayOfMonth?: number; // 1 to 31 in solar calendar
  seasonalType?: 'firstDay' | 'firstFriday'; // In Jalali seasons: 1=Farvardin, 4=Tir, 7=Mehr, 10=Dey
}

export const WEEKDAY_NAMES_FA = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];

/**
 * Returns Iranian week day index (0=شنبه ... 6=جمعه) for a Gregorian date string (YYYY-MM-DD)
 */
export function getIranianDayOfWeek(dateStr: string): number {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const jsDay = d.getDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
  return (jsDay + 1) % 7;
}

/**
 * Checks whether a given Gregorian date string matches a task's recurrence rule in Persian solar calendar.
 */
export function doesDateMatchRecurrence(dateStr: string, recurrence?: TaskRecurrence | null): boolean {
  if (!recurrence || !recurrence.frequency) return false;

  const dayOfWeekIndex = getIranianDayOfWeek(dateStr);
  const { jy, jm, jd } = toJalaliFromGregorianStr(dateStr);

  switch (recurrence.frequency) {
    case 'daily':
      return true;

    case 'weekly': {
      if (!recurrence.daysOfWeek || recurrence.daysOfWeek.length === 0) {
        return false;
      }
      return recurrence.daysOfWeek.includes(dayOfWeekIndex);
    }

    case 'monthly': {
      if (recurrence.monthlyType === 'firstFriday') {
        // Must be Friday (dayOfWeekIndex === 6) and fall within the first 7 days of the Persian month
        return dayOfWeekIndex === 6 && jd >= 1 && jd <= 7;
      }
      if (recurrence.monthlyType === 'lastFriday') {
        if (dayOfWeekIndex !== 6) return false;
        const monthLen = jalaali.jalaaliMonthLength(jy, jm);
        return jd + 7 > monthLen;
      }
      // Specific day of month (defaults to 1 if not specified)
      const targetDay = recurrence.dayOfMonth || 1;
      return jd === targetDay;
    }

    case 'seasonal': {
      // Jalali season starting months: 1 (فروردین-بهار), 4 (تیر-تابستان), 7 (مهر-پاییز), 10 (دی-زمستان)
      const isSeasonMonth = jm === 1 || jm === 4 || jm === 7 || jm === 10;
      if (!isSeasonMonth) return false;

      if (recurrence.seasonalType === 'firstFriday') {
        return dayOfWeekIndex === 6 && jd >= 1 && jd <= 7;
      }
      // First day of season (روز اول فصل)
      return jd === 1;
    }

    default:
      return false;
  }
}

/**
 * Generates a human-friendly Persian summary for a recurrence rule.
 */
export function formatRecurrenceRule(recurrence?: TaskRecurrence | null): string {
  if (!recurrence || !recurrence.frequency) return 'یک‌باره / بدون تکرار';

  switch (recurrence.frequency) {
    case 'daily':
      return 'تکرار هر روزه';

    case 'weekly': {
      const days = (recurrence.daysOfWeek || [])
        .map(i => WEEKDAY_NAMES_FA[i] || '')
        .filter(Boolean);
      if (days.length === 0) return 'تکرار هفتگی';
      if (days.length === 7) return 'تکرار تمام روزهای هفته';
      return `روزهای ${days.join(' و ')}`;
    }

    case 'monthly': {
      if (recurrence.monthlyType === 'firstFriday') {
        return 'جمعه اول هر ماه';
      }
      if (recurrence.monthlyType === 'lastFriday') {
        return 'جمعه آخر هر ماه';
      }
      return `روز ${toPersianDigits(recurrence.dayOfMonth || 1)} هر ماه`;
    }

    case 'seasonal': {
      if (recurrence.seasonalType === 'firstFriday') {
        return 'جمعه اول هر فصل';
      }
      return 'روز اول هر فصل';
    }

    default:
      return 'تکرار سفارشی';
  }
}
