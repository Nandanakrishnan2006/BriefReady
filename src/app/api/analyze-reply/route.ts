import { configuredProvider } from "../../../server/ai/provider";
import { reconcile } from "../../../server/reply";
import { Failure, failureResponse } from "../../../server/errors";
import { readJson, throttle } from "../../../server/security";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request) {
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(45000)]);
  try {
    throttle(req.headers);
    const body = await readJson(req, 512000);
    return Response.json(await reconcile(body, configuredProvider(), signal), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return failureResponse(signal.aborted ? new Failure("timeout") : e);
  }
}
