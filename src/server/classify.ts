import type { Candidate, VerifiedItem } from "../validation/analysis";
import type { AnalysisSource } from "../validation/request";
import { verify } from "./evidence";

function canonical(text: string) {
  return text
    .trim()
    .replace(/[. ]+$/, "")
    .replace(/\s+/g, " ")
    .replace(
      /^(?:the |our )?(website|site|portal|application|app) (?:must|should|needs to) (?:work on mobile devices|be mobile[- ]responsive|support mobile devices)$/i,
      "$1 mobile responsiveness",
    );
}
function equivalent(item: VerifiedItem) {
  const key = item.status === "Missing" ? item.question : item.quote;
  if (!key || item.conflict) return item.id;
  return JSON.stringify([
    item.status,
    item.category,
    item.intent,
    canonical(key),
    item.status === "Unclear" ? item.question : "",
  ]);
}
const payment = /\b(?:pay online|online payments?)\b/i;
const cash = /\bonly\b[^.]*cash on delivery|cash on delivery only/i;
function exclusive(item: VerifiedItem) {
  if (item.status === "Missing" || !item.quote || item.intent !== "Required")
    return;
  const q = item.quote.toLowerCase().trim();
  if (
    /\b(?:phase|milestone|deposit|monthly|annual|range|between|up to|before|by the end of)\b/.test(
      q,
    )
  )
    return;
  const platform = q.match(
    /\b(ios|android|windows|macos) only\b|\bonly (?:on |for )?(ios|android|windows|macos)\b/,
  );
  if (platform && item.category === "Constraints")
    return ["exclusive platform", platform[1] ?? platform[2]];
  const style = q.match(/\b(light|dark) (?:theme|mode|interface) only\b/);
  if (style && item.category === "Design & UX")
    return ["exclusive theme", style[1]];
  const deadline = q.match(
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?\b/,
  );
  if (
    deadline &&
    item.category === "Timeline" &&
    /^(?:(?:the )?(?:project |delivery )?deadline (?:is |of )?)?[a-z]+ \d{1,2}(?:,? \d{4})?\.?$/.test(
      q,
    )
  )
    return ["deadline", deadline[0].replace(",", "")];
  const budget = q.match(
    /^(?:the |our )?(?:project |total )?budget(?: is|:)?\s*((?:rs\.?|inr|usd|[$₹])\s*[\d,]+)\.?$/,
  );
  if (budget && item.category === "Budget")
    return ["budget", budget[1].replace(/[, ]/g, "")];
  const pages = q.match(
    /\b(?:exactly|total of) (\d+|one|two|three|four|five|six|seven|eight|nine|ten) pages\b/,
  );
  if (pages) {
    const words = [
      "zero",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "ten",
    ];
    return ["page count", String(Number(pages[1]) || words.indexOf(pages[1]))];
  }
}
export function classify(sources: AnalysisSource[], candidates: Candidate[]) {
  const items = candidates.map((c, i) => verify(sources, c, i));
  const groups = new Map<string, VerifiedItem[]>();
  function add(key: string, i: VerifiedItem) {
    const rows = groups.get(key) ?? [];
    rows.push(i);
    groups.set(key, rows);
  }
  const paymentConflict =
    sources.some(
      (s) =>
        payment.test(s.text) &&
        !/\b(?:no|without|not)\s+online payments/i.test(s.text),
    ) && sources.some((s) => cash.test(s.text));
  items.forEach((i, n) => {
    if (i.status === "Missing" || !i.quote) return;
    const group = candidates[n].conflictGroup;
    if (group) {
      add("model:" + group, i);
      return;
    }
    const dimension = exclusive(i);
    if (dimension) add(dimension[0], i);
    if (
      paymentConflict &&
      (payment.test(i.quote) ||
        cash.test(i.quote) ||
        /cash on delivery/i.test(i.quote))
    )
      add("payments", i);
  });
  for (const [key, rows] of groups) {
    const model = key.startsWith("model:");
    if (
      !model &&
      key !== "payments" &&
      new Set(rows.map((i) => exclusive(i)?.[1])).size < 2
    )
      continue;
    const question = model
      ? rows.find((r) => r.status === "Unclear")?.question
      : key === "payments"
        ? "Should customers use online payments, cash on delivery, or another arrangement?"
        : "Which " + key + " applies to the project?";
    for (const row of rows) {
      const index = items.indexOf(row);
      if (index < 0 || row.status === "Missing") continue;
      const detail = model
        ? row.detail
        : "The sources specify incompatible " + key + " expectations.";
      const reason =
        model && row.status === "Unclear"
          ? row.reason
          : "The conflicting instructions affect scope or delivery.";
      const fields = {
        id: row.id,
        title: row.title,
        category: row.category,
        intent: row.intent,
        references: row.references,
        quote: row.quote,
        sourceId: row.sourceId,
        start: row.start,
        end: row.end,
      };
      items[index] = {
        ...fields,
        status: "Unclear",
        conflict: true,
        detail,
        reason,
        priorityReason:
          model && row.status === "Unclear" ? row.priorityReason : reason,
        priority: model && row.status === "Unclear" ? row.priority : "High",
        choices: [],
        question: question || "Which instruction applies?",
        relatedIds: rows.filter((i) => i !== row).map((i) => i.id),
      };
    }
  }
  const unique = new Map<string, VerifiedItem>();
  for (const i of items) {
    // Suppress only a gap with the same decision label and category as a verified answer.
    if (
      i.status === "Missing" &&
      items.some(
        (other) =>
          other.status === "Confirmed" &&
          other.intent === "Required" &&
          other.category === i.category &&
          canonical(other.title) === canonical(i.title),
      )
    )
      continue;
    const key = equivalent(i),
      prior = unique.get(key);
    if (!prior) {
      unique.set(key, i);
      continue;
    }
    for (const ref of i.references)
      if (
        !prior.references.some(
          (r) =>
            r.sourceId === ref.sourceId &&
            r.start === ref.start &&
            r.end === ref.end,
        )
      )
        prior.references.push(ref);
  }
  return [...unique.values()];
}
