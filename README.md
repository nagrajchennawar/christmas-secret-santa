# Evergreen Secret Santa

A lightweight, responsive, frontend-only Christmas Secret Santa app.

## Run locally

1. Install Node.js 22 or later.
2. Run `npm install`.
3. Run `npm run dev` and open the local Vite URL.

## Deploy on Vercel

Import this repository into Vercel using the Vite preset and the repository root, then deploy. The app has no API, backend, database, or environment variables to configure.

## Important: browser-only storage

- Guest registrations, addresses, draw assignments, and spin status are stored in the current browser's local storage.
- Everyone must use the same browser and device to share one guest list. Opening the site on another phone or computer starts a separate list.
- Clearing the browser's site data permanently deletes that browser's guest list and draw.
- The first person to open the organiser section sets its passcode for that browser. The passcode is stored as a salted hash, not plaintext.
- The organiser passcode is only a casual screen lock, not secure authentication. Browser users can bypass it or inspect saved addresses and assignments; recipient confidentiality is only a social convention.
- Use this version for a casual, shared-device gathering only. A shared, confidential draw across devices requires a backend and database.

## Checks

Run `npm test` for local-storage registration, duplicate prevention, draw assignment, and repeat-spin tests. Run `npm run build` to build the static frontend.
