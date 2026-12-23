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
    if (path === "/api/account") return route.fulfill({ json: {customer:null, orders:[]} });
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
  await page.goto("/admin#admin/products");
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

for (const width of [360, 768, 1588]) {
  test(`Canva hero keeps the full 5:2 frame above all copy at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    // Exercise our layout without depending on Canva's network or playback state.
    await page.route("https://www.canva.com/**", route => route.fulfill({
      contentType: "text/html", body: '<body style="margin:0;background:#e6eef7"></body>',
    }));
    await page.route("**/api/settings", route => route.fulfill({ json: {
      storeName: "A3 Prime Store", heroImageUrl: "/brand/logo.png",
      heroTitle: "Fresh Products. Honest Prices.", announcement: "Shop our new collection",
      freeShipMsg: "Free local delivery on orders above ₹499",
    }}));
    await page.goto("/");
    const frame = page.getByTitle("A3 Prime Store product animation");
    await expect(frame).toBeVisible();
    await expect(frame).toHaveAttribute("src", "https://www.canva.com/design/DAHej8_OR9g/Ul4e17_VdQtsP7Q_IujnHw/watch?embed");
    const box = await frame.boundingBox();
    expect(box).toBeTruthy();
    expect(Math.abs(box!.height - box!.width * 0.4)).toBeLessThan(1);
    expect(box!.width).toBeGreaterThanOrEqual(Math.min(width, 1280) - 48);
    const hero = page.getByRole("region", { name: /Fresh Products/ });
    for (const item of await hero.locator("button, a, h1, p").all()) {
      expect((await item.boundingBox())!.y).toBeGreaterThanOrEqual(box!.y + box!.height - 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await hero.getByRole("button", { name: "View photo" }).click();
    await expect(frame).toHaveCount(0);
    await expect(hero.getByRole("img")).toHaveCSS("object-fit", "contain");
    await hero.getByRole("button", { name: "Watch animation" }).click();
    await expect(frame).toBeVisible();
    await hero.getByRole("button", { name: "Shop Now" }).click();
    await expect(page.locator("#products-section")).toBeInViewport();
  });
}

test("order deletion requires confirmation", async ({ page }) => {
  let deletes = 0;
  await page.route("**/api/orders", route => route.fulfill({json: [{
    id:"sample-order", orderNumber:"LOCAL-100", createdAt:"2026-01-01T00:00:00Z", status:"pending",
    customerName:"Sample", customerPhone:"9000000000", customerAddress:"Local test address", items:[],
    subtotal:100, deliveryCharge:40, total:140
  }]}));
  await page.route("**/api/orders/sample-order", route => {
    if (route.request().method()==="DELETE") deletes++;
    return route.fulfill({json:{success:true}});
  });
  await page.goto("/admin#admin/orders/detail/sample-order");
  const button=page.getByRole("button",{name:"Delete order"});
  page.once("dialog", dialog=>dialog.dismiss());
  await button.click();
  await expect(button).toBeVisible();
  expect(deletes).toBe(0);
  page.once("dialog", dialog=>dialog.accept());
  await button.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(deletes).toBe(1);
});
