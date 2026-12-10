import { Value } from "@sinclair/typebox/value";
import { describe, expect, it } from "vitest";
import { routeAllowed } from "../../lib/navigation";
import { CATEGORY_PAGE_SIZE, filterCategories, nameError, pageRows, rowNumber } from "./rules";
import { type Category, CategoryInput } from "./schema";

const ADMIN = [
  "ticket.read",
  "category.read",
  "category.create",
  "category.update",
  "category.delete",
];
const categories: Category[] = ["Account Access", "Hardware", "Software", "Network"].map(
  (name, index) => ({ id: `id-${index}`, name }),
);

describe("AC-05.01 access to Category Management", () => {
  it("opens the screen for a role that can manage categories", () => {
    expect(routeAllowed("/categories", ADMIN)).toBe(true);
  });

  it("opens the screen for a role that can only read categories", () => {
    expect(routeAllowed("/categories", ["category.read"])).toBe(true);
  });

  it("keeps the screen closed without category.read", () => {
    expect(routeAllowed("/categories", ["ticket.read"])).toBe(false);
  });
});

describe("AC-05.01 category list", () => {
  it("filters by keyword without regard to case", () => {
    expect(filterCategories(categories, "NET").map((row) => row.name)).toEqual(["Network"]);
    expect(filterCategories(categories, "  ")).toHaveLength(categories.length);
    expect(filterCategories(categories, "zzz")).toEqual([]);
  });

  it("shows seven rows per page with continuous numbering", () => {
    const rows = Array.from({ length: 10 }, (_, index) => index);
    expect(CATEGORY_PAGE_SIZE).toBe(7);
    expect(pageRows(rows, 1)).toHaveLength(7);
    expect(pageRows(rows, 2)).toEqual([7, 8, 9]);
    expect(rowNumber(1, 0)).toBe(1);
    expect(rowNumber(2, 0)).toBe(8);
  });
});

describe("AC-05.03 and AC-05.06 category name validation", () => {
  it("accepts names between 2 and 160 characters", () => {
    expect(nameError("IT")).toBe("");
    expect(nameError("A".repeat(160))).toBe("");
    expect(Value.Check(CategoryInput, { name: "Project Issue" })).toBe(true);
  });

  it("requires a name", () => {
    expect(nameError("")).toBe("Category Name is Required");
  });

  it("rejects 1-character and over-160-character names", () => {
    expect(nameError("A")).toBe("Category Name must be 2 to 160 characters");
    expect(nameError("A".repeat(161))).toBe("Category Name must be 2 to 160 characters");
  });
});
