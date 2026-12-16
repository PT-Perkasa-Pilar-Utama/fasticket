import { expect, it } from "vitest";
import { initials } from "./initials";

it.each([
  ["Budi Santoso", "BS"],
  ["  budi \t santoso  ", "BS"],
  ["Budi", "B"],
  ["Budi Santoso Putra", "BS"],
  ["Éva Öberg", "ÉÖ"],
  ["\u{10428} Sari", "\u{10400}S"],
  ["", "?"],
  [" \t ", "?"],
  [undefined, "?"],
])("derives avatar initials from %s (issue #77 B1)", (name, expected) => {
  expect(initials(name)).toBe(expected);
});
