export const limits = {
  count: 5,
  file: 10_000_000,
  total: 25_000_000,
  characters: 12000,
};
export type EvidenceRef = {
  sourceId: string;
  quote: string;
  start?: number;
  end?: number;
};
export type Attachment = {
  id: string;
  type: "attachment";
  file: File;
  filename: string;
  size: number;
  badge: "TXT" | "MD" | "JSON" | "CSV" | "IMG" | "PDF" | "DOCX" | "OTHER";
  status:
    | "Ready to extract"
    | "Extracting"
    | "Text extracted"
    | "Unsupported extraction"
    | "Extraction failed";
  text?: string;
  error?: string;
};
export type Source =
  | Attachment
  | { id: "original"; type: "pasted"; text: string; status: "Original text" };
