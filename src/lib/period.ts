export const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'ابريل',
  'مايو',
  'يونيو',
  'يوليو',
  'اغسطس',
  'سبتمبر',
  'اكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const;

export type MonthName = (typeof MONTHS)[number];

// توليد قائمة سنوات مرنة (من 2025 وحتى 5 سنوات قادمة)
export function getAvailableYears(baseYear = 2026): number[] {
  const startYear = Math.min(2025, baseYear);
  const endYear = Math.max(2035, baseYear + 5);
  const years: number[] = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(y);
  }
  return years;
}

// حساب عدد أيام أي شهر بدقة (بما في ذلك السنة الكبيسة لشهر فبراير)
export function getDaysInMonth(monthIndex0Based: number, year: number): number {
  return new Date(year, monthIndex0Based + 1, 0).getDate();
}

// تحويل شهر وسنة إلى مفتاح فترة موحد مثل: "2026-08"
export function toPeriodKey(monthName: string, year: number): string {
  const idx = MONTHS.indexOf(monthName as MonthName);
  const monthNum = idx >= 0 ? idx + 1 : 1;
  return `${year}-${String(monthNum).padStart(2, '0')}`;
}

// الحصول على الشهر والسنة الافتراضيين لأي تاريخ
export function getDefaultPeriod(): { month: MonthName; year: number } {
  const now = new Date();
  const month = MONTHS[now.getMonth()] || MONTHS[0];
  const year = now.getFullYear();
  return { month, year };
}