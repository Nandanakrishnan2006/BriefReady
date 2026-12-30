import { z } from "zod";
import { limits } from "../types/source";
export function inputLimit() {
  const n = Number(process.env.MAX_INPUT_LENGTH);
  return Number.isInteger(n) && n > 0 && n <= limits.characters
    ? n
    : limits.characters;
}
const fields = {
  id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
  name: z
    .string()
    .min(1)
    .max(255)
    .refine((s) => !!s.trim()),
  text: z.string().refine((s) => !!s.trim() && !s.includes("\0")),
};
const source = z.discriminatedUnion("type", [
  z.strictObject({
    ...fields,
    type: z.literal("pasted_text"),
    status: z.literal("original").default("original"),
  }),
  z.strictObject({
    ...fields,
    type: z.literal("document"),
    size: z.int().positive(),
    status: z.literal("extracted"),
  }),
]);
export const replySource = z.strictObject({
  ...fields,
  type: z.literal("client_reply"),
  sequence: z.int().positive().max(10),
  timestamp: z.iso.datetime(),
});
export type ReplySource = z.infer<typeof replySource>;
export type AnalysisSource = z.infer<typeof source> | ReplySource;
export const sessionSource = z.union([source, replySource]);
export function requestSchema(limit: number) {
  return z
    .strictObject({
      sources: z
        .array(source)
        .min(1)
        .max(limits.count + 1),
    })
    .superRefine(({ sources }, ctx) => {
      const docs = sources.filter((s) => s.type === "document");
      if (
        new Set(sources.map((s) => s.id)).size !== sources.length ||
        sources.length - docs.length > 1
      )
        ctx.addIssue({ code: "custom", message: "duplicate" });
      if (
        docs.length > limits.count ||
        docs.some((s) => s.size > limits.file) ||
        docs.reduce((a, s) => a + s.size, 0) > limits.total ||
        sources.reduce((a, s) => a + s.text.length, 0) > limit
      )
        ctx.addIssue({ code: "custom", message: "large" });
    });
}
