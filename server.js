const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const db = new Database(process.env.DB_PATH || "support-chat.sqlite");
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-this-password";
const PUBLIC_URL = process.env.PUBLIC_URL || "";

db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'open'
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id TEXT NOT NULL,
  sender TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

app.use(express.json());
app.use(express.static(path.join(__dirname, "Public")));

function admin(req, res, next) {
  const supplied = req.headers["x-admin-password"];
  if (!supplied || supplied !== ADMIN_PASSWORD) return res.status(401).json({ error: "Unauthorized" });
  next();
}
function validChat(id) {
  return /^[a-f0-9]{24}$/.test(id) && !!db.prepare("SELECT id FROM chats WHERE id=?").get(id);
}
app.post("/api/chats", admin, (req, res) => {
  const id = crypto.randomBytes(12).toString("hex");
  db.prepare("INSERT INTO chats (id) VALUES (?)").run(id);
  res.json({ id, url: `${PUBLIC_URL || `${req.protocol}://${req.get("host")}`}/chat.html?id=${id}` });
});
app.get("/api/chats", admin, (req, res) => {
  const rows = db.prepare(`
    SELECT c.id,c.created_at,c.status,
      (SELECT body FROM messages m WHERE m.chat_id=c.id ORDER BY m.id DESC LIMIT 1) last_message,
      (SELECT COUNT(*) FROM messages m WHERE m.chat_id=c.id) message_count
    FROM chats c ORDER BY c.created_at DESC
  `).all();
  res.json(rows);
});
app.get("/api/chats/:id/messages", admin, (req, res) => {
  if (!validChat(req.params.id)) return res.status(404).json({error:"Chat not found"});
  res.json(db.prepare("SELECT id,sender,body,created_at FROM messages WHERE chat_id=? ORDER BY id").all(req.params.id));
});
app.post("/api/chats/:id/close", admin, (req, res) => {
  if (!validChat(req.params.id)) return res.status(404).json({error:"Chat not found"});
  db.prepare("UPDATE chats SET status='closed' WHERE id=?").run(req.params.id);
  io.to(req.params.id).emit("chat_status", {status:"closed"});
  res.json({ok:true});
});
app.get("/api/customer/:id/messages", (req, res) => {
  if (!validChat(req.params.id)) return res.status(404).json({error:"Chat not found"});
  const chat = db.prepare("SELECT status FROM chats WHERE id=?").get(req.params.id);
  res.json({status:chat.status,messages:db.prepare("SELECT id,sender,body,created_at FROM messages WHERE chat_id=? ORDER BY id").all(req.params.id)});
});

io.on("connection", socket => {
  socket.on("join_chat", ({chatId, role, password}) => {
    if (!validChat(chatId) || !["customer","agent"].includes(role)) return;
    if (role === "agent" && password !== ADMIN_PASSWORD) return;
    socket.join(chatId);
    socket.chatId = chatId;
    socket.role = role;
  });
  socket.on("send_message", ({chatId, body}) => {
    if (!socket.chatId || socket.chatId !== chatId || !["customer","agent"].includes(socket.role)) return;
    const chat = db.prepare("SELECT status FROM chats WHERE id=?").get(chatId);
    const clean = String(body || "").trim().slice(0, 2000);
    if (!clean || !chat || chat.status !== "open") return;
    const result = db.prepare("INSERT INTO messages (chat_id,sender,body) VALUES (?,?,?)").run(chatId, socket.role, clean);
    const msg = db.prepare("SELECT id,chat_id,sender,body,created_at FROM messages WHERE id=?").get(result.lastInsertRowid);
    io.to(chatId).emit("new_message", msg);
  });
});
const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Support chat listening on ${port}`));
