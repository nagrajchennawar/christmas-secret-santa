# Evergreen Secret Santa

A responsive Christmas Secret Santa app with a React/Vite interface and a persistent SQLite database.

## Run locally

1. Install Node.js 22.5 or later.
2. Run `npm install`.
3. Configure your private admin password in the ignored `.env` file, then start the app:

   ```powershell
   npm run dev
   ```

   Add `SANTA_ADMIN_PASSWORD=your-private-password` to `.env`. Open the Vite URL printed in the terminal (usually `http://localhost:5173`). If you leave the password unset, the server prints a temporary admin password that changes when it restarts.

## Deploy on Vercel

The frontend is built by Vercel with Vite. The API in `api/[...path].js` runs as a Vercel Node.js Function; production registrations and matches are stored in Neon PostgreSQL.

1. In the Vercel project, connect a Neon Postgres database from **Storage** or **Integrations**. Make sure a pooled `DATABASE_URL` is available to the Production deployment.
2. In **Project Settings → Environment Variables**, set `SANTA_ADMIN_PASSWORD` to a new private password of at least 12 characters. Rotate any password that has been shared in a chat or request.
3. Redeploy after connecting the database and setting the password. The API creates its tables automatically the first time it connects.
4. Check `https://<your-vercel-domain>/api/health`; a working deployment returns `{"ok":true}`. If database setup is missing, it returns an error instead of silently accepting data.

Vercel Functions do not provide durable local disk storage, so production uses PostgreSQL rather than SQLite. The local Express development server continues to use `data/santa.sqlite`; local participants are not automatically copied to Neon.

For a local production run, build with `npm run build`, set `NODE_ENV=production` and `SANTA_ADMIN_PASSWORD`, then run `npm start`. The API listens on port 3001 by default; set `PORT` to change it.

Locally, the SQLite database is created at `data/santa.sqlite`. Keep database credentials private and back up the production database to preserve registrations and results.

## Draw and privacy

- Participants register with a full name and complete address. A normalized name/address pair can only register once.
- Each browser receives a private, HttpOnly participant session cookie. Keep using that browser to see the saved match.
- The first spin closes registration and creates a one-to-one derangement for the entire guest list. No one can draw themselves or be assigned twice. Each participant reveals only their own saved result when they spin.
- Only the password-protected admin panel can view addresses and the complete assignment list. Participants can remove guests only before the draw starts.
- The app stores only a hash of each participant session token. Admin sessions expire after eight hours.

## Gift suggestions

Gift cards show sample ideas in the ₹500–₹600 budget. Marketplace links open searches for those items, with Amazon’s price filter applied; retailers control current stock and prices, so verify the final listing before buying. The app does not claim live inventory or price guarantees.

## Checks

Run `npm test` for API tests covering duplicate registrations, private participant results, one-time spins, unique recipients, and registration lockout. Run `npm run build` to create the production client.
