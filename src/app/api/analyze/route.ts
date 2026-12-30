import { configuredProvider } from "../../../server/ai/provider";
import { analyze } from "../../../server/analyze";
import { Failure, failureResponse } from "../../../server/errors";
import { readInput, throttle } from "../../../server/security";

export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request) {
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(45000)]);
  try {
    throttle(req.headers);
    const sources = await readInput(req);
    const data = await analyze(sources, configuredProvider(), signal);
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failureResponse(signal.aborted ? new Failure("timeout") : error);
  }
}
