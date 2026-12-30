import { test, expect } from "@playwright/test";
import { zipSync, strToU8 } from "fflate";
import type { Analysis } from "../src/validation/analysis";
const client = "Build a website for our restaurant.";
const menu =
  "The website must include a menu, reservation form and contact page.";
function sources(text = client, body = menu) {
  return [
    { id: "request", type: "pasted_text", name: "Client Request", text },
    {
      id: "doc",
      type: "document",
      status: "extracted",
      name: "menu.txt",
      size: 100,
      text: body,
    },
  ];
}
test("independent evidence, payment conflicts, wrong attribution and repeated quotes", async ({
  request,
}) => {
  async function post(text: string, body?: string) {
    const response = await request.post("/api/analyze", {
      headers: { "x-forwarded-for": "192.0.2.40" },
      data: { sources: body ? sources(text, body) : sources(text).slice(0, 1) },
    });
    expect(response.status(), await response.text()).toBe(200);
    return (await response.json()) as Analysis;
  }
  const both = await post(client, menu);
  expect(both.sourceIds).toEqual(["request", "doc"]);
  expect(both.items.map((i) => i.status === "Confirmed" && i.sourceId)).toEqual(
    ["request", "doc"],
  );
  const conflict = await post(
    "Customers must be able to pay online.",
    "Only cash on delivery should be accepted.",
  );
  expect(conflict.items.every((i) => i.status === "Unclear")).toBeTruthy();
  expect(conflict.questions[0].question).toContain("payments");
  expect(conflict.brief.Deliverables).toBe("To Be Confirmed");
  expect(
    conflict.deliverables.every((d) => d.status === "Proposed"),
  ).toBeTruthy();
  const wrong = await post("Incorrect attribution", menu);
  expect(wrong.items[0]).toMatchObject({ status: "Unclear", quote: null });
  expect(JSON.stringify(wrong.brief)).not.toContain(menu);
  expect(wrong.overview.summary).toBe("To Be Confirmed");
  expect((await post("Repeat. Repeat.")).items[0]).toMatchObject({
    start: 0,
    end: 7,
  });
});
test("reject malformed, duplicate, unextracted and excessive inputs", async ({
  request,
}) => {
  const [p, d] = sources();
  for (const [data, status] of [
    ["{", 400],
    [{ sources: [] }, 400],
    [{ sources: [p, p] }, 400],
    [{ sources: [{ ...d, status: "failed" }] }, 400],
    [{ sources: sources("a".repeat(11999), "bb") }, 413],
    [{ sources: [{ ...d, size: 10000001 }] }, 413],
    [
      { sources: [1, 2, 3].map((i) => ({ ...d, id: "d" + i, size: 9000000 })) },
      413,
    ],
    ["x".repeat(99000), 413],
  ] as const) {
    const res = await request.post("/api/analyze", {
      headers: {
        "x-forwarded-for": "192.0.2.41",
        "content-type": "application/json",
      },
      data,
    });
    expect(res.status()).toBe(status);
  }
});
test("pasted and document evidence select the correct source", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.locator("#request").fill(client);
  await page.locator("input[type=file]").setInputFiles([
    { name: "menu.txt", mimeType: "text/plain", buffer: Buffer.from(menu) },
    { name: "photo.png", mimeType: "image/png", buffer: Buffer.from([0, 1]) },
  ]);
  await page.getByRole("button", { name: "Extract Text" }).click();
  const req = page.waitForRequest("**/api/analyze");
  await page.getByRole("button", { name: "Analyse Request" }).click();
  const data = (await req).postDataJSON();
  expect(data.sources.map((s: { text: string }) => s.text)).toEqual([
    client,
    menu,
  ]);
  expect(JSON.stringify(data)).not.toContain("photo.png");
  const evidence = page.getByRole("button", { name: "View Evidence" });
  await evidence.nth(1).click();
  await expect(page.locator("aside mark")).toHaveText(menu);
  await expect(page.locator("aside h2")).toHaveText("menu.txt");
  await page.screenshot({ path: info.outputPath("multisource.png") });
  await evidence.first().click();
  await expect(page.locator("aside mark")).toHaveText(client);
  await page.getByRole("button", { name: "Project brief" }).click();
  await expect(
    page.getByRole("textbox", { name: "Confirmed scope" }),
  ).toHaveValue(`• “${client}” — Client request\n• “${menu}” — menu.txt`);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.locator("html").evaluate((n) => n.scrollWidth)).toBe(360);
});
function docx() {
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument";
  return Buffer.from(
    zipSync({
      "[Content_Types].xml": strToU8(
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      ),
      "_rels/.rels": strToU8(
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
          rel +
          '" Target="word/document.xml"/></Relationships>',
      ),
      "word/document.xml": strToU8(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Build a </w:t></w:r><w:r><w:t>catalogue.</w:t></w:r></w:p><w:p><w:r><w:t>Include filters.</w:t></w:r></w:p></w:body></w:document>',
      ),
    }),
  );
}
test("actual browser-generated PDF and zipped DOCX with no pasted text", async ({
  page,
}) => {
  await page.setContent("<p>Include a contact form.</p>");
  const pdf = await page.pdf();
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles([
    { name: "scope.pdf", mimeType: "application/pdf", buffer: pdf },
    {
      name: "notes.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: docx(),
    },
  ]);
  for (const [i, expected] of [
    "Include a contact form.",
    "Build a catalogue.\nInclude filters.",
  ].entries()) {
    const file = page.locator(".attachment").nth(i);
    await file.getByRole("button", { name: "Extract Text" }).click();
    await expect(file).toContainText("Text extracted", { timeout: 10000 });
    await expect(file.locator("pre")).toHaveText(expected);
  }
  await page.getByRole("button", { name: "Analyse Request" }).click();
  await expect(page.locator("aside h2")).toHaveText("scope.pdf");
  await page.getByRole("button", { name: "View Evidence" }).last().click();
  await expect(page.locator("aside mark")).toContainText("Include filters.");
});
test("provider failure, manual retry and new brief while pending", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "192.0.2.47" });
  await page.goto("/");
  await page.locator("#request").fill("Browser outage");
  const submit = page.getByRole("button", { name: "Analyse Request" });
  await submit.click();
  await expect(page.locator("#feedback")).toContainText(
    "temporarily unavailable",
  );
  await expect(page.locator("#generated")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".project")).toHaveText("Test project");
  page.on("dialog", (dialog) => dialog.accept());
  const reset = page.getByRole("button", { name: "New Brief" });
  await reset.click();
  await page.locator("#request").fill("Slow project");
  await page.locator("input[type=file]").setInputFiles({
    name: "test.md",
    mimeType: "text/plain",
    buffer: Buffer.from("X"),
  });
  const sent = page.waitForRequest("**/api/analyze");
  await submit.click();
  await sent;
  await reset.click();
  await page.waitForTimeout(1200);
  await expect(page.locator("#generated,.attachment")).toHaveCount(0);
  await expect(page.locator("#request")).toHaveValue("");
});
test("unconfigured environment preserves local samples and fails closed", async ({
  page,
  request,
}) => {
  const url = "http://127.0.0.1:3198";
  await page.goto(url);
  await expect(
    page.getByText("Live unavailable", { exact: true }),
  ).toBeVisible();
  await page.locator("#request").fill("Custom brief");
  await page.getByRole("button", { name: "Analyse Request" }).click();
  await expect(page.locator("#feedback")).toContainText("not configured");
  const response = await request.post(url + "/api/analyze", {
    data: { sources: sources() },
  });
  expect(response.status()).toBe(503);
  expect((await response.json()).error.code).toBe("config");
  await page.getByRole("button", { name: "Load Sample" }).click();
  await page.getByRole("button", { name: "Mobile application" }).click();
  await page.getByRole("button", { name: "Analyse Request" }).click();
  await expect(page.locator(".project")).toHaveText("Mobile application");
});
test("image-only PDF and malformed Word archive stay excluded", async ({
  page,
}) => {
  await page.setContent(
    "<div style='width:100px;height:100px;background:black'></div>",
  );
  const pdf = await page.pdf({ printBackground: true });
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles([
    { name: "scan.pdf", mimeType: "application/pdf", buffer: pdf },
    {
      name: "bad.docx",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("not a zip"),
    },
  ]);
  for (const f of await page.locator(".attachment").all()) {
    await f.getByRole("button", { name: "Extract Text" }).click();
    await expect(f).toContainText("Extraction failed");
  }
  await expect(
    page.getByRole("button", { name: "Analyse Request" }),
  ).toBeDisabled();
});
