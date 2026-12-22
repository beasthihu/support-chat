# Customer support chat starter

A real two-way chat app with:
- Yellow/white customer chat screen headed **blinkit support**
- Executive dashboard with password protection
- Generate a unique link for each customer conversation
- Live messages in both directions using Socket.IO
- SQLite message history and chat status

## Run locally
1. Install Node.js 20 or newer.
2. Extract this folder and open a terminal inside it.
3. Run `npm install`.
4. Set an executive password:
   - macOS/Linux: `ADMIN_PASSWORD='your-long-password' npm start`
   - Windows PowerShell: `$env:ADMIN_PASSWORD='your-long-password'; npm start`
5. Open `http://localhost:3000` for the executive dashboard.
6. Share a generated `/chat.html?id=...` link with a customer. For another person to access it, the app must be deployed to a public hosting service.

## Deploy
Deploy this Node app to a host that supports persistent Node processes and WebSockets (for example, Render or Railway). Set:
- `ADMIN_PASSWORD` to a strong, private password
- `PUBLIC_URL` to the public HTTPS app URL (for example `https://your-app.onrender.com`)
- `DB_PATH` to a persistent disk path if your host provides one

Use a persistent disk/volume for SQLite. Without it, the chat history may be lost when the host restarts or redeploys. Free hosting may sleep or have usage limits. This project does not automatically create public hosting links; the host URL is needed first.

## Important security / production notes
- Keep the dashboard password private and use a strong value.
- Use HTTPS hosting.
- This is a starter implementation. Before production use, add rate limiting, abuse/spam controls, retention/deletion policies, audit logs, and stronger staff authentication.
- The page title and header use Blinkit support styling as requested. Only use the Blinkit name/branding in an authorized deployment and in line with your company's brand/security rules.
- Customer links are unguessable random IDs, but they are bearer links: anyone with the link can access that conversation. Do not post them publicly.
