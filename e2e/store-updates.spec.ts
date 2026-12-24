import { expect, test, type Page, type Locator } from "@playwright/test";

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
  await expect(page.getByRole("link", { name: /View original image/ })).toHaveCount(0);
  const detailUrl=page.url();
  await page.getByRole("button",{name:"Enlarge Sample refill"}).click();
  await expect(page.getByRole("button",{name:"Close image"})).toBeVisible();
  expect(page.url()).toBe(detailUrl);
  await page.goBack();
  await expect(page.getByRole("button",{name:"Close image"})).toHaveCount(0);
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
  test(`Uploaded homepage banner stays uncropped above the text at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route("**/api/settings", route => route.fulfill({ json: {
      storeName: "A3 Prime Store", heroImageUrl: "/brand/logo.png",
      heroTitle: "Fresh Products. Honest Prices.", announcement: "Shop our new collection",
      freeShipMsg: "Free local delivery on orders above ₹499",
    }}));
    await page.goto("/");
    const hero = page.getByRole("region", { name: /Fresh Products/ });
    const photo = hero.getByRole("img", { name: "A3 Prime Store store banner" });
    await expect(photo).toBeVisible();
    await expect(photo).toHaveAttribute("src", "/brand/logo.png");
    await expect(photo).toHaveCSS("object-fit", "contain");
    await expect(hero.locator("iframe, video, a")).toHaveCount(0);
    const box = await photo.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(Math.min(width, 1280) - 48);
    for (const item of await hero.locator("button:not([aria-haspopup=dialog]), a, h1, p").all()) {
      expect((await item.boundingBox())!.y).toBeGreaterThanOrEqual(box!.y + box!.height - 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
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

test("admin replaces and removes the homepage banner and edits its text", async ({ page }) => {
  await page.setViewportSize({width: 375, height: 840});
  let settings = {
    storeName: "Test shop", phone: "9000000000", heroImageUrl: "/brand/logo.png",
    heroTitle: "Old heading", heroSubtitle: "Old subtitle",
  };
  await page.route("**/api/settings", async route => {
    if (route.request().method() === "PUT") {
      expect(route.request().headers()["x-admin-token"]).toBe("session");
      settings = {...settings, ...route.request().postDataJSON()};
    }
    await route.fulfill({json: settings});
  });
  await page.route("**/api/upload", route => route.fulfill({json:{url:"/brand/logo.png?v=2"}}));
  const openSettings = () => page.goto("/admin#admin/settings");
  const save = async () => {
    const saved = page.waitForResponse(r => r.url().endsWith("/api/settings") && r.request().method()==="PUT");
    await page.getByRole("button", {name:"Save All Changes"}).last().click();
    await saved;
  };
  await openSettings();
  const picker = page.waitForEvent("filechooser");
  await page.getByRole("button", {name:"Replace banner"}).click();
  await (await picker).setFiles("public/brand/logo.png");
  await expect(page.getByAltText("Homepage banner preview")).toHaveAttribute("src","/brand/logo.png?v=2");
  await page.getByLabel("Hero Title").fill("A new collection");
  await page.getByLabel("Hero Subtitle").fill("Now in stock");
  await save();
  await page.goto("/");
  const hero = page.getByRole("region", {name:"A new collection"});
  await expect(hero.getByRole("img")).toHaveAttribute("src","/brand/logo.png?v=2");
  await expect(hero.getByText("Now in stock")).toBeVisible();
  await openSettings();
  await page.getByRole("button", {name:"Remove banner"}).click();
  await expect(page.getByRole("button", {name:"Upload banner"})).toBeVisible();
  await page.getByLabel("Hero Subtitle").fill("");
  await save();
  await page.goto("/");
  await expect(hero).toBeVisible();
  await expect(hero.locator("img, iframe, video, p")).toHaveCount(0);
});

test("photos open on the same page and support zoom, gallery navigation and close", async ({page})=>{
  await page.setViewportSize({width:360,height:780});
  await page.route("**/api/products*", route=>route.fulfill({json:[{...product,images:["/brand/logo.png","/brand/logo.png?2"]}]}));
  await page.goto("/");
  const original=page.url();
  await page.getByRole("button",{name:"Enlarge Sample refill"}).click();
  const viewer=page.getByRole("dialog");
  await expect(viewer).toBeVisible();
  await page.getByRole("button",{name:"Next image"}).click();
  await expect(viewer.getByRole("img")).toHaveAttribute("src","/brand/logo.png?2");
  const photo=viewer.getByRole("img");
  await photo.dispatchEvent("touchstart",{touches:[{identifier:0,clientX:60,clientY:230}]});
  await photo.dispatchEvent("touchend",{changedTouches:[{identifier:0,clientX:255,clientY:233}]});
  await expect(photo).toHaveAttribute("src","/brand/logo.png");
  await page.getByRole("button",{name:"Zoom in"}).click();
  await expect(viewer.getByRole("img")).toHaveCSS("object-fit","contain");
  await expect.poll(async()=> (await viewer.getByRole("img").boundingBox())?.width).toBeGreaterThan(360);
  await page.getByRole("button",{name:"Zoom out"}).click();
  await page.getByRole("button",{name:"Close image"}).click();
  await expect(viewer).toHaveCount(0);
  expect(page.context().pages()).toHaveLength(1);
  expect(page.url()).toBe(original);
  await page.getByText(product.name,{exact:true}).click();
  await expect(page.getByRole("button",{name:"Buy Now"})).toBeVisible();
});

async function keyboard(page:Page,height:number,top=0){
  // Simulate phones that pan and shrink only the visual viewport.
  await page.evaluate(({height,top})=>{
    const viewport=window.visualViewport!;
    Object.defineProperties(viewport,{
      height:{configurable:true,value:height},
      offsetTop:{configurable:true,value:top},
    });
    viewport.dispatchEvent(new Event("resize"));
    viewport.dispatchEvent(new Event("scroll"));
  },{height,top});
}
async function visibleField(field:Locator,top:number,height:number){
  await expect(field).toBeFocused();
  await expect.poll(async()=>field.evaluate((el,{top,height})=>{
    const box=el.getBoundingClientRect();
    return box.top>=top && box.bottom<=top+height &&
      document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===el;
  },{top,height})).toBe(true);
}

test("admin can keep editing while the phone keyboard moves",async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto("/admin#admin/products/edit/sample");
  const pos=page.getByLabel("Display position");
  await pos.fill("9");
  await keyboard(page,340,58);
  await visibleField(pos,58,340);
  const min=page.getByLabel("Minimum quantity");
  await min.fill("5");
  await keyboard(page,265,100);
  await visibleField(min,100,265);
  await expect(pos).toHaveValue("9");
  await keyboard(page,800);
  await expect(min).toHaveValue("5");
});

test("cart quantities and checkout fields stay above the phone keyboard",async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto("/");
  await page.getByText(product.name,{exact:true}).click();
  await page.getByRole("button",{name:"Buy Now"}).click();
  const qty=page.getByLabel("Quantity for Sample refill");
  await qty.fill("7");
  await keyboard(page,350,50);
  await visibleField(qty,50,350);
  await qty.press("Enter");
  await keyboard(page,812);
  await page.getByRole("button",{name:"Proceed to Checkout"}).click();
  const address=page.locator("#ck-addr");
  await address.fill("Market road");
  await keyboard(page,320,70);
  await visibleField(address,70,320);
  await address.pressSequentially(" near school");
  await expect(address).toHaveValue("Market road near school");
  await page.locator("#ck-note").fill("Call once");
  await visibleField(page.locator("#ck-note"),70,320);
});

test("phone account form keeps its last field in view and restores the screen after blur",async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto("/account");
  const field=page.locator("#account-password");
  await field.fill("local-sample-only");
  await keyboard(page,302);
  await visibleField(field,0,302);
  await field.blur();
  await keyboard(page,812);
  await expect(page.locator("html")).not.toHaveAttribute("data-editing",/.+/);
  await expect(field).toHaveValue("local-sample-only");
});
