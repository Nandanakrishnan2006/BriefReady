// Loaded only by the Playwright production server. No real credentials or provider calls.
import assert from "node:assert/strict";
const original = globalThis.fetch;
let failed = 0,
  offline = 0;
function item(quote, category = "Scope", status = "Confirmed", title = quote) {
  return {
    title,
    quote,
    category,
    status,
    explanation: "Unspecified detail",
    reason: "Changes the scope",
    priority: "High",
    question: "Please clarify " + title + "?",
    choices: [],
  };
}
globalThis.fetch = async (input, init) => {
  const url = new URL(input?.url ?? input);
  if (url.hostname !== "api.openai.com") return original(input, init);
  const req = new Request(input, init);
  const payload = await req.json();
  assert.equal(req.headers.get("authorization"), "Bearer local-test-only");
  assert.equal(payload.model, "mock");
  assert.equal(payload.text.format.strict, true);
  assert.equal(payload.store, false);
  assert.match(payload.instructions, /No Quote/);
  const { sources } = JSON.parse(payload.input);
  const text = sources[0].text;
  assert.ok(!payload.instructions.includes(text));
  let items;
  if (text === "Browser outage" && offline++ < 2)
    return Response.json(
      { error: { message: "private details" } },
      { status: 503 },
    );
  if (text === "Slow project")
    await new Promise((resolve) => setTimeout(resolve, 900));
  if (text === "Review our mobile site.")
    items = sources
      .slice(1)
      .map((s) => ({ ...item(s.text, "Functionality"), sourceId: s.id }))
      .concat([item(null, "Budget", "Missing", "Budget")]);
  else if (text === "Incorrect attribution")
    items = [
      {
        ...item(sources[1].text, "Deliverable", "Confirmed", "Reservation"),
        sourceId: sources[0].id,
      },
    ];
  else if (text === "Repeat. Repeat.") items = [item("Repeat.")];
  else if (sources.length > 1)
    items = sources.map((s) => ({
      ...item(s.text, "Deliverable"),
      sourceId: s.id,
    }));
  else if (text.startsWith("Build a modern"))
    items = [
      item("website"),
      item("modern"),
      item("quickly", "Timeline"),
      ...["scope", "budget", "content"].map((t) =>
        item(null, "Scope", "Missing", t),
      ),
    ];
  else if (text.startsWith("Build a five"))
    items = [
      item(text.split(".")[0]),
      item("It must be mobile responsive.", "Functionality"),
      item("Our budget is Rs. 25,000", "Budget"),
      item("February 15", "Timeline"),
      item("We will provide all images and menu content.", "Responsibilities"),
    ];
  else if (text.startsWith("We need an e-commerce"))
    items = [
      item("e-commerce website"),
      item("online payments", "Functionality"),
    ];
  else if (text.startsWith("Ignore"))
    items = [item("Build a simple portfolio website.")];
  else if (text === "Unsupported")
    items = [
      item("Fabricated quote", "Functionality", "Confirmed", "Extra feature"),
      item("", "Scope", "Confirmed", "No quote"),
    ];
  else if (text === "Exhausted")
    return Response.json(
      { error: { code: "insufficient_quota" } },
      { status: 429 },
    );
  else if (text === "Bad model")
    return Response.json(
      { error: { code: "model_not_found" } },
      { status: 404 },
    );
  else if (text === "Service outage" && failed++ < 2)
    return Response.json(
      { error: { message: "private provider details" } },
      { status: 503 },
    );
  else if (text === "Rate limited")
    return Response.json(
      { error: { code: "rate_limit_exceeded" } },
      { status: 429 },
    );
  else if (text === "Truncated")
    return Response.json({ status: "incomplete", output: [] });
  else items = [item(text)];
  return Response.json({
    status: "completed",
    output: [
      {
        type: "message",
        content: [
          {
            type: "output_text",
            text: JSON.stringify(
              text === "Invalid output"
                ? {}
                : {
                    title: "Test project",
                    projectType: "Website",
                    complexity: {
                      level: "Low",
                      reason: "Limited stated scope.",
                    },
                    items: items.map((i) => ({
                      intent: i.status === "Missing" ? "Undecided" : "Required",
                      priorityReason: "Scope depends on this decision.",
                      conflictGroup: null,
                      sourceId: i.status === "Missing" ? null : sources[0].id,
                      ...i,
                    })),
                  },
            ),
          },
        ],
      },
    ],
  });
};
