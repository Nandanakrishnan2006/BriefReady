import { Failure } from "./errors";
import { inputLimit, requestSchema } from "../validation/request";

// Local safeguard only. A distributed deployment needs edge enforcement.
const windows = new Map<string, { until: number; count: number }>();
export function throttle(headers: Headers) {
  const now = Date.now();
  const client =
    process.env.VERCEL === "1"
      ? headers.get("x-forwarded-for")?.split(",")[0] || "shared"
      : "shared";
  for (const [id, bucket] of windows)
    if (bucket.until <= now) windows.delete(id);
  const bucket = windows.get(client) ?? { until: now + 60000, count: 0 };
  const rate = Number(process.env.REQUESTS_PER_MINUTE);
  const cap = Number.isSafeInteger(rate) && rate > 0 ? rate : 10;
  if (++bucket.count > cap || (!windows.has(client) && windows.size >= 2000))
    throw new Failure("busy");
  windows.set(client, bucket);
}
export async function readJson(req: Request, bytes: number) {
  const origin = req.headers.get("origin");
  if (origin) {
    let url;
    try {
      url = new URL(origin);
    } catch {
      throw new Failure("blocked");
    }
    if (
      url.host !== req.headers.get("host") ||
      !["http:", "https:"].includes(url.protocol) ||
      url.origin !== origin
    )
      throw new Failure("blocked");
  }
  if (
    ["cross-site", "same-site"].includes(
      req.headers.get("sec-fetch-site") ?? "",
    )
  )
    throw new Failure("blocked");
  if (
    req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/json" ||
    !req.body
  )
    throw new Failure("invalid");

  if (Number(req.headers.get("content-length")) > bytes)
    throw new Failure("large");
  const reader = req.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0,
    body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > bytes) {
        void reader.cancel();
        throw new Failure("large");
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch (e) {
    throw e instanceof Failure ? e : new Failure("invalid");
  }
}
export async function readInput(req: Request) {
  const max = inputLimit();
  try {
    const data = await readJson(req, max * 6 + 16384);
    const payload =
      data &&
      typeof data === "object" &&
      "request" in data &&
      typeof data.request === "string" &&
      Object.keys(data).length === 1
        ? {
            sources: [
              {
                type: "pasted_text",
                id: "original",
                name: "Client request",
                text: data.request,
              },
            ],
          }
        : data;
    if (
      payload &&
      typeof payload === "object" &&
      "sources" in payload &&
      Array.isArray(payload.sources) &&
      payload.sources.length > 6
    )
      throw new Failure("large");
    const parsed = requestSchema(max).safeParse(payload);
    if (!parsed.success)
      throw new Failure(
        parsed.error.issues.some((i) => i.message === "large")
          ? "large"
          : "invalid",
      );
    return parsed.data.sources;
  } catch (e) {
    throw e instanceof Failure ? e : new Failure("invalid");
  }
}
