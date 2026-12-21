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

## Deploy to Vercel + Render

The frontend is hosted on Vercel, and the Express API with persistent SQLite storage is hosted on Render.

1. In Render, create a **Blueprint** from this GitHub repository and apply `render.yaml`. The API uses a paid Starter service because persistent disks are not available on free web services.
2. Set `SANTA_ADMIN_PASSWORD` in the Render service environment to a new private password of at least 12 characters. Rotate any password that has been shared in a chat or request.
3. Deploy the service and wait until `https://christmas-secret-santa-api.onrender.com/api/health` returns `{"ok":true}`. If Render assigns a different service URL, update the API destination in `vercel.json` to that URL and push the change.
4. In Vercel, import the same GitHub repository and deploy from the repository root with the Vite framework preset. The rewrite in `vercel.json` forwards `/api/*` requests to the Render backend.
5. After changing the rewrite target, redeploy the Vercel project and check its `/api/health` URL.

Render mounts the persistent disk at `/var/data`; the database file is stored there as `santa.sqlite` and survives service restarts and deploys. Back up the disk before deleting the service or disk.

For a local production run, build with `npm run build`, set `NODE_ENV=production` and `SANTA_ADMIN_PASSWORD`, then run `npm start`. The API listens on port 3001 by default; set `PORT` to change it.

Locally, the SQLite database is created at `data/santa.sqlite`. In production, `DATA_DIR` points to the mounted persistent disk. Keep the database private and back it up to preserve registrations and results.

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
