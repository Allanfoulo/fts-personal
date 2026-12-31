# FT$ Personal — Follow The Money

A mobile-first personal finance app for manually tracking accounts, spending, budgets, savings goals and recurring bills. Built with React, TypeScript, Tailwind CSS and Convex. The app can also run in browser-only demonstration mode.

## Quick start

Requirements: Node.js 24 and pnpm 12 (Corepack can install the pinned version).

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open **http://127.0.0.1:5175**. Without `VITE_CONVEX_URL`, the app stores data in browser local storage and starts with clearly labelled fictional demonstration data.

To use Convex, run this in a second terminal:

```sh
corepack pnpm convex:dev
```

The Convex CLI links a development deployment, deploys the backend and writes `.env.local`. Restart Vite after `.env.local` changes. The app then shows Convex Auth sign-in. A new account can import this browser's saved workspace, start empty or load demonstration data. See [configuration](docs/CONFIGURATION.md) for Resend, OpenRouter and email link setup.

## What the app does

- **Home:** recorded balance, period income and spending, budget room, bills, recent activity and a calculated insight.
- **Transactions:** expense, income and transfer entry; search, filters, editing, deletion, CSV import and export.
- **Budgets:** overall and category limits with progress based on transactions; copy a previous month's allocations.
- **Accounts and goals:** multiple account types, credit liabilities, transfer-backed savings contributions and goal progress.
- **Bills:** recurring commitments with payment tracking and duplicate expense protection.
- **Money Map:** category breakdown, income versus spending, trend and a user-triggered insight selected by GPT-5.6 Luna through a Convex action and OpenRouter. Calculated wording remains available if the model cannot be reached.
- **Money assistant:** describe an expense, income or transfer in plain language. A Convex Agent keeps the conversation, suggests a transaction, and asks for missing account details. Review or adjust the draft before recording it; category budgets update from the saved transaction.
- **Settings:** first name, surname and preferred greeting name; formatting, theme, privacy, categories, sign-in details, password change, JSON backup and workspace reset.

Username/password accounts remain supported and can change their username after confirming the current password. Email/password accounts use Resend for address validation, verified email changes and password recovery. Email recovery applies only to email accounts. The two methods create separate accounts; use JSON backup and restore to move a workspace between them.

## Offline use

Open the deployed app while connected and sign in once on each device. The production build installs a service worker that saves the app shell, including its screens, styles, fonts and icons. After the workspace loads, an account-specific copy is kept on that device. You can reopen the app offline and add or edit transactions, accounts, budgets, goals, bills and profile details. A banner shows when changes are stored locally, syncing or need attention. Pending changes sync to Convex after reconnecting and signing in to the same account.

Sign-in, sign-out, email/password changes, AI insights and the money assistant need a connection. If another device changed the same workspace while this one was offline, the app preserves the local copy and offers a JSON backup instead of overwriting either version. Browser data clearing removes the offline copy. The local copy is stored in browser storage without encryption; use a trusted device and its screen lock. Signing out while connected hides the active offline copy from the app. Offline service workers run in production builds and `pnpm preview`, not the Vite development server.

## Financial rules

Money is stored in integer minor units. Balances include opening balances and signed transactions; income and spending come from transaction records. Transfers change account balances without counting as income or expenditure. Totals, budgets and charts only include the selected currency. There is no automatic currency conversion or bank connection.

The example workspace contains fictional Southern African data with 38 transactions, four accounts, category budgets, recurring bills and two savings goals. Its default period is December 2026. You can reset the demo or set up a fresh workspace in Settings.

## Development checks

```sh
corepack pnpm build
corepack pnpm typecheck:convex
corepack pnpm test
corepack pnpm test:offline
```

The unit suite covers monetary precision, transfers, CSV, recurring bills, currency isolation, the data sent to the insight model and offline copy isolation. `test:offline` needs headless Chrome or Edge and checks a disconnected reload plus a persisted edit. `test:browser` is a legacy local-mode browser suite; it is not part of CI for authenticated Convex flows.

## Documentation

- [Configuration and local development](docs/CONFIGURATION.md)
- [Netlify and Convex deployment guide](docs/DEPLOYMENT.md)
- [Security and data handling](docs/SECURITY.md)
- [Architecture review](ARCHITECTURE.md)
- [Agent skills and fresh-clone setup](docs/AGENT_SKILLS.md)

The project does not include a license yet. Contact the repository owner before reusing the code outside this project.
