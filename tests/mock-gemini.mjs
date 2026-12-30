import assert from "node:assert/strict";
const original = globalThis.fetch;
const attempts = new Map();
globalThis.fetch = async (input, init) => {
  const url = new URL(input?.url ?? input);
  if (url.hostname !== "generativelanguage.googleapis.com")
    return original(input, init);
  const req = new Request(input, init);
  assert.match(url.pathname, /gemini-3\.5-flash-lite:generateContent$/);
  const payload = await req.json();
  assert.match(payload.systemInstruction.parts[0].text, /No Quote/);
  assert.equal(payload.generationConfig.responseMimeType, "application/json");
  assert.ok(payload.generationConfig.responseJsonSchema.properties.items);
  const { sources, context } = JSON.parse(payload.contents[0].parts[0].text);
  const text = sources[0].text;
  const count = (attempts.get(text) ?? 0) + 1;
  attempts.set(text, count);
  if (text === "network") throw new TypeError("fetch failed");
  const status =
    text === "Build a booking website." && count === 1 ? 503 : Number(text);
  if (status) {
    if (count > (status === 503 ? 2 : 1))
      return Response.json({}, { status: 401 });
    return Response.json(
      { error: { code: status, message: "private error API_KEY_INVALID" } },
      { status },
    );
  }
  const items = sources.map(({ id, text }) => ({
    title: text,
    sourceId: id,
    quote: text,
    category: "Scope",
    intent: "Required",
    status: "Confirmed",
    priorityReason: "",
    priority: "Medium",
    conflictGroup: null,
    explanation: "",
    reason: "",
    question: "",
    choices: [],
  }));
  if (!context && sources.length > 1)
    items.push({
      ...items[1],
      sourceId: sources[0].id,
      title: "Wrong source",
      quote: "contact form",
    });
  if (context) {
    const reply = items.at(-1);
    items.splice(0, items.length, {
      ...reply,
      target: null,
      action: "add",
      category: "Budget",
    });
  }
  const languageIssues = sources
    .filter((s) => s.text.includes("webiste"))
    .map((s) => ({
      sourceId: s.id,
      original: "webiste",
      suggestion: "website",
      type: "Spelling",
      impact: "Minor",
      manualConfirmation: false,
      explanation: "Transposed letters.",
    }));
  const output = JSON.stringify(
    context
      ? { items, languageIssues }
      : {
          languageIssues,
          title: "Gemini fixture",
          projectType: "Website",
          complexity: null,
          items,
        },
  );
  return Response.json({
    candidates: [
      {
        finishReason:
          text === "blocked"
            ? "SAFETY"
            : text === "short"
              ? "MAX_TOKENS"
              : "STOP",
        content: {
          role: "model",
          parts: [
            { text: text === "bad" ? "{" : text === "empty" ? "{}" : output },
          ],
        },
      },
    ],
  });
};
