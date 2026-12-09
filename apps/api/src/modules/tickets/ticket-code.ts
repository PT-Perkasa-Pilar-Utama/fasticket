import { TICKET_CODE_PREFIX } from "@fasticket/shared";

const JAKARTA_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export interface JakartaDayParts {
  isoDay: string;
  compactDay: string;
}

export function getJakartaDayParts(date: Date = new Date()): JakartaDayParts {
  const isoDay = JAKARTA_DATE_FORMATTER.format(date);
  return {
    isoDay,
    compactDay: isoDay.replaceAll("-", ""),
  };
}

export function formatTicketCode(compactDay: string, sequence: number): string {
  return `${TICKET_CODE_PREFIX}-${compactDay}-${String(sequence).padStart(4, "0")}`;
}
