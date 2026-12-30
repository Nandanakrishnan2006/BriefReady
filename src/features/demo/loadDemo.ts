import type { Sample } from "../../types/project";
import type { Category } from "../../types/taxonomy";
// Metadata for the three hand-authored samples only.
const demoCategories: Record<string, Category> = {
  "Product catalogue": "Deliverable",
  "Cart and checkout": "Functionality",
  "Local pickup": "Scope",
  "Launch date": "Timeline",
  Budget: "Budget",
  "Shipping regions": "Scope",
  "Class booking": "Functionality",
  Cancellations: "Functionality",
  "Supported platforms": "Constraints",
  Reminders: "Functionality",
  "Schedule source": "Data",
  "Project gallery": "Deliverable",
  "Contact form": "Functionality",
  "Visual style": "Design & UX",
  Motion: "Design & UX",
  "Content handoff": "Responsibilities",
  "Enquiry routing": "Integrations",
};
export function loadDemo(sample: Sample) {
  if (
    sample.items.some(
      (item) =>
        item.status !== "Missing" &&
        (!item.quote?.trim() || !sample.text.includes(item.quote)),
    )
  )
    throw new Error("Invalid sample quote");
  return {
    ...sample,
    items: sample.items.map((item) => ({
      ...item,
      category: demoCategories[item.title] ?? "Other",
      intent:
        item.status === "Confirmed"
          ? ("Required" as const)
          : ("Undecided" as const),
      priorityReason: item.status === "Confirmed" ? undefined : item.detail,
    })),
  };
}
