# BriefReady

[Open BriefReady](https://briefready-pink-tau.vercel.app) 

**No Quote, No Confirmation.** NextUs · Nandana Krishnan and Ahlam Mohammed · Code of Duty Round 2

<img width="1907" height="1196" alt="image" src="https://github.com/user-attachments/assets/eef1dcc2-4e7a-47b2-b1d8-5aa1a189c0c5" />


BriefReady turns client requests into editable briefs with source quotations, deliverables and prioritised questions. The UI runs without a login. The operator supplies credentials once on the server.

A client asks for a “modern website, quickly”. A developer needs to know which features are agreed, what “modern” means and when the site must launch. BriefReady keeps open questions visible when the team prepares a draft.

## Team & Contributions

### Ahlam Mohammed — AI & Full-Stack Engineering Lead

- Planned the product architecture and technical roadmap.
- Integrated the Google Gemini API and optimised AI prompts.
- Built the Advanced Requirement Classification Engine.
- Developed Proof Mode and source evidence highlighting.
- Built the **Assumption Firewall** to validate quotations against their sources.
- Designed the user experience and developed the frontend.
- Integrated APIs and optimised application performance.
- Developed the Language & Clarity Inspector.
- Managed the GitHub repository and deployed BriefReady to Vercel.
- Delivered the technical presentation and demonstrated the product.
  
### Nandana Krishnan — AI & Software Engineering Lead

- Designed the requirements intelligence and AI workflows.
- Built the Intelligent Brief Generation Engine.
- Developed the Either/Or Clarification Question Engine.
- Built the Client Reply Loop and Project Readiness Engine.
- Developed and integrated backend APIs.
- Built frontend components and the interactive brief editor.
- Implemented document processing and information extraction.
- Evaluated AI outputs and handled security and quality assurance.
- Wrote the technical documentation and demonstrated the product.

## Phase 2 features

- **Proof Mode** highlights the original passage in a request, document or reply.
- **Assumption Firewall** checks each quotation in its stated source and keeps unsupported claims out of confirmed scope. Review the interpretation before sharing.
- **Either/Or Clarification Questions** suggest practical choices with room for a custom answer.
- **Language & Clarity Inspector** suggests wording changes while preserving original evidence.
- **Client Reply Loop** previews revised decisions and conflicts before users apply selected updates.
- **Project Readiness Engine** explains a weighted estimate of completeness and shows outstanding blockers.

## Architecture

Next.js serves the workspace and two Node.js POST routes. Both routes share provider adapters, strict Zod validation and deterministic evidence checks. The server derives scope from checked items. The browser handles document extraction, evidence navigation, edits, readiness and exports. See the [release checklist](DEPLOYMENT.md) for production setup and verification.

## Getting started

**Requirements:** Node.js 24, npm and a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

1. Install the dependencies:

   ```bash
   npm install
   ```
   or, if PowerShell blocks scripts:
   ```bash
   npm.cmd install
   ```

2. Create your environment file (skip this if you already have one):

   ```bash
   # Windows
   copy .env.example .env.local

   # macOS / Linux
   cp .env.example .env.local
   ```

3. Make sure everything from `.env.example` is in `.env.local` (copy and paste it if the file is empty). Then add your API key **only in `.env.local`**:

   ```env
   LLM_API_KEY=your_api_key_here
   ```
   Replace the existing `LLM_API_KEY` line instead of adding a second one. Never put your real key in `.env.example`.

4. Start the app:

   ```bash
   npm run dev
   ```

   or, if PowerShell blocks scripts:

   ```bash
   npm.cmd run dev
   ```

5. Open http://localhost:3000.

**Notes**
- Keep `LLM_PROVIDER=gemini` and `LLM_MODEL=gemini-3.5-flash-lite`.
- Never commit your API key or put it in a `NEXT_PUBLIC` variable.
- Without a key, only the three sample requests work.
- OpenAI is optional and needs its own provider, model and key settings.

Set LLM_API_KEY privately in .env.local using a key from [Google AI Studio](https://aistudio.google.com/api-keys), then restart the server and visit http://localhost:3000. Keep LLM_PROVIDER=gemini and LLM_MODEL=gemini-3.5-flash-lite. Never put the key in a NEXT_PUBLIC variable, source, screenshots or client messages. Without configuration only the three labelled local samples are available. The live badge checks configuration presence. A successful fresh analysis checks connectivity.

The optional OpenAI adapter requires explicit selection of openai and its own compatible model and credential. There is no automatic provider switch.

## Workflow

1. Paste an original request or attach documents and select Extract Text. Review exclusions before analysis.
2. Select Analyse Request. Inspect Confirmed, Unclear and Missing items and use View Evidence to check the exact source. Matching text does not prove interpretation.
3. Check language annotations, deliverables and questions. Copy the questions or edit the client message.
4. Open Project brief, edit the working copy and copy or download TXT or Markdown. If clipboard permission fails, select and copy the text from the dialog.
5. Optionally paste a live client reply. Inspect the preview and apply only intended changes. Check flagged manual edits and readiness. See [reply contract and formula](PHASE7.md).

## Architecture and limits

Next.js App Router, React, strict TypeScript, Tailwind CSS, Lucide, Zod and the official Google Gen AI SDK. POST /api/analyze and POST /api/analyze-reply are Node route handlers in the same application. The browser loads PDF.js and fflate on demand. Use UTF-8 TXT, MD, Markdown, CSV or JSON, standard DOCX body text or text PDFs up to 100 pages. No OCR, password removal, macro execution or archive uploads for analysis. Empty or image-only PDF pages can prevent extraction. Review extracted text for reading order. Maximum five files, 10 MB each, 25 MB combined.

| Server variable | Default | Purpose |
| --- | --- | --- |
| MAX_INPUT_LENGTH | 12000 | Pasted plus extracted characters |
| MAX_REPLY_LENGTH | 4000 | Per reply |
| MAX_CONTEXT_LENGTH | 24000 | All source characters including replies |
| MAX_LANGUAGE_ISSUES | 8 | Annotation cap per response, maximum 20 |
| REQUESTS_PER_MINUTE | 10 | Local request cap per client, shared outside Vercel |
| INSTANCE_RPM | 12 | Model attempts per rolling minute per Node process |
| INSTANCE_DAILY | 450 | Model attempts per rolling 24 hours per Node process |
| MAX_CONCURRENT | 3 | Simultaneous generations per process |

Each normal submission uses one structured generation. A transient provider failure may use one retry. Editing, reviewing and copying are local. Application limits are unrelated to contractual Google quotas. Verify the selected project's [current limits](https://ai.google.dev/gemini-api/docs/rate-limits) and billing status before opening access.

## Privacy and operations

Raw files stay in the tab. The backend receives source text and metadata. Gemini receives relevant text, source identifiers, instructions and structured schema. Replies include earlier project context. Do not provide credentials, confidential or personal information. Review [Google's applicable service terms](https://ai.google.dev/gemini-api/terms). BriefReady has no document database. Reloading clears the project. Theme preference is stored locally. Downloads and clipboard contents remain under device control.

Configure the three LLM variables privately in the target Vercel environment. Use Node 24 and the Next.js preset. Verify the 60-second route budget and 45-second provider deadline against [function limits](https://vercel.com/docs/functions/limitations). No persistent server disk is needed. Before public access, use one [Vercel WAF rate rule](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) for both analysis paths, for example 10 POSTs per IP per minute. Check shared judge networks and plan availability. Process counters reset on cold starts and cannot enforce a project-wide daily budget. Distributed traffic can exhaust quota even with an IP rule.

For a hard shared cap, an optional [Upstash Redis free plan](https://upstash.com/pricing/redis) could hold atomic counters with expiry across instances. Configure REST credentials only on the server, restrict access, store only counters and time buckets, and decide how outages should affect requests. Free allowances, latency and external processing require review. No external limiter or billing was enabled.

## Verification

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd audit
npm.cmd run build
npm.cmd test
npm.cmd start
```

Build before tests. Playwright runs local production instances on ports 3197–3199 with mocked providers. Windows uses Edge. Set $env:CHECK_CHROME="1" before testing if desktop Chrome is installed. Other systems require Playwright Chromium. The optional Chrome test otherwise skips. Live checks are separate and consume quota. See [QA report](QA.md) for the measured scope and limitations.
