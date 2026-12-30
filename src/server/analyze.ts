import type { z } from "zod";
import { analysis, candidates, type Analysis } from "../validation/analysis";
import type { Provider } from "./ai/provider";
import { Failure } from "./errors";
import { assemble } from "./brief";
import type { AnalysisSource } from "../validation/request";
import { languageLimit } from "./ai/prompt";
import { classify } from "./classify";

export function replyLimits() {
  const positive = (v: string | undefined, fallback: number) => {
    const n = Number(v);
    return Number.isSafeInteger(n) && n > 0 ? Math.min(n, fallback) : fallback;
  };
  return {
    reply: positive(process.env.MAX_REPLY_LENGTH, 4000),
    context: positive(process.env.MAX_CONTEXT_LENGTH, 24000),
  };
}
export function annotations(
  sources: AnalysisSource[],
  issues: z.infer<typeof candidates>["languageIssues"],
  prefix = "",
) {
  const seen = new Set<string>();
  const languageIssues = (issues ?? [])
    .flatMap((i) => {
      const source = sources.find((s) => s.id === i.sourceId);
      const start = source?.text.indexOf(i.original) ?? -1;
      const key = i.sourceId + ":" + start + ":" + i.original.length;
      if (
        start < 0 ||
        !i.original.trim() ||
        i.original === i.suggestion ||
        seen.has(key)
      )
        return [];
      seen.add(key);
      return [
        {
          ...i,
          id: prefix + "LANG-" + seen.size,
          start,
          end: start + i.original.length,
          manualConfirmation:
            i.manualConfirmation ||
            i.impact !== "Minor" ||
            source!.text.indexOf(i.original, start + 1) >= 0,
        },
      ];
    })
    .slice(0, languageLimit);

  return languageIssues;
}
export async function analyze(
  sources: AnalysisSource[],
  provider: Provider,
  signal: AbortSignal,
): Promise<Analysis> {
  const result = candidates.safeParse(await provider(sources, signal));
  if (!result.success) throw new Failure("output");
  const { title, projectType, complexity } = result.data;
  const languageIssues = annotations(sources, result.data.languageIssues);
  const items = classify(sources, result.data.items);
  const { summary, objectives, brief, deliverables, questions } =
    assemble(items);
  const checked = analysis.safeParse({
    version: "2.1",
    replyLimits: replyLimits(),
    languageIssues,
    analysisId: crypto.randomUUID(),
    sourceIds: sources.map((s) => s.id),
    timestamp: new Date().toISOString(),
    provider: process.env.LLM_PROVIDER,
    overview: { complexity, title, projectType, summary, objectives },
    items,
    questions,
    deliverables,
    brief,
  });
  if (!checked.success) throw new Failure("output");
  return checked.data;
}
