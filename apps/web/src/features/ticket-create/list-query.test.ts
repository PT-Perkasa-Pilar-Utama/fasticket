import { describe, expect, test } from "vitest";
import { buildTicketQuery } from "./query";

describe("buildTicketQuery", () => {
  test("AC-09.05: halaman diminta dengan pageSize 6", () => {
    expect(buildTicketQuery(3)).toMatchObject({ page: 3, pageSize: 6 });
  });

  test("AC-10.05: Apply Filter tanpa kata kunci tidak mengirim q kosong", () => {
    const query = buildTicketQuery(1, {
      q: "   ",
      status: "",
      categoryId: "",
      sort: "",
      order: "desc",
    });
    expect(query).toEqual({
      page: 1,
      pageSize: 6,
      q: undefined,
      status: undefined,
      categoryId: undefined,
      sort: undefined,
      order: "desc",
    });
  });

  test("AC-10.05: filter terisi dikirim dengan kata kunci yang sudah di-trim", () => {
    const query = buildTicketQuery(2, {
      q: " vpn ",
      status: "Open",
      categoryId: "cat-1",
      sort: "createdAt",
      order: "asc",
    });
    expect(query).toMatchObject({
      page: 2,
      q: "vpn",
      status: "Open",
      categoryId: "cat-1",
      sort: "createdAt",
      order: "asc",
    });
  });
});
