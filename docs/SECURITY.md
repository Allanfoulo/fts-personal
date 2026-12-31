# Security and data handling

## Accounts and storage

Convex Auth manages username/password and email/password sessions. Workspace reads and writes resolve the owner from the authenticated session; the client does not send a user ID to select another person's data. The backend validates every complete workspace write and compares revisions before replacing a snapshot. Local-only mode stores data in browser local storage and has no account boundary.

Username and email sign-in are separate account methods. Email verification, address change and recovery use Resend and are available to email accounts. Username accounts have no email recovery. Changing a username requires the current password and uses Convex Auth's rate-limited password check and unique username component. Changing an email requires the current password and a link sent to the new address; Convex Auth also notifies the old address. Passwords and recovery codes are handled by Convex Auth components, not by the application's workspace table. First name, surname and preferred greeting name are stored in the user's workspace snapshot.

`RESEND_API_KEY` and `OPENROUTER_API_KEY` are Convex deployment secrets. They must never appear in a `VITE_` variable, `.env.example`, source code or a public issue. `.env.local` and build artifacts are ignored by Git.

## Financial records

The app manually tracks records; it does not connect to banks. Amounts are integer minor units. Totals are calculated from transactions and isolated by currency. Transfers are excluded from income and expenditure. The privacy toggle hides figures on screen and suppresses model calls; it is not encryption or an access control boundary.

CSV and JSON exports are unencrypted files. Store or share them with the same care as a bank statement. The demonstration workspace is fictional and labelled as such.

## AI insight boundary

The optional insight action reads the authenticated workspace on the server. It sends OpenRouter only category names, trend flags, near-limit category names, a bill-due flag and a set of fixed statement choices. It does not send transaction descriptions, account names or exact amounts. The model returns a choice ID; the backend validates that ID and returns a server-written statement. Failed or unavailable model calls fall back to a calculated statement. A 30-second per-account limit restricts repeated calls.

## Money assistant boundary

The assistant sends the text the user types and prior conversation messages to OpenRouter for interpretation. Convex Agent stores the conversation in an authenticated thread. Stored account names, balances and budget figures are not included in the model request. Convex matches the model's hints to the user's own accounts and categories, validates the amount and date, and asks when an account is ambiguous. The model cannot write a transaction directly: the user reviews the draft and selects **Record transaction**. The privacy toggle disables assistant requests. Requests are limited to one per account every four seconds.

## Email links and offline cache

Email validation and password reset links contain one-time codes. They must be opened in the same browser that started the challenge. The service worker excludes those URLs and any URL with a `code` query parameter from its cache, and clears its previous cache version on activation. Do not log, forward or paste reset links into support tickets.

The offline workspace is an account-specific browser local-storage snapshot, separate from the local-only demonstration key. It is stored unencrypted on the device, as is the active-account pointer. Online sign-out removes that pointer so the app will not open the prior account offline; the snapshot remains for that account's next sign-in and pending sync. Browser profiles, extensions, device users and anyone with local storage access may still read it. Use a trusted, locked device and clear site data when retiring it. Clearing site data before pending changes sync permanently removes those changes unless a JSON backup exists. The service worker caches only static app files, not financial records or authentication links.

Offline changes use the last known server revision. On reconnect, Convex accepts the snapshot only when that revision still matches. A conflict preserves the device copy and exposes a JSON backup action; it does not merge records automatically. Password, email, AI and assistant actions require a connection.

## Known limits

The snapshot backend supports one user per workspace and has no household sharing or bank ingestion. It has a 900,000-character write limit and can surface save conflicts during simultaneous editing. The app has no independent audit log or financial advice engine. Review the [deployment guide](DEPLOYMENT.md) before publishing a production instance.
