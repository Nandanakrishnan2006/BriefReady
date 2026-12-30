# BriefReady · reply review

Start with a live analysis. Open Client reply, paste the response and select Analyse Reply. Inspect the quoted before and after values. Dismiss keeps the draft intact. Applying a selection commits the source in full, the selected changes and any separate language annotations in memory. Unselected changes stay unapplied. Check the Project brief tab for outdated manual edits. Reset an affected section to take the generated value or keep the marked working copy. New Brief and reload clear the session.

## Contract

POST /api/analyze-reply accepts JSON with sources (originals followed by applied replies), current (the validated /api/analyze response updated after each selection), and text (the new reply). Send the generated analysis only. Never include the user's working notes. The server checks source identities and offsets, then sends the sources and compact requirement context through the configured provider. Treat all client state as untrusted. The route does not authenticate who authored the text.

The response contains id, baseId, source, changes, remaining, unchanged and languageIssues. Each change includes id, target, type, previous, item and explanation. The item supplies the proposed value, exact references, intent and any unresolved question. Remaining assumes the full preview. For a partial selection the browser recalculates from applied items. Older evidence is accessible in the current tab only.

One structured generation per submission under normal conditions. The existing provider retry policy and 45-second deadline apply. Manual review, applying, readiness, exports and evidence navigation consume no model quota. Requests to both routes share the same instance-local throttle. No automatic provider switching.

Optional server settings MAX_REPLY_LENGTH and MAX_CONTEXT_LENGTH can reduce the default ceilings of 4,000 reply characters and 24,000 total source characters. Additional limits are 10 applied replies, 100 active items, 20 changes per response, 48,000 characters of compact decision context and 512,000 bytes of request body. Oversized requests fail without truncating source text.

## Readiness

Count only applicable categories, excluding removed items. Use the highest impact per category with Critical 4, High 3, Medium 2 and Low 1. Confirmed items default to Medium. Working review overrides count as open. Give each category 1 for resolved, 0.5 for mixed, 0 for entirely open or contradictory. Round 100 times weighted points divided by total weight. No categories means insufficient information.

Below 40 needs significant clarification, 40–69 is partially defined, 70–89 mostly defined and 90–100 well defined. An open critical issue overrides these labels. High and critical decisions supply project blockers and the highest priority question supplies the next action. These are planning aids only.
