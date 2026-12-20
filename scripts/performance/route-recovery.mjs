import assert from "node:assert/strict";
import { chromium } from "playwright";

// Run against a production build. All admin data stays inside the test browser.
const origin = process.env.AUDIT_ORIGIN ?? "http://127.0.0.1:4174";
const project = {
  _id: "test-project",
  title: "مشروع تجريبي",
  slug: "test-project",
  summary: "Test project",
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
  images: {},
};
const editPath = `/admin/projects/${project._id}/edit`;
const browser = await chromium.launch({ executablePath: chromium.executablePath() });

try {
  for (const mode of ["normal", "stale", "persistent", "storage-blocked"]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    let documents = 0;
    let failures = 0;
    let unavailable = mode !== "normal";
    page.on("request", (request) => {
      if (request.isNavigationRequest()) documents++;
    });
    await page.addInitScript((blocked) => {
      localStorage.setItem("accessToken", "test");
      localStorage.setItem("user", JSON.stringify({ name: "Test", role: "admin" }));
      if (blocked) {
        Object.defineProperty(window, "sessionStorage", {
          get() { throw new DOMException("Blocked", "SecurityError"); },
        });
      }
    }, mode === "storage-blocked");
    await page.route("**/api/**", (route) => {
      const { pathname } = new URL(route.request().url());
      let data = [];
      if (pathname === "/api/projects/admin") data = [project];
      if (pathname === `/api/projects/admin/${project._id}`) data = project;
      return route.fulfill({ json: {
        data, meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      } });
    });
    await page.route("**/assets/ProjectForm-*.js", (route) => {
      if (!unavailable || (mode === "stale" && documents > 1)) {
        return route.continue();
      }
      failures++;
      return route.fulfill({ status: 404, body: "Not found" });
    });

    await page.goto(origin + "/admin/projects");
    await page.locator(`a[href="${editPath}"]`).first().click();
    const manual = mode === "persistent" || mode === "storage-blocked";
    if (manual) {
      const retry = page.getByRole("button", { name: "إعادة المحاولة" });
      if (mode === "persistent") {
        await page.waitForFunction(() =>
          performance.getEntriesByType("navigation")[0].type === "reload"
        );
      }
      await retry.waitFor();
      assert.equal(documents, mode === "persistent" ? 2 : 1);
      unavailable = false;
      await retry.click();
    }
    await page.waitForFunction(
      (title) => document.querySelector('input[name="title"]')?.value === title,
      project.title,
    );
    assert.equal(page.url(), origin + editPath);
    assert.equal(documents, { normal: 1, stale: 2, persistent: 3, "storage-blocked": 2 }[mode]);
    assert.equal(failures > 0, mode !== "normal");
    console.log(mode, { documents, failures, formLoaded: true });
    await page.close();
  }
} finally {
  await browser.close();
}
