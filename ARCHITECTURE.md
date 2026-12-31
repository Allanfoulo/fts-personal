# FT$ Personal architecture review

## 1. Architecture goal

Keep everyday money calculations independent of authentication, browser storage and Convex. Each signed-in user owns one versioned workspace. Changes must be validated and must not silently overwrite a newer revision.

## 2. Domain concepts

The workspace contains accounts, transactions, categories, budgets, savings goals, contributions, recurring bills and preferences. Monetary values are integer minor units. A transfer moves value between tracked accounts; it is neither income nor expenditure. A credit card balance is a liability. `src/domain/database.ts` defines the common data contract and validation. `src/finance.ts` derives totals and insights from transactions.

Personal first name, surname and preferred greeting name are optional fields in the version 1 workspace preferences so existing snapshots remain readable. The legacy `name` field remains as the full-name compatibility value. Sign-in usernames, verified emails and passwords stay in Convex Auth components, outside the workspace snapshot.

## 3. Use cases

The UI records, edits and removes transactions; manages budgets, accounts, goals and bills; imports or exports data; and changes preferences. `convex/workspace.ts` accepts a complete validated workspace only for the signed-in owner and only at the expected revision. `src/CloudApp.tsx` handles authentication, local-first save and revision-checked replay. `src/offlineWorkspace.ts` owns the account-specific browser snapshot and pending status. The existing app handles local edits and calculations.

## 4. Events

No event bus is needed for the current synchronous workspace write. A successful write is already a single Convex transaction. Resend's component owns queued email delivery for authentication. If automatic statement ingestion or other notifications are added later, introduce versioned facts such as `statement.imported.v1` only when a second consumer exists. Such events must never be the source of financial totals.

## 5. Jobs

Resend owns its durable email queue. The one-shot insight request is a user-triggered Convex action with a short timeout and calculated fallback, so no separate job is needed. Future statement ingestion or document processing should use a durable job with an owner, status, retry count and idempotency key.

## 6. Coupling analysis

- Operational: the service worker loads the built UI offline and the last signed-in workspace remains editable from an account-specific local copy. Convex is needed for sign-in, sync, email and AI.
- Developmental: the browser and backend share `src/domain/database.ts`, so a contract change is explicit and typechecked in both places.
- Semantic: transfer, income, expense and integer minor units have one definition in the domain model and calculation functions.
- Functional: the same `isDatabase` validator checks imports and cloud writes.
- Incidental: the backend no longer imports the browser storage adapter. The local storage key is confined to client code.
- AI boundary: `src/domain/insightSummary.ts` calculates and limits facts; the Convex action sends only those facts and fixed insight options to OpenRouter.

## 7. Responsibility split

- UI: forms, navigation, loading and save feedback.
- Domain: data contract, invariants, monetary calculations.
- Backend: owner lookup, validation, revision check and persistence.
- Infrastructure: Convex Auth, Convex database and browser local storage.
- Agents and workers: none in this MVP.

## 8. Message contracts

`workspace.write` accepts `{ data: string, expectedRevision: number }`, where `data` is a JSON encoded `Database` version 1. The server validates it and returns the new revision. `workspace.read` returns `{ data, revision, updatedAt }` or `null`. Identity is taken from Convex Auth, never from a client argument. This is a temporary snapshot contract; a record-level API will need explicit commands and a migration.

`insights.generate` takes no client-supplied financial data. It loads the authenticated workspace, derives an `InsightFacts` summary and asks OpenRouter to choose one of the server's fixed insight IDs. The action returns the matching server-written statement and its source. Resend and Convex Auth own the verification and recovery email contracts; the app does not store reset codes in its own tables.

`account.changeUsername` resolves the signed-in owner server-side, verifies the current password through Convex Auth's rate-limited password component and updates the unique username component in one mutation. Email changes use Convex Auth's `startChangeEmail` and `completeChangeEmail` functions; the browser stores the challenge secret and the new address is used only after its emailed code is confirmed.

## 9. Refactor plan

Completed: moved the data contract and validator into a pure domain module, kept the local storage implementation in `src/data.ts`, and added a server-side auth and revision boundary. Next, when the product needs simultaneous editing or larger ledgers, migrate to per-entity Convex tables and command mutations. Preserve integer minor units and transfer semantics during that migration.

## 10. Folder structure

- `src/domain/database.ts`: framework-independent workspace contract and validation.
- `src/finance.ts`: financial calculations.
- `src/data.ts`: demonstration seed and browser storage adapter.
- `src/offlineWorkspace.ts`: account-scoped offline snapshot and pending write adapter.
- `public/sw.js`, `scripts/build-sw.mjs`: generated app-shell cache for production builds.
- `src/App.tsx`, `src/CloudApp.tsx`: user interface and cloud client adapter.
- `convex/auth.ts`, `convex/users.ts`: Convex Auth.
- `convex/workspace.ts`, `convex/schema.ts`: owner-scoped persistence.
- `convex/insightData.ts`, `convex/insights.ts`: authorized fact loading, request limit and model call.
- `src/EmailAuth.tsx`, `src/AiInsight.tsx`: email recovery and insight UI.

## 11. Testing strategy

Finance tests exercise money precision, transfers, budgets, CSV and bill idempotency. Insight tests check currency isolation and that private transaction details and amounts are excluded from the model facts. Offline storage tests check account isolation, pending writes and stale snapshot protection; the browser check reloads and edits with network emulation disabled. Backend typecheck covers the Convex function contract. Live email verification, password recovery, model selection, cross-user read/write denial and reconnect sync should be checked against the dev deployment before production use. A further test should cover simultaneous edits and the visible conflict state.

## 12. Final recommendation

Keep the synchronous workspace write simple while only one person edits a workspace. Move to record-level commands when ledger size or concurrent devices make snapshots costly. Add events and jobs only for real asynchronous consumers, such as statement ingestion or notifications.
