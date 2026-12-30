import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { analyze } from "../src/server/analyze";
import type { Candidate } from "../src/validation/analysis";
import { draft, options } from "../src/features/analysis/draft";
const previous = process.env.LLM_PROVIDER;
test.beforeEach(() => {
  process.env.LLM_PROVIDER = "mock";
});
test.afterEach(() => {
  if (previous === undefined) delete process.env.LLM_PROVIDER;
  else process.env.LLM_PROVIDER = previous;
});
function item(quote: string, extra: Partial<Candidate> = {}): Candidate {
  return {
    status: "Confirmed",
    intent: "Required",
    category: "Scope",
    title: quote,
    sourceId: "a",
    quote,
    choices: [],
    question: "",
    priority: "High",
    reason: "Determines scope",
    priorityReason: "Blocks delivery",
    explanation: "Needs a target",
    conflictGroup: null,
    ...extra,
  };
}
async function run(
  text: string,
  items: Candidate[],
  original = "",
  suggestion = "",
) {
  const annotation = {
    sourceId: "a",
    original,
    suggestion,
    type: original === "more faster" ? "Grammar" : "Spelling",
    manualConfirmation: false,
    impact: "Minor",
    explanation: "Check wording",
  };
  return analyze(
    [
      {
        id: "a",
        type: "pasted_text",
        name: "Request",
        status: "original",
        text,
      },
    ],
    async () => ({
      title: "Project",
      projectType: "Website",
      complexity: null,
      items,
      languageIssues: original
        ? [
            annotation,
            { ...annotation, original: "invented" },
            { ...annotation, sourceId: "wrong" },
          ]
        : [],
    }),
    new AbortController().signal,
  );
}
test("verified spelling and grammar stay separate from interpretation", async () => {
  const text = "Build a profesional webiste with a paymant gatway.";
  const a = await run(
    text,
    [item("webiste"), item("paymant gatway", { category: "Functionality" })],
    "webiste",
    "website",
  );
  expect(a.languageIssues).toHaveLength(1);
  expect(a.languageIssues![0].start).toBe(text.indexOf("webiste"));
  expect(a.items.every((i) => i.status === "Confirmed")).toBeTruthy();
  const g = await run(
    "Make the website more faster.",
    [
      item("more faster", {
        status: "Unclear",
        category: "Non-functional",
        question: "What is the target loading time?",
      }),
    ],
    "more faster",
    "faster",
  );
  expect(g.languageIssues![0].type).toBe("Grammar");
  expect(g.brief["Confirmed scope"]).toBe("To Be Confirmed");
});
test("technical terms and answered dates stay intact", async () => {
  const text =
    "Build a React application with PostgreSQL, OAuth and JWT authentication.";
  const a = await run(text, [item(text)]);
  expect(a.languageIssues).toEqual([]);
  expect(a.brief["Confirmed scope"]).toBe(text);
  const b = await run(
    "The budget is Rs. 30,000 and the deadline is February 15, 2027.",
    [
      item("Rs. 30,000", { category: "Budget" }),
      item("February 15, 2027", { category: "Timeline" }),
    ],
  );
  expect(b.questions).toEqual([]);
  expect(b.brief.Budget).toBe("Rs. 30,000");
  expect(b.brief.Timeline).toBe("February 15, 2027");
});
test("conditional delivery and either/or choices remain outside commitments", async () => {
  const text = "Add a chatbot if the budget allows.";
  const a = await run(text, [
    item(text, { category: "Deliverable", intent: "Conditional" }),
  ]);
  expect(a.deliverables[0].status).toBe("Conditional");
  expect(a.questions[0].question).toMatch(/budget/i);
  const b = await run("Build a modern website quickly.", [
    item("website"),
    item("modern", {
      status: "Unclear",
      question: "Which style?",
      choices: ["Minimal", "Bold", "Reference site"],
    }),
    item("quickly", {
      status: "Unclear",
      question: "Which deadline?",
      choices: ["One week", "Specific date"],
    }),
  ]);
  const result = draft(
    { name: "Site", text: "", objective: "", analysis: b, items: b.items },
    {},
    {},
  );
  expect(result.questions).toHaveLength(2);
  expect(options(result.questions[0])).toContain("D. Other");
  expect(b.brief["Confirmed scope"]).toBe("website");
});
test("mobile source, accepted correction, review, edits and downloads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("http://127.0.0.1:3199");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.locator("#request").fill("Build a webiste.");
  await button("Analyse Request");
  await page.getByText(/Language & Clarity Inspector/).click();
  await button("View in Source");
  await expect(page.locator("aside mark")).toHaveText("webiste");
  await button("Apply to Brief");
  await button("Project brief");
  await expect(page.getByLabel("Accepted wording · unverified")).toHaveValue(
    /Build a website/,
  );
  await page.getByLabel("User notes").fill("Edited draft");
  await button("Requirements");
  await page.getByLabel("Review Build").selectOption("Disputed");
  await button("Deliverables");
  await expect(
    page.getByText("Awaiting Clarification", { exact: true }),
  ).toBeVisible();
  await button("Questions");
  await page.getByLabel("Question priority").selectOption("High");
  await page.getByLabel("Question category").selectOption("Scope");
  await page.getByText(/Edit client message/).click();
  await page.getByLabel("Client message").fill("Hi, which website?");
  await button("Copy All Questions");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("Hi, which website?");
  await button("Project brief");
  await expect(page.getByLabel("Confirmed scope", { exact: true })).toHaveValue(
    "To Be Confirmed",
  );
  await button("Copy Complete Brief");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Edited draft");
  for (const format of ["TXT", "Markdown"]) {
    const waiting = page.waitForEvent("download");
    await button("Download " + format);
    const file = await readFile(await (await waiting).path(), "utf8");
    expect(file).toContain("Edited draft");
    expect(file).toContain("Unclear requirements");
    expect(file).toContain("Disputed");
  }
  await expect(page.locator("aside mark")).toHaveText("webiste");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
