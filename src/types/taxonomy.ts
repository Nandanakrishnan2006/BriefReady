export const categories = [
  "Objective",
  "Scope",
  "Functionality",
  "Non-functional",
  "Deliverable",
  "Design & UX",
  "Content & assets",
  "Constraints",
  "Integrations",
  "Data",
  "Security & privacy",
  "Timeline",
  "Budget",
  "Responsibilities",
  "Hosting",
  "Maintenance",
  "Acceptance",
  "Other",
] as const;
export const intents = [
  "Required",
  "Preferred",
  "Optional",
  "Conditional",
  "Prohibited",
  "Undecided",
  "Question",
] as const;
export const priorities = ["Critical", "High", "Medium", "Low"] as const;
export type Category = (typeof categories)[number];
export type Intent = (typeof intents)[number];
export type Priority = (typeof priorities)[number];
