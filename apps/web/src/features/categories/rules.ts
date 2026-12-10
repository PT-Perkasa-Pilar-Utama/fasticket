import { Value } from "@sinclair/typebox/value";
import { type Category, CategoryInput } from "./schema";

export const CATEGORY_PAGE_SIZE = 7;

export function nameError(name: string): string {
  if (!name) return "Category Name is Required";
  return Value.Check(CategoryInput, { name }) ? "" : "Category Name must be 2 to 160 characters";
}

export function filterCategories(rows: readonly Category[], keyword: string): Category[] {
  const needle = keyword.trim().toLowerCase();
  return rows.filter((row) => row.name.toLowerCase().includes(needle));
}

export function pageRows<T>(rows: readonly T[], page: number, size = CATEGORY_PAGE_SIZE): T[] {
  return rows.slice((page - 1) * size, page * size);
}

export function rowNumber(page: number, index: number, size = CATEGORY_PAGE_SIZE): number {
  return (page - 1) * size + index + 1;
}
