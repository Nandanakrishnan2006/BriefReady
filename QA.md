# Phase 8 verification · BriefReady

**Recommendation — READY FOR DEPLOYMENT** to a controlled Vercel preview. Public access still requires the operator checks below. No deployment, billing change, key rotation or Git history change was performed.

## Round 2 acceptance

| Requirement | Local result | Evidence |
|---|---|---|
| Accept a custom request | Verified working | Fresh bakery request in Edge |
| Generate a draft | Verified working | Live Gemini HTTP 200 and rendered editor |
| Separate confirmed | Verified working | Two confirmed items |
| Identify unclear | Verified working | Two unclear items |
| Identify missing | Verified working | Two missing decisions |
| Quote original | Verified working | Browser checked highlighted text against input |
| Deliverables checklist | Verified working | Live checkbox toggled |
| Client questions | Verified working | Four questions and copy action |
| Edit draft | Verified working | Added a working note after applying a reply |
| Copy edited result | Verified working | Clipboard contained both the new budget and note |

The live flow required no judge account or judge credentials. Hosting credentials must be provisioned separately. A human usability study was not performed.

## Reproducible results

Node 24.9.0, npm 11.6.0, Next.js 16.5.3. TypeScript, ESLint and production build passed. npm audit reported zero known vulnerabilities. Direct manifest ranges matched the lockfile and npm ls --depth=0 completed. No dependencies added.

The initial expanded suite exposed two order-dependent fixture tests. Both now select by name. Final Playwright run with CHECK_CHROME=1 passed 45/45 in 1.2 minutes. See README for commands. Local ports 3197–3199 use mock provider transport. Two-reply, stale offset, duplicate, denial, malformed payload, readiness, modality and document cases run without AI quota.

### Synthetic evaluation

tests/synthetic.ts contains 41 synthetic project fixtures. tests/phase7.spec.ts separately covers follow-ups. Candidate arrays are deliberate inputs, including mistakes. The evaluation times analysis with a mocked provider, including validation and brief assembly. See tests/classification.spec.ts and the Playwright metrics attachment.

- 41/41 final Zod results validated and matched ordered status/intent expectations. Mean local processing 1.95 ms in the final run.
- 59/59 references reproduced the original substring at the specified source and offsets. 33 confirmed items, 0/33 without supporting references.
- 25 unclear items, 8 expected missing labels, 5/5 labelled conflicts and one conditional intent preserved. Zero invalid relationship IDs and zero duplicate deliverable descriptions under the suite's exact comparison.
- This measures deterministic post-processing. Extraction precision, recall, semantic support and client-rated question relevance require independent labels against fresh model generations. They are unmeasured.

### Controlled live results

Gemini 3.5 Flash-Lite, synthetic inputs only. Three application POSTs succeeded. Elapsed times include browser interaction or local HTTP overhead. Provider transport retries were not instrumented.

| Submission | Elapsed | Outcome |
|---|---:|---|
| Bakery site with contact form, modern design and vague urgency | 5846 ms | 2 confirmed, 2 unclear, 2 missing, 4 questions, 1 deliverable |
| Five pages, Rs. 30,000 and February 15, 2027 | 2063 ms | Scope resolved, budget added, timeline clarified. Reply evidence and copied budget verified |
| Library webiste and more faster, second source prohibits social login and makes chatbot conditional | 4012 ms | Prohibition preserved, conditional stayed unclear, grammar and spelling annotated |

One complete live judge simulation passed. Three successes do not predict production uptime. Conflicting replies were simulated, not submitted live.

## Browser and performance

- Windows Edge 159.0.4402.78 ran the main production flow. Local development and loopback HTTPS clipboard smoke tests passed. HTTPS used a temporary self-signed certificate with browser certificate checks bypassed for this test only.
- Chrome 159.0.8154.113 desktop passed theme toggle, dialog, file input, extraction, evidence, edited clipboard and TXT download. Desktop Firefox initial rendering inspected at 1440×960 only.
- Edge viewport simulation at 360, 390, 768, 1024, 1440 and 1920 checked document scroll width through input, attachments, results, proof, inspector, checklist, questions, editor and reply preview. No horizontal page overflow in those checks. Keyboard, reduced motion, theme persistence and clipboard denial are covered. Physical mobile, Safari, screen-reader usage, full contrast and WCAG certification remain unverified.
- One before and one after measurement summed PerformanceResourceTiming.decodedBodySize of initial .js resources at network idle in fresh Edge production sessions. Seven files in both runs, 634864 to 490696 bytes. No claim about latency or real mobile throughput.

## Security and release gates

- No P0 defect observed. Local key matched neither working source nor public static assets. The scan also checked common credential patterns and public variable names. Git ignored .env.local. This repository had no tracked files or reachable commits, so historical exposure outside this checkout cannot be assessed. No client data was intentionally logged. The only inline HTML injection in source is the constant theme initialiser.
- P1 before opening public access — configure the operator's environment, confirm quotas and add the edge rule described in README. Distributed clients can exhaust Gemini limits despite per-process controls. Verify 429 handling and same-origin checks on the actual host. Do not publish .env.local.
- P1 for Git-based deployment — review the initial file list and create a credential-free commit. No Git publication was performed.
- P2 — verify hosted HTTPS, fonts, worker assets, mobile browsers, assistive technology and Firefox interactions. Inspect model interpretations manually, especially conflicts and conditional language. Exact matching and instruction screening do not eliminate semantic errors or prompt injection.
- P3 — benchmark more devices and longer sessions. Hiding a working section or accepting a wording edit never authenticates a client decision.

Security headers cover framing, objects, base URI, forms, MIME sniffing, referrers and selected browser permissions. The production policy also restricts connection, image, worker and font origins. It does not enforce a nonce-based script policy. This is an engineering audit, not security certification.
