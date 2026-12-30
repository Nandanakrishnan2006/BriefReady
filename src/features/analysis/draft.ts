import type { Sample, Requirement } from "../../types/project";
import { priorities, type Priority } from "../../types/taxonomy";

export type Reviews = Record<string, string>;
export const keyOf = (i: Requirement) => i.id ?? i.title;
export type Question = {
  id: string;
  title: string;
  category: string;
  priority: Priority;
  question: string;
  choices: string[];
  reason: string;
};
export function options(q: Question) {
  return q.choices.length >= 2
    ? "\nSuggested answers\n" +
        [...q.choices, "Other / custom answer"]
          .map((c, n) => String.fromCharCode(65 + n) + ". " + c)
          .join("\n")
    : "";
}
export function draft(sample: Sample, reviews: Reviews, annotations: Reviews) {
  const items = sample.items.filter((i) => reviews[keyOf(i)] !== "Exclude");
  const verified = items.filter(
    (i) => i.status === "Confirmed" && !reviews[keyOf(i)],
  );
  const required = verified.filter((i) => !i.intent || i.intent === "Required");
  const pending = items.filter((i) => !verified.includes(i));
  const issues = sample.analysis?.languageIssues ?? [];
  const accepted = issues.filter((i) => annotations[i.id] === "Applied");
  const questions: Question[] = [];
  for (const i of pending) {
    const review = reviews[keyOf(i)];
    const q = sample.analysis?.questions.find((q) =>
      q.relatedIds.includes(keyOf(i)),
    );
    const question =
      review === "Conditional"
        ? "Under what conditions should we include “" + i.title + "”?"
        : review || i.status === "Confirmed"
          ? "What should the brief specify for “" + i.title + "”?"
          : (q?.question ?? i.question);
    questions.push({
      id: keyOf(i),
      title: i.title,
      category: i.category ?? "Scope",
      priority: i.status === "Confirmed" ? "High" : (q?.priority ?? i.priority),
      question,
      choices: review ? [] : (q?.choices ?? i.choices ?? []),
      reason: review
        ? "This item is under review and affects the agreed scope."
        : q?.priorityReason || i.reason || i.detail,
    });
  }
  for (const i of issues.filter((i) => annotations[i.id] === "Clarify"))
    questions.push({
      id: i.id,
      title: i.original,
      category: "Language",
      priority: "High",
      question: "What does “" + i.original + "” mean in this request?",
      choices: [],
      reason: i.explanation,
    });
  questions.sort(
    (a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority),
  );
  const unique = questions.filter(
    (q, n) =>
      questions.findIndex(
        (j) =>
          j.question.trim().toLowerCase() === q.question.trim().toLowerCase(),
      ) === n,
  );
  const tasks = items
    .flatMap((i) => {
      const d = sample.analysis?.deliverables.find((d) =>
        d.requirementIds.includes(keyOf(i)),
      );
      if (!d && (sample.analysis || i.status !== "Confirmed")) return [];
      const review = reviews[keyOf(i)];
      return [
        {
          id: d?.id ?? "DEL-" + (sample.items.indexOf(i) + 1),
          item: i,
          description:
            d?.description ?? (("quote" in i && i.quote) || i.detail),
          status:
            review === "Conditional"
              ? review
              : review
                ? "Awaiting Clarification"
                : (d?.status ?? "Confirmed"),
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.status === "Confirmed") - Number(a.status === "Confirmed"),
    );
  const lines = (values: string[]) =>
    [...new Set(values)].map((s) => "• " + s).join("\n");
  const citation = (i: Requirement) =>
    "quote" in i && i.quote
      ? "“" +
        i.quote +
        "”" +
        (i.evidence
          ? " — " +
            (sample.sources?.find((s) => s.id === i.evidence?.sourceId)?.name ??
              "Client request")
          : "")
      : i.title;
  const fields: Record<string, string> = {};
  const add = (key: string, value: string, always = false) => {
    if (value || always) fields[key] = value || "To Be Confirmed";
  };
  add("Project title", sample.name, true);
  const scope = required.filter(
    (i) =>
      !i.category || ["Scope", "Deliverable", "Other"].includes(i.category),
  );
  const lead = scope[0] ?? required[0];
  add(
    "Executive summary",
    lead
      ? [
          citation(lead),
          pending.length
            ? "Open decisions include " +
              pending
                .slice(0, 3)
                .map((i) => i.title)
                .join(", ") +
              "."
            : "",
        ]
          .filter(Boolean)
          .join("\n")
      : "",
    true,
  );
  const groups: Record<string, string[]> = {
    "Project objectives": ["Objective"],
    "Confirmed scope": ["Scope", "Deliverable", "Other"],
    "Functional requirements": ["Functionality", "Integrations"],
    "Non-functional requirements": ["Non-functional", "Security & privacy"],
    "Design expectations": ["Design & UX"],
    "Technical constraints": ["Data", "Constraints", "Hosting", "Maintenance"],
    "Content and assets": ["Content & assets"],
    "Timeline and milestones": ["Timeline"],
    Budget: ["Budget"],
    Responsibilities: ["Responsibilities"],
    "Acceptance expectations": ["Acceptance"],
  };
  for (const [name, cats] of Object.entries(groups)) {
    const matches = (i: Requirement) =>
      cats.includes(i.category ?? "Scope") ||
      (name === "Confirmed scope" &&
        !scope.length &&
        ["Integrations", "Functionality"].includes(i.category ?? ""));
    if (name === "Functional requirements" && !scope.length) continue;
    add(
      name,
      lines(required.filter(matches).map(citation)),
      name === "Budget" || name === "Confirmed scope" || pending.some(matches),
    );
  }
  add(
    "Preferences and exclusions",
    lines(
      verified
        .filter((i) => !required.includes(i))
        .map((i) => i.intent + " · " + citation(i)),
    ),
  );
  add(
    "Deliverables",
    lines(tasks.map((t) => t.status + " · " + t.description)),
    true,
  );
  for (const status of ["Unclear", "Missing"])
    add(
      status === "Missing" ? "Missing decisions" : "Unclear requirements",
      lines(
        pending
          .filter((i) => (i.status === "Missing") === (status === "Missing"))
          .map(
            (i) =>
              (reviews[keyOf(i)] ||
                (i.conflict ? "Conflict" : i.intent || status)) +
              " · " +
              i.title +
              " — To Be Confirmed",
          ),
      ),
    );
  add(
    "Client clarification questions",
    unique.map((q, n) => n + 1 + ". " + q.question + options(q)).join("\n"),
  );
  // Work from original offsets in descending order so replacements never shift later spans.
  const passages = accepted.map((issue) => {
    const text =
      sample.sources?.find((s) => s.id === issue.sourceId)?.text ?? "";
    const start = Math.max(
      text.lastIndexOf("\n", issue.start - 1) + 1,
      issue.start - 65,
    );
    const newline = text.indexOf("\n", issue.end);
    const end = Math.min(newline < 0 ? text.length : newline, issue.end + 65);
    let passage = text.slice(start, end),
      right = end;
    for (const a of accepted
      .filter(
        (a) =>
          a.sourceId === issue.sourceId && a.start >= start && a.end <= end,
      )
      .sort((a, b) => b.start - a.start)) {
      if (a.end > right) continue;
      passage =
        passage.slice(0, a.start - start) +
        a.suggestion +
        passage.slice(a.end - start);
      right = a.start;
    }
    return passage;
  });
  add("Accepted wording · unverified", lines(passages));
  fields["User notes"] = "";
  return { fields, questions: unique, tasks };
}
export type Draft = ReturnType<typeof draft>;
