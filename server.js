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
  const users = new Map(), sessions = new Map(), msgs = [], chats = new Map(), images = new Map(), cols = {};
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
    async put(n, id, doc) { (cols[n] = cols[n] || new Map()).set(id, { _id: id, ...doc }); },
    async del(n, id) { if (cols[n]) cols[n].delete(id); },
    async find(n, f) { return [...(n === "users" ? users : (cols[n] || new Map())).values()].filter(d => Object.entries(f).every(([k, v]) => d[k] === v)); },
    async update(id, patch) { Object.assign(users.get(id), patch); },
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
    async put(n, id, doc) { await db.collection(n).replaceOne({ _id: id }, { _id: id, ...doc }, { upsert: true }); },
    async del(n, id) { await db.collection(n).deleteOne({ _id: id }); },
    async find(n, f) { return db.collection(n).find(f).limit(2000).toArray(); },
    async update(id, patch) { await U.updateOne({ _id: id }, { $set: patch }); },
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
  const blockers = new Set((await store.find("blocks", { to: req.user })).map(b => b.from));
  const mine = new Set((await store.find("follows", { from: req.user })).map(f => f.to));
  const shown = list.filter(u => !blockers.has(u));
  const v = await store.photoVers(shown);
  const hid = await hiddenOnline();
  res.json({ users: shown.map(u => ({ username: u, online: isOnline(u) && !hid.has(u), photoVer: v[u], iFollow: mine.has(u) })) });
}));

app.post("/api/chats", auth, h(async (req, res) => {
  const list = (await store.getChats(req.user)).map(c => ({ with: c.users.find(u => u !== req.user) || req.user, last: c.last }));
  const v = await store.photoVers(list.map(c => c.with));
  const hid = await hiddenOnline();
  const read = req.body.read && typeof req.body.read === "object" ? req.body.read : {};
  for (const c of list) {
    c.unread = 0;
    const seen = Number(read[c.with]) || 0;
    if (c.last && c.last.from !== req.user && c.last.id > seen) {
      const ms = await store.getMessages(pairOf(req.user, c.with), seen);
      c.unread = Math.min(99, ms.filter(m => m.from !== req.user).length) || 1;
    }
  }
  res.json({ chats: list.map(c => ({ ...c, online: isOnline(c.with) && !hid.has(c.with), photoVer: v[c.with] })) });
}));

app.post("/api/messages", auth, h(async (req, res) => {
  const other = String(req.body.with || "").toLowerCase();
  if (!USERNAME_RE.test(other)) return res.status(400).json({ error: "Galat username" });
  const after = Number(req.body.after) || 0;
  const messages = await store.getMessages(pairOf(req.user, other), after);
  const v = await store.photoVers([other]);
  res.json({ messages, online: isOnline(other) && !(await hiddenOnline()).has(other), photoVer: v[other] });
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
  if (await isBlocked(req.user, to) || await isBlocked(to, req.user)) return res.status(403).json({ error: "Aap is user ko message nahi bhej sakte" });
  const tdoc = await store.getUser(to);
  if (tdoc && tdoc.dmOnly && !(await store.find("follows", { from: to, to: req.user })).length)
    return res.status(403).json({ error: "Ye user sirf unhi se message leta hai jinhe wo follow karta hai" });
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

// ---------- Follow / Block / Profile ----------
const cleanUser = x => String(x || "").toLowerCase();
const isBlocked = async (a, b) => (await store.find("blocks", { from: a, to: b })).length > 0;
const validTarget = async (me, u) => USERNAME_RE.test(u) && u !== me && !!(await store.getUser(u));

app.post("/api/follow", auth, h(async (req, res) => {
  const u = cleanUser(req.body.user);
  if (!(await validTarget(req.user, u))) return res.status(400).json({ error: "Galat user" });
  const id = req.user + ">" + u;
  if (req.body.on) {
    if (await isBlocked(u, req.user) || await isBlocked(req.user, u)) return res.status(403).json({ error: "Aap is user ko follow nahi kar sakte" });
    await store.put("follows", id, { from: req.user, to: u, t: Date.now() });
    await notify(u, req.user, "follow", {}, "follow:" + id);
  } else { await store.del("follows", id); await store.del("notifs", "follow:" + id); }
  res.json({ ok: true });
}));

app.post("/api/block", auth, h(async (req, res) => {
  const u = cleanUser(req.body.user);
  if (!(await validTarget(req.user, u))) return res.status(400).json({ error: "Galat user" });
  if (req.body.on) {
    await store.put("blocks", req.user + ">" + u, { from: req.user, to: u, t: Date.now() });
    await store.del("follows", req.user + ">" + u);
    await store.del("follows", u + ">" + req.user);
  } else await store.del("blocks", req.user + ">" + u);
  res.json({ ok: true });
}));

app.post("/api/blocks", auth, h(async (req, res) => {
  const list = (await store.find("blocks", { from: req.user })).map(b => b.to);
  const v = await store.photoVers(list);
  res.json({ users: list.map(u => ({ username: u, photoVer: v[u] })) });
}));

app.post("/api/friends", auth, h(async (req, res) => {
  const out = new Set((await store.find("follows", { from: req.user })).map(f => f.to));
  const mutual = (await store.find("follows", { to: req.user })).map(f => f.from).filter(u => out.has(u));
  const v = await store.photoVers(mutual);
  res.json({ users: mutual.map(u => ({ username: u, photoVer: v[u] })) });
}));

async function myTotals(u) {
  const mine = await store.find("reels", { user: u });
  let likes = 0, comments = 0;
  for (const r of mine) {
    likes += (await store.find("reactions", { reel: r._id })).filter(x => x.v === 1).length;
    comments += (await store.find("comments", { reel: r._id })).length;
  }
  return { totalLikes: likes, totalComments: comments };
}

app.post("/api/profile/get", auth, h(async (req, res) => {
  const u = cleanUser(req.body.username);
  const doc = USERNAME_RE.test(u) ? await store.getUser(u) : null;
  if (!doc) return res.status(404).json({ error: "User nahi mila" });
  if (await isBlocked(u, req.user)) return res.json({ username: u, blockedMe: true });
  const followers = await store.find("follows", { to: u });
  const following = await store.find("follows", { from: u });
  res.json({
    username: u, bio: doc.bio || "", photoVer: doc.photoVer || 0,
    name: doc.name || "", pronouns: doc.pronouns || "", links: doc.links || [], banner: doc.banner || "",
    ...(u === req.user ? { gender: doc.gender || "" } : {}),
    followers: followers.length, following: following.length,
    iFollow: followers.some(f => f.from === req.user), followsMe: following.some(f => f.to === req.user),
    iBlocked: await isBlocked(req.user, u), isMe: u === req.user,
    private: !!doc.private,
    locked: !!doc.private && u !== req.user && !followers.some(f => f.from === req.user),
    reels: (doc.private && u !== req.user && !followers.some(f => f.from === req.user)) ? 0 : (await store.find("reels", { user: u })).length,
    ...(u === req.user ? await myTotals(u) : {})
  });
}));

const BANNERS = ["", "ocean", "aurora", "sunset", "night", "royal"];
const GENDERS = ["", "male", "female", "other", "none"];
app.post("/api/profile/save", auth, h(async (req, res) => {
  const b = req.body, patch = {};
  if ("name" in b) patch.name = String(b.name || "").trim().slice(0, 30);
  if ("pronouns" in b) patch.pronouns = String(b.pronouns || "").trim().slice(0, 20);
  if ("bio" in b) patch.bio = String(b.bio || "").trim().slice(0, 150);
  if ("gender" in b) patch.gender = GENDERS.includes(b.gender) ? b.gender : "";
  if ("banner" in b) patch.banner = BANNERS.includes(b.banner) ? b.banner : "";
  if ("links" in b) {
    const out = [];
    for (const l of Array.isArray(b.links) ? b.links.slice(0, 3) : []) {
      let u = String(l || "").trim().slice(0, 200);
      if (!u) continue;
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      if (!/^https?:\/\/[^\s]+\.[^\s]+$/i.test(u)) return res.status(400).json({ error: "Link sahi nahi hai: " + u.slice(0, 40) });
      out.push(u);
    }
    patch.links = out;
  }
  await store.update(req.user, patch);
  res.json({ ok: true });
}));

app.post("/api/profile/bio", auth, h(async (req, res) => {
  await store.update(req.user, { bio: String(req.body.bio || "").trim().slice(0, 150) });
  res.json({ ok: true });
}));

// ---------- Stories & Reels (media lives on Cloudinary) ----------
const CLOUD = "https://res.cloudinary.com/reyyavjw/";
const okUrl = u => typeof u === "string" && u.startsWith(CLOUD) && u.length < 500;
const newId = () => crypto.randomBytes(8).toString("hex");
const mutualOf = async me => {
  const out = new Set((await store.find("follows", { from: me })).map(f => f.to));
  return (await store.find("follows", { to: me })).map(f => f.from).filter(u => out.has(u));
};

app.post("/api/story/create", auth, h(async (req, res) => {
  const b = req.body;
  if (!okUrl(b.url)) return res.status(400).json({ error: "Media link sahi nahi hai" });
  const draw = typeof b.draw === "string" && b.draw.length < 150000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(b.draw) ? b.draw : "";
  await store.put("stories", newId(), {
    user: req.user, type: b.type === "video" ? "video" : "image", url: b.url,
    filter: String(b.filter || "").slice(0, 20), text: String(b.text || "").slice(0, 120),
    sticker: String(b.sticker || "").slice(0, 16),
    mention: cleanUser(b.mention).replace(/[^a-z0-9_]/g, "").slice(0, 20),
    caption: String(b.caption || "").slice(0, 120), adj: cleanAdj(b.adj), music: cleanMusic(b.music), trim: cleanTrim(b.trim), draw, audience: b.audience === "close" ? "close" : "all",
    template: String(b.template || "").slice(0, 30),
    textStyle: String(b.textStyle || "classic").slice(0, 20),
    location: String(b.location || "").slice(0, 80),
    poll: (b.poll && typeof b.poll.q === "string" && b.poll.q.trim() && Array.isArray(b.poll.opts) && b.poll.opts.filter(Boolean).length >= 2)
      ? { q: String(b.poll.q).trim().slice(0, 120), opts: b.poll.opts.map(x => String(x || "").trim().slice(0, 50)).filter(Boolean).slice(0, 4) }
      : null,
    t: Date.now()
  });
  await addToLibrary(cleanMusic(b.music));
  const mn = cleanUser(b.mention).replace(/[^a-z0-9_]/g, "").slice(0, 20);
  if (mn && (await store.getUser(mn))) await notify(mn, req.user, "mention", { where: "story" });
  res.json({ ok: true });
}));

app.post("/api/story/feed", auth, h(async (req, res) => {
  const since = Date.now() - 24 * 3600 * 1000;
  const fl = (await store.find("follows", { from: req.user })).map(f => f.to);
  const fb = (await store.find("follows", { to: req.user })).map(f => f.from);
  const users = [req.user, ...new Set([...fl, ...fb])];
  const groups = [];
  for (const u of users) {
    if (u !== req.user && !(await canSeeStory(req.user, u))) continue;
    const closeOk = u === req.user || (await store.find("close", { from: u, to: req.user })).length > 0;
    const items = (await store.find("stories", { user: u })).filter(x => x.t > since && (x.audience !== "close" || closeOk)).sort((a, b) => a.t - b.t)
      .map(({ _id, user, ...rest }) => ({ id: _id, mine: u === req.user, ...rest }));
    if (items.length) groups.push({ username: u, items });
  }
  const v = await store.photoVers(groups.map(g => g.username));
  res.json({ groups: groups.map(g => ({ ...g, photoVer: v[g.username] })) });
}));


// ---------- Story views / delete, Reel views ----------
app.post("/api/story/view", auth, h(async (req, res) => {
  const id = String(req.body.story || "");
  const st = (await store.find("stories", { _id: id }))[0];
  if (!st || st.user === req.user || !(await canSeeStory(req.user, st.user))) return res.json({ ok: true });
  const vid = id + ":" + req.user;
  if (!(await store.find("storyviews", { _id: vid })).length) await store.put("storyviews", vid, { story: id, owner: st.user, user: req.user, t: Date.now() });
  res.json({ ok: true });
}));

app.post("/api/story/viewers", auth, h(async (req, res) => {
  const id = String(req.body.story || "");
  const st = (await store.find("stories", { _id: id }))[0];
  if (!st || st.user !== req.user) return res.status(403).json({ error: "Ye aapki story nahi hai" });
  const rows = (await store.find("storyviews", { story: id })).sort((a, b) => b.t - a.t);
  const v = await store.photoVers(rows.map(r => r.user));
  res.json({ viewers: rows.map(r => ({ username: r.user, t: r.t, photoVer: v[r.user] })) });
}));

app.post("/api/story/delete", auth, h(async (req, res) => {
  const id = String(req.body.story || "");
  const st = (await store.find("stories", { _id: id }))[0];
  if (!st || st.user !== req.user) return res.status(403).json({ error: "Ye story aap delete nahi kar sakte" });
  await store.del("stories", id);
  for (const r of await store.find("storyviews", { story: id })) await store.del("storyviews", r._id);
  res.json({ ok: true });
}));

app.post("/api/reel/view", auth, h(async (req, res) => {
  const id = String(req.body.reel || "");
  const r = (await store.find("reels", { _id: id }))[0];
  if (!r) return res.status(404).json({ error: "Reel nahi mili" });
  if (r.user !== req.user && await canSeeUser(req.user, r.user)) {
    const vid = id + ":" + req.user;
    if (!(await store.find("reelviews", { _id: vid })).length) await store.put("reelviews", vid, { reel: id, user: req.user, t: Date.now() });
  }
  res.json({ views: (await store.find("reelviews", { reel: id })).length });
}));

async function reelView(r, me) {
  const views = (await store.find("reelviews", { reel: r._id })).length;
  const rx = await store.find("reactions", { reel: r._id });
  const cm = await store.find("comments", { reel: r._id });
  const mine = rx.find(x => x.user === me);
  const ow = (await store.getUser(r.user)) || {};
  return { hideCounts: !!ow.hideCounts && r.user !== me, noShare: !!ow.noShare && r.user !== me, id: r._id, user: r.user, url: r.url, title: r.title, desc: r.desc, filter: r.filter, t: r.t,
    kind: r.kind || "video", adj: r.adj || "", music: r.music || null, trim: r.trim || null, text: r.text || "", sticker: r.sticker || "",
    template: r.template || "", textStyle: r.textStyle || "classic", location: r.location || "", poll: r.poll || null,
    likes: rx.filter(x => x.v === 1).length, dislikes: rx.filter(x => x.v === -1).length,
    comments: cm.length, views, mine: mine ? mine.v : 0 };
}
const blockedWith = async me => new Set([
  ...(await store.find("blocks", { from: me })).map(b => b.to),
  ...(await store.find("blocks", { to: me })).map(b => b.from)
]);

app.post("/api/reel/create", auth, h(async (req, res) => {
  const b = req.body, dur = Number(b.duration) || 0, title = String(b.title || "").trim().slice(0, 80);
  const kind = b.kind === "photo" ? "photo" : "video";
  if (!okUrl(b.url)) return res.status(400).json({ error: "Video link sahi nahi hai" });
  if (kind === "video" && (dur <= 0 || dur > 61)) return res.status(400).json({ error: "Reel 60 second se zyada nahi ho sakti" });
  if (kind === "video" && !title) return res.status(400).json({ error: "Title likho" });
  await store.put("reels", newId(), { user: req.user, url: b.url, title, desc: String(b.desc || "").slice(0, 500),
    filter: String(b.filter || "").slice(0, 20), duration: dur, kind, adj: cleanAdj(b.adj), music: cleanMusic(b.music), trim: cleanTrim(b.trim),
    text: String(b.text || "").slice(0, 120), sticker: String(b.sticker || "").slice(0, 16),
    template: String(b.template || "").slice(0, 30),
    textStyle: String(b.textStyle || "classic").slice(0, 20),
    location: String(b.location || "").slice(0, 80),
    poll: (b.poll && typeof b.poll.q === "string" && b.poll.q.trim() && Array.isArray(b.poll.opts) && b.poll.opts.filter(Boolean).length >= 2)
      ? { q: String(b.poll.q).trim().slice(0, 120), opts: b.poll.opts.map(x => String(x || "").trim().slice(0, 50)).filter(Boolean).slice(0, 4) }
      : null,
    t: Date.now() });
  await addToLibrary(cleanMusic(b.music));
  res.json({ ok: true });
}));

app.post("/api/reel/feed", auth, h(async (req, res) => {
  const bl = await blockedWith(req.user);
  const priv = new Set((await store.find("users", { private: true })).map(z => z._id));
  const fol = new Set((await store.find("follows", { from: req.user })).map(f => f.to));
  const list = (await store.find("reels", {})).filter(r => !bl.has(r.user) && (!priv.has(r.user) || r.user === req.user || fol.has(r.user)))
    .filter(r => (!req.body.before || r.t < Number(req.body.before)) && (!req.body.kind || (r.kind || "video") === req.body.kind)).sort((a, b) => b.t - a.t).slice(0, Math.min(Number(req.body.limit) || 20, 20));
  const reels = [];
  for (const r of list) reels.push(await reelView(r, req.user));
  const v = await store.photoVers([...new Set(list.map(r => r.user))]);
  res.json({ reels: reels.map(r => ({ ...r, photoVer: v[r.user], iFollow: fol.has(r.user) })) });
}));

app.post("/api/reel/get", auth, h(async (req, res) => {
  const r = (await store.find("reels", { _id: String(req.body.id || "") }))[0];
  if (!r || !(await canSeeUser(req.user, r.user))) return res.status(404).json({ error: "Reel nahi mili" });
  const v = await store.photoVers([r.user]);
  res.json({ reel: { ...(await reelView(r, req.user)), photoVer: v[r.user] } });
}));

app.post("/api/reel/user", auth, h(async (req, res) => {
  const u = cleanUser(req.body.username);
  if (!USERNAME_RE.test(u) || !(await canSeeUser(req.user, u))) return res.json({ reels: [] });
  let list = (await store.find("reels", { user: u })).sort((a, b) => b.t - a.t);
  if (req.body.liked) {
    if (u !== req.user) return res.json({ reels: [] });
    const likedIds = new Set((await store.find("reactions", { user: u })).filter(x => x.v === 1).map(x => x.reel));
    const bl = await blockedWith(req.user);
    const all = await store.find("reels", {});
    const out = [];
    for (const r of all.filter(r => likedIds.has(r._id) && !bl.has(r.user)).sort((a, b) => b.t - a.t)) if (await canSeeUser(req.user, r.user)) out.push(r);
    list = out;
  }
  const out = [];
  for (const r of list) out.push({ id: r._id, url: r.url, title: r.title, filter: r.filter, kind: r.kind || "video", adj: r.adj || "", views: (await store.find("reelviews", { reel: r._id })).length });
  res.json({ reels: out });
}));

app.post("/api/reel/react", auth, h(async (req, res) => {
  const id = String(req.body.reel || ""), v = Number(req.body.v);
  const r = (await store.find("reels", { _id: id }))[0];
  if (!r) return res.status(404).json({ error: "Reel nahi mili" });
  const key = id + ">" + req.user;
  if (v === 1 || v === -1) await store.put("reactions", key, { reel: id, user: req.user, v });
  else await store.del("reactions", key);
  if (v === 1) await notify(r.user, req.user, "like", { reel: id }, "like:" + key);
  else await store.del("notifs", "like:" + key);
  res.json({ reel: await reelView(r, req.user) });
}));

app.post("/api/reel/comments", auth, h(async (req, res) => {
  const list = (await store.find("comments", { reel: String(req.body.reel || "") })).sort((a, b) => a.t - b.t).slice(-100);
  res.json({ comments: list.map(c => ({ id: c._id, user: c.user, text: c.text, t: c.t })) });
}));

app.post("/api/reel/comment", auth, h(async (req, res) => {
  const text = String(req.body.text || "").trim().slice(0, 300), id = String(req.body.reel || "");
  if (!text) return res.status(400).json({ error: "Khaali comment nahi ho sakta" });
  if (!(await store.find("reels", { _id: id })).length) return res.status(404).json({ error: "Reel nahi mili" });
  await store.put("comments", newId(), { reel: id, user: req.user, text, t: Date.now() });
  const rr = (await store.find("reels", { _id: id }))[0];
  await notify(rr.user, req.user, "comment", { reel: id, text: text.slice(0, 80) });
  const names = [...new Set((text.match(/@([a-z0-9_]{3,20})/gi) || []).map(m => m.slice(1).toLowerCase()))].slice(0, 5);
  for (const n of names) if (n !== rr.user && (await store.getUser(n))) await notify(n, req.user, "mention", { reel: id, text: text.slice(0, 80), where: "comment" });
  res.json({ ok: true });
}));

app.post("/api/reel/delete", auth, h(async (req, res) => {
  const id = String(req.body.reel || "");
  const r = (await store.find("reels", { _id: id }))[0];
  if (r && r.user === req.user) await store.del("reels", id);
  res.json({ ok: true });
}));

// ---------- Settings, password, profile stories ----------
const hiddenOnline = async () => new Set((await store.find("users", { hideOnline: true })).map(z => z._id));
const canSeeUser = async (me, u) => {
  if (u === me) return true;
  if ((await blockedWith(me)).has(u)) return false;
  const d = await store.getUser(u);
  return !(d && d.private) || (await store.find("follows", { from: me, to: u })).length > 0;
};

app.post("/api/settings/get", auth, h(async (req, res) => {
  const d = (await store.getUser(req.user)) || {};
  res.json({ private: !!d.private, hideOnline: !!d.hideOnline, dmOnly: !!d.dmOnly, storyAud: d.storyAud || "followers", noShare: !!d.noShare, hideCounts: !!d.hideCounts });
}));

app.post("/api/settings/set", auth, h(async (req, res) => {
  const patch = {};
  for (const k of ["private", "hideOnline", "dmOnly", "noShare", "hideCounts"]) if (typeof req.body[k] === "boolean") patch[k] = req.body[k];
  if (["mutual", "followers", "all"].includes(req.body.storyAud)) patch.storyAud = req.body.storyAud;
  if (Object.keys(patch).length) await store.update(req.user, patch);
  res.json({ ok: true });
}));

app.post("/api/password", auth, h(async (req, res) => {
  const d = await store.getUser(req.user), nw = String(req.body.new || "");
  if (!d || !(await bcrypt.compare(String(req.body.old || ""), d.hash))) return res.status(401).json({ error: "Purana password galat hai" });
  if (nw.length < 6 || nw.length > 100) return res.status(400).json({ error: "Naya password kam se kam 6 akshar ka ho" });
  await store.update(req.user, { hash: await bcrypt.hash(nw, 10) });
  res.json({ ok: true });
}));

app.post("/api/story/user", auth, h(async (req, res) => {
  const u = cleanUser(req.body.username);
  if (!USERNAME_RE.test(u) || (u !== req.user && !(await canSeeStory(req.user, u)))) return res.json({ group: null });
  const since = Date.now() - 24 * 3600 * 1000;
  const closeOk = u === req.user || (await store.find("close", { from: u, to: req.user })).length > 0;
  const items = (await store.find("stories", { user: u })).filter(x => x.t > since && (x.audience !== "close" || closeOk)).sort((a, b) => a.t - b.t)
    .map(({ _id, user, ...rest }) => ({ id: _id, mine: u === req.user, ...rest }));
  if (!items.length) return res.json({ group: null });
  const v = await store.photoVers([u]);
  res.json({ group: { username: u, photoVer: v[u], items } });
}));

app.post("/api/close/list", auth, h(async (req, res) => {
  const friends = await mutualOf(req.user);
  const on = new Set((await store.find("close", { from: req.user })).map(c => c.to));
  const v = await store.photoVers(friends);
  res.json({ users: friends.map(u => ({ username: u, photoVer: v[u], close: on.has(u) })) });
}));

app.post("/api/close/set", auth, h(async (req, res) => {
  const u = cleanUser(req.body.user);
  if (!(await validTarget(req.user, u))) return res.status(400).json({ error: "Galat user" });
  if (req.body.on) await store.put("close", req.user + ">" + u, { from: req.user, to: u });
  else await store.del("close", req.user + ">" + u);
  res.json({ ok: true });
}));

// ---------- Notifications (shown inside Messages) ----------
const notify = async (to, from, type, extra = {}, id) => {
  if (!to || to === from) return;
  if ((await isBlocked(to, from)) || (await isBlocked(from, to))) return;
  await store.put("notifs", id || newId(), { to, from, type, t: Date.now(), ...extra });
};

app.post("/api/notifs/list", auth, h(async (req, res) => {
  const d = (await store.getUser(req.user)) || {};
  const list = (await store.find("notifs", { to: req.user })).sort((a, b) => b.t - a.t).slice(0, 50);
  const v = await store.photoVers([...new Set(list.map(n => n.from))]);
  res.json({ seen: d.notifSeen || 0, notifs: list.map(n => ({ id: n._id, type: n.type, from: n.from, photoVer: v[n.from], reel: n.reel || "", text: n.text || "", where: n.where || "", t: n.t })) });
}));

app.post("/api/notifs/read", auth, h(async (req, res) => {
  await store.update(req.user, { notifSeen: Date.now() });
  res.json({ ok: true });
}));

app.post("/api/notifs/count", auth, h(async (req, res) => {
  const d = (await store.getUser(req.user)) || {};
  const n = (await store.find("notifs", { to: req.user })).filter(x => x.t > (d.notifSeen || 0)).length;
  res.json({ count: n });
}));

// ---------- helpers: story audience, edit fields, music ----------
const canSeeStory = async (viewer, author) => {
  if (viewer === author) return true;
  if ((await blockedWith(viewer)).has(author)) return false;
  const d = (await store.getUser(author)) || {};
  const aud = d.storyAud || "followers";
  if (aud === "all") return true;
  const vf = (await store.find("follows", { from: viewer, to: author })).length > 0;
  if (aud === "followers") return vf;
  return vf && (await store.find("follows", { from: author, to: viewer })).length > 0;
};
const cleanAdj = a => /^-?\d{1,3}(\.\d)?(,-?\d{1,3}(\.\d)?){3}$/.test(String(a || "")) ? String(a) : "";
const cleanMusic = m => (m && typeof m.url === "string" && m.url.length < 120000 && (/^https:\/\//i.test(m.url) || /^data:audio\/[a-z0-9.+-]+;base64,/i.test(m.url)))
  ? { url: m.url, name: String(m.name || "").slice(0, 60), artist: String(m.artist || "").slice(0, 40) } : null;
const cleanTrim = t => (Array.isArray(t) && t.length === 2 && t.every(n => typeof n === "number" && n >= 0 && n < 36000) && t[1] > t[0]) ? [t[0], t[1]] : null;

// Community music library: jo gaana koi bhi story/reel me lagaye, wo sabke liye library me aa jata hai.
const libId = url => "lib-" + crypto.createHash("sha1").update(url).digest("hex").slice(0, 12);
async function addToLibrary(m) {
  if (!m || !m.url || m.url.startsWith("builtin://")) return;
  const id = libId(m.url);
  try {
    const ex = (await store.find("musiclib", { _id: id }))[0];
    if (ex) await store.put("musiclib", id, { ...ex, uses: (ex.uses || 1) + 1, last: Date.now() });
    else await store.put("musiclib", id, { url: m.url, name: m.name || "Untitled", artist: m.artist || "", uses: 1, t: Date.now(), last: Date.now() });
  } catch {}
}

// Music library: Jamendo (free, legal music). Set JAMENDO_ID in Render environment.
const BUILTIN_TRACKS = [
  { id: "bp-1", name: "Blue Vibes Beat", artist: "Blue Studio", mood: "chill pop beat", image: "" },
  { id: "bp-2", name: "Midnight Lo-Fi", artist: "Blue Studio", mood: "lofi relax night", image: "" },
  { id: "bp-3", name: "Energetic Reel Drop", artist: "Blue Beats", mood: "dance party hype", image: "" },
  { id: "bp-4", name: "Desi Acoustic Groove", artist: "Blue Acoustic", mood: "hindi acoustic guitar", image: "" },
  { id: "bp-5", name: "Golden Sunset Synth", artist: "Blue Wave", mood: "warm synth sunset", image: "" },
  { id: "bp-6", name: "Motivational Rise", artist: "Blue Anthem", mood: "epic inspire workout", image: "" },
  { id: "bp-7", name: "Rainy Cafe Piano", artist: "Blue Keys", mood: "piano calm sad", image: "" },
  { id: "bp-8", name: "Street Bass Bounce", artist: "Blue Bass", mood: "hiphop bass trap", image: "" }
];
app.post("/api/music/search", auth, h(async (req, res) => {
  const q = String(req.body.q || "").trim().slice(0, 50).toLowerCase();
  const id = (process.env.JAMENDO_ID || process.env.JAMENDO_CLIENT_ID || "").trim();
  let tracks = [];
  if (id) {
    const url = "https://api.jamendo.com/v3.0/tracks/?client_id=" + encodeURIComponent(id) + "&format=json&limit=30&imagesize=100&audioformat=mp32" +
      (q ? "&search=" + encodeURIComponent(q) : "&order=popularity_week");
    try {
      const d = await (await fetch(url)).json();
      tracks = (d.results || []).filter(t => t.audio).map(t => ({ id: "jam-" + t.id, name: t.name, artist: t.artist_name, audio: t.audio, image: t.image || "" }));
    } catch {}
  }
  // community: logon ne jo gaane story/reel me lagaye
  let comm = (await store.find("musiclib", {})).filter(t => !q || (t.name || "").toLowerCase().includes(q) || (t.artist || "").toLowerCase().includes(q))
    .sort((a, b) => (b.uses || 0) - (a.uses || 0) || (b.last || 0) - (a.last || 0)).slice(0, 40)
    .map(t => ({ id: t._id, name: t.name, artist: t.artist, audio: t.url, image: "", community: true, uses: t.uses || 1 }));
  const seen = new Set(tracks.map(t => t.audio));
  comm = comm.filter(t => !seen.has(t.audio));
  const built = BUILTIN_TRACKS.filter(t => !q || t.name.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.mood.includes(q))
    .map(t => ({ id: t.id, name: t.name, artist: t.artist, audio: "builtin://" + t.id, image: t.image }));
  res.json({ tracks: [...comm, ...tracks, ...built] });
}));


// ---------- Ads: apne sponsored ads + kisi bhi network ka code ----------
// Admin: ADMIN_USERS (comma separated) set karo Render me; default "bluepremium".
const ADMINS = (process.env.ADMIN_USERS || "bluepremium").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
const isAdmin = u => ADMINS.includes(String(u || "").toLowerCase());
const needAdmin = (req, res) => { if (!isAdmin(req.user)) { res.status(403).json({ error: "Sirf admin ke liye" }); return false; } return true; };
const cleanAd = b => {
  const http = u => typeof u === "string" && /^https?:\/\/[^\s]{3,490}$/i.test(u.trim()) ? u.trim() : "";
  return {
    title: String(b.title || "").trim().slice(0, 80),
    text: String(b.text || "").trim().slice(0, 160),
    media: http(b.media), kind: b.kind === "video" ? "video" : "image",
    link: http(b.link), cta: String(b.cta || "Dekho").trim().slice(0, 20),
    html: String(b.html || "").slice(0, 8000),
    h: Math.max(50, Math.min(700, Number(b.h) || 280)),
    placement: ["reels", "home", "both"].includes(b.placement) ? b.placement : "both",
    active: b.active !== false
  };
};

// Network ad code ko apne hi domain ke ek chhote page me chalate hain (iframe src), taaki ad scripts ko asli site ka link dikhe.
app.get("/adframe/:id", h(async (req, res) => {
  const a = (await store.find("ads", { _id: String(req.params.id || "") }))[0];
  if (!a || !a.active || !a.html) return res.status(404).send("");
  res.set("Content-Type", "text/html; charset=utf-8");
  res.set("Cache-Control", "no-store");
  res.send('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="origin"><style>html,body{margin:0;padding:0;background:#fff;overflow-x:hidden}body{display:flex;justify-content:center}</style></head><body>' + a.html + '</body></html>');
}));

app.post("/api/ads/list", auth, h(async (req, res) => {
  const where = req.body.where === "home" ? "home" : "reels";
  const list = (await store.find("ads", {})).filter(a => a.active && (a.placement === "both" || a.placement === where));
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  res.json({ ads: list.slice(0, 12).map(a => ({ id: a._id, title: a.title, text: a.text, media: a.media, kind: a.kind, link: a.link, cta: a.cta, html: a.html, h: a.h || 280 })) });
}));
app.post("/api/ads/event", auth, h(async (req, res) => {
  const a = (await store.find("ads", { _id: String(req.body.ad || "") }))[0];
  if (!a) return res.json({ ok: true });
  const key = req.body.type === "click" ? "clicks" : "views";
  await store.put("ads", a._id, { ...a, [key]: (a[key] || 0) + 1 });
  res.json({ ok: true });
}));
app.post("/api/ads/admin/list", auth, h(async (req, res) => {
  if (!needAdmin(req, res)) return;
  res.json({ ads: (await store.find("ads", {})).sort((a, b) => (b.t || 0) - (a.t || 0)).map(({ _id, ...r }) => ({ id: _id, views: 0, clicks: 0, ...r })) });
}));
app.post("/api/ads/admin/save", auth, h(async (req, res) => {
  if (!needAdmin(req, res)) return;
  const d = cleanAd(req.body);
  if (!d.html && !d.media) return res.status(400).json({ error: "Ya to photo/video do, ya network ka ad code daalo" });
  if (!d.html && !d.title) return res.status(400).json({ error: "Title likho" });
  const id = String(req.body.id || "");
  const ex = id ? (await store.find("ads", { _id: id }))[0] : null;
  const nid = ex ? id : newId();
  await store.put("ads", nid, { views: 0, clicks: 0, ...(ex || {}), ...d, t: ex ? ex.t : Date.now() });
  res.json({ ok: true, id: nid });
}));
app.post("/api/ads/admin/delete", auth, h(async (req, res) => {
  if (!needAdmin(req, res)) return;
  await store.del("ads", String(req.body.id || ""));
  res.json({ ok: true });
}));

// ---------- Followers / Following lists ----------
app.post("/api/follow/list", auth, h(async (req, res) => {
  const u = cleanUser(req.body.username), type = req.body.type === "following" ? "following" : "followers";
  if (!USERNAME_RE.test(u) || !(await canSeeUser(req.user, u))) return res.status(403).json({ error: "Ye list dekh nahi sakte (account private ya block hai)" });
  const rows = (type === "followers" ? await store.find("follows", { to: u }) : await store.find("follows", { from: u })).sort((a, b) => (b.t || 0) - (a.t || 0));
  const names = rows.map(f => type === "followers" ? f.from : f.to);
  const blockers = new Set((await store.find("blocks", { to: req.user })).map(b => b.from));
  const mine = new Set((await store.find("follows", { from: req.user })).map(f => f.to));
  const shown = names.filter(n => !blockers.has(n)).slice(0, 300);
  const v = await store.photoVers(shown);
  res.json({ users: shown.map(n => ({ username: n, photoVer: v[n], iFollow: mine.has(n), isMe: n === req.user })) });
}));

// ---------- AI assistant ----------
// ANTHROPIC_API_KEY set karo (Render > Environment). Model badalna ho to AI_MODEL set karo.
const AI_SYSTEM = `Tum "Blue AI" ho, Blue Premium social/chat app ke andar ka AI assistant.
Kaam: user ke sawalon ka seedha, sahi aur chhota jawab dena. App ke baare mein aur general sawal dono.
Bhasha: user jis bhasha mein likhe (Hindi, Hinglish, English, Gujarati) usi mein jawab do.
Blue Premium app ki jaankari: + dabakar Story / Reel / Post banate hain. Story 24 ghante baad hat jaati hai. Reel max 60 second ki. Editor mein text, stickers, effects, music, trim, mention (story), draw (story) hain. Close friends story sirf chune hue logon ko dikhti hai. Profile se Edit profile, Share profile. Settings mein Account, Account privacy (private account, story audience), Close friends, Blocked, Messages (sirf follow kiye logon se), Activity status, Sharing, Like and view counts, Language (English/Hindi/Gujarati), Download your information, Accessibility, Help, Privacy Center hain. Kisi ko block karne ke liye uski profile kholo. Chat mein photo, stickers, voice call aur video call bhej/kar sakte hain.
Agar kuch pata na ho ya app mein wo feature na ho to saaf bolo, andaaza mat lagao. Medical, legal ya paise ke sawal mein sirf general jaankari do aur expert se milne ko kaho. Gair-kanooni ya nuksaandeh cheezon mein madad mat karo.`;
const aiHits = new Map();
app.post("/api/ai", auth, h(async (req, res) => {
  const qKey = (process.env.GROQ_API_KEY || "").trim(), gKey = process.env.GEMINI_API_KEY, key = process.env.ANTHROPIC_API_KEY;
  if (!qKey && !gKey && !key) return res.status(503).json({ error: "AI abhi setup nahi hua hai (server par GROQ_API_KEY ya GEMINI_API_KEY chahiye)" });
  const now = Date.now(), hits = (aiHits.get(req.user) || []).filter(t => now - t < 60000);
  if (hits.length >= 15) return res.status(429).json({ error: "Thoda ruko, ek minute mein bahut sawal ho gaye" });
  hits.push(now); aiHits.set(req.user, hits);
  const raw = Array.isArray(req.body.messages) ? req.body.messages.slice(-20) : [];
  let msgs = raw.map(m => ({ role: m && m.role === "assistant" ? "assistant" : "user", content: String((m && m.content) || "").slice(0, 2000) })).filter(m => m.content.trim());
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  const merged = [];
  for (const m of msgs) { const l = merged[merged.length - 1]; if (l && l.role === m.role) l.content += "\n" + m.content; else merged.push({ ...m }); }
  if (!merged.length || merged[merged.length - 1].role !== "user") return res.status(400).json({ error: "Sawal likho" });
  let r;
  try {
    if (qKey) {
      const model = (process.env.GROQ_MODEL || "openai/gpt-oss-20b").trim();
      const payload = { model, messages: [{ role: "system", content: AI_SYSTEM }, ...merged], temperature: 0.7, max_tokens: 2000 };
      // gpt-oss reasoning model hai: kam soch = kam tokens kharch, jawab khaali nahi aata
      if (model.includes("gpt-oss")) payload.reasoning_effort = "low";
      r = await fetch(process.env.GROQ_API_URL || "https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + qKey },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(40000)
      });
    } else if (gKey) {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      r = await fetch((process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com") + "/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": gKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: AI_SYSTEM }] },
          contents: merged.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: 800 }
        }),
        signal: AbortSignal.timeout(40000)
      });
    } else {
      r = await fetch((process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com") + "/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: process.env.AI_MODEL || "claude-haiku-5-5", max_tokens: 800, system: AI_SYSTEM, messages: merged }),
        signal: AbortSignal.timeout(40000)
      });
    }
  } catch { return res.status(504).json({ error: "AI se jawab nahi mila, dobara try karo" }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error("AI error", r.status, JSON.stringify(d && (d.error || d)));
    return res.status(r.status === 429 ? 429 : 502).json({ error: r.status === 429 ? "AI ki free limit poori ho gayi, thodi der baad try karo" : "AI abhi jawab nahi de paaya, thodi der baad try karo" });
  }
  const text = qKey
    ? String((d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || "")
    : gKey
    ? ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || []).map(x => x.text || "").join("\n")
    : (d.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
  res.json({ reply: text.trim() || "Maaf kijiye, jawab nahi bana. Dobara poochho." });
}));

// ---------- AI image edit (photo + prompt -> nayi photo) ----------
// Render > Environment (jo bhi mile): AGNES_API_KEY, HF_TOKEN (Hugging Face), GEMINI_API_KEY.
// Order: Agnes -> Hugging Face -> Gemini (jo key set ho). Pehla fail ho to agla chalta hai. IMAGE_PROVIDER=hf|gemini|agnes se kisi ko pehle kar sakte ho.
// Optional: AGNES_MODEL (default agnes-image-2.1-flash), AGNES_BASE_URL
// Optional: HF_IMAGE_MODEL (default Qwen/Qwen-Image-Edit, phir FLUX.1-Kontext-dev), HF_PROVIDER (default fal-ai), IMAGE_MODEL (Gemini).
const imgHits = new Map();
const imgErr = (status, error) => Object.assign(new Error(error), { status, error });

function jpegSize(buf) {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xFF) { i++; continue; }
    const m = buf[i + 1];
    if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    if (m === 0xFF || m === 0x01 || (m >= 0xD0 && m <= 0xD8)) { i += 1 + (m === 0xFF ? 0 : 1); continue; }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

async function editWithAgnes(mime, b64, prompt) {
  const key = (process.env.AGNES_API_KEY || "").trim();
  const url = (process.env.AGNES_BASE_URL || "https://apihub.agnes-ai.com").replace(/\/$/, "") + "/v1/images/generations";
  const model = (process.env.AGNES_MODEL || "agnes-image-2.1-flash").trim();
  const dataUri = "data:" + mime + ";base64," + b64;
  let dims = null;
  try { if (mime === "image/jpeg") dims = jpegSize(Buffer.from(b64, "base64")); } catch {}
  const exact = dims && dims.w > 0 && dims.h > 0 ? dims.w + "x" + dims.h : "1K";
  // Documented format: image + response_format "extra_body" ke andar. Agar 400/422 aaye to alag tareeke se dobara try.
  const attempts = [
    { model, prompt, size: exact, extra_body: { image: [dataUri], response_format: "b64_json" } },
    { model, prompt, size: "1K", extra_body: { image: [dataUri], response_format: "b64_json" } },
    { model, prompt, size: "1K", image: [dataUri], response_format: "b64_json" }
  ];
  let r, d;
  for (const body of attempts) {
    try {
      r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
    } catch { throw imgErr(504, "Agnes se jawab nahi mila, dobara try karo"); }
    d = await r.json().catch(() => ({}));
    if (r.ok) break;
    console.error("Agnes image error", r.status, JSON.stringify(d).slice(0, 300));
    if (r.status !== 400 && r.status !== 422) break;
  }
  if (!r.ok) {
    if (r.status === 401 || r.status === 403) throw imgErr(502, "Agnes API key galat hai (AGNES_API_KEY check karo)");
    if (r.status === 402 || r.status === 429) throw imgErr(429, "Agnes (" + r.status + "): free limit/credits poore hain, thodi der baad try karo");
    throw imgErr(502, "Agnes abhi edit nahi kar paaya (" + r.status + ")");
  }
  const it = d && d.data && d.data[0];
  if (it && it.b64_json) return { mime: "image/png", data: String(it.b64_json).replace(/^data:[^,]+,/, "") };
  if (it && it.url) {
    try {
      const ir = await fetch(it.url, { signal: AbortSignal.timeout(60000) });
      if (ir.ok) return { mime: ir.headers.get("content-type") || "image/png", data: Buffer.from(await ir.arrayBuffer()).toString("base64") };
    } catch {}
  }
  console.error("Agnes: photo nahi mili", JSON.stringify(d).slice(0, 300));
  throw imgErr(422, "Agnes is prompt se photo nahi bana paaya. Prompt badal kar try karo");
}

async function editWithHF(mime, b64, prompt) {
  const { InferenceClient } = await import("@huggingface/inference");
  const client = new InferenceClient((process.env.HF_TOKEN || "").trim());
  const models = [...new Set([(process.env.HF_IMAGE_MODEL || "").trim(), "Qwen/Qwen-Image-Edit", "black-forest-labs/FLUX.1-Kontext-dev"].filter(Boolean))];
  let last;
  for (const model of models) {
    try {
      const out = await client.imageToImage({
        provider: (process.env.HF_PROVIDER || "fal-ai").trim(), model,
        inputs: new Blob([Buffer.from(b64, "base64")], { type: mime }),
        parameters: { prompt }
      }, { signal: AbortSignal.timeout(100000) });
      return { mime: out.type || "image/png", data: Buffer.from(await out.arrayBuffer()).toString("base64") };
    } catch (e) {
      last = e;
      const st = e && e.httpResponse && e.httpResponse.status;
      console.error("HF image error", model, st || "", String(e && e.message).slice(0, 300));
      if ([401, 402, 403, 429].includes(st)) break;   // token ya credits ki dikkat: dusra model try karna bekaar
    }
  }
  const st = last && last.httpResponse && last.httpResponse.status;
  if (st === 401 || st === 403) throw imgErr(502, "Hugging Face token galat hai ya uski permission kam hai (Inference Providers ki permission chahiye)");
  if (st === 402) throw imgErr(402, "Hugging Face (402): is account me image edit ke liye credits nahi hain. huggingface.co/settings/billing par credits dekho ya add karo");
  if (st === 429) throw imgErr(429, "Hugging Face (429): abhi limit poori hai, thodi der baad try karo");
  throw imgErr(502, "AI abhi edit nahi kar paaya, thodi der baad try karo");
}

async function editWithGemini(mime, b64, prompt) {
  const model = (process.env.IMAGE_MODEL || "gemini-2.5-flash-image").trim();
  let r;
  try {
    r = await fetch((process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com") + "/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY.trim() },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [
          { text: "Edit this photo as follows: " + prompt + ". Keep everything else (people, faces, composition) the same unless the instruction says to change it. Return the edited image." },
          { inlineData: { mimeType: mime, data: b64 } }
        ] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
      }),
      signal: AbortSignal.timeout(90000)
    });
  } catch { throw imgErr(504, "AI se jawab nahi mila, dobara try karo"); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error("Gemini image error", r.status, JSON.stringify(d && (d.error || d)).slice(0, 400));
    throw imgErr(r.status === 429 ? 429 : 502, r.status === 429 ? "Gemini (429): image ki free limit nahi hai (Google image models par free quota nahi deta)"
      : r.status === 404 ? "Image model nahi mila. Render me IMAGE_MODEL me sahi model ka naam daalo"
      : "AI abhi edit nahi kar paaya, thodi der baad try karo");
  }
  const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
  const img = parts.map(x => x.inlineData || x.inline_data).find(x => x && x.data);
  if (!img) {
    console.error("Gemini image: photo nahi mili.", parts.map(x => x.text || "").join(" ").slice(0, 200) || JSON.stringify(d.promptFeedback || ""));
    throw imgErr(422, "AI is prompt se photo nahi bana paaya. Prompt badal kar try karo");
  }
  return { mime: img.mimeType || img.mime_type || "image/png", data: img.data };
}

app.post("/api/ai/image", auth, h(async (req, res) => {
  const have = { agnes: !!(process.env.AGNES_API_KEY || "").trim(), hf: !!(process.env.HF_TOKEN || "").trim(), gemini: !!(process.env.GEMINI_API_KEY || "").trim() };
  if (!have.agnes && !have.hf && !have.gemini) return res.status(503).json({ error: "Image AI abhi setup nahi hua hai (server par AGNES_API_KEY, HF_TOKEN ya GEMINI_API_KEY chahiye)", code: "no_key" });
  const now = Date.now(), hits = (imgHits.get(req.user) || []).filter(t => now - t < 60000);
  if (hits.length >= 6) return res.status(429).json({ error: "Thoda ruko, ek minute mein bahut edit ho gaye" });
  hits.push(now); imgHits.set(req.user, hits);
  const prompt = String(req.body.prompt || "").replace(/\s+/g, " ").trim().slice(0, 400);
  if (!prompt) return res.status(400).json({ error: "Pehle likho ki photo me kya badalna hai" });
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.image || ""));
  if (!m || m[2].length > 650000) return res.status(400).json({ error: "Photo sahi nahi hai ya bahut badi hai" });

  const first = String(process.env.IMAGE_PROVIDER || "").toLowerCase().replace("huggingface", "hf");
  const order = [first, "agnes", "hf", "gemini"].filter((p, i, a) => have[p] && a.indexOf(p) === i);
  let out, firstErr;
  const errs = [];
  for (const p of order) {
    try { out = await ({ agnes: editWithAgnes, hf: editWithHF, gemini: editWithGemini })[p](m[1], m[2], prompt); break; }
    catch (e) { firstErr = firstErr || e; errs.push(e); }
  }
  if (!out) return res.status(firstErr.status || 502).json({ error: errs.map(e => e.error).filter(Boolean).join(" | ") || "AI abhi edit nahi kar paaya" });
  res.json({ image: "data:" + out.mime + ";base64," + out.data });
}));

// ---------- Voice / video calls (WebRTC signaling, memory mein) ----------
const calls = new Map();
const RING_MS = 45000;
function callOf(user) { for (const c of calls.values()) if (c.state !== "ended" && (c.from === user || c.to === user)) return c; return null; }
function tickCall(c) { if (c.state === "ringing" && Date.now() - c.t > RING_MS) { c.state = "ended"; c.why = "noanswer"; c.endT = Date.now(); } return c; }
setInterval(() => { const n = Date.now(); for (const [id, c] of calls) if ((c.state === "ended" && n - (c.endT || c.t) > 60000) || n - c.t > 6 * 3600 * 1000) calls.delete(id); }, 30000).unref();

app.post("/api/call/config", auth, h(async (req, res) => {
  const iceServers = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  if (process.env.TURN_URL) iceServers.push({ urls: process.env.TURN_URL.split(","), username: process.env.TURN_USER || "", credential: process.env.TURN_PASS || "" });
  res.json({ iceServers });
}));

app.post("/api/call/start", auth, h(async (req, res) => {
  const to = String(req.body.to || "").toLowerCase();
  if (to === req.user || !USERNAME_RE.test(to) || !(await store.getUser(to))) return res.status(404).json({ error: "Ye user nahi mila" });
  if (await isBlocked(req.user, to) || await isBlocked(to, req.user)) return res.status(403).json({ error: "Aap is user ko call nahi kar sakte" });
  const tdoc = await store.getUser(to);
  if (tdoc && tdoc.dmOnly && !(await store.find("follows", { from: to, to: req.user })).length)
    return res.status(403).json({ error: "Ye user sirf unhi se baat karta hai jinhe wo follow karta hai" });
  const o = req.body.offer;
  if (!o || o.type !== "offer" || typeof o.sdp !== "string" || o.sdp.length > 20000) return res.status(400).json({ error: "Call shuru nahi ho paayi" });
  for (const u of [req.user, to]) { const c = callOf(u); if (c && tickCall(c).state !== "ended") return res.status(409).json({ error: u === req.user ? "Aap pehle se call par ho" : "Wo abhi doosri call par hai" }); }
  const id = crypto.randomBytes(8).toString("hex");
  calls.set(id, { id, from: req.user, to, video: !!req.body.video, offer: { type: "offer", sdp: o.sdp }, answer: null, state: "ringing", t: Date.now(), cf: [], ct: [] });
  res.json({ id });
}));

app.post("/api/call/poll", auth, h(async (req, res) => {
  const id = String(req.body.id || "");
  if (id) {
    const c = calls.get(id);
    if (!c || (c.from !== req.user && c.to !== req.user)) return res.json({ call: { state: "ended" }, cands: [] });
    tickCall(c);
    const theirs = c.from === req.user ? c.ct : c.cf, since = Math.max(0, Number(req.body.since) || 0);
    return res.json({ call: { state: c.state, answer: c.from === req.user ? c.answer : null, why: c.why || "" }, cands: theirs.slice(since) });
  }
  for (const c of calls.values()) {
    if (c.to === req.user && tickCall(c).state === "ringing") {
      const v = await store.photoVers([c.from]);
      return res.json({ incoming: { id: c.id, from: c.from, video: c.video, offer: c.offer, cands: c.cf, photoVer: v[c.from] } });
    }
  }
  res.json({ incoming: null });
}));

app.post("/api/call/answer", auth, h(async (req, res) => {
  const c = calls.get(String(req.body.id || ""));
  const a = req.body.answer;
  if (!c || c.to !== req.user || tickCall(c).state !== "ringing") return res.status(404).json({ error: "Call khatam ho chuki hai" });
  if (!a || a.type !== "answer" || typeof a.sdp !== "string" || a.sdp.length > 20000) return res.status(400).json({ error: "Call jud nahi paayi" });
  c.answer = { type: "answer", sdp: a.sdp }; c.state = "active";
  res.json({ ok: true });
}));

app.post("/api/call/ice", auth, h(async (req, res) => {
  const c = calls.get(String(req.body.id || ""));
  if (!c || c.state === "ended" || (c.from !== req.user && c.to !== req.user)) return res.json({ ok: false });
  const cand = req.body.c;
  if (cand && typeof cand === "object" && JSON.stringify(cand).length < 2000) (c.from === req.user ? c.cf : c.ct).push(cand);
  res.json({ ok: true });
}));

app.post("/api/call/end", auth, h(async (req, res) => {
  const c = calls.get(String(req.body.id || ""));
  if (c && (c.from === req.user || c.to === req.user) && c.state !== "ended") {
    c.why = c.state === "ringing" ? (c.to === req.user ? "declined" : "cancelled") : "hangup";
    c.state = "ended"; c.endT = Date.now();
  }
  res.json({ ok: true });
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
