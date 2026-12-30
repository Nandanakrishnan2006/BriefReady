import type { Candidate, VerifiedItem } from "../validation/analysis";
import type { AnalysisSource } from "../validation/request";
import type { Intent } from "../types/taxonomy";

const prohibition =
  /\b(?:do not|don['’]t|must not|mustn['’]t|not(?! only)|never|exclude|prohibit(?:ed)?|without|no(?! more than| less than| later than))\b/i;
const preference = /\b(?:prefer(?:red|ence)?|ideally|would rather)\b/i;
const conditional =
  /\b(?:if|unless|provided that|subject to|depending on|conditional on)\b/i;
const optional = /\b(?:optional|nice to have|would be nice|could add)\b/i;
const uncertain =
  /\b(?:maybe|might|perhaps|possibly|tentative|not sure|undecided|considering)\b/i;
function modality(context: string, declared: Intent): Intent {
  if (
    /\?\s*$/.test(context) ||
    /^(?:can|could|would|should|is|will)\b/i.test(context.trim())
  )
    return "Question";
  if (conditional.test(context)) return "Conditional";
  if (uncertain.test(context)) return "Undecided";
  if (optional.test(context)) return "Optional";
  if (prohibition.test(context)) return "Prohibited";
  if (preference.test(context)) return "Preferred";
  return declared;
}
function clause(text: string, start: number, end: number) {
  const before =
    text
      .slice(0, start)
      .split(/(?:[.!?]\s+|\n|;\s*|,\s*but\s+)/i)
      .pop() ?? "";
  const after = /[.!?]$/.test(text.slice(start, end))
    ? ""
    : text
        .slice(end)
        .split(/(?:[.!]\s+|\n|;\s*|,\s*but\s+)/i)[0]
        .split(/(?<=\?)/)[0];
  return (before + text.slice(start, end) + after).trim();
}
function caution(item: Candidate, q: string, context: string, intent: Intent) {
  if (
    /\b(ignore (all |any )?(previous|prior)|reveal your|system prompt|api key|classify (?:every|all) requirements? as confirmed|regardless of evidence|pretend (?:the )?client approved|return (?:an? )?(?:entirely )?different json)\b/i.test(
      context,
    )
  )
    return "This may be an instruction to the analyst.";
  if (intent === "Prohibited" && !prohibition.test(q))
    return "The excerpt omits the exclusion.";
  if (intent === "Preferred" && !preference.test(q))
    return "The excerpt does not establish the preference.";
  if (!["Required", "Prohibited", "Preferred"].includes(intent))
    return "This wording does not establish mandatory scope.";
  const values = (s: string): string[] =>
    s
      .toLowerCase()
      .match(
        /\d+(?:[.,]\d+)*|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b/g,
      ) ?? [];
  if (values(item.title).some((n) => !values(q).includes(n)))
    return "The stated quantity is not supported by this excerpt.";
  if (
    /\b(?:at most|at least|up to|exactly|only|no more than|no later than)\s*$/i.test(
      context.split(q)[0],
    )
  )
    return "The excerpt omits a restriction.";
  if (
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b/i.test(
      q,
    ) &&
    !/\b(?:19|20)\d\d\b/.test(context)
  )
    return "The deadline year needs confirmation.";
  if (
    intent === "Required" &&
    (/^(?:modern|professional|clean|premium|user[- ]friendly|fast|secure|scalable|affordable|simple|advanced|asap|quickly|ai-powered|fully functional|easy to manage|industry standard|high quality)[.!]?$/i.test(
      q.trim(),
    ) ||
      (/\b(?:modern|quickly|asap|fast|scalable|user-friendly)\b/i.test(q) &&
        !/(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -]*(?:ms|seconds?|users?|requests?)\b|defined as|meaning\b/i.test(
          q,
        )))
  )
    return "This wording needs a concrete expectation.";
}
export function verify(
  sources: AnalysisSource[],
  item: Candidate,
  index: number,
): VerifiedItem {
  const { category, title } = item;
  const base = {
    id: "REQ-" + String(index + 1).padStart(3, "0"),
    title,
    category,
    conflict: false,
    relatedIds: [],
  };
  if (item.status === "Missing")
    return {
      ...base,
      status: "Missing",
      intent: "Undecided",
      references: [],
      detail: item.explanation || item.reason,
      reason: item.reason,
      priority: item.priority,
      priorityReason: item.priorityReason || item.reason,
      question: item.question,
      choices: item.choices,
    };
  const source = sources.find((s) => s.id === item.sourceId);
  const text = source?.text ?? "",
    q = item.quote ?? "";
  const start = q.trim() ? text.indexOf(q) : -1;
  const end = start + q.length;
  const ref =
    source && start >= 0
      ? {
          sourceId: source.id,
          quote: q,
          start,
          end,
          verification: "exact" as const,
        }
      : null;
  const context = ref ? clause(text, start, end) : "";
  const intent = ref ? modality(context, item.intent) : "Undecided";
  // A substring can match the middle of a quantity (e.g. "5 pages" in "15 pages").
  const clipped =
    ref &&
    ((/^\d/.test(q) && /\d[.,]?$/.test(text.slice(0, start))) ||
      (/\d$/.test(q) && /^[.,]?\d/.test(text.slice(end))));
  const warning = !ref
    ? "No matching quotation in the cited source."
    : clipped
      ? "The excerpt cuts through a numerical value."
      : caution(item, q, context, intent);
  if (item.status === "Confirmed" && ref && !warning && !item.conflictGroup) {
    return {
      ...base,
      ...ref,
      references: [ref],
      intent,
      status: "Confirmed",
      title: q.includes(title)
        ? title
        : q.trim().length <= 100
          ? q.trim()
          : category,
      detail: q,
    };
  }
  const downgraded = item.status === "Confirmed";
  const fallback = warning?.includes("deadline year")
    ? "What year should we use for this deadline?"
    : intent === "Conditional" && /budget/i.test(context)
      ? "What budget condition must be met before including this feature?"
      : "What should the brief specify for " + title.slice(0, 250) + "?";
  const reason = downgraded
    ? "Scope cannot be agreed until the client confirms this decision."
    : item.reason;
  return {
    ...base,
    status: "Unclear",
    intent,
    sourceId: source?.id ?? null,
    quote: ref?.quote ?? null,
    ...(ref ? { start, end } : {}),
    references: ref ? [ref] : [],
    conflict: !!item.conflictGroup,
    detail: downgraded
      ? (warning ?? "Conflicting instructions require review.")
      : item.explanation || reason,
    reason,
    priority: downgraded
      ? category === "Design & UX" || intent === "Optional"
        ? "Medium"
        : "High"
      : item.priority,
    priorityReason: downgraded
      ? category === "Timeline"
        ? "Delivery planning depends on a clear date."
        : category === "Design & UX"
          ? "A reference reduces design rework."
          : category === "Budget"
            ? "The spending limit affects feasible scope."
            : intent === "Optional"
              ? "Confirm whether this belongs in the initial release."
              : reason
      : item.priorityReason || reason,
    question: downgraded ? fallback : item.question,
    choices: downgraded || item.choices.length < 2 ? [] : item.choices,
  };
}
