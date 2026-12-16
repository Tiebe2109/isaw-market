# iSaw market — Offline Local Setup Guide

Run the complete iSaw market B2B wholesale e-commerce and dual-track delivery platform locally on your PC with zero external database setup required.

## Prerequisites
- **Node.js 22.5 or newer** (required for built-in `node:sqlite`)
  - Download from https://nodejs.org/
  - Verify your version: `node -v`

## Quick Start

### Windows
Double-click **`start-offline.bat`**, or run in Command Prompt / PowerShell inside the `ethiomarket` folder:
```bat
npm install
npm run dev
```

### macOS / Linux
Run **`./start-offline.sh`**, or in Terminal:
```bash
npm install
npm run dev
```

Then open **http://localhost:3000** in your browser.

---

## Included Database Files
- **`data/ethiomarket.db`** — Pre-seeded SQLite database containing all products, addresses, orders, deliveries, agent fleet profiles, problem reports, and notifications.
- **`data/ethiomarket.sql`** — Full SQL schema + data dump for inspecting or importing into DB Browser for SQLite or another SQL tool.

> To reset the database back to initial seed data at any time, stop the server, delete `data/ethiomarket.db` (and `-wal` / `-shm` files), and run `npm run dev`.

---

## User Authentication
iSaw market uses real credential authentication (`Phone` or `Email` + `Password` hashed with `scrypt` + per-user random salt and HMAC-signed session tokens).

1. Click **Sign In** in the top navigation bar.
2. Switch to **Create Account** to register as a **Buyer**, **Third-Party Seller**, **Delivery Fleet Agent**, or **Operations Admin** with your own phone number, email, and password.
3. Once signed in, open **Profile & Security** inside the Account drawer to update your details or change your password.

---

## Production Build (Optional)
```bash
npm run build
NODE_ENV=production npm start
```
