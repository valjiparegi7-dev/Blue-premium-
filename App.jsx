import { useEffect, useRef, useState } from "react";

// App builder /api ko aapke server par bhejta hai.
// Browser mein alag server ho to .env mein VITE_API_URL set karo.
const API = (import.meta.env.VITE_API_URL || "") + "/api";

const saved = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) ?? d : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

async function call(path, body, token) {
  let res;
  try {
    res = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(body || {})
    });
  } catch {
    throw new Error("Internet ya server se connect nahi ho paaya");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || "Server se connect nahi ho paaya");
    e.status = res.status;
    throw e;
  }
  return data;
}

function fmt(t) {
  const d = new Date(t), now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
}

const photos = {};
function loadPhoto(name, ver, token) {
  const k = name + ":" + ver;
  if (!photos[k]) photos[k] = call("/photo", { username: name }, token).then(d => d.photo).catch(() => { delete photos[k]; return null; });
  return photos[k];
}

function Avatar({ name, ver, token, big }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    if (!ver) { setSrc(null); return; }
    let live = true;
    loadPhoto(name, ver, token).then(p => { if (live) setSrc(p); });
    return () => { live = false; };
  }, [name, ver]);
  const cls = "av" + (big ? " big" : "");
  return src ? <img className={cls} src={src} alt="" /> : <div className={cls}>{name[0].toUpperCase()}</div>;
}

const STICKERS = ["😂","😍","🥰","😎","😭","😡","🤣","😘","🙏","👍","👏","🔥","❤️","💙","💯","🎉","😴","🤔","😇","🥳","🤗","😜","💪","🌹"];
const images = {};
function loadImage(id, token) {
  if (!images[id]) images[id] = call("/image", { id }, token).then(d => d.data).catch(() => { delete images[id]; return null; });
  return images[id];
}
function ChatImage({ id, token, onOpen }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let live = true; loadImage(id, token).then(d => { if (live) setSrc(d); }); return () => { live = false; }; }, [id]);
  return src ? <img className="pic" src={src} alt="Photo" onClick={() => onOpen(src)} /> : <div className="pic loading">Photo load ho rahi hai…</div>;
}
const preview = l => l.type === "image" ? "📷 Photo" : l.type === "sticker" ? l.text + " Sticker" : l.text;

function resizeImage(file, max) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => reject(new Error("Ye photo khul nahi paayi"));
    img.src = url;
  });
}

function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const size = 256, c = document.createElement("canvas"), m = Math.min(img.width, img.height);
      c.width = c.height = size;
      c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => reject(new Error("Ye photo khul nahi paayi"));
    img.src = url;
  });
}

export default function App() {
  const [session, setSession] = useState(() => saved.get("gs_session", null));
  const [chatWith, setChatWith] = useState(null);
  const [profile, setProfile] = useState(false);

  function login(s) { saved.set("gs_session", s); setSession(s); }
  function logout() {
    if (session) call("/logout", {}, session.token).catch(() => {});
    saved.set("gs_session", null);
    setSession(null);
    setChatWith(null);
  }

  if (!session) return <Auth onLogin={login} />;
  if (profile) return <Profile session={session} onBack={() => setProfile(false)} onLogout={logout} />;
  if (chatWith) return <Conversation session={session} other={chatWith} onBack={() => setChatWith(null)} onAuthFail={logout} />;
  return <ChatList session={session} onOpen={setChatWith} onProfile={() => setProfile(true)} onLogout={logout} />;
}

function Profile({ session, onBack, onLogout }) {
  const [me, setMe] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { call("/me", {}, session.token).then(setMe).catch(e => setErr(e.message)); }, []);

  async function pick(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setErr("");
    try {
      const photo = await resizePhoto(file);
      const d = await call("/profile/photo", { photo }, session.token);
      photos[session.username + ":" + d.photoVer] = Promise.resolve(photo);
      setMe(m => ({ ...m, photoVer: d.photoVer }));
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  return (
    <div className="app">
      <header>
        <button className="ghost back" onClick={onBack} aria-label="Wapas">←</button>
        <b className="grow">Profile</b>
      </header>
      <div className="profile">
        <Avatar name={session.username} ver={me ? me.photoVer : 0} token={session.token} big />
        <label className={"btn" + (busy ? " off" : "")}>
          {busy ? "Upload ho rahi hai…" : "Profile photo badlo"}
          <input type="file" accept="image/*" hidden disabled={busy} onChange={pick} />
        </label>
        <div className="field"><span className="muted small">Username</span><b>@{session.username}</b></div>
        <div className="field"><span className="muted small">Mobile number</span><b>{me ? me.mobile : "…"}</b></div>
        <div className="err">{err}</div>
        <button className="ghost" onClick={onLogout}>Logout</button>
      </div>
    </div>
  );
}

function Auth({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";

  async function submit(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const d = await call(signup ? "/signup" : "/login", signup ? { username, mobile, password } : { id: username, password });
      onLogin({ token: d.token, username: d.username });
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="center">
      <form className="card" onSubmit={submit}>
        <div className="logo">B</div>
        <h1>Blue Premium</h1>
        <p className="muted">{signup ? "Naya account banao" : "Apne account mein login karo"}</p>
        <input value={username} maxLength={signup ? 20 : 16} placeholder={signup ? "Username" : "Username ya mobile number"}
          autoCapitalize="none" autoComplete="username"
          onChange={e => setUsername(signup ? e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") : e.target.value.trim())} />
        {signup && <input type="tel" value={mobile} maxLength={16} placeholder="Mobile number" autoComplete="tel"
          onChange={e => setMobile(e.target.value.replace(/[^\d+]/g, ""))} />}
        <input type="password" value={password} maxLength={100} placeholder="Password"
          autoComplete={signup ? "new-password" : "current-password"}
          onChange={e => setPassword(e.target.value)} />
        {signup && <p className="hint">Username 3–20 akshar ka (a-z, 0-9, _). Password kam se kam 6 akshar ka.</p>}
        <button disabled={busy}>{busy ? "Ruko…" : signup ? "Account banao" : "Login karo"}</button>
        <div className="err">{err}</div>
        <button type="button" className="link" onClick={() => { setMode(signup ? "login" : "signup"); setErr(""); }}>
          {signup ? "Pehle se account hai? Login karo" : "Account nahi hai? Naya banao"}
        </button>
      </form>
    </div>
  );
}

function ChatList({ session, onOpen, onProfile, onLogout }) {
  const [myVer, setMyVer] = useState(0);
  useEffect(() => { call("/me", {}, session.token).then(d => setMyVer(d.photoVer)).catch(() => {}); }, []);
  const [chats, setChats] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const read = saved.get("gs_read_" + session.username, {});

  useEffect(() => {
    let stop = false, timer;
    async function load() {
      try {
        const d = await call("/chats", {}, session.token);
        if (stop) return;
        setChats(d.chats);
        setLoaded(true);
      } catch (e) {
        if (e.status === 401) return onLogout();
      }
      if (!stop) timer = setTimeout(load, 3000);
    }
    load();
    return () => { stop = true; clearTimeout(timer); };
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (!term) { setResults(null); return; }
    const id = setTimeout(async () => {
      try { setResults((await call("/search", { q: term }, session.token)).users); } catch {}
    }, 300);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <div className="app">
      <header>
        <div className="grow brand"><b>Blue Premium</b><div className="small">@{session.username}</div></div>
        <button className="me-btn" onClick={onProfile} aria-label="Profile">
          <Avatar name={session.username} ver={myVer} token={session.token} />
        </button>
      </header>
      <div className="search">
        <input value={q} placeholder="Username search karo…" autoCapitalize="none"
          onChange={e => setQ(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} />
      </div>
      <div className="list">
        {results ? (
          results.length ? results.map(r => (
            <button key={r.username} className="row" onClick={() => onOpen(r.username)}>
              <Avatar name={r.username} ver={r.photoVer} token={session.token} />
              <div className="grow">
                <b>{r.username}</b>
                <div className="muted small">{r.online ? "Online" : "Chat karne ke liye tap karo"}</div>
              </div>
            </button>
          )) : <p className="empty">“{q}” naam ka koi user nahi mila.</p>
        ) : chats.length ? chats.map(c => {
          const unread = c.last.from !== session.username && c.last.id > (read[c.with] || 0);
          return (
            <button key={c.with} className={"row" + (unread ? " unread" : "")} onClick={() => onOpen(c.with)}>
              <Avatar name={c.with} ver={c.photoVer} token={session.token} />
              <div className="grow">
                <div className="top"><b>{c.with}</b><span className="muted small">{fmt(c.last.time)}</span></div>
                <div className="preview">{c.last.from === session.username ? "Aap: " : ""}{preview(c.last)}</div>
              </div>
              {unread && <span className="dot" />}
            </button>
          );
        }) : loaded && <p className="empty">Abhi koi chat nahi. Upar kisi ka username search karke baat shuru karo.</p>}
      </div>
    </div>
  );
}

function Conversation({ session, other, onBack, onAuthFail }) {
  const [msgs, setMsgs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [online, setOnline] = useState(false);
  const [ver, setVer] = useState(0);
  const [panel, setPanel] = useState(false);
  const [sending, setSending] = useState(false);
  const [view, setView] = useState(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const lastId = useRef(0);
  const box = useRef(null);
  const readKey = "gs_read_" + session.username;

  function merge(list) {
    if (!list.length) return;
    setMsgs(m => {
      const have = new Set(m.map(x => x.id));
      const add = list.filter(x => !have.has(x.id));
      return add.length ? [...m, ...add].sort((a, b) => a.id - b.id) : m;
    });
    const max = Math.max(...list.map(x => x.id));
    const r = saved.get(readKey, {});
    if (max > (r[other] || 0)) { r[other] = max; saved.set(readKey, r); }
  }

  useEffect(() => {
    let stop = false, timer;
    async function poll() {
      try {
        const d = await call("/messages", { with: other, after: lastId.current }, session.token);
        if (stop) return;
        if (d.messages.length) lastId.current = d.messages[d.messages.length - 1].id;
        merge(d.messages);
        setOnline(d.online);
        setVer(d.photoVer || 0);
        setLoaded(true);
        setErr("");
      } catch (e) {
        if (e.status === 401) return onAuthFail();
        if (!stop) setErr(e.message);
      }
      if (!stop) timer = setTimeout(poll, 1500);
    }
    poll();
    return () => { stop = true; clearTimeout(timer); };
  }, [other]);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [msgs]);

  async function post(body) {
    const d = await call("/send", { to: other, ...body }, session.token);
    merge([d.message]);
  }
  async function send(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    try { await post({ text: t }); } catch (e) { setErr(e.message); setText(t); }
  }
  async function sendSticker(s) {
    setPanel(false);
    try { await post({ type: "sticker", text: s }); } catch (e) { setErr(e.message); }
  }
  async function sendImage(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setSending(true); setErr("");
    try {
      const image = await resizeImage(file, 1280);
      await post({ type: "image", image });
    } catch (e) { setErr(e.message); }
    setSending(false);
  }

  return (
    <div className="app">
      <header>
        <button className="ghost back" onClick={onBack} aria-label="Wapas">←</button>
        <Avatar name={other} ver={ver} token={session.token} />
        <div className="grow"><b>{other}</b><div className="muted small">{online ? "Online" : "Offline"}</div></div>
      </header>
      <div className="msgs" ref={box}>
        {loaded && !msgs.length && <p className="empty">{other} ko pehla message bhejo.</p>}
        {msgs.map(m => (
          <div key={m.id} className={"m" + (m.from === session.username ? " me" : "") + (m.type === "sticker" ? " stk" : m.type === "image" ? " img" : "")}>
            {m.type === "image" ? <ChatImage id={m.img} token={session.token} onOpen={setView} />
              : m.type === "sticker" ? <div className="sticker">{m.text}</div> : <div>{m.text}</div>}
            <div className="t">{fmt(m.time)}</div>
          </div>
        ))}
      </div>
      {err && <div className="err pad">{err}</div>}
      {sending && <div className="muted small pad">Photo bheji ja rahi hai…</div>}
      {panel && <div className="stickers">{STICKERS.map(s => <button key={s} type="button" onClick={() => sendSticker(s)}>{s}</button>)}</div>}
      {view && <div className="viewer" onClick={() => setView(null)}><img src={view} alt="Photo" /></div>}
      <form className="send" onSubmit={send}>
        <button type="button" className="icon" onClick={() => setPanel(p => !p)} aria-label="Sticker">😊</button>
        <label className={"icon" + (sending ? " off" : "")} aria-label="Photo bhejo">📷
          <input type="file" accept="image/*" hidden disabled={sending} onChange={sendImage} />
        </label>
        <input value={text} maxLength={1000} placeholder="Message likho…" onChange={e => setText(e.target.value)} />
        <button>Bhejo</button>
      </form>
    </div>
  );
}
