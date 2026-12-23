import { test, expect, type APIRequestContext } from "@playwright/test";

async function admin(request: APIRequestContext) {
  const login = await request.post("/api/auth", {
    data: { password: process.env.E2E_ADMIN_PASSWORD },
  });
  expect(login.ok()).toBeTruthy();
  return { "x-admin-token": (await login.json()).token as string };
}
test("published products reach shoppers and anonymous cart events reach admins", async ({
  page,
  request,
}) => {
  const headers = await admin(request);
  const name = "Test coffee " + Date.now();
  const draft = await request.post("/api/products", {
    headers,
    data: { name, price: 89.5, stock: 4, active: false },
  });
  expect(draft.ok(), await draft.text()).toBeTruthy();
  const { id } = await draft.json();
  expect(await (await request.get("/api/notifications")).text()).not.toContain(
    name,
  );
  await request.put("/api/products/" + id, { headers, data: { active: true } });
  await page.goto("/");
  await page.getByRole("button", { name: /new arrivals/i }).click();
  await page
    .getByRole("button", { name: new RegExp(name) })
    .last()
    .click();
  const modal = page.getByRole("dialog");
  await expect(modal.getByText(name).first()).toBeVisible();
  const event = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/notifications") && r.request().method() === "POST",
  );
  await modal.getByText("Add to Cart", { exact: true }).click();
  expect((await event).status()).toBe(204);
  expect((await request.get("/api/notifications?scope=cart")).status()).toBe(
    401,
  );
  const feed = await (
    await request.get("/api/notifications?scope=cart", { headers })
  ).json();
  expect(feed[0]).toMatchObject({ name, additions: 1 });
  expect(Object.keys(feed[0]).sort()).toEqual([
    "additions",
    "at",
    "id",
    "name",
  ]);
  await request.delete("/api/products/" + id, { headers });
});

test("guest checkout needs only delivery details and cancellation returns stock exactly once", async ({
  page,
  request,
}) => {
  const headers = await admin(request);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator('button:has-text("Add to Cart")').first().click();
  await page
    .getByLabel(/cart with 1/i)
    .first()
    .click();
  await page.getByRole("button", { name: /proceed to checkout/i }).click();
  await page.locator("#ck-name").fill("Test Shopper");
  await page.locator("#ck-phone").fill("9000000001");
  await page.locator("#ck-addr").fill("Local test delivery address");
  const submit = page.getByRole("button", { name: /place order/i });
  await expect(submit).toBeEnabled();
  const products = await (await request.get("/api/products")).json();
  await submit.click();
  await expect(page.getByText("Order Placed!", { exact: true })).toBeVisible();
  const orders = await (await request.get("/api/orders", { headers })).json();
  const order = orders.find(
    (o: { customerPhone: string }) => o.customerPhone === "9000000001",
  );
  expect(order.status).toBe("pending");
  const product = products.find(
    (p: { id: string }) => p.id === order.items[0].productId,
  );
  const stock = async () =>
    (await (await request.get("/api/products/" + product.id)).json()).stock;
  expect(await stock()).toBe(product.stock - 1);
  const update = (status: string) =>
    request.patch("/api/orders", { headers, data: { id: order.id, status } });
  expect((await update("confirmed")).ok()).toBeTruthy();
  expect((await update("cancelled")).ok()).toBeTruthy();
  expect((await update("cancelled")).status()).toBe(409);
  expect(await stock()).toBe(product.stock);
});

test("only one shopper gets the last unit, stale totals roll back, retries are idempotent", async ({
  request,
}) => {
  const headers = await admin(request);
  const product = await (
    await request.post("/api/products", {
      headers,
      data: { name: "Last unit", price: 99, stock: 1 },
    })
  ).json();
  const orders = await Promise.all(
    ["9000000002", "9000000003"].map(async (phone) => ({
      customerName: "Local test",
      customerAddress: "Temporary delivery address",
      customerPhone: phone,
      checkoutId: crypto.randomUUID(),
      items: [{ productId: product.id, quantity: 1 }],
      expectedTotal: 139,
    })),
  );
  const place = (data: unknown) => request.post("/api/orders", { data });
  expect((await place({ ...orders[0], expectedTotal: 138 })).status()).toBe(
    409,
  );
  const results = await Promise.all(orders.map(place));
  expect(results.map((r) => r.status()).sort()).toEqual([201, 409]);
  const winner = results.findIndex((r) => r.status() === 201);
  const created = await results[winner].json();
  expect(created.total).toBe(139);
  const replay = await (await place(orders[winner])).json();
  expect(replay.id).toBe(created.id);
  for (const status of ["confirmed", "delivered"]) {
    expect(
      (
        await request.patch("/api/orders", {
          headers,
          data: { id: created.id, status },
        })
      ).ok(),
    ).toBeTruthy();
  }
  expect(
    (
      await request.patch("/api/orders", {
        headers,
        data: { id: created.id, status: "cancelled" },
      })
    ).status(),
  ).toBe(409);
  await request.delete("/api/products/" + product.id, { headers });
});

test("logout invalidates the server session and no credentials appear in store settings", async ({
  request,
}) => {
  const headers = await admin(request);
  const settings = await (await request.get("/api/settings")).json();
  expect(settings).not.toHaveProperty("adminHash");
  expect(settings).not.toHaveProperty("adminSetupId");
  expect(settings).not.toHaveProperty("adminPassword");
  expect((await request.delete("/api/auth", { headers })).status()).toBe(204);
  expect((await request.get("/api/orders", { headers })).status()).toBe(401);
});

test("instant signup, account checkout, session persistence, sign out and sign in", async ({
  page,
  request,
}) => {
  const email = "sample-" + Date.now() + "@example.test";
  const password = crypto.randomUUID();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await page.locator("#account-name").fill("Sample Customer");
  await page.locator("#account-email").fill(email);
  await page.locator("#account-password").fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "My account" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "My account" })).toBeVisible();
  await page.locator('button:has-text("Add to Cart")').first().click();
  await page
    .getByLabel(/cart with 1/i)
    .first()
    .click();
  await page.getByRole("button", { name: /proceed to checkout/i }).click();
  await expect(page.locator("#ck-name")).toHaveValue("Sample Customer");
  await page.locator("#ck-phone").fill("9000000001");
  await page.locator("#ck-addr").fill("Example test address");
  await page.getByRole("button", { name: /place order/i }).click();
  await expect(page.getByText("Order Placed!", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Continue Shopping" }).click();
  await page.getByRole("button", { name: "My account" }).click();
  await expect(page.getByText(/^A3P-/)).toHaveCount(1);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("button", { name: "Sign in or create account" }),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/account")).json()).orders,
  ).toHaveLength(0);
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await page.getByRole("button", { name: /Already have/ }).click();
  await page.locator("#account-email").fill(email.toUpperCase());
  await page.locator("#account-password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "My account" }).click();
  await expect(page.getByText(/^A3P-/)).toHaveCount(1);
  await page.getByRole("link", { name: /Open account page/ }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText(/^A3P-/)).toHaveCount(1);
  expect((await page.request.get("/api/orders")).status()).toBe(401);
  const other = await request.post("/api/account", {
    data: {
      action: "signup",
      email: "new-" + email,
      password,
      name: "Different customer",
    },
  });
  expect(other.ok()).toBeTruthy();
  expect(
    (await (await request.get("/api/account")).json()).orders,
  ).toHaveLength(0);
});
