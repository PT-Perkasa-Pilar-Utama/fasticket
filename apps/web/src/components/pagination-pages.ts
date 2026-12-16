export type PageItem = number | "gap-start" | "gap-end";

export function paginationPages(current: number, total: number): PageItem[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const start = Math.max(2, Math.min(current - 2, total - 5));
  const end = Math.min(total - 1, start + 4);
  const items: PageItem[] = [1];
  if (start > 2) items.push("gap-start");
  for (let page = start; page <= end; page++) items.push(page);
  if (end < total - 1) items.push("gap-end");
  items.push(total);
  return items;
}
