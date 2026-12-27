import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { chromium } from "playwright-core";

import { createApp } from "../backend/app.ts";
import type { Product } from "../backend/types/product.ts";

process.env.NODE_ENV = "test";

function resolveBrowserExecutable(): string | null {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter((item): item is string => Boolean(item));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

test("End-to-end production browser QA: CSP, themes, a11y, validation, SPA routing, responsive layout, and CRUD", async (t) => {
  const executablePath = resolveBrowserExecutable();
  if (!executablePath) {
    t.skip("No local Chrome/Edge executable found for playwright-core E2E run");
    return;
  }

  const screenshotDir = process.env.E2E_SCREENSHOT_DIR;
  if (screenshotDir) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  const app = createApp({ enableStaticSpa: true, enableArcjet: false });
  const server = http.createServer(app);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({
    executablePath,
    headless: true,
  });

  let createdProductName: string | null = null;

  // Clean up any leftover E2E test product from a previously interrupted run
  try {
    const initialListRes = await fetch(`${baseUrl}/api/products`);
    const initialList = (await initialListRes.json()) as { data?: Product[] };
    for (const item of initialList.data ?? []) {
      if (item.name.startsWith("E2E Studio Lamp ")) {
        await fetch(`${baseUrl}/api/products/${item.id}`, { method: "DELETE" });
      }
    }
  } catch {
    // Ignore pre-cleanup errors
  }

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        // Ignore third-party Unsplash image network hiccups if offline, but capture all app/CSP errors
        const text = msg.text();
        if (!text.includes("images.unsplash.com")) {
          consoleErrors.push(text);
        }
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    // 1. Initial Load, Global Accessibility & CSP Check
    await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await page
      .getByRole("heading", { name: "Store Inventory" })
      .waitFor({ state: "visible" });

    const globalA11y = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      title: document.title,
      theme: document.documentElement.getAttribute("data-theme"),
      colorSchemeMeta:
        document
          .querySelector('meta[name="color-scheme"]')
          ?.getAttribute("content") ?? null,
      hasMainLandmark: Boolean(document.querySelector("main#main-content")),
      hasSkipLink: Boolean(
        document.querySelector('a[href="#main-content"]')
      ),
      unlabeledControls: Array.from(
        document.querySelectorAll("button, a[href]")
      )
        .filter((el) => {
          const text = (el.textContent ?? "").trim();
          const ariaLabel = el.getAttribute("aria-label");
          const ariaLabelledBy = el.getAttribute("aria-labelledby");
          return !text && !ariaLabel && !ariaLabelledBy;
        })
        .map((el) => el.outerHTML),
    }));

    assert.equal(globalA11y.lang, "en");
    assert.equal(globalA11y.title, "POSGRESTORE");
    assert.equal(globalA11y.theme, "forest");
    assert.equal(globalA11y.colorSchemeMeta, "light dark");
    assert.equal(globalA11y.hasMainLandmark, true);
    assert.equal(globalA11y.hasSkipLink, true);
    assert.deepEqual(
      globalA11y.unlabeledControls,
      [],
      "All buttons and links must have an accessible name"
    );

    if (screenshotDir) {
      await page.screenshot({
        path: path.join(screenshotDir, "01-desktop-home.png"),
        fullPage: true,
      });
    }

    // 2. Theme Switching & Persistence Across Reload
    await page.getByRole("button", { name: "Select theme" }).click();
    await page.getByRole("button", { name: "Dracula" }).click();

    const draculaState = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute("data-theme"),
      colorScheme: document.documentElement.style.colorScheme,
    }));
    assert.equal(draculaState.theme, "dracula");
    assert.equal(draculaState.colorScheme, "dark");

    await page.getByRole("button", { name: "Select theme" }).click();
    await page.getByRole("button", { name: "Light" }).click();

    const lightState = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute("data-theme"),
      colorScheme: document.documentElement.style.colorScheme,
    }));
    assert.equal(lightState.theme, "light");
    assert.equal(lightState.colorScheme, "light");

    await page.getByRole("button", { name: "Select theme" }).click();
    await page.getByRole("button", { name: "Forest" }).click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page
      .getByRole("heading", { name: "Store Inventory" })
      .waitFor({ state: "visible" });
    assert.equal(
      await page.evaluate(() =>
        document.documentElement.getAttribute("data-theme")
      ),
      "forest"
    );

    // 3. Add Product Modal, Orphaned Input Audit & Form Validation
    await page.getByRole("button", { name: "Add Product" }).first().click();
    const addDialog = page.locator("dialog#add_product_modal");
    await assert.doesNotReject(() => addDialog.waitFor({ state: "visible" }));

    const modalInputAudit = await page.evaluate(() => {
      const inputs = Array.from(
        document.querySelectorAll<HTMLInputElement>(
          "dialog#add_product_modal input"
        )
      );
      const orphaned = inputs.filter((input) => {
        const hasLabelFor =
          Boolean(input.id) &&
          Boolean(document.querySelector(`label[for="${input.id}"]`));
        const hasAria =
          Boolean(input.getAttribute("aria-label")) ||
          Boolean(input.getAttribute("aria-labelledby"));
        return !hasLabelFor && !hasAria && !input.closest("label");
      });
      const initialAriaInvalid = inputs.map((i) =>
        i.getAttribute("aria-invalid")
      );
      return {
        inputCount: inputs.length,
        orphanedCount: orphaned.length,
        initialAriaInvalid,
      };
    });

    assert.equal(modalInputAudit.inputCount, 3);
    assert.equal(modalInputAudit.orphanedCount, 0);
    assert.deepEqual(modalInputAudit.initialAriaInvalid, [
      "false",
      "false",
      "false",
    ]);

    // Trigger empty submit validation
    await addDialog.getByRole("button", { name: "Add Product" }).click();

    const afterInvalidSubmit = await page.evaluate(() => {
      const inputs = Array.from(
        document.querySelectorAll<HTMLInputElement>(
          "dialog#add_product_modal input"
        )
      );
      return {
        ariaInvalid: inputs.map((i) => i.getAttribute("aria-invalid")),
        focusedName: (document.activeElement as HTMLInputElement | null)?.name,
      };
    });
    assert.deepEqual(afterInvalidSubmit.ariaInvalid, ["true", "true", "true"]);
    assert.equal(afterInvalidSubmit.focusedName, "name");

    // Fill valid product and submit
    const uniqueSuffix = Date.now().toString().slice(-5);
    createdProductName = `E2E Studio Lamp ${uniqueSuffix}`;
    await addDialog.getByLabel(/Product Name/i).fill(createdProductName);
    await addDialog.getByLabel(/Price \(USD\)/i).fill("84.50");
    await addDialog
      .getByLabel(/Image URL/i)
      .fill(`${baseUrl}/favicon.svg`);

    if (screenshotDir) {
      await page.screenshot({
        path: path.join(screenshotDir, "02-add-product-modal.png"),
      });
    }

    await addDialog.getByRole("button", { name: "Add Product" }).click();
    await page
      .getByRole("heading", { name: createdProductName })
      .waitFor({ state: "visible" });

    // Verify LCP priority & explicit image dimensions on first card
    const firstCardImgAttrs = await page.evaluate(() => {
      const firstImg = document.querySelector<HTMLImageElement>(
        "main ul li:first-child article img"
      );
      if (!firstImg) return null;
      return {
        fetchPriority: firstImg.getAttribute("fetchpriority"),
        loading: firstImg.getAttribute("loading"),
        width: firstImg.getAttribute("width"),
        height: firstImg.getAttribute("height"),
      };
    });
    assert.ok(firstCardImgAttrs);
    assert.equal(firstCardImgAttrs.fetchPriority, "high");
    assert.equal(firstCardImgAttrs.loading, null);
    assert.equal(firstCardImgAttrs.width, "640");
    assert.equal(firstCardImgAttrs.height, "480");

    // 4. Edit Product Page & SPA Hard Refresh
    await page
      .getByRole("link", { name: `Edit ${createdProductName}`, exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Edit Product" })
      .waitFor({ state: "visible" });
    assert.match(page.url(), /\/product\/\d+$/);

    // Hard reload directly on /product/:id to test SPA fallback
    await page.reload({ waitUntil: "domcontentloaded" });
    await page
      .getByRole("heading", { name: "Edit Product" })
      .waitFor({ state: "visible", timeout: 15000 });

    const updatedName = `${createdProductName} Pro`;
    await page.getByLabel(/Product Name/i).fill(updatedName);
    await page.getByLabel(/Price \(USD\)/i).fill("1099.95");
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/products/") &&
          res.request().method() === "PUT" &&
          res.status() === 200
      ),
      page.getByRole("button", { name: "Save Changes" }).click(),
    ]);

    await page
      .getByRole("button", { name: "Save Changes" })
      .waitFor({ state: "visible" });
    await page.getByText("$1,099.95").waitFor({ state: "visible" });
    createdProductName = updatedName;

    if (screenshotDir) {
      await page.screenshot({
        path: path.join(screenshotDir, "03-edit-product-page.png"),
        fullPage: true,
      });
    }

    await page.getByRole("link", { name: "Back to Products" }).click();
    await page
      .getByRole("heading", { name: updatedName })
      .waitFor({ state: "visible" });

    // 5. Mobile Responsive Viewport (375x812) & Delete Confirmation Modal
    await page.setViewportSize({ width: 375, height: 812 });
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    assert.equal(
      hasHorizontalOverflow,
      false,
      "Mobile 375px layout must not overflow horizontally"
    );

    if (screenshotDir) {
      await page.screenshot({
        path: path.join(screenshotDir, "04-mobile-home.png"),
        fullPage: true,
      });
    }

    // Click Delete -> confirm confirmation modal opens instead of instant delete
    await page
      .getByRole("button", { name: `Delete ${updatedName}`, exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Delete Product?" })
      .waitFor({ state: "visible" });

    // Cancel first -> product stays
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(
      await page.getByRole("heading", { name: updatedName, exact: true }).isVisible(),
      true
    );

    // Confirm Delete -> product is removed
    await page
      .getByRole("button", { name: `Delete ${updatedName}`, exact: true })
      .click();
    const confirmDialog = page.locator("dialog[open]");
    await confirmDialog.getByRole("button", { name: "Delete", exact: true }).click();

    await page
      .getByRole("heading", { name: updatedName })
      .waitFor({ state: "detached" });
    createdProductName = null;

    // 6. Verify 0 console/CSP/runtime errors across entire session
    assert.deepEqual(consoleErrors, [], "Expected 0 browser console/CSP errors");
    assert.deepEqual(pageErrors, [], "Expected 0 uncaught page errors");

    await context.close();
  } finally {
    // Guaranteed cleanup if test aborted mid-way after product creation
    if (createdProductName) {
      try {
        const res = await fetch(`${baseUrl}/api/products`);
        const body = (await res.json()) as { data?: Product[] };
        const leftover = body.data?.find((p) => p.name === createdProductName);
        if (leftover) {
          await fetch(`${baseUrl}/api/products/${leftover.id}`, {
            method: "DELETE",
          });
        }
      } catch {
        // Ignore cleanup errors
      }
    }
    await browser.close();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
