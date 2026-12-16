import { fileURLToPath } from "node:url";
const { chromium, request, expect } = await import(
  "../../../apps/web/node_modules/@playwright/test/index.mjs"
);
const baseURL = process.env.FASTICKET_LOCAL_URL ?? "http://127.0.0.1:5173";
if (!["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname))
  throw Error("Use a local test server");
const adminUsername = process.env.FASTICKET_ADMIN_USERNAME;
const adminPassword = process.env.FASTICKET_ADMIN_PASSWORD;
if (!adminUsername || !adminPassword)
  throw Error(
    "Provide local Admin credentials through FASTICKET_ADMIN_USERNAME and FASTICKET_ADMIN_PASSWORD",
  );
const api = await request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
let roleId, userId;
try {
  const auth = await api.post("/api/v1/auth/login", {
    data: { username: adminUsername, password: adminPassword },
  });
  expect(auth.status()).toBe(200);
  const roles = (await (await api.get("/api/v1/roles")).json()).data;
  const admin = roles.find((r) => r.name === "Admin");
  const divisions = (await (await api.get("/api/v1/divisions")).json()).data;
  const label = "QA Role Session " + Date.now();
  let response = await api.post("/api/v1/roles", {
    data: {
      name: label,
      description: "Session regression check",
      permissionKeys: admin.permissionKeys,
    },
  });
  expect(response.status()).toBe(201);
  roleId = (await response.json()).data.id;
  const username = "role.qa." + Date.now();
  const password = crypto.randomUUID();
  response = await api.post("/api/v1/users", {
    data: {
      username,
      password,
      name: "QA Role Session",
      email: username + "@fasticket.local",
      divisionId: divisions[0].id,
      roleId,
    },
  });
  expect(response.status()).toBe(201);
  userId = (await response.json()).data.id;
  const page = await browser.newPage();
  async function login(name, pass) {
    await page.goto(baseURL + "/login");
    await page.getByLabel("Username", { exact: true }).fill(name);
    await page.getByLabel("Password", { exact: true }).fill(pass);
    await page.getByRole("button", { name: "Log In", exact: true }).click();
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
    await page.goto(baseURL + "/roles");
  }
  await login(adminUsername, adminPassword);
  const adminCard = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Admin", exact: true }) });
  let permissionWrites = 0;
  page.on("request", (r) => {
    if (r.method() === "PUT" && r.url().includes("/permissions")) permissionWrites++;
  });
  await adminCard.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Role was Updated");
  await page.screenshot({ path: fileURLToPath(new URL("./admin-update.png", import.meta.url)) });
  expect(permissionWrites).toBe(0);
  expect((await page.request.get(baseURL + "/api/v1/auth/me")).status()).toBe(200);
  await login(username, password);
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: label, exact: true }) });
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByLabel("Description", { exact: true }).fill("Description-only update");
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Role was Updated");
  expect(permissionWrites).toBe(0);
  expect((await page.request.get(baseURL + "/api/v1/auth/me")).status()).toBe(200);
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await page
    .getByRole("group", { name: "Ticket", exact: true })
    .getByLabel("Create", { exact: true })
    .uncheck();
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("status")).toHaveText("Role was Updated");
  await page.screenshot({ path: fileURLToPath(new URL("./login-success.png", import.meta.url)) });
  expect(permissionWrites).toBe(1);
  expect((await page.request.get(baseURL + "/api/v1/auth/me")).status()).toBe(401);
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: 5000 });
  console.log(
    JSON.stringify({
      actualApiAndPostgres: true,
      adminUnchangedRetainsSession: true,
      descriptionOnlyRetainsSession: true,
      ownPermissionsRevokesSession: true,
      successOnLogin: true,
      toastExpires: true,
    }),
  );
} catch (error) {
  console.error(error);
  throw error;
} finally {
  if (userId) expect((await api.delete("/api/v1/users/" + userId)).status()).toBe(204);
  if (roleId) expect((await api.delete("/api/v1/roles/" + roleId)).status()).toBe(204);
  await browser.close();
  await api.dispose();
}
