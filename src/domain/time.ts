/**
 * Deadlines are calendar days where the deals are (Texas, Missouri, Tennessee...),
 * so every "today" in the product is Central Time, whatever the server or browser uses.
 * The database uses the same zone in private.business_today().
 */
export const BUSINESS_TIME_ZONE = "America/Chicago";

/** A calendar day, YYYY-MM-DD. */
export type Day = string;

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function businessDay(instant: Date): Day {
  return dayFormat.format(instant);
}

/** Whole calendar days from a to b. Computed on dates, so DST cannot shift it. */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function addDays(day: Day, days: number): Day {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
