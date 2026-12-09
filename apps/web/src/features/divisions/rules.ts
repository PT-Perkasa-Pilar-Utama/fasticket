import { Value } from "@sinclair/typebox/value";
import { type Division, DivisionInput } from "./schema";

export const DIVISION_PAGE_SIZE = 7;

export function nameError(name: string): string {
  if (!name) return "Division Name is Required";
  return Value.Check(DivisionInput, { name }) ? "" : "Division Name must be 2 to 120 characters";
}

export function filterDivisions(rows: readonly Division[], keyword: string): Division[] {
  const needle = keyword.trim().toLowerCase();
  return rows.filter((row) => row.name.toLowerCase().includes(needle));
}

export function pageRows<T>(rows: readonly T[], page: number, size = DIVISION_PAGE_SIZE): T[] {
  return rows.slice((page - 1) * size, page * size);
}
