import { ERROR_CODES } from "@fasticket/shared";
import type { Page, Route } from "@playwright/test";
import type { Input, User } from "../../src/features/users/api";
import { userCollection } from "./user-collection";

const roles = [
  { id: "head", name: "Head of Division" },
  { id: "agent", name: "Agent" },
  { id: "admin", name: "Admin" },
  { id: "user", name: "User" },
];
type State = { users: User[] };
const reject = (route: Route, message: string, code: string = ERROR_CODES.VALIDATION_ERROR) =>
  route.fulfill({ status: 409, json: { error: { code, message } } });
function save(route: Route, state: State, id: string) {
  const body: Input = route.request().postDataJSON();
  const others = state.users.filter((user) => user.id !== id);
  if (others.some((user) => user.username === body.username))
    return reject(route, "Username sudah terdaftar.", ERROR_CODES.DUPLICATE_USERNAME);
  if (others.some((user) => user.email === body.email))
    return reject(route, "Email sudah terdaftar.", ERROR_CODES.DUPLICATE_EMAIL);
  const user: User = {
    id,
    username: body.username,
    name: body.name,
    email: body.email,
    division: { id: body.divisionId, name: body.divisionId },
    role: roles.find((role) => role.id === body.roleId) ?? { id: "user", name: "User" },
    isActive: true,
  };
  state.users = [...others, user];
  return route.fulfill({
    status: route.request().method() === "POST" ? 201 : 200,
    json: { data: user },
  });
}
function handle(route: Route, state: State) {
  const method = route.request().method();
  const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
  if (method === "GET") return userCollection(route, state.users);
  if (method === "DELETE") {
    if (id === "USR-002") return reject(route, "Failed to Delete User");
    state.users = state.users.filter((user) => user.id !== id);
    return route.fulfill({ status: 204 });
  }
  return save(route, state, method === "POST" ? crypto.randomUUID() : id);
}
export async function stubUsers(page: Page) {
  const state: State = {
    users: [
      {
        id: "USR-001",
        username: "admin",
        name: "Admin PPU",
        email: "admin@ppu.test",
        division: { id: "HR", name: "HR" },
        role: { id: "admin", name: "Admin" },
        isActive: true,
      },
      {
        id: "USR-002",
        username: "xyz123",
        name: "User with Ticket",
        email: "xyz123@example.com",
        division: { id: "Infrastructure", name: "Infrastructure" },
        role: { id: "user", name: "User" },
        isActive: true,
      },
    ],
  };
  const divisions = ["HR", "Infrastructure", "Business Analyst"].map((name) => ({
    id: name,
    name,
  }));
  await page.route("**/api/v1/divisions?*", (route) =>
    route.fulfill({ json: { data: divisions } }),
  );
  await page.route("**/api/v1/roles?*", (route) => route.fulfill({ json: { data: roles } }));
  await page.route("**/api/v1/users**", (route) => handle(route, state));
}
