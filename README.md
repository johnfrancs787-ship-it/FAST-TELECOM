# FST-CALL

FST-CALL combines a Telegram bot with a Telegram Mini App for client accounts, balances, licences, transaction history and support tickets.

## Configuration

1. Configure the API using the root `.env.example`, apply `database/schema.sql`, and start the API with `npm run dev:api`.
2. Copy `apps/client/.env.example` to `apps/client/.env` and set `VITE_API_URL` to the public API origin. Build the client with `npm run build --workspace=apps/client`.
3. Configure the bot with `TELEGRAM_BOT_TOKEN` and `CLIENT_URL` (the Mini App HTTPS URL), then start it with `npm run dev:bot`.
4. Configure the same Mini App HTTPS URL in BotFather. The Mini App authenticates using Telegram `initData`; account API requests require the resulting short-lived bearer token.

Outside Telegram, the client displays a read-only preview. Creating support tickets and loading live account data require opening it from the bot.

## Administrator portal

The separate admin Mini App is served from `apps/admin`. On Render, create a Static Site from this repository with build command `npm install && npm run build:admin` and publish directory `apps/admin/dist`. Set `VITE_API_URL` to the public API origin in that service's build environment.

Set `ADMIN_URL` to the admin site's HTTPS URL in the API and bot environments, and set `TELEGRAM_ADMIN_IDS` to the comma-separated Telegram user IDs allowed to administer the service. The bot's `/admin` command checks this allowlist before showing the portal button; the API independently authenticates Telegram Mini App data and enforces the admin role. Open the portal from Telegram, not a regular browser.

The portal provides client search and pagination, per-client balances, transaction and support history, auditable wallet adjustments, license management, and ticket status management.

## Available client actions

- View account details, balances and licences.
- Review the 50 most recent transactions.
- Review account statistics and the active support-agent directory.
- Create and review support tickets.
- Browse professional messaging and verified telephony service information.

Messaging is described for opted-in recipients and phone services use verified identities. Automated calling, caller-ID spoofing and OTP collection are not part of this application.
