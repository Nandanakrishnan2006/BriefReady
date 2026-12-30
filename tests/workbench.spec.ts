import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
});
test("themes, keyboard, motion and dimensions", async ({ page }, info) => {
  const root = page.locator("html");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: info.outputPath("desktop.png") });
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(245, 243, 239)",
  );
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Toggle theme").click();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(17, 16, 14)",
  );
  await page.locator(".drawing").hover({ position: { x: 40, y: 100 } });
  await expect
    .poll(() =>
      page
        .locator(".drawing")
        .evaluate((n) => n.style.getPropertyValue("--tilt")),
    )
    .toContain("deg");
  const input = page.locator("#request");
  const height = await input.evaluate((n) => n.clientHeight);
  await input.fill("Test\n".repeat(20));
  await expect
    .poll(() => input.evaluate((n) => n.clientHeight))
    .toBeGreaterThan(height);
  await expect(page.locator("#count")).toHaveText("100 / 12,000");
  const button = page.locator(".utilities .primary");
  await button.hover();
  await page.mouse.down();
  await expect(button).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 2)");
  await page.mouse.up();
  await page.getByText("Clear", { exact: true }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".kicker i")).toHaveCSS("animation-name", "none");
  for (const width of [1280, 1024, 900, 768, 721, 540, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    if (width === 390)
      await page.screenshot({
        path: info.outputPath("mobile.png"),
        fullPage: true,
      });
    expect(await root.evaluate((n) => n.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
});
test("file chooser, offline text, removal, unsupported sources and reset", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.setViewportSize({ width: 360, height: 850 });
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Upload File" }).click();
  const file = await chooser;
  expect(file.isMultiple()).toBeTruthy();
  await file.setFiles(
    ["txt", "md", "csv", "json", "png"].map((ext) => ({
      name: "brief." + ext,
      mimeType: ext === "png" ? "image/png" : "text/plain",
      buffer: Buffer.from("<script>alert(1)</script>"),
    })),
  );
  const submit = page.getByRole("button", { name: "Analyse Request" });
  await expect(submit).toBeDisabled();
  await expect(page.getByText(/Unsupported extraction/)).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Extract Text" }).first().click();
    await expect(page.locator("details")).toHaveCount(i + 1);
  }
  await page.locator("summary").first().click();
  await expect(page.locator("pre").first()).toHaveText(
    "<script>alert(1)</script>",
  );
  await expect(page.locator("#count")).toHaveText("100 / 12,000");
  await expect(submit).toBeEnabled();
  await expect(page.locator("#generated")).toHaveCount(0);
  await page.getByLabel("Remove brief.txt").click();
  await expect(page.locator(".attachment")).toHaveCount(4);
  expect(await page.locator("html").evaluate((n) => n.scrollWidth)).toBe(360);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.locator(".attachment")).toHaveCount(0);
  await page.locator("#request").fill("Custom project");
  await expect(submit).toBeEnabled();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "New Brief" }).click();
  await expect(page.locator("#request")).toHaveValue("");
  expect(
    requests.filter((u) => u.includes("/api/") || u.includes("openai.com")),
  ).toEqual([]);
});
test("drag, count, byte limits, invalid encodings and character budget", async ({
  page,
}) => {
  async function drop(sizes: number[]) {
    const dataTransfer = await page.evaluateHandle((ns) => {
      const dt = new DataTransfer();
      for (const n of ns)
        dt.items.add(new File([new Uint8Array(n)], "example.txt"));
      return dt;
    }, sizes);
    const box = page.locator(".composer");
    await box.dispatchEvent("dragover", { dataTransfer });
    await expect(page.locator(".drop")).toBeVisible();
    await box.dispatchEvent("drop", { dataTransfer });
    await dataTransfer.dispose();
    await expect(page.locator(".drop")).toHaveCount(0);
  }
  const feedback = page.locator("#feedback");
  await drop([10000001]);
  await expect(feedback).toContainText("10 MB");
  await drop([9000000, 9000000, 9000000]);
  await expect(feedback).toContainText("25 MB");
  await drop([1, 1, 1, 1, 1, 1]);
  await expect(feedback).toContainText("5 files");
  await drop([32]);
  await page.getByRole("button", { name: "Extract Text" }).click();
  await expect(page.getByText(/Binary data/)).toBeVisible();
  await page.getByText("Clear", { exact: true }).click();
  await page.locator("#request").fill("x".repeat(11998));
  await page.locator("input[type=file]").setInputFiles({
    name: "too.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("abc"),
  });
  await page.getByRole("button", { name: "Extract Text" }).click();
  await expect(page.locator(".attachment").getByRole("alert")).toContainText(
    "12,000",
  );
});
