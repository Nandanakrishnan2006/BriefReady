import { priorities, type Category } from "../types/taxonomy";
import type { VerifiedItem } from "../validation/analysis";
export function assemble(items: VerifiedItem[]) {
  const confirmed = items.filter((i) => i.status === "Confirmed");
  const required = confirmed.filter((i) => i.intent === "Required");
  const unresolved = items.filter((i) => i.status !== "Confirmed");
  const deliverables = items.flatMap((i) => {
    if (
      i.status === "Missing" ||
      (i.status === "Unclear" &&
        i.category === "Scope" &&
        !["Optional", "Conditional"].includes(i.intent)) ||
      !i.quote ||
      i.conflict ||
      ![
        "Functionality",
        "Deliverable",
        "Scope",
        "Integrations",
        "Hosting",
      ].includes(i.category) ||
      ["Preferred", "Prohibited", "Question"].includes(i.intent)
    )
      return [];
    const status =
      i.status === "Confirmed"
        ? "Confirmed"
        : i.intent === "Conditional" || i.intent === "Optional"
          ? i.intent
          : i.intent === "Undecided"
            ? "Proposed"
            : "Awaiting Clarification";
    return [
      {
        id: i.id.replace("REQ-", "DEL-"),
        title: i.title,
        description: i.quote,
        requirementIds: [i.id],
        references: i.references,
        status,
      },
    ];
  });
  const ranked = [...unresolved].sort(
    (a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority),
  );
  const questions = ranked
    .filter((i, n) => ranked.findIndex((j) => j.question === i.question) === n)
    .map((i) => ({
      id: i.id.replace("REQ-", "Q-"),
      question:
        /^(can|could) you (please )?(provide|give|share) (more )?details\??$/i.test(
          i.question.trim(),
        )
          ? "What should the brief specify for " + i.title + "?"
          : i.question,
      relatedId: i.id,
      relatedIds: ranked
        .filter((j) => j.question === i.question)
        .map((j) => j.id),
      reason: i.reason,
      priority: i.priority,
      priorityReason: i.priorityReason,
      choices: [
        ...new Set(
          i.choices.filter((c) => !/^(other|custom answer)\b/i.test(c)),
        ),
      ].slice(0, 3),
    }));
  const unknown = "To Be Confirmed";
  const extract = (...categories: Category[]) =>
    required
      .filter((i) => !categories.length || categories.includes(i.category))
      .map((i) => i.quote)
      .join("\n") || unknown;
  const summary = extract("Scope", "Objective", "Deliverable", "Functionality");
  const objectives = extract("Objective");
  const brief = {
    "Project overview": summary,
    "Project objectives": objectives,
    "Confirmed scope": extract(),
    Deliverables:
      deliverables
        .filter((d) => d.status === "Confirmed")
        .map((d) => d.description)
        .join("\n") || unknown,
    "Functional requirements": extract("Functionality"),
    Constraints:
      [
        ...confirmed
          .filter((i) => i.intent === "Prohibited")
          .map((i) => "Prohibited · " + i.quote),
        ...confirmed
          .filter((i) => i.intent === "Preferred")
          .map((i) => "Preference only · " + i.quote),
        ...required
          .filter((i) =>
            [
              "Constraints",
              "Non-functional",
              "Security & privacy",
              "Data",
              "Hosting",
              "Maintenance",
              "Design & UX",
              "Content & assets",
            ].includes(i.category),
          )
          .map((i) => i.quote),
      ].join("\n") || unknown,
    Timeline: extract("Timeline"),
    Budget: extract("Budget"),
    Responsibilities: extract("Responsibilities"),
    "Acceptance expectations": extract("Acceptance"),
    "Pending decisions":
      unresolved
        .map(
          (i) =>
            (i.conflict
              ? "Conflict"
              : i.status === "Missing"
                ? "Missing"
                : "Unclear · " + i.intent) +
            " · " +
            i.title +
            " — " +
            unknown,
        )
        .join("\n") || "None listed",
  };

  return { summary, objectives, brief, deliverables, questions };
}
