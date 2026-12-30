import { z } from "zod";
import { analysis, requirement, issue } from "./analysis";
import { sessionSource, replySource } from "./request";
export const session = z.strictObject({
  sources: z.array(sessionSource).min(1).max(15),
  current: analysis,
  text: z.string().refine((s) => !!s.trim() && !s.includes("\0")),
});
export type Session = z.infer<typeof session>;
export const preview = z
  .strictObject({
    id: z.uuid(),
    source: replySource,
    baseId: z.uuid(),
    changes: z
      .array(
        z.strictObject({
          id: z.uuid(),
          type: z.enum([
            "Decision Resolved",
            "Requirement Clarified",
            "Requirement Added",
            "Requirement Revised",
            "Contradiction Detected",
            "Still Unclear",
          ]),
          target: z.string().nullable(),
          previous: z.string().nullable(),
          explanation: z.string().min(1).max(1200),
          item: requirement,
        }),
      )
      .max(20),
    remaining: z.array(z.string()),
    unchanged: z.array(z.string()),
    languageIssues: z.array(issue).max(20),
  })
  .superRefine((p, ctx) => {
    const ids = new Set<string>();
    for (const i of p.languageIssues) {
      if (
        i.sourceId !== p.source.id ||
        p.source.text.slice(i.start, i.end) !== i.original
      )
        ctx.addIssue({ code: "custom", message: "Invalid reply annotation" });
    }
    for (const c of p.changes) {
      const r = c.item.references[0];
      if (
        (c.target !== null && c.target !== c.item.id) ||
        c.item.references.some(
          (v) =>
            v.sourceId !== p.source.id ||
            p.source.text.slice(v.start, v.end) !== v.quote,
        ) ||
        (c.item.status === "Confirmed" &&
          (c.item.conflict ||
            !["Required", "Preferred", "Prohibited"].includes(
              c.item.intent,
            ))) ||
        ids.has(c.id) ||
        ids.has(c.item.id) ||
        !r ||
        r.sourceId !== p.source.id ||
        p.source.text.slice(r.start, r.end) !== r.quote ||
        c.item.status === "Missing" ||
        r.quote !== c.item.quote ||
        !r.quote.trim() ||
        c.item.sourceId !== r.sourceId ||
        r.start !== c.item.start ||
        r.end !== c.item.end ||
        (c.type === "Contradiction Detected" || c.type === "Still Unclear") !==
          (c.item.status === "Unclear")
      )
        ctx.addIssue({ code: "custom", message: "Invalid change" });
      ids.add(c.id);
      ids.add(c.item.id);
    }
  });
export type Preview = z.infer<typeof preview>;
