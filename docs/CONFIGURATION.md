# Configuration and local development

## Local-only mode

Install dependencies with `corepack pnpm install --frozen-lockfile`, then run `corepack pnpm dev`. The app opens at `http://127.0.0.1:5175`. If `VITE_CONVEX_URL` is absent, it uses browser local storage and loads fictional demonstration data. Clearing browser storage removes those records; export a JSON backup first if you want to keep them.

## Convex development mode

Run `corepack pnpm convex:dev` in a separate terminal. Choose a Convex project and leave the watcher running. It deploys the schema, functions and Auth components, then writes `.env.local` with `VITE_CONVEX_URL`. Restart the Vite server after the file is created. `.env.local` is ignored by Git.

The frontend only needs `VITE_CONVEX_URL`. These values belong to the **Convex deployment**, not to `.env.local`:

| Name | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Sends verification, reset and security emails. Secret. |
| `SENDER_EMAIL` | Sender on a domain verified in Resend, for example `auth-fts@allanfdeveloper.space`. |
| `SENDER_NAME` | Optional display name; defaults to FT$ Personal. |
| `SITE_URL` | Exact frontend origin used in email links; use `http://127.0.0.1:5175` for local development. |
| `OPENROUTER_API_KEY` | Calls `openai/gpt-5.6-luna` for the optional Money Map insight. Secret. |

Set a value without putting a secret in shell history:

```sh
corepack pnpm exec convex env set RESEND_API_KEY
corepack pnpm exec convex env set OPENROUTER_API_KEY
corepack pnpm exec convex env set SENDER_EMAIL auth-fts@allanfdeveloper.space
corepack pnpm exec convex env set SITE_URL http://127.0.0.1:5175
```

The first two commands prompt for values. Use your own verified sender when running another deployment. Environment variables are configured separately for development and production.

## Authentication

The sign-in screen offers username/password and email/password. Existing username accounts remain separate from new email accounts. Only email accounts can receive a reset link; username accounts can change their password while signed in. To move records to a different account, export a JSON backup in Settings and restore it after signing into the destination account.

Email sign-up requires opening the verification link in the same browser where sign-up started. Recovery works the same way. A signed-in email account can request an address change in Settings after entering its current password; the new address becomes the login only after its verification link is opened in the same browser while signed in. Username accounts can change their login name in Settings after confirming their current password. Personal first name, surname and preferred greeting name live in the workspace and are separate from the sign-in identifier. The link routes are `/validate-email`, `/reset-password` and `/confirm-email-change`. The frontend host must serve the app's `index.html` for these paths.

## Money Map insight

The Generate insight button calls an authenticated Convex action. The backend calculates category and trend flags from the user's workspace and sends only those flags and approved statement choices to OpenRouter. Luna chooses a statement ID; the backend returns the corresponding calculated wording. Exact amounts, account names and transaction descriptions are excluded. Privacy mode avoids the model call. An unavailable model or missing key produces a calculated fallback. Requests are limited to one per account every 30 seconds. Set a spend limit on the OpenRouter key as a second cost control.

## Data import and backup

CSV columns are `id,date,type,description,amount,currency,account,to_account,category,notes`. Amounts use a decimal point in major currency units; import converts them to integer minor units. Account and category names must exist first. Transfer destinations must be different accounts in the same currency. Reimported transaction IDs are skipped.

JSON backup preserves the complete workspace and is validated before restore. Exported files are unencrypted. The cloud backend currently stores one workspace snapshot per user, with a revision check to prevent silent overwrites from another device.
