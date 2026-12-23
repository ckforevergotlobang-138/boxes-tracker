# boxes-tracker

Tracks moving boxes sent to customers, the boxes they return, and the deposit and refund for each customer.

- Two sizes (small, big), new or recycled, with a deposit for each box
- Pop-up customer search by mobile number (`Ctrl K`, `Cmd K` or `/`)
- One unfinished delivery for each mobile number
- A delivery address for boxes sent and a collection address for boxes returned
- Deliveries and returns can be edited or deleted
- Boxes can come back over several trips; the refund is paid one time, after all boxes are back
- One shared staff password; records are kept in a private Vercel Blob store

## Set up on Vercel

1. Import this repository as a project.
2. In **Storage**, create a **Blob** store with **Private** access and connect it to the project.
3. In **Settings > Environment Variables**, add `APP_PASSWORD` for **Production**, with at least 12 characters.
4. Redeploy. Until the password is set, the app stays locked.

Changing `APP_PASSWORD` and redeploying signs everyone out.

Vercel's free Hobby plan is for personal or non-commercial use only. Business use needs Pro.

## How it is built

| Part | What it does |
|---|---|
| `public/` | The page. Plain HTML, CSS and JavaScript, no build tool |
| `public/shared/boxes.js` | Deposit and refund sums, used by both page and server |
| `api/` | Sign in, sign out, read and save records |
| `lib/orders.js` | Checks every change on the server |
| `lib/store.js` | Storage, with a guard against two people saving at once and a daily backup copy |
| `scripts/check-storage.js` | Runs at each deploy to prove that storage works |

Records are at `production/records.json` in the store, with daily copies in `production/backups/`.
Preview deployments use their own separate file.

Run the tests with `npm test`.

This repository must never contain customer records or passwords.
