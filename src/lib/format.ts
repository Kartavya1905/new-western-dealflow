import type { Deal } from "./data";
import type { Flag } from "@/domain/attention";
import { BUSINESS_TIME_ZONE, type Day } from "@/domain/time";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const money = (value: number) => usd.format(value);

const dayName = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
export const formatDay = (day: Day) => dayName.format(new Date(`${day}T12:00:00Z`));

const instant = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: BUSINESS_TIME_ZONE,
});
export const formatInstant = (iso: string) => `${instant.format(new Date(iso))} CT`;

export const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export const FLAG_LABELS: Record<Flag, string> = {
  OVERDUE: "Overdue",
  NO_NEXT_ACTION: "No next step",
  STALE: "Gone quiet",
  DUE_TODAY: "Due today",
};

export function flagDetail(flag: Flag, { attention }: Pick<Deal, "attention">): string {
  switch (flag) {
    case "OVERDUE":
      return `Overdue ${days(attention.daysOverdue ?? 0)}`;
    case "STALE":
      return `Quiet ${days(attention.daysQuiet)}`;
    default:
      return FLAG_LABELS[flag];
  }
}

export function closingText(daysToClose: number): string {
  if (daysToClose === 0) return "Closing today";
  if (daysToClose === 1) return "Closing tomorrow";
  return daysToClose > 0 ? `Closing in ${days(daysToClose)}` : `Closing date passed ${days(-daysToClose)} ago`;
}
