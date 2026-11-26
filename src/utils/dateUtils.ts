export function formatLocalYMD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalYMD(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Returns the most recent Friday on or before the given date (YYYY-MM-DD).
 * Friday is day 5 in JS Date (0=Sun, 5=Fri, 6=Sat).
 */
export function getMostRecentFriday(referenceDate: Date = new Date()): string {
  const d = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const day = d.getDay();
  const diff = (day + 2) % 7; // Fri(5)->0, Sat(6)->1, Sun(0)->2, ..., Thu(4)->6
  d.setDate(d.getDate() - diff);
  return formatLocalYMD(d);
}

export function shiftDateByDays(ymd: string, deltaDays: number): string {
  const d = parseLocalYMD(ymd);
  d.setDate(d.getDate() + deltaDays);
  return formatLocalYMD(d);
}

export function formatArabicDate(ymd: string | null): string {
  if (!ymd) return '—';
  const date = parseLocalYMD(ymd);
  return new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatArabicShortDate(ymd: string | null): string {
  if (!ymd) return '—';
  const date = parseLocalYMD(ymd);
  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatArabicDayMonth(ymd: string): string {
  const date = parseLocalYMD(ymd);
  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}

/**
 * Formats a YYYY-MM-DD date string as "جمعة DD/MM" (e.g., "جمعة 02/10").
 */
export function formatFridayDayMonth(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const [, month, day] = parts;
  return `جمعة ${day.padStart(2, '0')}/${month.padStart(2, '0')}`;
}

export function getDateRangePreset(
  preset: 'this_month' | 'last_3_months' | 'this_year',
  referenceDate: Date = new Date()
): { startDate: string; endDate: string } {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const endDate = formatLocalYMD(today);

  if (preset === 'this_month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { startDate: formatLocalYMD(start), endDate };
  }
  if (preset === 'last_3_months') {
    const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
    return { startDate: formatLocalYMD(start), endDate };
  }
  const start = new Date(today.getFullYear(), 0, 1);
  return { startDate: formatLocalYMD(start), endDate };
}
