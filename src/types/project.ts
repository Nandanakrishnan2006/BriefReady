import type { Category, Intent, Priority } from "./taxonomy";
export type { Priority } from "./taxonomy";
type Base = {
  category?: Category;
  intent?: Intent;
  conflict?: boolean;
  relatedIds?: string[];
  references?: import("./source").EvidenceRef[];
  priorityReason?: string;
  evidence?: import("./source").EvidenceRef;
  id?: string;
  reason?: string;
  choices?: string[];
  title: string;
  detail: string;
};
type Decision = Base & { question: string; priority: Priority };
export type Requirement =
  | (Base & { status: "Confirmed"; quote: string })
  | (Decision & { status: "Unclear"; quote: string | null })
  | (Decision & { status: "Missing" });
export type Sample = {
  sources?: import("../validation/request").AnalysisSource[];
  analysis?: import("../validation/analysis").Analysis;
  name: string;
  text: string;
  objective: string;
  items: Requirement[];
};
