import { expect, type Page } from "@playwright/test";

function measureStatusCards(items: Element[]) {
  return items.map((card) => {
    const title = card.querySelector("h3");
    const label = title?.querySelector("span");
    const icon = title?.querySelector("svg");
    const output = card.querySelector("output");
    if (!title || !label || !icon || !output) throw new Error("Incomplete status card");
    const c = card.getBoundingClientRect(),
      l = label.getBoundingClientRect();
    const i = icon.getBoundingClientRect(),
      o = output.getBoundingClientRect();
    return {
      text: label.textContent,
      top: c.top,
      height: c.height,
      numberTop: o.top,
      contained: l.left >= c.left && l.right <= c.right && l.top >= c.top && l.bottom <= o.top,
      fits: label.scrollWidth <= label.clientWidth && title.scrollWidth <= title.clientWidth,
      aligned: Math.abs(i.top + i.height / 2 - l.top - l.height / 2) < 1,
    };
  });
}

export async function expectStatusGeometry(page: Page) {
  const cards = await page
    .locator(".dashboard-status-grid article")
    .evaluateAll(measureStatusCards);
  expect(cards.map((c) => c.text)).toEqual([
    "All Tickets",
    "Open",
    "Acknowledged",
    "In Progress",
    "Pending",
    "Fixed",
    "Done",
  ]);
  for (const card of cards) {
    expect(card.contained).toBe(true);
    expect(card.fits).toBe(true);
    expect(card.aligned).toBe(true);
  }
  expect(
    Math.max(...cards.map((c) => c.height)) - Math.min(...cards.map((c) => c.height)),
  ).toBeLessThan(1);
  for (const top of new Set(cards.map((c) => c.top))) {
    const row = cards.filter((c) => c.top === top);
    expect(
      Math.max(...row.map((c) => c.numberTop)) - Math.min(...row.map((c) => c.numberTop)),
    ).toBeLessThan(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  return new Set(cards.map((c) => c.top)).size;
}
