# BriefReady · Gemini setup

Use the current .env.example for local setup. The [Phase 4 contract](./PHASE4.md) still applies.

1. Open [Google AI Studio](https://aistudio.google.com/api-keys), sign in, select or create a project and create a Gemini API key. Check that the project is on the intended tier before testing.
2. If .env.local is absent, copy .env.example to .env.local beside package.json. Set LLM_API_KEY privately. Keep LLM_PROVIDER=gemini and LLM_MODEL=gemini-3.5-flash-lite. Never use a NEXT_PUBLIC prefix.
3. Restart npm run dev and open http://localhost:3000. Live Analysis indicates configuration only. Submit an original synthetic request to check access. Load Sample runs locally.
4. For future Vercel deployments set LLM_PROVIDER, LLM_MODEL, LLM_API_KEY (sensitive), MAX_INPUT_LENGTH=12000 and REQUESTS_PER_MINUTE=10 in the target environment before deployment. The Node route has a 45-second shared deadline and a 60-second function budget. Local throttling is per instance. Use gateway limits for public traffic.

The official @google/genai adapter sends only source IDs, types and text with the shared instructions and JSON schema. One generation is requested with an 8192-token output cap and one automatic retry only for Gemini HTTP 500, 502 or 503 within the same deadline. A 429 requires manual retry after quota resets. No provider fallback. For a manual compatibility test, set LLM_MODEL=gemini-3.1-flash-lite and restart the server. For OpenAI explicitly change all three LLM settings together to openai, an accessible Responses model with structured output and its matching OpenAI key.

[Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) supports [structured output](https://ai.google.dev/gemini-api/docs/structured-output). Check [pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) and [project limits](https://ai.google.dev/gemini-api/docs/rate-limits). The app cannot enforce Google's billing tier. Under [unpaid service terms](https://ai.google.dev/gemini-api/terms), Google may use inputs and responses for product improvement and human review. Use synthetic or redacted non-sensitive material.

Run npm run build before npm test. Playwright intercepts the SDK transport using synthetic data. This tests the integration locally without verifying Google credentials, schema acceptance or live model quality.
