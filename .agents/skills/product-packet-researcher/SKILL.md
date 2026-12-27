---
name: product-packet-researcher
description: Research a product idea, role opportunity, or portfolio concept and generate a full product development packet. Use when the user asks for a PRD, market positioning, Lovable.dev prompt, architecture package, data-flow documentation, demo dataset, implementation plan, or AgriLedger/LossRail-style product packet before building. This skill preserves the user's default stack of React/TanStack, Convex, Mastra, and Windmill unless the user explicitly asks to change it.
---

# Product Packet Researcher

Use this skill to turn a product idea or opportunity into a development-ready packet. The output should make it possible to move directly into implementation with clear product positioning, UX scope, clean architecture, event-driven data flow, agentic system design, demo data, and readiness checks.

## Supporting Skills

Before producing the packet, check whether these supporting skills exist in the available skills list or local skill folders. Use them when present; if one is missing, state that it was unavailable and continue with the closest built-in reasoning.

- `last30days`: use for recent market, community, competitor, trend, pain-point, and positioning research.
- `brainstorming`: use before creative product shaping, feature selection, and positioning decisions when available.
- `agentic-prototype-system-design-expert`: use to shape the prototype path, agent/tool loop, demoable workflows, and buildable MVP.
- `agentic-system-design-expert`: use to design production-grade agent boundaries, tools, memory, workflow orchestration, evaluation, observability, and failure handling.
- `clean-architecture-event-driven-expert`: use for domain events, commands, jobs, projections, ports, adapters, audit trail, and durable workflow boundaries.
- `clean-architecture-expert`: use for domain/use-case/interface/infrastructure separation, dependency direction, and maintainable module design.
- `ui-ux-psychology-expert`: use for UX psychology, user attention, trust, cognitive load, review surfaces, and decision-support interface design.
- `mastra`: use for Mastra agents, workflows, tools, memory/RAG, HTTP routes, model providers, evaluation hooks, and agent runtime structure.
- `convex`: use for Convex schema, queries, mutations, actions, indexes, real-time subscriptions, source-of-truth rules, and `ConvexHttpClient` integration.
- `convex-quickstart`: use when the packet should include first-build setup notes or a starter implementation sequence for Convex.
- `convex-create-component`: use when the packet needs concrete Convex component/module scaffolding guidance.
- `convex-setup-auth`: use when the product needs authentication, roles, permissions, or protected user/session flows.
- `convex-performance-audit`: use when designing indexes, query patterns, scaling assumptions, or performance-sensitive data access.
- `convex-migration-helper`: use when the product involves migration from existing SaaS tools, spreadsheets, databases, or legacy data models into Convex.

When multiple supporting skills apply, use this order:

1. `last30days` for external context and market signals.
2. `brainstorming` for product framing and positioning options.
3. `ui-ux-psychology-expert` for user workflows, trust, and interface decisions.
4. `clean-architecture-expert` for baseline layer separation.
5. `clean-architecture-event-driven-expert` for event-driven data flow.
6. `agentic-system-design-expert` for production agent architecture.
7. `agentic-prototype-system-design-expert` for MVP/prototype sequencing.
8. `mastra` for concrete agent/tool/workflow/runtime implementation details.
9. `convex` and related Convex skills for schema, auth, indexing, component, migration, and performance implementation details.

## Default Assumptions

Preserve these unless the user explicitly changes them:

- Stack: React/TanStack frontend, Convex backend/control plane, Mastra agent layer, Windmill Python/durable automation layer.
- Runtime: one repo with separate servers started by `npm run dev:all`.
- `npm run dev:all` launches Convex, React/TanStack, and Mastra.
- React talks to Convex through Convex queries, mutations, and actions.
- React talks to Mastra through HTTP routes.
- Mastra talks to Convex through approved tools, usually using `ConvexHttpClient`.
- Convex is the source of truth for canonical records, state transitions, events, audit logs, task queues, and permissions.
- Mastra owns orchestration, agent reasoning, tool selection, LLM provider selection, and agent run traces.
- Windmill owns long-running or Python-heavy jobs, scheduled automations, integrations, extraction, reconciliation, and batch work.
- Local LLM support should be adapter-ready, not mandatory for the first MVP, unless the user specifically asks for local inference.

If a job description mentions a different stack, map the concept to the user's stack instead of replacing it. Example: Supabase/PostgreSQL maps to Convex data model and indexes; FastAPI maps to Mastra HTTP routes or Windmill endpoints; workflow workers map to Windmill.

## Stack-Specific Skill Routing

Use stack-specific skills during implementation planning, not as replacements for product research or architecture reasoning:

- Use `mastra` when writing agent definitions, tool contracts, workflow steps, route boundaries, memory/RAG plans, model/provider configuration, run tracing, or eval hooks.
- Use `convex` for the default Convex implementation plan: schema, canonical tables, queries, mutations, actions, indexes, subscriptions, and source-of-truth enforcement.
- Use `convex-setup-auth` when any module has roles, permissions, tenant separation, protected records, user identity, or approval workflows.
- Use `convex-performance-audit` when a module has dashboards, large lists, search/filtering, timeline views, high-frequency events, or real-time subscriptions.
- Use `convex-migration-helper` when demo data or product scope involves importing records from spreadsheets, old SaaS tools, legacy databases, PDFs, or external systems.
- Use `convex-create-component` when the packet should go beyond planning and describe concrete Convex component/module boundaries.
- Use `convex-quickstart` only for first-build setup notes or when the user asks to proceed from packet to implementation.

## Workflow

1. Clarify only when required.
   - Infer reasonable defaults from the product idea, target role, portfolio context, and existing files.
   - Ask only when missing information would materially change the product direction or applicant positioning.

2. Create an output folder.
   - Use `<ProductName>-Product-Packet` unless the user specifies a target folder.
   - Keep source documents as Markdown and structured JSON where useful.
   - Create `pdf/` only when PDFs are requested or the current workflow already includes PDF export.

3. Research and position the product.
   - Use `last30days` when available to gather recent market, community, and competitor signals.
   - Use current web research when the product depends on a job posting, market, regulation, technology trend, or employer context.
   - Capture sources and concrete positioning signals.
   - Produce a "where we are vs where we could be" comparison.
   - Recommend one sharp market position, not a generic AI dashboard.

4. Generate the product packet.
   - Use the document set below unless the user asks for a smaller packet.
   - Keep language practical and implementation-facing.
   - Use PDF-safe Markdown formatting. Avoid pipe tables when the project is using a simple Markdown-to-PDF renderer; use bullet tables or definition lists instead.

5. Add architecture and data-flow rigor.
   - Apply `clean-architecture-expert`: domain, use cases, ports, adapters, infrastructure, UI.
   - Apply `clean-architecture-event-driven-expert`: commands, domain events, jobs, projections, audit trails, correlation IDs.
   - Apply `agentic-system-design-expert`: agents, tools, memory, retrieval, evaluation, failure modes, human review, observability.
   - Apply `agentic-prototype-system-design-expert`: practical MVP agent loops, demo workflows, and implementation sequencing.
   - Apply `ui-ux-psychology-expert`: trust surfaces, cognitive load, human review decisions, confidence display, and recovery UX.
   - Apply `mastra` for specific agent, workflow, tool, memory/RAG, HTTP route, model provider, and eval hook planning.
   - Apply `convex` and related Convex skills for source-of-truth schema, indexes, queries, mutations, actions, auth, real-time subscriptions, and migration planning.
   - Include Mermaid diagrams for the main flows.

6. Validate readiness.
   - Check stack alignment, missing data models, tool boundaries, failure modes, permissions, observability, demo data completeness, and MVP build order.
   - Call out what must be decided before implementation and what can be deferred.

7. Export PDFs when requested.
   - Prefer existing local PDF render scripts if the workspace already has them.
   - If creating PDFs manually, render and visually inspect at least the first page and any page containing diagrams or dense tables.
   - Regenerate PDFs after fixing Markdown formatting issues.

## Required Documents

Create these files with `<ProductName>` as a filesystem-safe prefix:

- `<ProductName>_PRD.md`
- `<ProductName>_Positioning_Research.md`
- `<ProductName>_Portfolio_Packet.md`
- `<ProductName>_Architecture.md`
- `<ProductName>_UI_Scope.md`
- `<ProductName>_Data_Flow_Model.md`
- `<ProductName>_Runtime_Topology_And_LLM_Boundary.md`
- `<ProductName>_Implementation_Contracts.md`
- `<ProductName>_System_Readiness_Review.md`
- `<ProductName>_Demo_Dataset.md`
- `<ProductName>_Demo_Dataset.json`
- `<ProductName>_Mermaid_Diagrams.mmd`
- `<ProductName>_Dataflow_Visuals.html`

When time is limited, prioritize:

1. PRD
2. Positioning Research
3. Architecture
4. Data Flow Model
5. Implementation Contracts
6. Lovable.dev prompt inside the PRD

## PRD Requirements

The PRD must include:

- Product name and one-sentence positioning.
- Target user and buyer.
- Problem statement grounded in the domain.
- Product promise and what it intentionally does not do.
- MVP scope.
- Main modules.
- User journeys.
- Functional requirements.
- Non-functional requirements.
- Clean architecture mapping.
- Event-driven architecture section.
- Agentic workflow section.
- Data flow summary.
- Demo data plan.
- Success metrics.
- Risks and mitigations.
- Implementation sequence.
- A dedicated `## Lovable.dev Prompt` section.

## Lovable.dev Prompt Requirements

Place the Lovable prompt inside the PRD and make it directly copy-pasteable. It must instruct Lovable to build the usable product screen, not a landing page.

Include:

- Product name and domain.
- Dense internal-tool layout with sidebar, top bar, work queues, detail panels, agent runs, audit trail, and dashboards.
- Realistic demo data.
- Loading, empty, error, review-needed, and completed states.
- Module-level pages.
- Responsive behavior.
- No generic marketing hero.
- Visual tone suitable for the domain.
- Clear note that the frontend will later connect to Convex and Mastra.

## Positioning Research Requirements

Include:

- Market or domain context.
- Recent signals and source links when web research was used.
- Existing product category and alternatives.
- What the product should avoid becoming.
- Current idea vs stronger positioning.
- Recommended wedge.
- Portfolio/application angle: why this product demonstrates the user's ability for the target role.

## Architecture Requirements

Include:

- Runtime topology.
- Clean architecture layers.
- Module boundaries.
- Convex schema direction.
- Mastra agent boundaries.
- Windmill automation boundaries.
- External system boundaries.
- Authentication and authorization assumptions.
- Observability and auditability.
- Deployment assumptions.
- Failure modes and recovery.

Use this responsibility split:

- React/TanStack: UI, form state, optimistic UX, route views, human review surfaces.
- Convex: canonical records, state machines, events, projections, permissions, audit log, real-time subscriptions.
- Mastra: agent orchestration, reasoning, LLM calls, tool invocation, run traces, eval hooks.
- Windmill: Python automation, durable jobs, scheduled jobs, file/document processing, external integrations.

## Event-Driven Data Flow Requirements

For every module, document:

- Command submitted by a user, agent, or scheduled automation.
- Validation and authorization boundary.
- Canonical record mutation in Convex.
- Domain event emitted.
- Projection or queue update.
- Agent or Windmill job triggered.
- Result written back through an approved port.
- Human review point where needed.
- Audit entry and correlation ID.

Use an event shape like:

```ts
type DomainEvent = {
  eventId: string;
  type: string;
  version: number;
  aggregate: { type: string; id: string };
  correlationId: string;
  causationId?: string;
  actor: { type: "user" | "agent" | "system"; id: string };
  data: Record<string, unknown>;
  metadata: { createdAt: number; source: string };
};
```

## Data Flow Model Requirements

Include:

- Data ownership by module using PDF-safe bullets, not pipe tables.
- Canonical collections.
- Derived projections.
- Event registry.
- Job registry.
- Agent tool input/output contracts.
- Human decision points.
- Data retention assumptions.
- Mermaid diagrams for:
  - System context.
  - End-to-end upload/intake flow.
  - Agent run lifecycle.
  - Finance or reconciliation flow when relevant.
  - Error/retry flow.

## Runtime Topology and LLM Boundary

Document how the dev environment runs:

```text
npm run dev:all
  -> convex dev
  -> mastra dev
  -> react/tanstack dev server
```

Document communication paths:

- Browser to React/TanStack.
- React/TanStack to Convex.
- React/TanStack to Mastra over HTTP.
- Mastra to Convex through approved tools.
- Mastra to LLM provider through a provider adapter.
- Mastra or Convex to Windmill for durable automation.
- Windmill back to Convex through structured results.

For LLM boundary calibration, include:

- Default hosted model path.
- Optional local LLM path through Ollama, vLLM, or a compatible endpoint.
- Provider selection config.
- Prompt and tool contract versioning.
- Evaluation gates before state mutation.
- Cost, latency, and privacy tradeoffs.

## Implementation Contracts Requirements

Include enough detail for development to begin:

- Convex collection draft.
- Key indexes.
- State enums.
- Commands and mutations.
- Events.
- Mastra agents.
- Mastra tools.
- Windmill jobs.
- HTTP route contracts.
- Error model.
- Role and permission matrix.
- Test/evaluation plan.
- First implementation sprint.

## Demo Dataset Requirements

Create both Markdown and JSON demo data:

- The Markdown file explains the scenario and data assumptions.
- The JSON file contains realistic seed records for every main module.
- Use IDs, statuses, timestamps, counterparties, amounts, documents, tasks, events, and agent runs where relevant.
- Keep data plausible and domain-specific.

## Readiness Review Requirements

Answer:

- Is the stack aligned?
- Are module boundaries clear?
- Are source-of-truth rules clear?
- Are event flows explicit enough to implement?
- Are agent tools constrained?
- Are human approvals defined?
- Are observability and audit trails covered?
- Is demo data enough to build and present?
- What is missing before implementation?
- What can be safely deferred?

## Final Response

Return:

- The output folder.
- Key files created with clickable paths.
- Whether PDFs were generated.
- The recommended next build step.
- Any blocked items or assumptions.
