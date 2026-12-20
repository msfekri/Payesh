import * as jalaali from 'jalaali-js';
import { toPersianDigits } from './utils';

export interface YearWeekOption {
  weekNumber: number; // 1..52
  startDate: string;  // 'yyyy-MM-dd' (Gregorian)
  endDate: string;    // 'yyyy-MM-dd' (Gregorian)
  startJalali: { jy: number; jm: number; jd: number };
  endJalali: { jy: number; jm: number; jd: number };
  monthIndex: number; // 1..12 (based on startDate)
  monthName: string;  // e.g. 'فروردین'
  weekOfMonth: number; // 1, 2, 3, 4, 5
  title: string;      // e.g. 'هفته اول فروردین'
  dateLabel: string;  // e.g. '۱ تا ۷ فروردین'
  fullLabel: string;  // e.g. 'هفته اول فروردین (۱ تا ۷ فروردین)'
}

export const JALALI_MONTH_NAMES = [
  'فروردین', 'اردیبهشت', 'خرداد',
  'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر',
  'دی', 'بهمن', 'اسفند'
];

export const ORDINAL_WEEKS = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'];

function toPad2(n: number): string {
  return n.toString().padStart(2, '0');
}

export function toGregorianDateStr(jy: number, jm: number, jd: number): string {
  const g = jalaali.toGregorian(jy, jm, jd);
  return `${g.gy}-${toPad2(g.gm)}-${toPad2(g.gd)}`;
}

export function fromGregorianDateStr(dateStr: string): { gy: number; gm: number; gd: number } {
  const parts = dateStr.split('-').map(Number);
  return { gy: parts[0], gm: parts[1], gd: parts[2] };
}

export function toJalaliFromGregorianStr(dateStr: string): { jy: number; jm: number; jd: number } {
  const { gy, gm, gd } = fromGregorianDateStr(dateStr);
  return jalaali.toJalaali(gy, gm, gd);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [gy, gm, gd] = dateStr.split('-').map(Number);
  const d = new Date(gy, gm - 1, gd);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${toPad2(d.getMonth() + 1)}-${toPad2(d.getDate())}`;
}

/**
 * Generate 52 consecutive weeks starting from an arbitrary anchor date (typically Saturday).
 */
export function generate52WeeksFromAnchor(anchorStartDate: string): YearWeekOption[] {
  const weeks: YearWeekOption[] = [];
  const monthWeekCount: Record<number, number> = {};

  for (let w = 1; w <= 52; w++) {
    const sDate = addDaysToDateStr(anchorStartDate, (w - 1) * 7);
    const eDate = addDaysToDateStr(anchorStartDate, (w - 1) * 7 + 6);

    const sJ = toJalaliFromGregorianStr(sDate);
    const eJ = toJalaliFromGregorianStr(eDate);

    const mIndex = sJ.jm;
    const mName = JALALI_MONTH_NAMES[mIndex - 1] || '';

    monthWeekCount[mIndex] = (monthWeekCount[mIndex] || 0) + 1;
    const wOfMonth = monthWeekCount[mIndex];
    const ord = ORDINAL_WEEKS[wOfMonth - 1] || `${wOfMonth}م`;

    const title = `هفته ${ord} ${mName}`;
    const startMName = JALALI_MONTH_NAMES[sJ.jm - 1];
    const endMName = JALALI_MONTH_NAMES[eJ.jm - 1];

    let dateLabel = '';
    if (sJ.jm === eJ.jm) {
      dateLabel = `${toPersianDigits(sJ.jd)} تا ${toPersianDigits(eJ.jd)} ${startMName}`;
    } else {
      dateLabel = `${toPersianDigits(sJ.jd)} ${startMName} تا ${toPersianDigits(eJ.jd)} ${endMName}`;
    }

    weeks.push({
      weekNumber: w,
      startDate: sDate,
      endDate: eDate,
      startJalali: sJ,
      endJalali: eJ,
      monthIndex: mIndex,
      monthName: mName,
      weekOfMonth: wOfMonth,
      title,
      dateLabel,
      fullLabel: `${title} (${dateLabel})`
    });
  }

  return weeks;
}

/**
 * For a given Jalali year (e.g. 1405), generate all possible candidate starting weeks (Saturdays)
 * throughout the year, grouped by Jalali month.
 * This lets the user select their custom "First Week" of that year.
 */
export interface CandidateStartWeek {
  id: string; // 'yyyy-MM-dd' of Saturday
  startDate: string;
  endDate: string;
  startJalali: { jy: number; jm: number; jd: number };
  endJalali: { jy: number; jm: number; jd: number };
  monthIndex: number; // 1..12
  monthName: string;
  weekOfMonth: number;
  title: string;
  dateLabel: string;
  fullLabel: string;
}

export function getYearCandidateWeeks(year: number): {
  months: { monthIndex: number; monthName: string; weeks: CandidateStartWeek[] }[];
  allCandidates: CandidateStartWeek[];
} {
  // Day 1 of Farvardin in given Jalali year
  const startFarvardinG = jalaali.toGregorian(year, 1, 1);
  const startFarvardinDate = new Date(startFarvardinG.gy, startFarvardinG.gm - 1, startFarvardinG.gd);

  // In JS, Saturday is 6, Sunday is 0, Monday is 1, ..., Friday is 5.
  // We want to find the first Saturday on or around Farvardin 1st.
  // If Farvardin 1st is Saturday (6), dayDiff = 0.
  // If it's Sunday (0), previous Saturday was 1 day ago (-1), next Saturday is in 6 days (+6).
  // Usually, candidates start from the Saturday closest to Farvardin 1st (either the Saturday right before or Farvardin 1st itself).
  const jsDay = startFarvardinDate.getDay(); // 0..6
  const daysBackToSaturday = (jsDay + 1) % 7; // if Saturday (6), (6+1)%7 = 0. If Sunday (0), (0+1)%7 = 1.
  
  const firstSaturday = new Date(startFarvardinDate);
  firstSaturday.setDate(firstSaturday.getDate() - daysBackToSaturday);

  const firstSatStr = `${firstSaturday.getFullYear()}-${toPad2(firstSaturday.getMonth() + 1)}-${toPad2(firstSaturday.getDate())}`;

  // Generate around 53 weekly Saturdays
  const allCandidates: CandidateStartWeek[] = [];
  const monthWeekCount: Record<number, number> = {};

  for (let i = 0; i < 53; i++) {
    const sDate = addDaysToDateStr(firstSatStr, i * 7);
    const eDate = addDaysToDateStr(firstSatStr, i * 7 + 6);

    const sJ = toJalaliFromGregorianStr(sDate);
    const eJ = toJalaliFromGregorianStr(eDate);

    // Filter to candidates that belong primarily to this year (or transition into it)
    if (sJ.jy < year - 1 || sJ.jy > year) {
      continue;
    }

    const mIndex = Math.min(12, Math.max(1, sJ.jm));
    const mName = JALALI_MONTH_NAMES[mIndex - 1];

    monthWeekCount[mIndex] = (monthWeekCount[mIndex] || 0) + 1;
    const wOfMonth = monthWeekCount[mIndex];
    const ord = ORDINAL_WEEKS[wOfMonth - 1] || `${wOfMonth}م`;

    const title = `هفته ${ord} ${mName}`;
    const startMName = JALALI_MONTH_NAMES[sJ.jm - 1];
    const endMName = JALALI_MONTH_NAMES[eJ.jm - 1];

    let dateLabel = '';
    if (sJ.jm === eJ.jm) {
      dateLabel = `${toPersianDigits(sJ.jd)} تا ${toPersianDigits(eJ.jd)} ${startMName}`;
    } else {
      dateLabel = `${toPersianDigits(sJ.jd)} ${startMName} تا ${toPersianDigits(eJ.jd)} ${endMName}`;
    }

    allCandidates.push({
      id: sDate,
      startDate: sDate,
      endDate: eDate,
      startJalali: sJ,
      endJalali: eJ,
      monthIndex: mIndex,
      monthName: mName,
      weekOfMonth: wOfMonth,
      title,
      dateLabel,
      fullLabel: `${title} (${dateLabel})`
    });
  }

  // Group by months 1..12
  const monthMap = new Map<number, CandidateStartWeek[]>();
  for (let m = 1; m <= 12; m++) {
    monthMap.set(m, []);
  }

  allCandidates.forEach(cand => {
    const list = monthMap.get(cand.monthIndex);
    if (list) list.push(cand);
  });

  const months = JALALI_MONTH_NAMES.map((name, idx) => ({
    monthIndex: idx + 1,
    monthName: name,
    weeks: monthMap.get(idx + 1) || []
  }));

  return { months, allCandidates };
}

/**
 * Returns the default starting Saturday for a Jalali year (the Saturday closest to Farvardin 1st)
 */
export function getDefaultYearStartSaturday(year: number): string {
  const { allCandidates } = getYearCandidateWeeks(year);
  // Find first candidate in Farvardin or the very first candidate
  const firstFarvardin = allCandidates.find(c => c.monthIndex === 1) || allCandidates[0];
  return firstFarvardin?.startDate || toGregorianDateStr(year, 1, 1);
}
