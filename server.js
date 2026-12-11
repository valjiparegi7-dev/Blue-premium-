// Blue Premium chat server: username + password login, user search, private chat.
// MONGODB_URI set ho to data MongoDB mein save hota hai, warna sirf memory mein.
import express from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { MongoClient } from "mongodb";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";

const PORT = process.env.PORT || 3000;
const dir = path.dirname(fileURLToPath(import.meta.url));
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const pairOf = (a, b) => [a, b].sort().join(":");
const strip = ({ _id, ...rest }) => rest;

// ---------- Storage: memory (fallback) ----------
function memoryStore() {
  const users = new Map(), sessions = new Map(), msgs = [], chats = new Map(), images = new Map();
  let seq = 0;
  return {
    kind: "memory",
    async createUser(u) {
      if (users.has(u._id)) return "username";
      if ([...users.values()].some(x => x.mobile === u.mobile)) return "mobile";
      users.set(u._id, u); return true;
    },
    async getUser(id) { return users.get(id) || null; },
    async getUserByMobile(m) { return [...users.values()].find(x => x.mobile === m) || null; },
    async setPhoto(id, photo) { const u = users.get(id); u.photo = photo; u.photoVer = (u.photoVer || 0) + 1; return u.photoVer; },
    async photoVers(ids) { const r = {}; ids.forEach(id => { r[id] = users.get(id)?.photoVer || 0; }); return r; },
    async searchUsers(q, me) {
      return [...users.keys()].filter(id => id.startsWith(q) && id !== me).sort().slice(0, 20);
    },
    async createSession(token, user) { sessions.set(token, user); },
    async getSession(token) { return sessions.get(token) || null; },
    async deleteSession(token) { sessions.delete(token); },
    async addMessage(m) {
      const msg = { ...m, id: ++seq, time: Date.now() };
      msgs.push(msg);
      chats.set(m.pair, { users: [m.from, m.to], last: { id: msg.id, from: msg.from, text: msg.text, type: msg.type, time: msg.time } });
      return msg;
    },
    async addImage(id, pair, data) { images.set(id, { pair, data }); },
    async getImage(id) { return images.get(id) || null; },
    async getMessages(pair, after) {
      const list = msgs.filter(m => m.pair === pair && m.id > after);
      return after ? list : list.slice(-100);
    },
    async getChats(me) {
      return [...chats.values()].filter(c => c.users.includes(me)).sort((a, b) => b.last.id - a.last.id).slice(0, 50);
    }
  };
}

// ---------- Storage: MongoDB ----------
async function mongoStore(uri) {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db("gupshup");
  const U = db.collection("users"), S = db.collection("sessions"),
        M = db.collection("messages"), C = db.collection("chats"), K = db.collection("counters"), I = db.collection("images");
  await M.createIndex({ pair: 1, id: 1 });
  await C.createIndex({ users: 1 });
  await U.createIndex({ mobile: 1 }, { unique: true, sparse: true });
  await S.createIndex({ created: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

  async function nextId() {
    const r = await K.findOneAndUpdate({ _id: "msg" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
    return (r && "seq" in r ? r : r.value).seq;
  }
  return {
    kind: "mongodb",
    async createUser(u) {
      try { await U.insertOne(u); return true; }
      catch (e) { if (e.code === 11000) return e.keyPattern && e.keyPattern.mobile ? "mobile" : "username"; throw e; }
    },
    async getUser(id) { return U.findOne({ _id: id }); },
    async getUserByMobile(m) { return U.findOne({ mobile: m }); },
    async setPhoto(id, photo) {
      const r = await U.findOneAndUpdate({ _id: id }, { $set: { photo }, $inc: { photoVer: 1 } }, { returnDocument: "after" });
      return (r && "photoVer" in r ? r : r.value).photoVer;
    },
    async photoVers(ids) {
      const r = {}; ids.forEach(id => { r[id] = 0; });
      (await U.find({ _id: { $in: ids } }).project({ photoVer: 1 }).toArray()).forEach(u => { r[u._id] = u.photoVer || 0; });
      return r;
    },
    async searchUsers(q, me) {
      const list = await U.find({ _id: { $regex: "^" + q, $ne: me } }).sort({ _id: 1 }).limit(20).project({ _id: 1 }).toArray();
      return list.map(u => u._id);
    },
    async createSession(token, user) { await S.insertOne({ _id: token, user, created: new Date() }); },
    async getSession(token) { const s = await S.findOne({ _id: token }); return s ? s.user : null; },
    async deleteSession(token) { await S.deleteOne({ _id: token }); },
    async addMessage(m) {
      const msg = { ...m, id: await nextId(), time: Date.now() };
      await M.insertOne({ ...msg });
      await C.updateOne({ _id: m.pair },
        { $set: { users: [m.from, m.to], last: { id: msg.id, from: msg.from, text: msg.text, type: msg.type, time: msg.time } } },
        { upsert: true });
      return msg;
    },
    async addImage(id, pair, data) { await I.insertOne({ _id: id, pair, data }); },
    async getImage(id) { return I.findOne({ _id: id }); },
    async getMessages(pair, after) {
      if (after) return M.find({ pair, id: { $gt: after } }).sort({ id: 1 }).project({ _id: 0 }).toArray();
      const list = await M.find({ pair }).sort({ id: -1 }).limit(100).project({ _id: 0 }).toArray();
      return list.reverse();
    },
    async getChats(me) { return (await C.find({ users: me }).sort({ "last.id": -1 }).limit(50).toArray()).map(strip); }
  };
}

const store = process.env.MONGODB_URI ? await mongoStore(process.env.MONGODB_URI) : memoryStore();
console.log("Storage:", store.kind);

// ---------- App ----------
const app = express();
app.use(express.json({ limit: "700kb" }));
app.use((req, res, next) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const seen = new Map(); // username -> last request time
const isOnline = u => Date.now() - (seen.get(u) || 0) < 15000;
const newToken = () => crypto.randomBytes(24).toString("hex");

const auth = h(async (req, res, next) => {
  const token = (req.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const user = token ? await store.getSession(token) : null;
  if (!user) return res.status(401).json({ error: "Dobara login karo" });
  req.user = user; req.token = token;
  seen.set(user, Date.now());
  next();
});

const cleanMobile = m => String(m || "").replace(/[\s-]/g, "");
const MOBILE_RE = /^\+?\d{10,15}$/;
function readCreds(body) {
  const username = String(body.username || "").trim().toLowerCase();
  const password = String(body.password || "");
  return { username, password };
}

app.post("/api/signup", h(async (req, res) => {
  const { username, password } = readCreds(req.body);
  if (!USERNAME_RE.test(username)) return res.status(400).json({ error: "Username 3–20 akshar ka ho: a-z, 0-9 ya _" });
  if (password.length < 6 || password.length > 100) return res.status(400).json({ error: "Password kam se kam 6 akshar ka ho" });
  const mobile = cleanMobile(req.body.mobile);
  if (!MOBILE_RE.test(mobile)) return res.status(400).json({ error: "Sahi mobile number daalo (10–15 ank)" });
  const hash = await bcrypt.hash(password, 10);
  const ok = await store.createUser({ _id: username, mobile, hash, photoVer: 0, created: Date.now() });
  if (ok === "username") return res.status(409).json({ error: "Ye username pehle se liya hua hai, doosra chuno" });
  if (ok === "mobile") return res.status(409).json({ error: "Is mobile number se pehle hi account bana hai" });
  const token = newToken();
  await store.createSession(token, username);
  res.json({ token, username });
}));

app.post("/api/login", h(async (req, res) => {
  const id = String(req.body.id || req.body.username || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const m = cleanMobile(id);
  const user = !id ? null : MOBILE_RE.test(m) ? await store.getUserByMobile(m) : await store.getUser(id);
  if (!user || !(await bcrypt.compare(password, user.hash))) return res.status(401).json({ error: "Username/mobile ya password galat hai" });
  const token = newToken();
  await store.createSession(token, user._id);
  res.json({ token, username: user._id });
}));

app.post("/api/logout", auth, h(async (req, res) => {
  await store.deleteSession(req.token);
  res.json({ ok: true });
}));

app.post("/api/me", auth, h(async (req, res) => {
  const u = await store.getUser(req.user);
  res.json({ username: req.user, mobile: u ? u.mobile : "", photoVer: u ? u.photoVer || 0 : 0 });
}));

app.post("/api/profile/photo", auth, h(async (req, res) => {
  const photo = String(req.body.photo || "");
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) || photo.length > 250000)
    return res.status(400).json({ error: "Photo sahi nahi hai, doosri try karo" });
  res.json({ photoVer: await store.setPhoto(req.user, photo) });
}));

app.post("/api/photo", auth, h(async (req, res) => {
  const u = await store.getUser(String(req.body.username || "").toLowerCase());
  res.json({ photo: u && u.photo ? u.photo : null });
}));

app.post("/api/search", auth, h(async (req, res) => {
  const q = String(req.body.q || "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);
  if (!q) return res.json({ users: [] });
  const list = await store.searchUsers(q, req.user);
  const v = await store.photoVers(list);
  res.json({ users: list.map(u => ({ username: u, online: isOnline(u), photoVer: v[u] })) });
}));

app.post("/api/chats", auth, h(async (req, res) => {
  const list = (await store.getChats(req.user)).map(c => ({ with: c.users.find(u => u !== req.user) || req.user, last: c.last }));
  const v = await store.photoVers(list.map(c => c.with));
  res.json({ chats: list.map(c => ({ ...c, online: isOnline(c.with), photoVer: v[c.with] })) });
}));

app.post("/api/messages", auth, h(async (req, res) => {
  const other = String(req.body.with || "").toLowerCase();
  if (!USERNAME_RE.test(other)) return res.status(400).json({ error: "Galat username" });
  const after = Number(req.body.after) || 0;
  const messages = await store.getMessages(pairOf(req.user, other), after);
  const v = await store.photoVers([other]);
  res.json({ messages, online: isOnline(other), photoVer: v[other] });
}));

app.post("/api/send", auth, h(async (req, res) => {
  const to = String(req.body.to || "").toLowerCase();
  const type = ["sticker", "image"].includes(req.body.type) ? req.body.type : "text";
  let text = String(req.body.text || "").trim().slice(0, type === "sticker" ? 16 : 1000), img;
  if (type === "image") {
    const data = String(req.body.image || "");
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 600000)
      return res.status(400).json({ error: "Photo bahut badi hai ya sahi nahi hai" });
    img = crypto.randomBytes(12).toString("hex");
    text = "";
  } else if (!text) return res.status(400).json({ error: "Khaali message nahi bhej sakte" });
  if (to === req.user) return res.status(400).json({ error: "Khud ko message nahi bhej sakte" });
  if (!USERNAME_RE.test(to) || !(await store.getUser(to))) return res.status(404).json({ error: "Ye user nahi mila" });
  const pair = pairOf(req.user, to);
  if (img) await store.addImage(img, pair, req.body.image);
  const message = await store.addMessage({ pair, from: req.user, to, type, text, ...(img ? { img } : {}) });
  res.json({ message });
}));

app.post("/api/image", auth, h(async (req, res) => {
  const im = await store.getImage(String(req.body.id || ""));
  if (!im || !im.pair.split(":").includes(req.user)) return res.status(404).json({ error: "Photo nahi mili" });
  res.json({ data: im.data });
}));

app.get("/api/health", (req, res) => res.json({ ok: true, db: store.kind }));

app.use("/api", (err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Server mein gadbad hui, thodi der baad try karo" });
});

// Build hone ke baad website bhi yahi server dikhata hai
const dist = path.join(dir, "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(PORT, () => console.log(`Blue Premium server: http://localhost:${PORT}`));
