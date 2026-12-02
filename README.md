# Eizora CRO Studio

Evidence-led website conversion optimization and UX analysis by Eizora Labs.

**We build. We improve. We grow.**

## Product direction

Eizora CRO Studio helps businesses, store owners, agencies, and CRO professionals understand website friction and prioritize meaningful improvements.

- Automatic website analysis and guided audits
- Landing page, homepage, and e-commerce UX reviews
- Evidence-backed findings with confidence and verification labels
- Prioritized recommendations and exportable reports
- Local-first audit history, with optional accounts later

## Principles

- Evidence first: distinguish observed facts from potential issues and unverified hypotheses.
- No fabricated analytics, conversion rates, or performance claims.
- Useful deterministic analysis before optional AI interpretation.
- Free-first architecture; no paid API dependency for the core workflow.
- Guest access by default, with local persistence planned.

## Stack

Next.js App Router, React, TypeScript, Tailwind CSS, and Lucide icons. A server-side inspection layer and IndexedDB persistence are planned.

## Local development

Install dependencies with npm install, then run npm run dev. Open http://localhost:3000.

## Current status

Milestone 1 — Project foundation and responsive dashboard shell: complete.
Milestone 2 — First static HTML website analyzer: implemented.

The analyzer validates public HTTP(S) URLs, blocks local/private network targets, revalidates redirects, limits response size, and extracts basic page structure and conversion signals. Findings are based on returned HTML and include evidence, severity, confidence, and recommendations.

Limitations: this is not a browser-rendered audit. It does not measure Core Web Vitals, inspect JavaScript-rendered content, assess visual layout or real mobile behavior, access analytics, or estimate conversion rates. Audit history and report persistence are not implemented yet.
