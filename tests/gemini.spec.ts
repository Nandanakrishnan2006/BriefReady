import { test, expect } from "@playwright/test";
const base = "http://127.0.0.1:3199";
const source = (text: string) => ({
  id: "request",
  type: "pasted_text",
  name: "Request",
  text,
});
test("Gemini configuration and live workspace", async ({ page }) => {
  await page.goto(base);
  await expect(page.locator(".privacy")).toContainText("Google Gemini");
  await expect(page.locator(".badge").first()).toHaveText("Live Analysis");
  await page.locator("#request").fill("Build a restaurant website.");
  await page.getByRole("button", { name: "Analyse Request" }).click();
  await expect(page.getByText("Gemini fixture").first()).toBeVisible();
  expect(await page.content()).not.toContain("local-test-only");
});
test("Gemini exact references and wrong-source downgrade", async ({
  request,
}) => {
  const text = "Include a contact form.";
  const res = await request.post(base + "/api/analyze", {
    data: {
      sources: [
        source("Build a website."),
        {
          id: "notes",
          type: "document",
          size: text.length,
          status: "extracted",
          name: "notes.txt",
          text,
        },
      ],
    },
  });
  const data = await res.json();
  expect(data.provider).toBe("gemini");
  expect(
    data.items.filter((i: { status: string }) => i.status === "Confirmed"),
  ).toHaveLength(2);
  expect(data.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        status: "Confirmed",
        sourceId: "notes",
        quote: text,
        start: 0,
        end: text.length,
        verification: "exact",
      }),
      expect.objectContaining({ status: "Unclear", title: "Wrong source" }),
    ]),
  );
});
test("a single analysis recovers from a transient Gemini 503", async ({
  request,
}) => {
  const res = await request.post(base + "/api/analyze", {
    data: { sources: [source("Build a booking website.")] },
  });
  expect(res.status()).toBe(200);
  expect((await res.json()).items[0].verification).toBe("exact");
});
test("Gemini failures stay sanitized", async ({ request }) => {
  for (const [input, code] of Object.entries({
    "400": "auth",
    "403": "access",
    "404": "model",
    "429": "geminiLimit",
    "503": "geminiBusy",
    network: "geminiNetwork",
    "504": "timeout",
    bad: "output",
    empty: "output",
    blocked: "refused",
    short: "truncated",
  })) {
    const res = await request.post(base + "/api/analyze", {
      data: { sources: [source(input)] },
    });
    expect(res.ok()).toBeFalsy();
    expect(await res.text()).not.toContain("private error");
    expect((await res.json()).error.code, input).toBe(code);
  }
});
