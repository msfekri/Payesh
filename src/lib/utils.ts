import * as jalaali from 'jalaali-js';
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatJalaali(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const j = jalaali.toJalaali(y, m, d);
  return toPersianDigits(`${j.jy}/${j.jm.toString().padStart(2, '0')}/${j.jd.toString().padStart(2, '0')}`);
}

export function toPersianDigits(num: string | number): string {
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return num.toString().replace(/\d/g, x => persianDigits[parseInt(x)]);
}

export function formatHoursMinutesPersian(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '۰د';
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h > 0 && m > 0) {
    return `${toPersianDigits(h)}س ${toPersianDigits(m)}د`;
  }
  if (h > 0) {
    return `${toPersianDigits(h)}س`;
  }
  return `${toPersianDigits(m)}د`;
}

