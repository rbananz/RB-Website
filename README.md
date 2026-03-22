# Alyxer Studios Store

## Requirements
- Node.js v22 — https://nodejs.org/en/download

## Setup (3 steps)

**1. Fill in .env**
Open `.env` in Notepad and add your Discord credentials:
- Go to https://discord.com/developers/applications
- Create an app → OAuth2 tab
- Copy **Client ID** and **Client Secret** into `.env`
- Add this Redirect URL in Discord: `http://localhost:3000/auth/discord/callback`

**2. Run setup.bat**
Double-click `setup.bat` — installs packages and starts the store.

**3. Set yourself as admin**
- Sign in at http://localhost:3000
- Open DB Browser (https://sqlitebrowser.org) → open `db/alyxer.db`
- Browse Data → users table → set your `is_admin` to `1` → Write Changes
- Or run in terminal: `node -e "const db=require('better-sqlite3')('./db/alyxer.db');db.prepare('UPDATE users SET is_admin=1 WHERE discord_id=?').run('YOUR_DISCORD_ID');"`

## Starting the store
Double-click `setup.bat` any time to start.

Or run: `npm start`

## Folder structure
```
AlyxerStudios/
├── .env          ← your config (fill this in)
├── setup.bat     ← double-click to start
├── server.js     ← the server
├── db/           ← database
└── public/       ← website files
```
