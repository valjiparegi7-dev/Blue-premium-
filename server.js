// Gupshup chat server — sirf /api endpoints. Koi login nahi, koi database nahi.
import express from "express";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";

const app = express();
const PORT = process.env.PORT || 3000;
const ONLINE_MS = 10000;          // 10 sec tak poll na kare to offline
const dir = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json());
app.use((req, res, next) => {     // Phone app alag origin se aati hai
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "Content-Type");
  res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const users = new Map();          // lowercase name -> { name, seen, typingUntil }
const messages = [];              // pichle 100 messages
let nextId = 1;
const clean = (s, max) => String(s || "").trim().slice(0, max);

function add(msg) {
  messages.push({ id: nextId++, time: Date.now(), ...msg });
  if (messages.length > 100) messages.shift();
}
function sweep() {
  const now = Date.now();
  for (const [k, u] of users) {
    if (now - u.seen > ONLINE_MS) { users.delete(k); add({ system: true, text: `${u.name} chale gaye` }); }
  }
}
setInterval(sweep, 3000);

app.post("/api/join", (req, res) => {
  sweep();
  const name = clean(req.body.name, 20);
  if (!name) return res.status(400).json({ error: "Username likho" });
  if (users.has(name.toLowerCase())) return res.status(409).json({ error: "Ye username abhi online hai, doosra try karo" });
  users.set(name.toLowerCase(), { name, seen: Date.now(), typingUntil: 0 });
  add({ system: true, text: `${name} chat mein aaye` });
  res.json({ ok: true });
});

app.post("/api/poll", (req, res) => {
  const name = clean(req.body.name, 20);
  const key = name.toLowerCase();
  if (name) {
    if (!users.has(key)) { users.set(key, { name, seen: 0, typingUntil: 0 }); add({ system: true, text: `${name} wapas aaye` }); }
    const u = users.get(key);
    u.seen = Date.now();
    u.typingUntil = req.body.typing ? Date.now() + 2500 : 0;
  }
  const after = Number(req.body.after) || 0;
  const now = Date.now();
  res.json({
    messages: after ? messages.filter(m => m.id > after) : messages.slice(-50),
    online: [...users.values()].map(u => u.name),
    typing: [...users.values()].filter(u => u.typingUntil > now).map(u => u.name)
  });
});

app.post("/api/send", (req, res) => {
  const name = clean(req.body.name, 20);
  const text = clean(req.body.text, 1000);
  if (!name || !text) return res.status(400).json({ error: "Khaali message nahi bhej sakte" });
  const u = users.get(name.toLowerCase());
  if (u) { u.seen = Date.now(); u.typingUntil = 0; }
  add({ name, text });
  res.json({ ok: true });
});

app.get("/api/health", (req, res) => res.json({ ok: true }));

// Build hone ke baad website bhi yahi server dikhata hai
const dist = path.join(dir, "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(PORT, () => console.log(`Gupshup server: http://localhost:${PORT}`));
