import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import sharp from "sharp";

test.beforeEach(async ({ page, baseURL }) => {
  // Keep the headless browser local, including tile and wallet balance requests.
  await page.context().route("**/*", (route) => {
    return route.request().url().startsWith(`${baseURL}/`) ? route.continue() : route.abort();
  });
  await page.addInitScript(() => localStorage.setItem("ecopulse.lang.v1", "es"));
});

test("shows report markers and separates demo from operational alerts", async ({ page }) => {
  await page.goto("/app");
  await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
  const alerts = page.getByRole("button", { name: "Alertas", exact: true });
  await alerts.click();
  await expect(page.getByText("Demo (no operativa)", { exact: true })).toBeVisible();
});

test("does not download the Solana RPC client until a wallet connects", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on("response", response => {
    if (new URL(response.url()).pathname.endsWith(".js")) scripts.push(response.text());
  });
  await page.goto("/app");
  await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
  const loadedRpc = async () => (await Promise.all(scripts)).some(script => script.includes("getFirstAvailableBlock"));
  expect(await loadedRpc()).toBe(false);
  await page.getByRole("button", { name: "Judge Mode" }).click();
  await expect.poll(loadedRpc).toBe(true);
});

async function submitFireReport(page: Page, color: string) {
  const photo = await sharp({
    create: { width: 160, height: 120, channels: 3, background: color },
  }).jpeg().toBuffer();
  await page.getByRole("button", { name: "Reportar evento" }).click();
  await page.locator("#photo-input").setInputFiles({ name: "evidence.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.getByRole("button", { name: "Incendio / Calor", exact: true }).click();
  const published = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/reports"
    && response.request().method() === "POST");
  await page.getByRole("button", { name: "Enviar reporte" }).click();
  const response = await published;
  expect(response.status()).toBe(201);
  await expect(page.getByText("Reporte enviado", { exact: true })).toBeVisible();
  const { report } = await response.json();
  return report as { id: string; walletAddress: string };
}

test("publishes a signed demo report and opens it on the map", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: -23.7364, longitude: -64.8545, accuracy: 12 });
  await page.goto("/app");
  await page.getByRole("button", { name: "Judge Mode" }).click();
  await submitFireReport(page, "#da5916");
  await page.getByRole("button", { name: "Ver en el mapa" }).click();
  await expect(page.getByRole("button", { name: "Mapa", exact: true }).and(page.locator('[aria-current="page"]'))).toBeVisible();
  await expect(page.getByRole("heading", { name: "Incendio / Calor reportado", exact: true })).toBeVisible();
});

test("reloads the production app offline after the service worker takes control", async ({ page, context }) => {
  await page.goto("/app");
  await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);

  const navigation = await page.reload();
  expect(navigation?.fromServiceWorker()).toBe(true);
  const alerts = page.getByRole("button", { name: "Alertas", exact: true });
  await alerts.click();
  await expect(alerts).toHaveAttribute("aria-current", "page");
});

test("counts corroboration from a nearby independent wallet but not the original wallet", async ({ page, context, request }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: -34.6152, longitude: -58.3816, accuracy: 12 });
  await page.goto("/app");
  await page.getByRole("button", { name: "Judge Mode" }).click();
  const original = await submitFireReport(page, "#077a99");
  await page.getByRole("button", { name: "Nuevo reporte" }).click();
  const sameWallet = await submitFireReport(page, "#347e6b");
  expect(sameWallet.walletAddress).toBe(original.walletAddress);

  const counts = async (...ids: string[]) => {
    const response = await request.get("/api/reports?limit=50");
    expect(response.ok()).toBe(true);
    const { reports } = await response.json() as { reports: { id: string; corroborations: number }[] };
    return ids.map((id) => reports.find((report) => report.id === id)?.corroborations);
  };
  expect(await counts(original.id, sameWallet.id)).toEqual([0, 0]);

  await page.getByRole("button", { name: "Impacto", exact: true }).click();
  await page.getByRole("button", { name: "Generar otra", exact: true }).click();
  await context.setGeolocation({ latitude: -34.6152, longitude: -58.3916, accuracy: 12 });
  const neighbor = await submitFireReport(page, "#835ca2");
  expect(neighbor.walletAddress).not.toBe(original.walletAddress);
  expect(await counts(original.id, sameWallet.id, neighbor.id)).toEqual([1, 1, 1]);
});

test("paginates demo reports without repeating a report", async ({ request }) => {
  const firstResponse = await request.get("/api/reports?limit=2");
  expect(firstResponse.ok()).toBe(true);
  const first = await firstResponse.json();
  expect(first.backend).toBe("memory");
  expect(first.reports).toHaveLength(2);
  expect(first.nextCursor).toBeTruthy();

  const secondResponse = await request.get("/api/reports", { params: { limit: 2, cursor: first.nextCursor } });
  expect(secondResponse.ok()).toBe(true);
  const second = await secondResponse.json();
  expect(second.reports).toHaveLength(2);
  expect(new Set([...first.reports, ...second.reports].map((report) => report.id)).size).toBe(4);
});

test("main views have no serious or critical accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const scan = async (view: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect.soft(violations.filter(({ impact }) => impact === "serious" || impact === "critical")
      .map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })), view).toEqual([]);
  };
  await scan("landing");
  await page.goto("/app");
  await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
  await scan("map");
  for (const name of ["Alertas", "Reportar evento", "Impacto"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await scan(name);
  }
  await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await page.locator(".leaflet-marker-icon").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await scan("report sheet");
});

test("supports visible keyboard focus and returns focus after closing a report sheet", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator("a:focus-visible, button:focus-visible")).toHaveCount(1);
  await page.goto("/app");
  const marker = page.locator(".leaflet-marker-icon").first();
  await expect(marker).toBeVisible();
  await page.locator(".leaflet-container").first().focus();
  await page.keyboard.press("Tab");
  await expect(marker).toBeFocused();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  const first = sheet.getByRole("button", { name: /cerrar/i });
  await expect(first).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(sheet.locator(":focus-visible")).toHaveCount(1);
  await expect(first).not.toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await expect(first).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(marker).toBeFocused();
});

test("publishes canonical landing metadata and a valid app manifest", async ({ page, request }) => {
  const canonical = "https://ecopulse-solana.vercel.app";
  await page.goto("/");
  await expect(page).toHaveTitle(/EcoPulse.*alertas ambientales/i);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  await expect(page.locator('meta[name="viewport"]')).not.toHaveAttribute("content", /maximum-scale/);
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain(`Sitemap: ${canonical}/sitemap.xml`);
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain(`<loc>${canonical}</loc>`);
  const manifestResponse = await request.get("/manifest.json");
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  expect(manifest).toMatchObject({ id: "/", start_url: "/app", scope: "/", display: "standalone" });
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.ok()).toBe(true);
    const { width, height } = await sharp(await response.body()).metadata();
    expect(`${width}x${height}`).toBe(icon.sizes);
  }
});
