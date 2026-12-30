import { assemble } from "../../server/brief";
import { analysis } from "../../validation/analysis";
import type { Preview } from "../../validation/reply";
import type { Sample } from "../../types/project";
import { hydrate } from "../request/live";
export function applyReply(sample: Sample, p: Preview, ids: string[]) {
  const a = sample.analysis;
  if (!a || !sample.sources || p.baseId !== a.analysisId)
    throw Error("Outdated preview");
  const selected = p.changes.filter((c) => ids.includes(c.id));
  const items = [...a.items];
  for (const c of selected) {
    const index = items.findIndex((i) => i.id === c.target);
    if (c.target && (index < 0 || c.target !== c.item.id))
      throw Error("Invalid target");
    if (index < 0) items.push(c.item);
    else items[index] = c.item;
  }
  const { summary, objectives, ...sections } = assemble(items);
  const updated = analysis.parse({
    ...a,
    ...sections,
    items,
    overview: { ...a.overview, summary, objectives },
    analysisId: p.id,
    timestamp: p.source.timestamp,
    sourceIds: [...a.sourceIds, p.source.id],
    languageIssues: [...(a.languageIssues ?? []), ...p.languageIssues],
  });
  return hydrate(updated, [...sample.sources, p.source]);
}
