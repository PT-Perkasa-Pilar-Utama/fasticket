import { buildPaginationMeta } from "@fasticket/shared";
import type { Route } from "@playwright/test";
import type { User } from "../../src/features/users/api";
export function userCollection(route: Route, users: User[]) {
  const query = new URL(route.request().url()).searchParams;
  const page = Number(query.get("page") ?? 1);
  const size = Number(query.get("pageSize") ?? 7);
  return route.fulfill({
    json: {
      data: users.slice((page - 1) * size, page * size),
      meta: buildPaginationMeta(page, size, users.length),
    },
  });
}
