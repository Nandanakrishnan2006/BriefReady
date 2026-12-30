# BriefReady release checklist

Use a reviewed commit on main. Repository visibility is independent of production website access.

## GitHub and Vercel

1. Select the approved owner and visibility at [GitHub New](https://github.com/new). Use BriefReady and skip initial files. Authenticate through the browser or Git Credential Manager.
2. If no remote exists, use `git remote add origin https://github.com/OWNER/BriefReady.git` with the actual owner. Verify the destination before `git push -u origin main`. Never overwrite an existing remote or force-push.
3. In [Vercel New Project](https://vercel.com/new), select the intended account and import the repository. Prefer briefready or briefready-nextus. Use Next.js, repository root (./), Node 24.x, npm ci, npm run build and the framework-default output. Keep main as production branch. Use an eligible free plan.
4. Configure Production only. If the import form cannot scope credentials, import without credentials, set them in Project Settings → Environment Variables, then redeploy Production. Leave Preview without credentials unless separately approved.
5. Review build logs, source SHA and the production domain. Check [protection scope](https://vercel.com/docs/deployment-protection). Obtain approval before changing it.

## Required production variables

| Name | Value |
|---|---|
| LLM_PROVIDER | gemini |
| LLM_MODEL | gemini-3.5-flash-lite |
| LLM_API_KEY | Enter the private Gemini project key in Vercel as Sensitive |

Other entries in .env.example are optional overrides. See [README](README.md) for defaults. [Redeploy after changes](https://vercel.com/docs/environment-variables). Never include credentials in public variables, logs or screenshots.

Check [AI Studio limits](https://aistudio.google.com/rate-limit) and billing status. All visitors share one project's quota. Configure an edge rate rule before opening access. Process counters reset on cold starts and cannot protect a distributed daily allowance. Verify [function limits](https://vercel.com/docs/functions/limitations). Routes request 60 seconds with a 45-second application deadline. Initial request bodies default to 88,384 bytes maximum and replies to 512,000 bytes. Files are parsed in the browser.

## Production smoke test

- Open the production domain signed out and at mobile widths. Check navigation, theme, fonts, sample labelling, attachments, extraction and reset. Verify anonymous access to the site and both routes.
- Submit a synthetic five-page clothing store with a 'profesional' design, online payments, mobile support, Rs. 35,000 budget, vague deadline, budget-dependent chatbot and no social login. Check classifications, exact quotations, inspector, checklist, questions, edited brief and clipboard.
- Reply with a February 15, 2027 deadline, client-supplied images and copy, Razorpay and no chatbot at launch. Inspect the preview and both evidence sources. Apply eligible changes. Verify questions, readiness and copied output.
- Check invalid input safely. Use mocks for outages and quota exhaustion.
- Record domain, deployment ID, SHA and results. Only after successful verification and owner approval, tag that exact SHA as v1.0.0-round2. Retain the verified deployment for rollback.

## Monitor

Use Vercel Deployments for build logs, source commit and domain assignment. Filter runtime Logs to /api/analyze and /api/analyze-reply for response codes and durations. Review AI Studio usage after 429s. Check availability periodically in a signed-out browser. Avoid scheduled model calls and logging private content.
