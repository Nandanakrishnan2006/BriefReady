> Historical Phase 3 documentation. The current response contract and evaluation are in [PHASE4.md](./PHASE4.md). Request formats and environment variables remain compatible.

# BriefReady · Multi-source analysis

## Local setup

Use Node 24 and npm.cmd ci on a fresh checkout. Copy .env.example to .env.local only if it does not exist. Create a project key at [OpenAI API keys](https://platform.openai.com/api-keys) with permission to create Responses. Check API billing and project model access. Edit only the local file.

```dotenv
LLM_PROVIDER=openai
LLM_MODEL=gpt-5.4-mini
LLM_API_KEY=
MAX_INPUT_LENGTH=12000
REQUESTS_PER_MINUTE=10
```

Fill the empty key locally. Restart npm.cmd run dev and open http://localhost:3000. A configuration badge checks the presence of settings. Only a successful custom submission demonstrates provider access. Without credentials you can still load an unchanged sample. Samples with no extracted document text run locally. Edited samples and extracted text use the live path.

Try a pasted website request and a text file specifying menu requirements. Choose Extract Text, review the preview, then Analyse Request. Check View Evidence on the menu requirement. Confirm the selected filename and highlighted quote. Before any public demonstration evaluate the real model on ambiguous wording, exclusions, conflicting notes, prompt injection and confidential-data handling.

## POST /api/analyze

Content-Type application/json. One optional pasted_text source plus up to five documents. The document name is its original filename. Documents require size in bytes and status extracted. Use distinct IDs of 1–80 ASCII letters, digits, underscores or hyphens. No raw files, URLs, unreadable sources or empty text. Legacy single-field request bodies with a request string are still accepted. Use the structured contract for new integrations.

```json
{
  "sources": [
    {
      "id": "request",
      "type": "pasted_text",
      "name": "Client request",
      "text": "Build a website.",
      "status": "original"
    },
    {
      "id": "doc",
      "type": "document",
      "name": "menu.txt",
      "text": "Include a menu.",
      "size": 15,
      "status": "extracted"
    }
  ]
}
```

Illustrative response for two items, not a live provider result

```json
{
  "version": "2.0",
  "analysisId": "04da5e7f-43b6-44ea-ae10-f32fe642d9112",
  "timestamp": "2026-12-30T00:00:00.000Z",
  "provider": "openai",
  "sourceIds": [
    "request",
    "doc"
  ],
  "overview": {
    "title": "Menu website",
    "projectType": "Website",
    "summary": "Build a website.\nInclude a menu.",
    "objectives": "To Be Confirmed",
    "complexity": null
  },
  "items": [
    {
      "id": "r1",
      "status": "Confirmed",
      "category": "Scope",
      "title": "Build a website.",
      "detail": "Build a website.",
      "sourceId": "request",
      "quote": "Build a website.",
      "start": 0,
      "end": 16,
      "verification": "exact"
    },
    {
      "id": "r2",
      "status": "Confirmed",
      "category": "Deliverable",
      "title": "Include a menu.",
      "detail": "Include a menu.",
      "sourceId": "doc",
      "quote": "Include a menu.",
      "start": 0,
      "end": 15,
      "verification": "exact"
    }
  ],
  "deliverables": [
    {
      "id": "d-r1",
      "description": "Build a website.",
      "requirementIds": [
        "r1"
      ],
      "status": "Confirmed"
    },
    {
      "id": "d-r2",
      "description": "Include a menu.",
      "requirementIds": [
        "r2"
      ],
      "status": "Confirmed"
    }
  ],
  "questions": [],
  "brief": {
    "Project overview": "Build a website.\nInclude a menu.",
    "Project objectives": "To Be Confirmed",
    "Confirmed scope": "Build a website.\nInclude a menu.",
    "Deliverables": "Build a website.\nInclude a menu.",
    "Functional requirements": "To Be Confirmed",
    "Constraints": "To Be Confirmed",
    "Timeline": "To Be Confirmed",
    "Budget": "To Be Confirmed",
    "Responsibilities": "To Be Confirmed",
    "Acceptance expectations": "To Be Confirmed",
    "Pending decisions": "None listed"
  }
}
```

The model supplies candidates with an explicit source ID and quotation. The server assigns IDs and uses the first case-sensitive match inside that source, with JavaScript UTF-16 start and exclusive end offsets. A missing, empty, incorrect or unrecognised reference cannot support confirmation. Unclear items may have null quotes. Missing items have no evidence fields. Only verified items populate the summary and commitments. Proposed deliverables appear separately. Questions link by relatedId. Review suggestions and contextual meaning manually. English caution rules and prompted contradiction checks cannot guarantee semantic accuracy.

Errors use {"error":{"code":"busy","message":"Too many requests. Wait a minute and retry."}}. HTTP 400 invalid source data or JSON, 403 browser cross-site request, 413 input limits, 422 refusal, 429 throttling, 502 malformed or truncated output, 503 configuration, credit or availability issue, 504 timeout.

## Document boundaries

The browser extracts UTF-8 TXT, MD, Markdown, CSV and JSON as text. PDF.js reads text layers of up to 100 pages. Pages without readable text invalidate the entire extraction. No OCR. The DOCX reader inflates only word/document.xml (2 MB maximum) and reads standard WordprocessingML body text. Headers, footers, comments, relationships, images, macros and embedded objects are not processed. Layout, columns, spaces, tracked changes and PDF reading order can affect text. Inspect previews before submission. The extracted string is the source of offsets, not PDF coordinates or Word page positions.

Limits are 10 MB per file, 25 MB total, 5 attachments, at most 12,000 combined UTF-16 units. MAX_INPUT_LENGTH can lower that ceiling. JSON byte cap is six times the configured character limit plus 16 KiB. Client sizes are metadata, not server measurements. The browser retains raw files and sends IDs, names, types, status, size and extracted or pasted text to BriefReady. Only IDs, types and text go to OpenAI. No database or application content logging. The adapter uses store=false. [Provider retention rules](https://developers.openai.com/api/docs/guides/your-data) still apply.

## Operations

On Vercel use the same unprefixed variables in project settings for each intended environment. The Node route requests 60 seconds. A shared 45-second upstream deadline and 52-second client timeout allow controlled failures. Long inputs, high load and network delays may exhaust these limits. Confirm [function limits](https://vercel.com/docs/functions/limitations). One [Responses API](https://developers.openai.com/api/docs/guides/structured-outputs) call with strict schema per analysis, at most 40 items, 6,000 output tokens, 512,000 response bytes. A network failure or selected 5xx can cause one additional billable attempt. Review [model pricing](https://developers.openai.com/api/docs/models/gpt-5.4-mini) and provider limits before public use. No alternate provider.

The public endpoint has no account gate. Local throttling is per warm process, shared locally and grouped by forwarded address on Vercel. It can reset or be bypassed across instances. Never trust proxy headers outside a trusted deployment. Configure [edge rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) for POST /api/analyze and provider budget alerts before deployment.

## Verification

Run npm.cmd run typecheck, npm.cmd run lint, npm.cmd run build and npm.cmd test. Playwright starts two local instances of the same production build, one with a test-only OpenAI transport and dummy settings, one with no key. Use Edge on Windows or Playwright Chromium elsewhere. No actual provider calls are required. The tests exercise processing, not live model quality.
