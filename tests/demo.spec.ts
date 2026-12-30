import { test, expect } from "@playwright/test";
for (const [index, name] of [
  "E-commerce website",
  "Mobile application",
  "Business portfolio website",
].entries()) {
  test(name, async ({ page }, info) => {
    const width = [1366, 768, 360][index];
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true }).first();
    const fits = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    await fits();
    await expect(button("Analyse Request")).toBeDisabled();
    await expect(
      page.getByText("Live Analysis", { exact: true }),
    ).toBeVisible();
    await page.locator("#request").fill("x".repeat(12001));
    await expect(button("Analyse Request")).toBeDisabled();
    await button("Clear").click();
    await button("Toggle theme").click();
    await button("Load Sample").click();
    await page.getByRole("dialog").getByRole("button", { name }).click();
    await expect(page.getByText("Demo Mode")).toBeVisible();
    await button("Analyse Request").click();
    await expect(page.locator(".project")).toHaveText(name);
    await fits();
    await button("View Evidence").click();
    await expect(page.locator("aside mark")).toHaveText(
      (await page.locator("blockquote").first().innerText()).slice(1, -1),
    );
    if (index === 0)
      await page.screenshot({ path: info.outputPath("results.png") });
    await button("Deliverables").click();
    await page.getByRole("checkbox").first().check();
    await expect(page.locator("#generated").getByRole("status")).toContainText(
      "1 of 2",
    );
    await button("Questions").click();
    const clipboard = () =>
      page.evaluate(async () =>
        (await navigator.clipboard.readText()).replaceAll("\r\n", "\n"),
      );
    await button("Copy All Questions").click();
    await expect.poll(clipboard).toContain("?");
    await button("Project brief").click();
    await expect(
      page.getByRole("textbox", { name: "User notes" }),
    ).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Confirmed scope" }),
    ).toBeVisible();
    await page
      .getByRole("textbox", { name: "Budget", exact: true })
      .fill("Proposed 200");
    await button("Copy Complete Brief").click();
    await expect
      .poll(clipboard)
      .toContain("Budget [User edited · unverified]\nProposed 200");
    await fits();
    await button("Client reply").click();
    await expect(button("Analyse Reply")).toBeDisabled();
    page.once("dialog", (d) => d.accept());
    await button("New Brief").click();
    await expect(page.locator("#generated")).toHaveCount(0);
    await expect(page.locator("#request")).toHaveValue("");
  });
}
