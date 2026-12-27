import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  validateProductField,
  validateProductForm,
} from "../frontend/src/utils/validateProduct.ts";
import { formatCurrency } from "../frontend/src/utils/formatCurrency.ts";
import {
  DEFAULT_THEME,
  THEMES,
  isDarkTheme,
} from "../frontend/src/constants/themes.ts";
import { useThemeStore } from "../frontend/src/store/useThemeStore.ts";
import { buildConnectionString } from "../backend/config/db.ts";
import { validateProductPayload } from "../backend/utils/validateProductInput.ts";
import { createApp } from "../backend/app.ts";
import type { Product } from "../backend/types/product.ts";

process.env.NODE_ENV = "test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDistDir = path.resolve(__dirname, "../frontend/dist");
const backendDistDir = path.resolve(__dirname, "../dist");

async function withTestServer(
  run: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = createApp({ enableStaticSpa: true, enableArcjet: false });
  const server = http.createServer(app);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test("validateProductField accepts valid product fields", () => {
  assert.equal(validateProductField("name", "Mechanical Keyboard"), "");
  assert.equal(validateProductField("price", "129.99"), "");
  assert.equal(
    validateProductField("image", "https://images.unsplash.com/photo-123"),
    ""
  );
});

test("validateProductField rejects invalid name, price, and dangerous image URLs", () => {
  assert.notEqual(validateProductField("name", ""), "");
  assert.notEqual(validateProductField("name", "A"), "");
  assert.notEqual(validateProductField("name", "x".repeat(256)), "");

  assert.notEqual(validateProductField("price", ""), "");
  assert.notEqual(validateProductField("price", "0"), "");
  assert.notEqual(validateProductField("price", "-15"), "");
  assert.notEqual(validateProductField("price", "100000000"), "");

  assert.notEqual(validateProductField("image", "not-a-url"), "");
  assert.notEqual(validateProductField("image", "ftp://example.com/img.png"), "");
  assert.notEqual(validateProductField("image", "javascript:alert(1)"), "");
  assert.notEqual(
    validateProductField("image", `https://example.com/${"a".repeat(250)}.png`),
    ""
  );
});

test("validateProductForm and formatCurrency handle valid and edge inputs", () => {
  const invalidErrors = validateProductForm({
    name: "",
    price: "-5",
    image: "bad-url",
  });
  assert.deepEqual(Object.keys(invalidErrors).sort(), ["image", "name", "price"]);

  const validErrors = validateProductForm({
    name: "Gaming Mouse",
    price: "59.50",
    image: "https://example.com/mouse.jpg",
  });
  assert.deepEqual(validErrors, {});

  assert.equal(formatCurrency(1299.5), "$1,299.50");
  assert.equal(formatCurrency("79.99"), "$79.99");
  assert.equal(formatCurrency(null), "$0.00");
  assert.equal(formatCurrency("not-a-number"), "$0.00");
});

test("backend validateProductPayload blocks XSS schemes, oversized fields, and boolean coercion", () => {
  assert.equal(validateProductPayload(null).ok, false);
  assert.equal(
    validateProductPayload({
      name: "Valid Name",
      price: true,
      image: "https://example.com/a.jpg",
    }).ok,
    false
  );
  assert.equal(
    validateProductPayload({
      name: "Valid Name",
      price: 25,
      image: "javascript:alert(1)",
    }).ok,
    false
  );
  assert.equal(
    validateProductPayload({
      name: "x".repeat(256),
      price: 25,
      image: "https://example.com/a.jpg",
    }).ok,
    false
  );

  const valid = validateProductPayload({
    name: "  Studio Headphones  ",
    price: "199.95",
    image: "  https://example.com/headphones.jpg  ",
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.data, {
      name: "Studio Headphones",
      price: 199.95,
      image: "https://example.com/headphones.jpg",
    });
  }
});

test("buildConnectionString prefers DATABASE_URL and URL-encodes PG credentials", () => {
  assert.equal(
    buildConnectionString({
      DATABASE_URL: "postgresql://direct-user:pass@ep-neon.tech/db?sslmode=require",
      PGUSER: "ignored",
    }),
    "postgresql://direct-user:pass@ep-neon.tech/db?sslmode=require"
  );

  const encoded = buildConnectionString({
    PGUSER: "user@org",
    PGPASSWORD: "p@ss#word?1%2",
    PGHOST: "ep-cool.aws.neon.tech",
    PGDATABASE: "my_db",
  });
  assert.equal(
    encoded,
    "postgresql://user%40org:p%40ss%23word%3F1%252@ep-cool.aws.neon.tech/my_db?sslmode=require"
  );
});

test("useThemeStore initializes with DEFAULT_THEME, classifies dark/light themes, and ignores unknown themes", () => {
  assert.equal(useThemeStore.getState().theme, DEFAULT_THEME);
  assert.equal(isDarkTheme("forest"), true);
  assert.equal(isDarkTheme("dracula"), true);
  assert.equal(isDarkTheme("light"), false);
  assert.equal(isDarkTheme("pastel"), false);

  useThemeStore.getState().setTheme("dracula");
  assert.equal(useThemeStore.getState().theme, "dracula");

  useThemeStore.getState().setTheme("non-existent-theme");
  assert.equal(useThemeStore.getState().theme, "dracula");

  useThemeStore.getState().setTheme(DEFAULT_THEME);
});

test("production build artifacts include theme-init.js, color-scheme metadata, compiled backend, and all DaisyUI themes", () => {
  const indexHtmlPath = path.join(frontendDistDir, "index.html");
  const themeInitPath = path.join(frontendDistDir, "theme-init.js");
  assert.equal(fs.existsSync(indexHtmlPath), true, "frontend/dist/index.html must exist");
  assert.equal(fs.existsSync(themeInitPath), true, "frontend/dist/theme-init.js must exist");
  assert.equal(
    fs.existsSync(path.join(backendDistDir, "server.js")),
    true,
    "dist/server.js must exist"
  );
  assert.equal(
    fs.existsSync(path.join(backendDistDir, "app.js")),
    true,
    "dist/app.js must exist"
  );

  const indexHtml = fs.readFileSync(indexHtmlPath, "utf8");
  assert.equal(indexHtml.includes('name="color-scheme"'), true);
  assert.equal(indexHtml.includes('src="/theme-init.js"'), true);

  const assetsDir = path.join(frontendDistDir, "assets");
  const assetFiles = fs.readdirSync(assetsDir);
  const cssFile = assetFiles.find((file) => file.endsWith(".css"));
  const jsFiles = assetFiles.filter((file) => file.endsWith(".js"));

  assert.ok(cssFile, "Compiled CSS bundle must exist");
  assert.equal(
    jsFiles.length >= 2,
    true,
    "Route-level code splitting should emit main + lazy route JS chunks"
  );

  const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), "utf8");
  for (const { name } of THEMES) {
    assert.equal(
      cssContent.includes(`[data-theme=${name}]`),
      true,
      `Compiled CSS must include [data-theme=${name}]`
    );
  }
});

test("Express HTTP stack enforces CSP headers, JSON error handling, payload limits, and SPA fallback", async () => {
  await withTestServer(async (baseUrl) => {
    // 1. Health check & Helmet security headers
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: "ok" });

    const csp = healthRes.headers.get("content-security-policy") ?? "";
    assert.equal(csp.includes("script-src 'self'"), true);
    assert.equal(csp.includes("frame-ancestors 'none'"), true);
    assert.equal(healthRes.headers.get("x-content-type-options"), "nosniff");

    // 2. Unknown /api route returns JSON 404 (not SPA HTML)
    const api404Res = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(api404Res.status, 404);
    assert.equal(
      (api404Res.headers.get("content-type") ?? "").includes("application/json"),
      true
    );

    // 3. Malformed JSON returns 400 JSON (not HTML stack trace)
    const badJsonRes = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"name": "Broken JSON"',
    });
    assert.equal(badJsonRes.status, 400);
    const badJsonBody = (await badJsonRes.json()) as {
      success: boolean;
      message: string;
    };
    assert.equal(badJsonBody.success, false);

    // 4. Oversized JSON payload (>16kb) returns 413 Payload Too Large
    const hugeRes = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Oversized",
        price: 10,
        image: `https://example.com/${"a".repeat(20_000)}`,
      }),
    });
    assert.equal(hugeRes.status, 413);

    // 5. SPA deep-link route serves index.html & theme-init.js serves JS
    const spaRes = await fetch(`${baseUrl}/product/42`);
    assert.equal(spaRes.status, 200);
    const spaHtml = await spaRes.text();
    assert.equal(spaHtml.includes('<div id="root"></div>'), true);

    const themeScriptRes = await fetch(`${baseUrl}/theme-init.js`);
    assert.equal(themeScriptRes.status, 200);
  });
});

test("HTTP API executes full PostgreSQL CRUD lifecycle and rejects invalid inputs", async () => {
  await withTestServer(async (baseUrl) => {
    // 1. Invalid ID returns 400
    const badIdRes = await fetch(`${baseUrl}/api/products/not-an-id`);
    assert.equal(badIdRes.status, 400);

    // 2. Dangerous javascript: URL returns 400
    const xssRes = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "XSS Attempt",
        price: 19.99,
        image: "javascript:alert(1)",
      }),
    });
    assert.equal(xssRes.status, 400);

    // 3. Create product via HTTP POST
    const createRes = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Automated HTTP Test Product",
        price: 129.99,
        image:
          "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600",
      }),
    });
    assert.equal(createRes.status, 201);
    const createdBody = (await createRes.json()) as {
      success: boolean;
      data: Product;
    };
    assert.equal(createdBody.success, true);
    const createdId = createdBody.data.id;
    assert.ok(createdId);

    try {
      // 4. Fetch single product via HTTP GET
      const getOneRes = await fetch(`${baseUrl}/api/products/${createdId}`);
      assert.equal(getOneRes.status, 200);
      const getOneBody = (await getOneRes.json()) as {
        success: boolean;
        data: Product;
      };
      assert.equal(getOneBody.data.name, "Automated HTTP Test Product");

      // 5. Fetch all products via HTTP GET
      const getAllRes = await fetch(`${baseUrl}/api/products`);
      assert.equal(getAllRes.status, 200);
      const getAllBody = (await getAllRes.json()) as {
        success: boolean;
        data: Product[];
      };
      assert.equal(
        getAllBody.data.some((item) => item.id === createdId),
        true
      );

      // 6. Update product via HTTP PUT
      const updateRes = await fetch(`${baseUrl}/api/products/${createdId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Automated HTTP Test Product Updated",
          price: 149.5,
          image:
            "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600",
        }),
      });
      assert.equal(updateRes.status, 200);
      const updateBody = (await updateRes.json()) as {
        success: boolean;
        data: Product;
      };
      assert.equal(
        updateBody.data.name,
        "Automated HTTP Test Product Updated"
      );
      assert.equal(Number(updateBody.data.price), 149.5);
    } finally {
      // 7. Delete product via HTTP DELETE
      const deleteRes = await fetch(`${baseUrl}/api/products/${createdId}`, {
        method: "DELETE",
      });
      assert.equal(deleteRes.status, 200);
    }

    // 8. Confirm 404 after deletion
    const afterDeleteRes = await fetch(`${baseUrl}/api/products/${createdId}`);
    assert.equal(afterDeleteRes.status, 404);
  });
});
