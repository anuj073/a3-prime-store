import { expect, test } from "@playwright/test";

const product = {
  id: "sample", name: "Sample refill", stock: 20, price: 50, minimumQuantity: 3, position: 1,
  description: "Store test", active: true, showPrice: true, images: ["/brand/logo.png"],
  featured: false, rating: 0, createdAt: "2026-01-01T00:00:00Z",
};

// Keep browser tests independent of live stock, orders and credentials.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth") return route.fulfill({ json: { authenticated: true } });
    if (path === "/api/products") return route.fulfill({ json: [product] });
    if (path === "/api/settings") return route.fulfill({ json: { storeName: "A3 Prime Store" } });
    return route.fulfill({ json: [] });
  });
});

test("Back restores the cart with bounded manual quantities and opens the previous product", async ({ page }) => {
  await page.goto("/");
  await page.getByText(product.name, { exact: true }).click();
  await expect(page.getByRole("link", { name: /View original image/ })).toHaveAttribute("href", "/brand/logo.png");
  await page.getByRole("button", { name: "Buy Now" }).click();
  const input = page.getByLabel("Quantity for Sample refill");
  await expect(input).toHaveValue("3");
  for (const [typed, expected] of [["1", "3"], ["99", "20"], ["8", "8"]]) {
    await input.fill(typed);
    await input.press("Enter");
    await expect(input).toHaveValue(expected);
  }
  await page.getByRole("button", { name: "Proceed to Checkout" }).click();
  await expect(page.locator("#ck-name")).toBeVisible();
  await page.goBack();
  await expect(input).toHaveValue("8");
  await page.goBack();
  await expect(page.getByRole("button", { name: "Buy Now" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("admin editor fits a phone and restores the products list on Back", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/#admin/products");
  await page.getByRole("button", { name: "Edit position for Sample refill" }).click();
  await expect(page.getByLabel("Display position")).toHaveValue("1");
  await expect(page.getByLabel("Minimum quantity")).toHaveValue("3");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/#admin\/products$/);
});
