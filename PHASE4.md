# BriefReady · Phase 4

## Integration audit

The App Router has one POST /api/analyze handler. Input.tsx calls live.ts for custom sources. Unchanged samples without extracted text use loadDemo.ts locally. The live client uses the same request and response schemas as the server. The original Phase 3 provider adapter handles one structured OpenAI Responses request per attempt with a shared deadline and at most one transient retry. There is no per-item model call. The earlier project had one active analysis implementation before these changes. Baseline typecheck and production build passed.

The [Phase 3 setup](PHASE3.md) and environment variables are unchanged. Keep LLM_API_KEY private. To enable live use, set LLM_PROVIDER=openai, the key and an accessible structured-output LLM_MODEL in .env.local, then restart npm.cmd run dev. Without credentials use Load Sample. Do not send confidential data for evaluation.

## API 2.1

Existing request formats remain valid. Strict version 2.0 consumers must update to 2.1. The primary sourceId, quote, start and end remain for supported items. references adds the other verified citations. Each entry has sourceId, quote, start, end and verification equal to exact. Matching uses the first case-sensitive occurrence in the named source, counting JavaScript UTF-16 code units, end exclusive. It does not try other sources. Missing items have no quotations. A missing or invalid quote can never satisfy confirmation. Client code checks each slice again. A quotation match cannot establish meaning or detect every clipped condition. Inspect the surrounding source.

The [taxonomy](src/types/taxonomy.ts) keeps the three client-facing statuses separate from intent. Constraints refers to technical constraints. Hosting includes deployment. A confirmed preference or prohibition is recorded under Constraints with its intent. Only Required confirmations feed mandatory scope, summary, objectives, budget, dates, functionality and confirmed deliverables. Proposed deliverables are limited to quoted optional or conditional deliverables without a conflict. The checklist and copied brief exclude proposals from committed work. User edits remain unverified.

The system prompt requests atomic decisions and context-specific gaps, and asks for one evidence-bearing candidate per source. The server examines surrounding clauses for intent, mismatched numbers and ambiguous wording. It groups model-identified conflicts and applies limited checks for incompatible payments, totals, deadlines, exclusive platforms and themes. It never infers authority from source order. There is no version history. Revisions, open-ended ambiguity, relevance and complex contradictions depend on model judgement. English heuristics can miss cases and overflag wording.

Repeat consolidation uses normalized exact wording, category, intent, status and a narrow mobile-responsiveness equivalence rule. Open questions must agree for unclear duplicates. Distinct conflict rows keep separate evidence. Exact repeated questions share one output with relatedIds. IDs such as REQ-001, DEL-001 and Q-001 are server assigned and stable within a response. They are not persistent across analyses. Related IDs connect conflicting items, questions and deliverables. The final schema checks links and citation consistency before returning data.

The recommended priority order is Critical for blockers, High for material delivery or scope risk, Medium for planning and Low for reversible preferences. The provider supplies an impact reason for unresolved items. Server downgrades use conservative priority defaults. Recommendations are not measured financial or scheduling predictions.

## Evaluation protocol

All examples in [tests/synthetic.ts](tests/synthetic.ts) are synthetic. Each fixture contains sources, simulated extraction candidates, ordered expected status and intent pairs, forbidden mandatory assumptions and optional expected gaps or conflicts. The replay includes intentionally misleading confirmations. It does not ask a language model to extract the candidates.

Run the deterministic subset without a web server or credentials:

```powershell
.\node_modules\.bin\playwright.cmd test -c tests/evaluation.config.ts
```

Run npm.cmd run typecheck, npm.cmd run lint, npm.cmd run build and npm.cmd test for the complete suite. The Playwright integration servers use a mock Responses transport and an unconfigured environment. No live usage is required.

### Local results

The isolated replay measured 28/28 schema-valid responses with all 50 expected status and intent pairs matched. The 20 confirmations had zero empty reference lists. All 43 retained references reproduced their source slices. The replay yielded 22 Unclear items (including conflicts and downgrades) and 8 expected Missing labels. All five labelled conflicts retained linked evidence and a shared question. There were zero orphaned links and zero repeated deliverable descriptions within a case. Both dedicated duplicate cases produced one requirement and deliverable with two citations. Mean local processing time for the isolated run was 1.40 ms per case, including in-process mock, assembly and validation, excluding browser and provider latency.

These checks measure downstream behaviour given scripted candidates. The count of empty references is a structural metric. A matching quote may support a different interpretation. Neither open-world semantic correctness nor live extraction accuracy, omission rates, missing-decision relevance, ambiguity recall, live structured-output compliance or live latency was measured.

For a future live evaluation, start with a small sample of synthetic sources. Independently label the core propositions and their modalities before submitting. Compare evidence and meaning, allowing equivalent wording. Record extra and omitted items separately, score relevance of new gap suggestions with a reviewer, and record latency and provider errors without logging private requests.
