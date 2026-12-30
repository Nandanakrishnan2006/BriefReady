import { z } from "zod";

import { categories, intents, priorities } from "../types/taxonomy";
const category = z.enum(categories),
  intent = z.enum(intents),
  priority = z.enum(priorities);
const string = z.string();
const label = string.trim().min(1).max(300);
const prose = string.trim().min(1).max(1200);
const quote = string.max(1500);
const choices = z.array(label).max(4);
const annotation = z.strictObject({
  sourceId: string,
  original: string,
  suggestion: string,
  type: z.enum([
    "Spelling",
    "Grammar",
    "Typographical error",
    "Word choice",
    "Technical terminology",
    "Ambiguous wording",
    "Incomplete sentence",
  ]),
  impact: z.enum(["Minor", "Meaning affecting", "Requires clarification"]),
  explanation: string,
  manualConfirmation: z.boolean(),
});
const language = annotation.extend({
  sourceId: label,
  original: quote.min(1),
  suggestion: prose,
  explanation: prose,
});
export const issue = language.extend({
  id: label,
  start: z.int().nonnegative(),
  end: z.int().positive(),
});
export type LanguageIssue = z.infer<typeof issue>;

// Keep the provider contract within the supported JSON Schema subset.
const wireItem = z.strictObject({
  intent,
  conflictGroup: string.nullable(),
  priorityReason: string,
  status: z.enum(["Confirmed", "Unclear", "Missing"]),
  title: string,
  category,
  sourceId: string.nullable(),
  quote: string.nullable(),
  explanation: string,
  reason: string,
  question: string,
  priority,
  choices: z.array(string),
});
const complexity = z
  .strictObject({ level: z.enum(["Low", "Medium", "High"]), reason: string })
  .nullable();
export const wire = z.strictObject({
  title: string,
  projectType: string,
  complexity,
  items: z.array(wireItem),
  languageIssues: z.array(annotation),
});
export const candidates = wire.extend({
  languageIssues: z.array(language).max(40).optional(),
  title: label,
  projectType: label,
  complexity: complexity.refine(
    (c) => !c || (!!c.reason.trim() && c.reason.length <= 1200),
  ),
  items: z
    .array(
      wireItem.extend({
        conflictGroup: label.nullable(),
        priorityReason: string.max(600),
        title: label,
        quote: quote.nullable(),
        explanation: string.max(1200),
        reason: string.max(1200),
        question: string.max(1200),
        choices,
      }),
    )
    .min(1)
    .max(40),
});
export type Candidate = z.infer<typeof candidates>["items"][number];

const reference = z.strictObject({
  sourceId: label,
  quote: quote.min(1),
  start: z.int().nonnegative(),
  end: z.int().positive(),
  verification: z.literal("exact"),
});
const base = {
  intent,
  conflict: z.boolean(),
  relatedIds: z.array(label),
  references: z.array(reference).max(40),
  id: label,
  title: label,
  category,
  detail: prose.or(quote.min(1)),
};
const decision = {
  ...base,
  priorityReason: prose,
  reason: prose,
  question: prose,
  priority,
  choices,
};
export const requirement = z.discriminatedUnion("status", [
  z.strictObject({
    ...base,
    status: z.literal("Confirmed"),
    quote: quote.min(1),
    sourceId: label,
    verification: z.literal("exact"),
    start: z.int().nonnegative(),
    end: z.int().positive(),
  }),
  z.strictObject({
    ...decision,
    status: z.literal("Unclear"),
    sourceId: label.nullable(),
    start: z.int().nonnegative().optional(),
    end: z.int().positive().optional(),
    quote: quote.nullable(),
  }),
  z.strictObject({ ...decision, status: z.literal("Missing") }),
]);
export type VerifiedItem = z.infer<typeof requirement>;
const brief = z.strictObject({
  "Project overview": string,
  "Project objectives": string,
  "Confirmed scope": string,
  Deliverables: string,
  "Functional requirements": string,
  Constraints: string,
  Timeline: string,
  Budget: string,
  Responsibilities: string,
  "Acceptance expectations": string,
  "Pending decisions": string,
});
export const analysis = z
  .strictObject({
    languageIssues: z.array(issue).max(220).optional(),
    version: z.literal("2.1"),
    analysisId: z.uuid(),
    replyLimits: z
      .strictObject({ reply: z.int().positive(), context: z.int().positive() })
      .optional(),
    sourceIds: z.array(label).min(1).max(16),
    timestamp: z.iso.datetime(),
    provider: label,
    overview: z.strictObject({
      title: label,
      projectType: label,
      complexity,
      summary: string,
      objectives: string,
    }),
    items: z.array(requirement).min(1).max(100),
    deliverables: z.array(
      z.strictObject({
        id: label,
        title: label,
        description: quote.min(1),
        references: z.array(reference),
        requirementIds: z.array(label).min(1),
        status: z.enum([
          "Confirmed",
          "Proposed",
          "Conditional",
          "Optional",
          "Awaiting Clarification",
        ]),
      }),
    ),
    questions: z.array(
      z.strictObject({
        id: label,
        question: prose,
        priority,
        relatedId: label,
        relatedIds: z.array(label).min(1),
        priorityReason: prose,
        reason: prose,
        choices,
      }),
    ),
    brief,
  })
  .superRefine((data, ctx) => {
    const invalid = () =>
      ctx.addIssue({
        code: "custom",
        message: "Invalid evidence or relationship",
      });
    for (const i of data.languageIssues ?? [])
      if (
        !data.sourceIds.includes(i.sourceId) ||
        i.end - i.start !== i.original.length ||
        !i.original.trim()
      )
        invalid();
    const all = [
      ...(data.languageIssues ?? []),
      ...data.items,
      ...data.questions,
      ...data.deliverables,
    ];
    if (
      new Set(all.map((x) => x.id)).size !== all.length ||
      new Set(data.sourceIds).size !== data.sourceIds.length
    )
      invalid();
    const byId = new Map(data.items.map((i) => [i.id, i]));
    for (const i of data.items) {
      if (i.relatedIds.some((id) => id === i.id || !byId.has(id))) invalid();
      if (
        i.references.some(
          (r) =>
            !data.sourceIds.includes(r.sourceId) ||
            r.end - r.start !== r.quote.length ||
            !r.quote.trim(),
        )
      )
        invalid();
      const first = i.references[0];
      if (i.status === "Missing") {
        if (first) invalid();
      } else {
        if (
          i.quote !== null &&
          (!first ||
            first.quote !== i.quote ||
            first.sourceId !== i.sourceId ||
            first.start !== i.start ||
            first.end !== i.end)
        )
          invalid();
        if (
          i.status === "Confirmed" &&
          (!first ||
            i.conflict ||
            !["Required", "Preferred", "Prohibited"].includes(i.intent))
        )
          invalid();
      }
      if (
        i.status !== "Confirmed" &&
        !data.questions.some((q) => q.relatedIds.includes(i.id))
      )
        invalid();
    }
    for (const d of data.deliverables)
      for (const id of d.requirementIds) {
        const item = byId.get(id);
        if (
          !item ||
          !item.references.length ||
          d.description !== item.references[0]?.quote ||
          !d.references.length ||
          d.references.some(
            (r) =>
              !item.references.some(
                (v) =>
                  v.sourceId === r.sourceId &&
                  v.start === r.start &&
                  v.end === r.end &&
                  v.quote === r.quote,
              ),
          ) ||
          (d.status === "Confirmed"
            ? item.status !== "Confirmed" || item.intent !== "Required"
            : item.status !== "Unclear")
        )
          invalid();
      }
    for (const q of data.questions)
      if (
        q.relatedId !== q.relatedIds[0] ||
        q.relatedIds.some(
          (id) => !byId.has(id) || byId.get(id)?.status === "Confirmed",
        )
      )
        invalid();
  });
export type Analysis = z.infer<typeof analysis>;
