# Deployment guide

Netlify builds and serves the frontend. The production Convex backend is deployed separately. The included GitHub Actions workflow checks the code without deployment credentials.

## 1. Prepare a production Convex deployment

Use a separate production deployment in the intended Convex project. Set `RESEND_API_KEY`, `SENDER_EMAIL`, `SITE_URL` and `OPENROUTER_API_KEY` on **production**, even if development already has them. `SITE_URL` must be the public HTTPS frontend origin. Verify the sender domain in Resend before enabling email sign-up.

From a workstation linked to the correct project, run `corepack pnpm exec convex deploy` when ready to publish the backend. Confirm the target is production before running the command. The deployment must include Convex Auth, password, username, email, Resend and Agent components, plus the schema and functions in `convex/`.

## 2. Connect Netlify

1. In Netlify, import `Allanfoulo/fts-personal` from GitHub. Leave the base directory empty so Netlify reads `netlify.toml` from the repository root.
2. Set the **production** build environment variable `VITE_CONVEX_URL` to the production Convex cloud origin, for example `https://your-deployment.convex.cloud`. Do not use the development URL from `.env.local`. The Netlify build fails if this variable is missing or is not a public HTTPS URL.
3. Deploy the site. `netlify.toml` runs `pnpm build` and publishes `dist/`. `.nvmrc` selects Node.js 24; `package.json` pins pnpm through Corepack. Netlify does not run `convex deploy`, so the backend must already be published.
4. Set `SITE_URL` in the **production Convex deployment** to the exact Netlify HTTPS origin, such as `https://your-site.netlify.app` or your custom domain, without a trailing slash. Update it if the public domain changes. Redeploy the frontend after changing `VITE_CONVEX_URL`.

The Money assistant is available in local development. For production, first deploy the Agent component and assistant functions to production Convex, then set `VITE_ASSISTANT_ENABLED=true` in Netlify's production build environment and rebuild the frontend. This is a public feature flag, not a secret. Without it, the production UI keeps the assistant hidden until its backend is ready.

Put `RESEND_API_KEY`, `SENDER_EMAIL`, optional `SENDER_NAME` and `OPENROUTER_API_KEY` only in the production Convex deployment. Do not put these keys in Netlify or any `VITE_` variable. This setup does not need a `CONVEX_DEPLOY_KEY` in Netlify. Configure deploy previews with an isolated Convex deployment if you enable them; avoid pointing untrusted preview builds at production data.

The Netlify rewrite serves `index.html` for app routes, including `/validate-email`, `/reset-password` and `/confirm-email-change`, while existing static files such as `/sw.js`, `/manifest.webmanifest`, icons, fonts and hashed assets retain their own paths. Email links must open on the `SITE_URL` origin in the same browser that started the authentication challenge.

To test the frontend build locally with a placeholder URL, run `VITE_CONVEX_URL=https://your-deployment.convex.cloud corepack pnpm build` in a POSIX shell, or set `$env:VITE_CONVEX_URL` before `corepack pnpm build` in PowerShell. A successful local build does not publish either service.

## 3. Verify before sharing

1. Run `corepack pnpm build`, `corepack pnpm typecheck:convex`, `corepack pnpm test` and `corepack pnpm test:offline` before deployment. Check the Netlify deploy log for a successful frontend build and generated `dist/sw.js`.
2. Sign up with a new email address and open the validation link in the same browser.
3. Sign out, sign in, request a password reset and open its link in the same browser.
4. Change an email account's sign-in address and verify the new address in the same signed-in browser. Change a username account's login name using its current password.
5. Edit first name, surname and preferred name in Settings; reload and confirm the Home greeting and profile details persist.
6. Create a workspace, record a transaction, reload and check persistence.
7. Try Money Map → Generate insight and confirm whether it is labelled AI-selected or calculated fallback.
8. Check that a different account cannot read or alter the first account's workspace.
9. Confirm the deployed service worker does not cache email links containing `code`.
10. Sign in and load a workspace, then turn off network access and reload. Record a change, reload again while offline, and confirm it remains. Reconnect and confirm the banner clears after Convex sync.

## Current scaling limit

Convex stores one validated JSON workspace snapshot per user, limited to 900,000 characters. Revision checks protect against silent concurrent overwrites, but editing the same workspace on two devices at once can produce a conflict. Export a backup before refreshing after a conflict. A future record-level schema and mutation API would support larger ledgers and smoother simultaneous editing.
