import type { Requirement, Priority } from "../../types/project";
import { keyOf, type Reviews } from "./draft";
const weights = { Critical: 4, High: 3, Medium: 2, Low: 1 };
export function readiness(items: Requirement[], reviews: Reviews = {}) {
  const groups = new Map<
    string,
    { resolved: boolean; open: boolean; weight: number; conflict: boolean }
  >();
  const blockers: {
    priority: Priority;
    title: string;
    reason: string;
    question: string;
    id: string;
  }[] = [];
  const seen = new Set<string>();
  for (const i of items) {
    const review = reviews[keyOf(i)];
    if (review === "Exclude") continue;
    const dimension = i.category ?? "General scope";
    const g = groups.get(dimension) ?? {
      resolved: false,
      open: false,
      weight: 0,
      conflict: false,
    };
    const priority =
      i.status === "Confirmed" ? (review ? "High" : "Medium") : i.priority;
    g.weight = Math.max(g.weight, weights[priority]);
    if (i.status === "Confirmed" && !review) g.resolved = true;
    else {
      g.open = true;
      g.conflict ||= !!i.conflict || review === "Disputed";
      const question =
        i.status === "Confirmed"
          ? "What should the brief specify for “" + i.title + "”?"
          : i.question;
      if (weights[priority] >= 3 && !seen.has(question)) {
        seen.add(question);
        blockers.push({
          priority,
          title: i.title,
          reason:
            i.priorityReason ||
            i.reason ||
            "Review this decision before agreeing scope.",
          question,
          id: keyOf(i),
        });
      }
    }
    groups.set(dimension, g);
  }
  const dimensions = Array.from(groups, ([name, g]) => ({
    name,
    weight: g.weight,
    value: g.conflict || !g.resolved ? 0 : g.open ? 0.5 : 1,
  }));
  const total = dimensions.reduce((n, d) => n + d.weight, 0);
  const score = total
    ? Math.round(
        (100 * dimensions.reduce((n, d) => n + d.value * d.weight, 0)) / total,
      )
    : null;
  blockers.sort((a, b) => weights[b.priority] - weights[a.priority]);
  const critical = blockers.filter((b) => b.priority === "Critical").length;
  const status =
    score === null
      ? "Insufficient Information"
      : critical
        ? "Critical Decision Pending"
        : score < 40
          ? "Needs Significant Clarification"
          : score < 70
            ? "Partially Defined"
            : score < 90
              ? "Mostly Defined"
              : "Well Defined";
  return {
    dimensions,
    score,
    status,
    critical,
    blockers,
    resolved: dimensions.filter((d) => d.value === 1).length,
  };
}
