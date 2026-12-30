export const failures = {
  invalid: [
    400,
    "Provide usable text with valid source metadata and unique source IDs.",
  ],
  large: [
    413,
    "The combined input exceeds the server limit. Shorten the text or remove documents.",
  ],
  context: [
    413,
    "Reply or session limit exceeded. Shorten the new reply or start a new brief. No evidence was truncated.",
  ],
  blocked: [403, "Submit from the BriefReady workspace."],
  config: [
    503,
    "Live analysis is not configured. Check LLM_PROVIDER, LLM_MODEL and LLM_API_KEY on the server.",
  ],
  auth: [
    503,
    "The provider rejected the server credentials. Contact the app owner.",
  ],
  model: [
    503,
    "The configured model or structured output settings are unavailable.",
  ],
  quota: [
    503,
    "API credits or billing limits prevent analysis. Contact the app owner.",
  ],
  access: [
    403,
    "Gemini access denied. Check the project, API key permissions and model access.",
  ],
  geminiLimit: [
    429,
    "Gemini rate limit or quota reached. Check usage in AI Studio and retry after the limit resets.",
  ],
  daily: [
    429,
    "The daily AI usage limit has been reached. Please try again later.",
  ],
  duplicate: [
    409,
    "An identical analysis is in progress. Wait for it to finish before retrying.",
  ],
  busy: [429, "Too many requests. Wait a minute and retry."],
  timeout: [504, "Analysis timed out. Try a shorter request."],
  unavailable: [503, "Analysis is temporarily unavailable. Please retry."],
  geminiBusy: [
    503,
    "Gemini is temporarily unavailable after two attempts. Wait a minute, then click Retry.",
  ],
  geminiNetwork: [
    503,
    "The server could not connect to Gemini. Check the server network and retry.",
  ],
  geminiRequest: [
    502,
    "Gemini request failed. Check the server’s Gemini configuration and retry.",
  ],
  internal: [
    500,
    "BriefReady could not process the analysis. Retry or contact the app owner.",
  ],
  output: [
    502,
    "The AI response could not be validated. Your input is preserved. Please retry.",
  ],
  truncated: [502, "Analysis was incomplete. Shorten the request and retry."],
  refused: [
    422,
    "The provider declined this request. Review the project text.",
  ],
} as const;
export class Failure extends Error {
  readonly code: keyof typeof failures;
  constructor(code: keyof typeof failures) {
    super(code);
    this.code = code;
  }
}
export function failureResponse(error: unknown) {
  const code = error instanceof Failure ? error.code : "internal";
  const [status, message] = failures[code];
  return Response.json(
    { error: { code, message } },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(code === "busy" ? { "Retry-After": "60" } : {}),
      },
    },
  );
}
