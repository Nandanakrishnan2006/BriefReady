import { AnalysisError } from "./AnalysisError";
import { requestSchema, type AnalysisSource } from "../../validation/request";
import { analysis, type Analysis } from "../../validation/analysis";
import type { Sample } from "../../types/project";
export async function live(
  sources: AnalysisSource[],
  limit: number,
  signal: AbortSignal,
): Promise<Sample> {
  const payload = requestSchema(limit).safeParse({ sources });
  if (!payload.success)
    throw new AnalysisError(
      "Check file names, document sizes and combined text length.",
    );
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload.data),
    signal: AbortSignal.any([signal, AbortSignal.timeout(52000)]),
  });
  const data = await response.json();
  if (!response.ok && typeof data?.error?.message === "string")
    throw new AnalysisError(data.error.message);
  const parsed = analysis.safeParse(data);
  if (!response.ok || !parsed.success)
    throw new AnalysisError("Unable to read the analysis. Retry your request.");
  return hydrate(parsed.data, sources);
}
export function hydrate(result: Analysis, sources: AnalysisSource[]): Sample {
  if (
    result.sourceIds.length !== sources.length ||
    sources.some((s, i) => s.id !== result.sourceIds[i])
  )
    throw new AnalysisError("Unexpected analysis sources. Please retry.");
  for (const issue of result.languageIssues ?? []) {
    if (
      sources
        .find((s) => s.id === issue.sourceId)
        ?.text.slice(issue.start, issue.end) !== issue.original
    )
      throw new AnalysisError("Invalid language reference. Please retry.");
  }
  for (const item of result.items)
    for (const ref of item.references) {
      const source = sources.find((s) => s.id === ref.sourceId);
      if (!source || source.text.slice(ref.start, ref.end) !== ref.quote)
        throw new AnalysisError("Invalid supporting quote. Please retry.");
    }
  return {
    sources,
    text: sources[0].text,
    name: result.overview.title,
    objective: result.overview.summary,
    items: result.items.map((item) => {
      if (item.status === "Missing" || !item.quote) return item;
      const source = sources.find((s) => s.id === item.sourceId);
      if (
        !source ||
        item.start === undefined ||
        item.end === undefined ||
        source.text.slice(item.start, item.end) !== item.quote
      )
        throw new AnalysisError("Invalid evidence reference. Please retry.");
      return {
        ...item,
        evidence: {
          sourceId: source.id,
          quote: item.quote,
          start: item.start,
          end: item.end,
        },
      };
    }),
    analysis: result,
  };
}
