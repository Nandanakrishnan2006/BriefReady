import { test, expect, chromium } from "@playwright/test";
import { protect, charge } from "../src/server/quota";
import { readiness } from "../src/features/analysis/readiness";
import { analysis, candidates } from "../src/validation/analysis";
import { verify } from "../src/server/evidence";
import { simulate, fixtures } from "./synthetic";
const base = "http://127.0.0.1:3199";
test("quota counts attempts, rejects concurrent duplicates and releases slots", async () => {
  const old = process.env.INSTANCE_RPM;
  process.env.INSTANCE_RPM = "1";
  try {
    const signal = new AbortController().signal;
    charge(signal);
    expect(() => charge(signal)).toThrow("busy");
    await protect(["in progress"], async () => {
      await expect(protect(["in progress"], async () => 1)).rejects.toThrow(
        "duplicate",
      );
    });
    expect(await protect(["in progress"], async () => 2)).toBe(2);
  } finally {
    if (old) process.env.INSTANCE_RPM = old;
    else delete process.env.INSTANCE_RPM;
  }
});
test("schema, Unicode, repeated exact evidence and modality", () => {
  expect(candidates.safeParse({ items: [] }).success).toBeFalsy();
  const quote = "Build a site for ₹25,000.\nInclude a café menu.";
  const text = "📝 " + quote + " " + quote;
  const row = {
    ...simulate(fixtures.find((f) => f.name === "Booking")!)[0],
    quote,
    title: quote,
    sourceId: "a",
    status: "Confirmed" as const,
    intent: "Required" as const,
  };
  const source = {
    type: "pasted_text" as const,
    status: "original" as const,
    name: "Request",
    id: "a",
    text,
  };
  const item = verify([source], row, 0);
  expect(item.references[0].start).toBe(text.indexOf(quote));
  expect(item.references[0].end).toBe(text.indexOf(quote) + quote.length);
  expect(
    candidates.safeParse({
      title: "x",
      projectType: "x",
      complexity: null,
      items: [{ ...row, intent: "Guaranteed" }],
    }).success,
  ).toBe(false);
  for (const [value, intent] of [
    ["A chatbot would be nice if the budget allows.", "Conditional"],
    ["Do not include social media login.", "Prohibited"],
    ["We might need online payments later.", "Undecided"],
  ]) {
    const checked = verify(
      [{ ...source, text: value }],
      { ...row, title: value, quote: value },
      0,
    );
    expect(checked.intent).toBe(intent);
    if (intent !== "Prohibited") expect(checked.status).toBe("Unclear");
  }
});
test("readiness uses applicable categories once and exposes critical blockers", () => {
  const done = {
    status: "Confirmed" as const,
    title: "Site",
    quote: "Site",
    detail: "Site",
    category: "Scope" as const,
  };
  const open = {
    status: "Missing" as const,
    title: "Pages",
    detail: "Pages",
    category: "Scope" as const,
    priority: "High" as const,
    question: "Which pages?",
  };
  expect(readiness([]).score).toBeNull();
  expect(readiness([done]).score).toBe(100);
  expect(readiness([open]).score).toBe(0);
  expect(readiness([done, open, done]).score).toBe(50);
  expect(readiness([done, open]).dimensions).toHaveLength(1);
  expect(readiness([done, { ...open, priority: "Critical" }]).status).toBe(
    "Critical Decision Pending",
  );
});
test("headers, malformed bodies and forged offsets fail closed", async ({
  request,
}) => {
  const home = await request.get(base);
  expect(home.headers()["x-frame-options"]).toBe("DENY");
  expect(home.headers()["content-security-policy"]).toContain(
    "object-src 'none'",
  );
  const endpoint = base + "/api/analyze";
  expect(
    (
      await request.post(endpoint, {
        headers: { origin: "https://example.invalid" },
        data: { request: "test" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post(endpoint, {
        headers: { "content-type": "application/json" },
        data: "{",
      })
    ).status(),
  ).toBe(400);
  const sources = [
    { type: "pasted_text", name: "Request", id: "a", text: "Build a website." },
  ];
  const current = await (
    await request.post(endpoint, { data: { sources } })
  ).json();
  expect(analysis.safeParse(current).success).toBe(true);
  current.items[0].references[0].start++;
  expect(
    (
      await request.post(endpoint + "-reply", {
        data: { sources, current, text: "New reply" },
      })
    ).status(),
  ).toBe(400);
});
test("judge workflow at six widths and clipboard denial", async ({ page }) => {
  test.setTimeout(90000);
  const widths = [360, 390, 768, 1024, 1440, 1920];
  const fits = async () => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 840 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        String(width),
      ).toBeLessThanOrEqual(width);
    }
  };
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto(base);
  await fits();
  await page.locator("#request").fill("Build a bakery webiste.");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "very-long-file-name-for-design-brief-1234567890.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Use the menu."),
    });
  await fits();
  await click("Analyse Request");
  await expect(page.locator(".project")).toBeVisible();
  await page.getByText(/Language & Clarity Inspector/).click();
  await click("View Evidence");
  await fits();
  await click("Deliverables");
  await fits();
  await click("Questions");
  await fits();
  await click("Project brief");
  await fits();
  await page.getByLabel("User notes").fill("Current notes");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await click("Copy Complete Brief");
  const dialog = page.getByRole("dialog", { name: "Copy manually" });
  await expect(dialog.getByRole("textbox")).toHaveValue(/Current notes/);
  await page.keyboard.press("Escape");
  await page.getByText("Copy sections or restore draft").click();
  await click("Copy Deliverables");
  await expect(dialog.getByRole("textbox")).toHaveValue(/Deliverables/);
  await page.keyboard.press("Escape");
  const notes = page
    .locator("section.draft-section")
    .filter({ has: page.getByLabel("User notes") });
  await notes.locator("summary").click();
  await notes.getByText("Remove section").click();
  await click("Show User notes");
  await expect(page.getByLabel("User notes")).toHaveValue("Current notes");
  await click("Client reply");
  await page
    .getByLabel("Client reply", { exact: true })
    .fill("Budget is Rs. 25,000.");
  await click("Analyse Reply");
  await expect(page.getByText(/Change Preview/)).toBeVisible();
  await fits();
});
test("Chrome desktop clipboard, dialog, theme, evidence, file and download", async () => {
  test.skip(
    process.env.CHECK_CHROME !== "1",
    "Enable when Chrome is installed",
  );
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await page.goto(base);
    await page.getByLabel("Toggle theme").click();
    await page.getByRole("button", { name: /how it works/i }).click();
    await page.keyboard.press("Escape");
    await page
      .locator("input[type=file]")
      .setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("Build a course page."),
      });
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await click("Extract Text");
    await click("Analyse Request");
    await click("View Evidence");
    await expect(page.locator("aside mark")).toHaveText("Build a course page.");
    await click("Project brief");
    await page.getByLabel("User notes").fill("Chrome note");
    await click("Copy Complete Brief");
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain("Chrome note");
    const wait = page.waitForEvent("download");
    await click("Download TXT");
    expect((await wait).suggestedFilename()).toContain(".txt");
    console.log("Chrome", browser.version());
  } finally {
    await browser.close();
  }
});
