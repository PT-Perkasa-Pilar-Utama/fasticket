import { expect, test } from "@playwright/test";
import { actor, id, session, ticket } from "./fixtures/fe-20";

const comment = {
  id: "comment",
  ticketId: id,
  body: "Susi Susanto : susi@ppu.co.id\nSiti Susanti : siti@ppu.co.id",
  author: { id: "agent", name: "Rina Hartono", username: "rina" },
  createdAt: ticket.createdAt,
};
test("comment and update-permitted User reply render as plain text; failed post preserves draft (AC-20.01-02)", async ({
  page,
}, testInfo) => {
  await session(page, actor("Agent"));
  const comments: (typeof comment)[] = [];
  let failure = false;
  await page.route("**/api/v1/tickets/" + id, (route) =>
    route.fulfill({ json: { data: { ...ticket, commentCount: comments.length } } }),
  );
  await page.route("**/api/v1/tickets/" + id + "/comments**", (route) => {
    if (route.request().method() === "POST") {
      if (failure)
        return route.fulfill({
          status: 403,
          json: { error: { code: "FORBIDDEN", message: "Anda tidak memiliki akses." } },
        });
      const body = route.request().postDataJSON().body;
      comments.push({ ...comment, id: String(comments.length + 1), body });
      return route.fulfill({ status: 201, json: { data: comments.at(-1) } });
    }
    return route.fulfill({
      json: {
        data: comments,
        meta: { page: 1, pageSize: 20, total: comments.length, totalPages: 1 },
      },
    });
  });
  await page.goto("/tickets/" + id);
  await expect(page.getByText("No comment.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Submit comment" }).click();
  await expect(page.getByRole("alert")).toContainText("Komentar harus diisi");
  expect(comments).toHaveLength(0);
  await page.getByLabel("Comment", { exact: true }).fill(comment.body);
  await page.getByRole("button", { name: "Submit comment" }).click();
  await expect(page.locator(".comment-card")).toHaveCount(1);
  await expect(page.getByLabel("Comment", { exact: true })).toHaveValue("");
  await session(page, actor("User", "infra", true));
  await page.reload();
  failure = true;
  await page
    .getByLabel("Comment", { exact: true })
    .fill("<img src=x onerror=alert(1)> Terima kasih");
  await page.getByRole("button", { name: "Submit comment" }).click();
  await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki akses.");
  await expect(page.getByLabel("Comment", { exact: true })).toHaveValue(/<img/);
  failure = false;
  await page.getByRole("button", { name: "Submit comment" }).click();
  await expect(page.locator(".comment-card")).toHaveCount(2);
  await expect(page.locator(".comment-card img")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Comments (2)", exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("comments.png"), fullPage: true });
});
test("read-only creator and observer gating, list retry, pagination and mobile (AC-20.01-02)", async ({
  page,
}) => {
  await session(page, actor("User", "infra", false));
  let fail = true;
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: ticket } }));
  await page.route("**/api/v1/tickets/" + id + "/comments**", (route) => {
    if (fail)
      return route.fulfill({
        status: 500,
        json: { error: { code: "INTERNAL_ERROR", message: "Gagal memuat komentar." } },
      });
    const pageNo = new URL(route.request().url()).searchParams.get("page");
    return route.fulfill({
      json: {
        data: [{ ...comment, id: pageNo ?? "1", body: "Halaman " + pageNo }],
        meta: { page: Number(pageNo), pageSize: 20, total: 21, totalPages: 2 },
      },
    });
  });
  await page.goto("/tickets/" + id);
  await expect(page.getByRole("alert")).toHaveText("Gagal memuat komentar.");
  await expect(page.getByRole("button", { name: "Submit comment" })).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Coba lagi", exact: true }).click();
  await expect(page.locator(".comment-card")).toContainText("Halaman 1");
  await page.getByRole("button", { name: "next", exact: true }).click();
  await expect(page.locator(".comment-card")).toContainText("Halaman 2");
  await session(page, { ...actor("User", "infra", false), id: "read-only-observer" });
  await page.reload();
  await expect(page.locator(".comment-card")).toHaveCount(1);
  await expect(page.getByLabel("Comment", { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
