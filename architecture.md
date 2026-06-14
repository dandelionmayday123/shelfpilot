# Architecture Boundaries

This project separates Amazon AI Workflow core assets from ordinary engineering code. The goal is to let future contributors work on product, UI, API, and infrastructure tasks without direct access to proprietary Amazon listing logic or prompt assets.

## Confidential Core Assets

The following paths are private implementation details and must not be shared with outsourced developers unless they are explicitly cleared to work on Amazon AI Workflow internals:

- `src/private/amazon-engine/listing/**`
- `src/private/amazon-engine/search-terms/**`
- `src/private/amazon-engine/brand-detection/**`
- `src/private/amazon-engine/buyer-language/**`
- `src/private/amazon-engine/image-plans/**`

These files contain the core Amazon workflow assets:

- Listing generation prompt assembly, output parsing, recovery, and one-pass revision behavior.
- Amazon listing self-evaluation rules, including hard constraints and brand placement validation.
- Keyword/search-term signal ingestion, CSV/Excel column selection, row filtering, and LLM prompt formatting.
- Buyer-language output rules and marketplace-ready language prompt instructions.
- Listing image requirements planning: multimodal competitor-image analysis, Amazon slot allocation, bilingual brief JSON output, and reference-image binding (`src/private/amazon-engine/image-plans/**`).

Versioned Amazon prompt markdown lives under `config/prompts/amazon/` (by workflow: `listing/`, `search-terms/`, `image-plans/`, `image-studio/`). Loaders are in `config/prompts/semantic/**` and `lib/prompts/load-prompt.ts`.

## Engineering Implementation

The following areas are ordinary product and infrastructure code. They can generally be opened to outsourced developers, subject to normal repository and data-access controls:

- `app/**`: Next.js routes, pages, and API route handlers.
- `components/**`: UI components and client-side interactions.
- `lib/queue/**`: job state machine, repositories, DTO mapping, API errors, and persistence glue.
- `lib/image-plans/**`: image-plan job state machine, repositories, validation, and API glue (orchestration only; no prompt/model logic).
- `lib/ai/**`: provider/gateway infrastructure that is not Amazon-workflow-specific.
- `lib/db/**`, `prisma/**`, `tests/**`, and general configuration files.

Some legacy files under `lib/listing-queue/**`, `lib/queue/keyword-import.ts`, `lib/queue/listing-languages.ts`, and `config/keyword-import/**` are compatibility shims. They should not receive new core logic. New Amazon prompt markdown belongs in `config/prompts/amazon/**`; `config/prompts/semantic/**` wires loaders only.

## Public Service Boundary

Non-private code should access Amazon workflow capabilities only through service files:

- `src/services/listing-service.ts`
- `src/services/keyword-signal-service.ts`
- `src/services/brand-policy-service.ts`
- `src/services/buyer-language-service.ts`
- `src/services/image-plan-service.ts`

Queue orchestration, UI, and API code may import these services. They should not import `src/private/**` directly.

## Current Workflow

```mermaid
flowchart TD
  ui[Queue UI] --> api[Queue API Routes]
  api --> queue[lib/queue/job-service]
  queue --> services[src/services]
  services --> listingCore[src/private/amazon-engine/listing]
  services --> signalCore[src/private/amazon-engine/search-terms]
  services --> brandCore[src/private/amazon-engine/brand-detection]
  services --> languageCore[src/private/amazon-engine/buyer-language]
  listingCore --> prompts[config/prompts/amazon/listing]
  listingCore --> gateway[AI Gateway generateText]
```

Image Plans workflow (independent from Listing queue):

```mermaid
flowchart TD
  imgUi[Image Plans UI] --> imgApi[app/api/image-plans]
  imgApi --> imgLib[lib/image-plans/image-plan-service]
  imgLib --> imgSvc[src/services/image-plan-service]
  imgSvc --> imgCore[src/private/amazon-engine/image-plans]
  imgCore --> imgPrompts[config/prompts/amazon/image-plans]
  imgCore --> gateway
```

Product documentation: `docs/image-plans.md`.

## Outsourcing Rules

- Outsourced work should prefer `app/**`, `components/**`, `lib/queue/**`, and generic infrastructure.
- Outsourced work may use `src/services/**` as stable integration points.
- Outsourced work must not add imports from `src/private/**` outside `src/services/**` without explicit approval.
- New Amazon listing, search-term, brand/IP, buyer-language, or image-plan engine logic belongs in `src/private/amazon-engine/**`. New prompt markdown belongs in `config/prompts/amazon/**`.
- Prompt contents and prompt snapshots must not be copied into issues, PR descriptions, external docs, or logs intended for third parties.

## Notes

The current product does not include a standalone Search Terms LLM generation module or automated trademark/IP detection service. Existing search-term behavior is keyword signal ingestion and formatting; existing brand/IP behavior is user-configured brand placement and forbidden-term enforcement through prompt instructions plus deterministic self-evaluation.
