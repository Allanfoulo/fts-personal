# Deployment guide

This repository does not automatically deploy a frontend or a production Convex backend. The included GitHub Actions workflow checks the code without deployment credentials.

## 1. Prepare a production Convex deployment

Use a separate production deployment in the intended Convex project. Set `RESEND_API_KEY`, `SENDER_EMAIL`, `SITE_URL` and `OPENROUTER_API_KEY` on **production**, even if development already has them. `SITE_URL` must be the public HTTPS frontend origin. Verify the sender domain in Resend before enabling email sign-up.

From a workstation linked to the correct project, run `corepack pnpm exec convex deploy` when ready to publish the backend. Confirm the target is production before running the command. The deployment must include Convex Auth, password, username, email and Resend components, plus the schema and functions in `convex/`.

## 2. Build the frontend

Set `VITE_CONVEX_URL` to the production Convex cloud URL in the frontend host's build environment and run `corepack pnpm build`. Publish the generated `dist/` directory. Do not put Resend or OpenRouter keys in `VITE_` variables or in the frontend host.

The static host must return `index.html` for app routes, including `/validate-email`, `/reset-password` and `/confirm-email-change`. Keep `/sw.js`, `/manifest.webmanifest`, icons, fonts and hashed assets available at their root paths. Set `SITE_URL` to the exact public origin used by the browser; an email link opened on another origin cannot complete the same-browser challenge.

## 3. Verify before sharing

1. Run `corepack pnpm build`, `corepack pnpm typecheck:convex` and `corepack pnpm test`.
2. Sign up with a new email address and open the validation link in the same browser.
3. Sign out, sign in, request a password reset and open its link in the same browser.
4. Change an email account's sign-in address and verify the new address in the same signed-in browser. Change a username account's login name using its current password.
5. Edit first name, surname and preferred name in Settings; reload and confirm the Home greeting and profile details persist.
6. Create a workspace, record a transaction, reload and check persistence.
7. Try Money Map → Generate insight and confirm whether it is labelled AI-selected or calculated fallback.
8. Check that a different account cannot read or alter the first account's workspace.
9. Confirm the deployed service worker does not cache email links containing `code`.

## Current scaling limit

Convex stores one validated JSON workspace snapshot per user, limited to 900,000 characters. Revision checks protect against silent concurrent overwrites, but editing the same workspace on two devices at once can produce a conflict. Export a backup before refreshing after a conflict. A future record-level schema and mutation API would support larger ledgers and smoother simultaneous editing.
