import { describe, expect, it } from "vitest";
import { type PageItem, paginationPages } from "./pagination-pages";

describe("pagination window (issue #76)", () => {
  it.each<[number, number, PageItem[]]>([
    [1, 1, [1]],
    [4, 7, [1, 2, 3, 4, 5, 6, 7]],
    [1, 84, [1, 2, 3, 4, 5, 6, "gap-end", 84]],
    [42, 84, [1, "gap-start", 40, 41, 42, 43, 44, "gap-end", 84]],
    [84, 84, [1, "gap-start", 79, 80, 81, 82, 83, 84]],
    [4, 8, [1, 2, 3, 4, 5, 6, "gap-end", 8]],
  ])("shows endpoints and nearby pages at %i of %i", (current, total, expected) => {
    expect(paginationPages(current, total)).toEqual(expected);
  });

  it("keeps a bounded, ordered, unique window for small and million-page lists", () => {
    for (const total of [8, 84, 100, 1_000_000]) {
      for (const current of [1, 2, 4, Math.floor(total / 2), total - 1, total]) {
        const numbers = paginationPages(current, total).filter((item) => typeof item === "number");
        expect(numbers.length).toBeLessThanOrEqual(7);
        expect(numbers[0]).toBe(1);
        expect(numbers.at(-1)).toBe(total);
        expect(numbers).toContain(current);
        expect(numbers).toEqual([...new Set(numbers)].sort((a, b) => a - b));
      }
    }
  });
});
