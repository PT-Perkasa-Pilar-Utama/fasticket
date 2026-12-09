import { Value } from "@sinclair/typebox/value";
import { describe, expect, it } from "vitest";
import { routeAllowed } from "../../lib/navigation";
import { DIVISION_PAGE_SIZE, filterDivisions, nameError, pageRows } from "./rules";
import { type Division, DivisionInput } from "./schema";

const ADMIN = [
  "ticket.read",
  "division.read",
  "division.create",
  "division.update",
  "division.delete",
];
const USER = ["ticket.create", "ticket.read", "ticket.update", "division.read", "project.read"];

const divisions: Division[] = ["HR", "Infrastructure", "Engineer", "Marketing"].map(
  (name, index) => ({ id: `id-${index}`, name }),
);

describe("AC-03.01 access to Division Management", () => {
  it("opens the screen for a role that can manage divisions", () => {
    expect(routeAllowed("/divisions", ADMIN)).toBe(true);
  });

  it("keeps the screen closed for roles that can only read divisions", () => {
    expect(routeAllowed("/divisions", USER)).toBe(false);
    expect(routeAllowed("/divisions", ["division.read"])).toBe(false);
  });
});

describe("AC-03.01 division list", () => {
  it("filters by keyword without regard to case", () => {
    expect(filterDivisions(divisions, "infra").map((row) => row.name)).toEqual(["Infrastructure"]);
    expect(filterDivisions(divisions, "  ")).toHaveLength(divisions.length);
    expect(filterDivisions(divisions, "zzz")).toEqual([]);
  });

  it("shows seven rows per page", () => {
    const rows = Array.from({ length: 10 }, (_, index) => index);
    expect(DIVISION_PAGE_SIZE).toBe(7);
    expect(pageRows(rows, 1)).toHaveLength(7);
    expect(pageRows(rows, 2)).toEqual([7, 8, 9]);
  });
});

describe("AC-03.03 and AC-03.06 division name validation", () => {
  it("accepts names between 2 and 120 characters", () => {
    expect(nameError("IT")).toBe("");
    expect(nameError("A".repeat(120))).toBe("");
    expect(Value.Check(DivisionInput, { name: "Engineering & Platform" })).toBe(true);
  });

  it("requires a name", () => {
    expect(nameError("")).toBe("Division Name is Required");
  });

  it("rejects 1-character and over-120-character names", () => {
    expect(nameError("A")).toBe("Division Name must be 2 to 120 characters");
    expect(nameError("A".repeat(121))).toBe("Division Name must be 2 to 120 characters");
  });
});
