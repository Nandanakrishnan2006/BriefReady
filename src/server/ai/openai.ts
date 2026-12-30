import { charge } from "../quota";
import { z } from "zod";
import { setTimeout as pause } from "node:timers/promises";
import { wire } from "../../validation/analysis";
import { Failure } from "../errors";
import type { Provider } from "./provider";
import { instructions } from "./prompt";

const schema = z.toJSONSchema(wire);
delete schema.$schema;
const envelope = z.object({
  status: z.string(),
  output: z.array(
    z.object({
      type: z.string(),
      content: z
        .array(z.object({ type: z.string(), text: z.string().optional() }))
        .optional(),
    }),
  ),
});
async function decode(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Failure("output");
  const decoder = new TextDecoder();
  let raw = "",
    bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((bytes += value.length) > 512000) {
      void reader.cancel();
      throw new Failure("output");
    }
    raw += decoder.decode(value, { stream: true });
  }
  let json;
  try {
    json = JSON.parse(raw + decoder.decode());
  } catch {
    if (response.ok) throw new Failure("output");
  }
  if (!response.ok) {
    const code = json?.error?.code ?? json?.error?.type;
    if (
      [
        "insufficient_quota",
        "billing_hard_limit_reached",
        "billing_not_active",
      ].includes(code)
    )
      throw new Failure("quota");
    if (response.status === 429) throw new Failure("busy");
    if (response.status === 401) throw new Failure("auth");
    if ([400, 403, 404].includes(response.status)) throw new Failure("model");
    throw new Failure("unavailable");
  }
  const parsed = envelope.safeParse(json);
  if (!parsed.success) throw new Failure("output");
  if (parsed.data.status === "incomplete") throw new Failure("truncated");
  if (parsed.data.status !== "completed") throw new Failure("unavailable");
  const parts = parsed.data.output
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? []);
  if (parts.some((p) => p.type === "refusal")) throw new Failure("refused");
  if (parts.length !== 1 || parts[0].type !== "output_text" || !parts[0].text)
    throw new Failure("output");
  try {
    return JSON.parse(parts[0].text) as unknown;
  } catch {
    throw new Failure("output");
  }
}
export function openAI(
  model: string,
  key: string,
  send: typeof fetch = fetch,
): Provider {
  return async (sources, signal, task) => {
    const body = JSON.stringify({
      model,
      store: false,
      max_output_tokens: 6000,
      instructions: task?.instructions ?? instructions,
      input: JSON.stringify({
        context: task?.context,
        sources: sources.map(({ id, type, text }) => ({ id, type, text })),
      }),
      text: {
        format: {
          type: "json_schema",
          name: "briefready_v2_1",
          strict: true,
          schema: task?.schema ?? schema,
        },
      },
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      charge(signal);
      const res = await send("https://api.openai.com/v1/responses", {
        method: "POST",
        signal,
        cache: "no-store",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
        },
        body,
      }).catch(() => null);
      if (
        attempt === 0 &&
        (!res || [500, 502, 503, 504].includes(res.status)) &&
        !signal.aborted
      ) {
        await res?.body?.cancel();
        await pause(350, undefined, { signal });
        continue;
      }
      if (!res) throw new Failure("unavailable");
      return decode(res);
    }
    throw new Failure("unavailable");
  };
}
