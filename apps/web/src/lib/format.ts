export function formatTicketCode(date: Date, sequence: number): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `TKT-${year}${month}${day}-${String(sequence).padStart(4, "0")}`;
}
