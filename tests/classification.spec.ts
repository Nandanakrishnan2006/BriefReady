import { test, expect } from "@playwright/test";
import { fixtures, simulate, type Fixture } from "./synthetic";
import { analyze } from "../src/server/analyze";
import { analysis, candidates } from "../src/validation/analysis";
import type { AnalysisSource } from "../src/validation/request";
import { classify } from "../src/server/classify";
import { assemble } from "../src/server/brief";
function inputs(f: Fixture): AnalysisSource[] {
  return f.sources.map((text, i) => ({
    type: "document",
    name: "notes" + i + ".txt",
    id: "s" + i,
    text,
    size: text.length,
    status: "extracted",
  }));
}
test("synthetic candidate replay metrics", async ({}, info) => {
  const m = {
    cases: 0,
    confirmed: 0,
    unsupported: 0,
    ambiguities: 0,
    gaps: 0,
    conflicts: 0,
    duplicates: 0,
    references: 0,
    invalidLinks: 0,
    valid: 0,
    conditional: 0,
    confirmedQuotes: 0,
  };
  const elapsed: number[] = [];
  const before = process.env.LLM_PROVIDER;
  process.env.LLM_PROVIDER = "mock";
  try {
    for (const f of fixtures) {
      const sources = inputs(f);
      const t = performance.now();
      const result = await analyze(
        sources,
        async () => ({
          title: "Synthetic project",
          projectType: "Software",
          complexity: null,
          items: simulate(f),
        }),
        new AbortController().signal,
      );
      elapsed.push(performance.now() - t);
      const { items, questions, deliverables, brief } = result;
      expect(
        items.map((i) => i.status + "/" + i.intent),
        f.name,
      ).toEqual(f.expected);
      const facts = [
        result.overview.summary,
        ...Object.entries(brief)
          .filter(([k]) => !["Constraints", "Pending decisions"].includes(k))
          .map(([, v]) => v),
        ...deliverables
          .filter((d) => d.status === "Confirmed")
          .map((d) => d.description),
      ].join("\n");
      for (const term of f.forbid)
        expect(facts.toLowerCase(), f.name).not.toContain(term.toLowerCase());
      expect(
        items.filter((i) => i.status === "Missing").map((i) => i.title),
        f.name,
      ).toEqual(f.gaps ?? []);
      expect(
        items.some((i) => i.conflict),
        f.name,
      ).toBe(!!f.conflict);
      if (f.conflict) {
        expect(
          items.every((i) => i.conflict && i.relatedIds.length > 0),
        ).toBeTruthy();
        expect(questions).toHaveLength(1);
        expect(questions[0].relatedIds).toHaveLength(2);
        m.conflicts++;
      }
      for (const i of items) {
        if (i.status === "Confirmed") {
          m.confirmed++;
          if (i.references.length && i.quote === i.references[0].quote)
            m.confirmedQuotes++;
          if (!i.references.length) m.unsupported++;
        }
        if (i.intent === "Conditional") m.conditional++;
        if (i.status === "Unclear") m.ambiguities++;
        if (i.status === "Missing") m.gaps++;
        for (const r of i.references) {
          expect(
            sources
              .find((s) => s.id === r.sourceId)
              ?.text.slice(r.start, r.end),
            f.name,
          ).toEqual(r.quote);
          m.references++;
        }
      }
      if (f.name.startsWith("Repeated") || f.name.startsWith("Equivalent")) {
        expect(items[0].references.length).toBe(2);
        expect(deliverables.length).toBe(1);
      }
      if (f.name === "Exact currency") expect(brief.Budget).toBe(f.sources[0]);
      if (f.name === "Acceptable alternative")
        expect(brief.Constraints).toContain(
          "light interface is also acceptable",
        );
      if (f.name === "Excluded shop")
        expect(brief.Constraints).toContain("Do not include");
      if (f.name === "Portfolio")
        expect(JSON.stringify(items)).not.toMatch(/payment|shipping|inventory/);
      if (f.name === "Conditional AI")
        expect(questions.some((q) => /budget/i.test(q.question))).toBeTruthy();
      m.duplicates +=
        deliverables.length -
        new Set(deliverables.map((d) => d.description)).size;
      const ids = new Set(items.map((i) => i.id));
      for (const id of [
        ...questions.flatMap((q) => q.relatedIds),
        ...deliverables.flatMap((d) => d.requirementIds),
        ...items.flatMap((i) => i.relatedIds),
      ])
        if (!ids.has(id)) m.invalidLinks++;
      if (analysis.safeParse(result).success) m.valid++;
      m.cases++;
    }
  } finally {
    if (before === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = before;
  }
  expect(m.invalidLinks + m.duplicates + m.unsupported).toBe(0);
  const report = {
    ...m,
    meanLocalMs: elapsed.reduce((a, b) => a + b, 0) / elapsed.length,
  };
  console.log("Synthetic replay", JSON.stringify(report));
  await info.attach("metrics", {
    body: JSON.stringify(report),
    contentType: "application/json",
  });
});
test("strict candidates, source offsets, deduplication and impact order", () => {
  const f = fixtures.find((f) => f.name === "Vague business site")!,
    s = inputs(f),
    atoms = simulate(f);
  expect(
    candidates.safeParse({
      title: "X",
      projectType: "Y",
      complexity: null,
      items: [{ ...atoms[0], verification: "exact", start: -1 }],
    }).success,
  ).toBe(false);
  const items = classify(s, [...atoms, ...atoms]);
  expect(items).toHaveLength(5);
  const data = assemble(items);
  expect(data.questions).toHaveLength(4);
  const open = classify(
    s,
    (["Low", "Medium", "Critical", "High"] as const).map((priority) => ({
      ...atoms[3],
      priority,
      question: priority + "?",
    })),
  );
  expect(assemble(open).questions.map((q) => q.priority)).toEqual([
    "Critical",
    "High",
    "Medium",
    "Low",
  ]);
  const payload = {
    ...data,
    items,
    version: "2.1",
    sourceIds: ["s0"],
    timestamp: new Date().toISOString(),
    analysisId: crypto.randomUUID(),
    provider: "mock",
    overview: {
      title: "X",
      projectType: "Y",
      complexity: null,
      summary: data.summary,
      objectives: data.objectives,
    },
  };
  const { summary, objectives, ...out } = payload;
  expect(summary && objectives).toBeTruthy();
  expect(analysis.safeParse(out).success).toBeTruthy();
  expect(
    analysis.safeParse({
      ...out,
      deliverables: [{ ...data.deliverables[0], requirementIds: ["unknown"] }],
    }).success,
  ).toBeFalsy();
  expect(
    analysis.safeParse({
      ...out,
      items: [{ ...items[0], end: 999 }, ...items.slice(1)],
    }).success,
  ).toBeFalsy();
});
test("filters, multiple citations and editable live-path brief", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "192.0.2.69" });
  await page.goto("/");
  await page.locator("#request").fill("Review our mobile site.");
  await page.locator("input[type=file]").setInputFiles(
    [
      "The website must work on mobile devices.",
      "The website should be mobile responsive.",
    ].map((s, i) => ({
      name: "mobile" + i + ".txt",
      mimeType: "text/plain",
      buffer: Buffer.from(s),
    })),
  );
  for (let n = 1; n <= 2; n++) {
    await page.getByRole("button", { name: "Extract Text" }).first().click();
    await expect(page.locator(".attachment details")).toHaveCount(n);
  }
  await page.getByRole("button", { name: "Analyse Request" }).click();
  const cards = page.locator("article");
  await expect(cards).toHaveCount(2);
  const choose = (name: string, value: string) =>
    page.getByRole("combobox", { name }).selectOption(value);
  await choose("Status", "Confirmed");
  await expect(cards).toHaveCount(1);
  await page.getByRole("button", { name: "View Evidence 2" }).click();
  await expect(page.locator("aside h2")).toHaveText("mobile1.txt");
  await expect(page.locator("mark")).toHaveText(
    "The website should be mobile responsive.",
  );
  await choose("Status", "Missing");
  await choose("Category", "Budget");
  await choose("Priority", "High");
  await expect(cards).toHaveCount(1);
  await choose("Priority", "Low");
  await expect(cards).toHaveCount(0);
  await page.getByText("Reset filters").click();
  await expect(cards).toHaveCount(2);
  await page.getByRole("button", { name: "Deliverables", exact: true }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Project brief", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Budget", exact: true })
    .fill("User note");
  await page.getByRole("button", { name: "Copy Complete Brief" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("User edited");
});
test("semantic safeguards preserve conditions, quantities and distinct decisions", () => {
  const fixture = fixtures.find((f) => f.name === "Vague business site")!;
  function check(
    text: string,
    quote: string,
    change: Partial<ReturnType<typeof simulate>[number]> = {},
  ) {
    const candidate = {
      ...simulate(fixture)[0],
      title: quote,
      quote,
      ...change,
    };
    return classify(inputs({ ...fixture, sources: [text] }), [candidate])[0];
  }
  expect(check("Allow 15 pages.", "5 pages")).toMatchObject({
    status: "Unclear",
  });
  expect(check("Allow up to 15 pages.", "15 pages")).toMatchObject({
    status: "Unclear",
  });
  expect(check("Allow up to 15 pages.", "Allow up to 15 pages.")).toMatchObject(
    { status: "Confirmed" },
  );
  expect(
    check(
      "A fast load means within two seconds.",
      "A fast load means within two seconds.",
    ),
  ).toMatchObject({ status: "Confirmed" });
  expect(check("We do not want analytics.", "analytics")).toMatchObject({
    status: "Unclear",
    intent: "Prohibited",
  });
  expect(check("Add a profile if users agree.", "Add a profile")).toMatchObject(
    { status: "Unclear", intent: "Conditional" },
  );
  expect(check("Can we support refunds?", "support refunds")).toMatchObject({
    status: "Unclear",
    intent: "Question",
  });
  expect(check("Email is optional.", "Email")).toMatchObject({
    status: "Unclear",
    intent: "Optional",
  });
  expect(
    check("Build a five-page website.", "five-page website", {
      title: "Build a ten-page website",
    }),
  ).toMatchObject({ status: "Unclear" });
  expect(
    check("Send reports.", "Send reports.", { sourceId: "elsewhere" }),
  ).toMatchObject({ status: "Unclear", references: [] });
  const labels = simulate(fixture);
  expect(
    classify(inputs(fixture), [labels[0], { ...labels[3], title: "website" }]),
  ).toHaveLength(1);
  const platforms = {
    ...fixture,
    sources: ["Launch on Android only.", "Launch on iOS only."],
  };
  expect(
    classify(
      inputs(platforms),
      platforms.sources.map((q, i) => ({
        ...labels[0],
        title: q,
        quote: q,
        sourceId: "s" + i,
        category: "Constraints",
      })),
    ).every((i) => i.conflict),
  ).toBeTruthy();
  const separate = {
    ...fixture,
    sources: ["Phase 1 budget is $300.", "Phase 2 budget is $500."],
  };
  const budgets = separate.sources.map((quote, i) => ({
    ...simulate(fixture)[0],
    category: "Budget" as const,
    sourceId: "s" + i,
    quote,
    title: quote,
  }));
  expect(
    classify(inputs(separate), budgets).every(
      (i) => i.status === "Confirmed" && !i.conflict,
    ),
  ).toBeTruthy();
});
