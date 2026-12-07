/* Business day helpers.
   A business day runs from CUTOFF_HOUR (local time) to CUTOFF_HOUR of the next
   calendar day, so a night shift (e.g. 20:30 → 02:00) belongs entirely to the
   day it opened. Independent of the public ordering schedule on purpose:
   staff keep working and closing the register after orders stop. */

export const BUSINESS_DAY_CUTOFF_HOUR = 6;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function toDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* Local midnight of the business date the given instant belongs to. */
export function getBusinessDate(date = new Date()) {
    const d = new Date(date);
    if (d.getHours() < BUSINESS_DAY_CUTOFF_HOUR) d.setDate(d.getDate() - 1);
    d.setHours(0, 0, 0, 0);
    return d;
}

/* "YYYY-MM-DD" of the business date the given instant belongs to. */
export function getBusinessDateStr(date = new Date()) {
    return toDateStr(getBusinessDate(date));
}

/* Start of the business day for a local calendar date (day, month or week anchor). */
export function businessDayStartOf(y, monthIndex, day) {
    return new Date(y, monthIndex, day, BUSINESS_DAY_CUTOFF_HOUR, 0, 0, 0);
}

/* { start, end } of the business day named by "YYYY-MM-DD" (end inclusive). */
export function getBusinessDayRange(dateStr) {
    const m = DATE_RE.exec(dateStr);
    if (!m) throw new Error(`Invalid business date: ${dateStr}`);
    const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
    const start = businessDayStartOf(y, mo, d);
    const end   = new Date(businessDayStartOf(y, mo, d + 1).getTime() - 1);
    return { start, end };
}

/* Start of the business day currently in progress. */
export function getCurrentBusinessDayStart(now = new Date()) {
    const bd = getBusinessDate(now);
    return businessDayStartOf(bd.getFullYear(), bd.getMonth(), bd.getDate());
}

/* Sort key for an hour so the shift reads in order (06 … 23, 00 … 05). */
export function businessHourOrder(hour) {
    return (hour - BUSINESS_DAY_CUTOFF_HOUR + 24) % 24;
}
