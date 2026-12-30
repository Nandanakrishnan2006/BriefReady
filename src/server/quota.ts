import { createHash } from "node:crypto";
import { Failure } from "./errors";
function limit(name: string, fallback: number) {
  const n = Number(process.env[name]);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}
// Shared by the two route modules in one Node process. No source text is retained.
type Usage = { pending: Set<string>; attempts: number[] };
const runtime = globalThis as typeof globalThis & { briefReadyUsage?: Usage };
const usage = (runtime.briefReadyUsage ??= {
  pending: new Set<string>(),
  attempts: [],
});
export function charge(signal: AbortSignal) {
  signal.throwIfAborted();
  const now = Date.now();
  usage.attempts = usage.attempts.filter((t) => t > now - 86400000);
  if (
    usage.attempts.filter((t) => t > now - 60000).length >=
    limit("INSTANCE_RPM", 12)
  )
    throw new Failure("busy");
  if (usage.attempts.length >= limit("INSTANCE_DAILY", 450))
    throw new Failure("daily");
  usage.attempts.push(now);
}
export async function protect<T>(texts: string[], generate: () => Promise<T>) {
  const id = createHash("sha256").update(JSON.stringify(texts)).digest("hex");
  if (usage.pending.has(id)) throw new Failure("duplicate");
  if (usage.pending.size >= limit("MAX_CONCURRENT", 3))
    throw new Failure("busy");
  usage.pending.add(id);
  try {
    return await generate();
  } finally {
    usage.pending.delete(id);
  }
}
