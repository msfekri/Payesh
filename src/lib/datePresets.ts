import * as jalaali from 'jalaali-js';

export type DatePreset = { from: string | null; to: string | null };

export const PRESET_LABELS: Record<string, string> = {
  past: 'گذشته (قبل امروز)',
  yesterday: 'دیروز',
  today: 'امروز',
  tomorrow: 'فردا',
  next3days: 'امروز و ۳ روز آتی',
  untilEndOfWeek: 'تا آخر هفته جاری',
  nextWeek: 'هفته بعد',
  untilEndOfMonth: 'تا آخر این ماه',
  next1Month: 'تا یک ماه بعد',
  untilEndOfSeason: 'تا آخر فصل',
  next3Months: 'تا ۳ ماه بعد'
};

function toGregorianStr(jy: number, jm: number, jd: number): string {
    const g = jalaali.toGregorian(jy, jm, jd);
    return `${g.gy}-${g.gm.toString().padStart(2, '0')}-${g.gd.toString().padStart(2, '0')}`;
}

function dateToStr(d: Date): string {
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
}

function addDays(d: Date, days: number): Date {
    const nd = new Date(d);
    nd.setDate(nd.getDate() + days);
    return nd;
}

export function getDatePresets(baseDate: Date): Record<string, DatePreset> {
    const today = new Date(baseDate);
    today.setHours(0, 0, 0, 0);

    const todayStr = dateToStr(today);
    const yesterdayStr = dateToStr(addDays(today, -1));
    const tomorrowStr = dateToStr(addDays(today, 1));
    const next3DaysStr = dateToStr(addDays(today, 3));
    const next30DaysStr = dateToStr(addDays(today, 30));
    const next90DaysStr = dateToStr(addDays(today, 90));

    const j = jalaali.toJalaali(today.getFullYear(), today.getMonth() + 1, today.getDate());
    
    // Day of Jalaali week: 
    // In JS, Sunday is 0, Saturday is 6.
    // Let's get JS day of week.
    let jsDay = today.getDay(); // 0: Sunday, 1: Monday, ..., 6: Saturday
    // Jalaali week starts on Saturday. 
    // Saturday = 0, Sunday = 1, ..., Friday = 6
    let jDayOfWeek = (jsDay + 1) % 7; 
    
    let daysToEndOfWeek = 6 - jDayOfWeek;
    const endOfWeekStr = dateToStr(addDays(today, daysToEndOfWeek));
    
    const nextWeekStartStr = dateToStr(addDays(today, daysToEndOfWeek + 1));
    const nextWeekEndStr = dateToStr(addDays(today, daysToEndOfWeek + 7));
    
    const jMonthLength = jalaali.jalaaliMonthLength(j.jy, j.jm);
    const endOfMonthStr = toGregorianStr(j.jy, j.jm, jMonthLength);
    
    let jSeason = Math.floor((j.jm - 1) / 3); // 0 (Spring), 1 (Summer), 2 (Autumn), 3 (Winter)
    let endOfSeasonMonth = (jSeason * 3) + 3;
    let endOfSeasonMonthLength = jalaali.jalaaliMonthLength(j.jy, endOfSeasonMonth);
    const endOfSeasonStr = toGregorianStr(j.jy, endOfSeasonMonth, endOfSeasonMonthLength);

    return {
        past: { from: null, to: yesterdayStr },
        yesterday: { from: yesterdayStr, to: yesterdayStr },
        today: { from: todayStr, to: todayStr },
        tomorrow: { from: tomorrowStr, to: tomorrowStr },
        next3days: { from: todayStr, to: next3DaysStr },
        untilEndOfWeek: { from: todayStr, to: endOfWeekStr },
        nextWeek: { from: nextWeekStartStr, to: nextWeekEndStr },
        untilEndOfMonth: { from: todayStr, to: endOfMonthStr },
        next1Month: { from: todayStr, to: next30DaysStr },
        untilEndOfSeason: { from: todayStr, to: endOfSeasonStr },
        next3Months: { from: todayStr, to: next90DaysStr },
    };
}
