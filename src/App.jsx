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

const L = {
  en: { home: "Home", create: "Create", messages: "Messages", search: "Search", profile: "Profile", settings: "Settings", language: "Language", blocked: "Blocked accounts", logout: "Logout", follow: "Follow", following: "Following", message: "Message", block: "Block", unblock: "Unblock", share: "Share profile", followers: "Followers", reels: "Reels", editbio: "Edit bio", changephoto: "Change photo", save: "Save", friends: "Friends" },
  hi: { home: "होम", create: "बनाएँ", messages: "संदेश", search: "खोज", profile: "प्रोफ़ाइल", settings: "सेटिंग्स", language: "भाषा", blocked: "ब्लॉक किए गए", logout: "लॉगआउट", follow: "फ़ॉलो करें", following: "फ़ॉलोइंग", message: "संदेश भेजें", block: "ब्लॉक करें", unblock: "अनब्लॉक करें", share: "प्रोफ़ाइल शेयर करें", followers: "फ़ॉलोअर्स", reels: "रील्स", editbio: "बायो बदलें", changephoto: "फ़ोटो बदलें", save: "सेव", friends: "दोस्त" },
  gu: { home: "ઘર", create: "બનાવો", messages: "સંદેશા", search: "શોધ", profile: "પ્રોફાઇલ", settings: "સેટિંગ્સ", language: "ભાષા", blocked: "બ્લોક કરેલા", logout: "લૉગઆઉટ", follow: "ફોલો કરો", following: "ફોલોઇંગ", message: "સંદેશ", block: "બ્લોક કરો", unblock: "અનબ્લોક કરો", share: "પ્રોફાઇલ શેર કરો", followers: "ફોલોઅર્સ", reels: "રીલ્સ", editbio: "બાયો બદલો", changephoto: "ફોટો બદલો", save: "સેવ", friends: "મિત્રો" }
};
let lang = saved.get("gs_lang", "en");
const x = k => (L[lang] && L[lang][k]) || L.en[k] || k;

const svg = kids => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{kids}</svg>;
const ICONS = {
  home: svg(<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />),
  create: svg(<path d="M12 5v14M5 12h14" />),
  messages: svg(<path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12z" />),
  search: svg(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>),
  profile: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>),
  gear: svg(<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>)
};
const isVerified = u => u === "bluepremium";
const Tick = () => (
  <svg className="vt" viewBox="0 0 24 24" aria-label="Verified">
    <circle cx="12" cy="12" r="11" fill="#1d9bf0" />
    <path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Name = ({ u }) => <span className="nm"><b>{u}</b>{isVerified(u) && <Tick />}</span>;
const TopBar = ({ title, onBack, right }) => (
  <header className="top">
    {onBack && <button className="ghost back" onClick={onBack} aria-label="Wapas">←</button>}
    <b className="grow">{title}</b>{right}
  </header>
);

export default function App() {
  const [session, setSession] = useState(() => saved.get("gs_session", null));
  const [tab, setTab] = useState("home");
  const [view, setView] = useState(null);
  const [, setL] = useState(lang);

  function login(s) { saved.set("gs_session", s); setSession(s); }
  function logout() {
    if (session) call("/logout", {}, session.token).catch(() => {});
    saved.set("gs_session", null);
    setSession(null); setView(null); setTab("home");
  }
  function changeLang(l) { lang = l; saved.set("gs_lang", l); setL(l); }

  if (!session) return <Auth onLogin={login} />;
  const back = () => setView(null);
  if (view && view.type === "chat")
    return <Conversation session={session} other={view.user} onBack={back} onAuthFail={logout} />;

  let page;
  if (view && view.type === "profile") page = <ProfileView key={view.user} session={session} user={view.user} onBack={back} go={setView} onAuthFail={logout} />;
  else if (view && view.type === "settings") page = <Settings session={session} onBack={back} onLogout={logout} onLang={changeLang} />;
  else if (tab === "home") page = <Home session={session} go={setView} />;
  else if (tab === "create") page = <Create />;
  else if (tab === "messages") page = <MessagesTab session={session} go={setView} onAuthFail={logout} />;
  else if (tab === "search") page = <SearchTab session={session} go={setView} />;
  else page = <ProfileView key="me" session={session} user={session.username} go={setView} onAuthFail={logout} />;

  return (
    <div className="app">
      <div className="page">{page}</div>
      <nav className="nav">
        {["home", "create", "messages", "search", "profile"].map(k => (
          <button key={k} className={(tab === k && !view ? "on " : "") + (k === "create" ? "plus" : "")}
            aria-label={x(k)} onClick={() => { setView(null); setTab(k); }}>{ICONS[k]}</button>
        ))}
      </nav>
    </div>
  );
}

function Home({ session, go }) {
  const [friends, setFriends] = useState(null);
  useEffect(() => { call("/friends", {}, session.token).then(d => setFriends(d.users)).catch(() => setFriends([])); }, []);
  return (
    <>
      <TopBar title="Blue Premium" />
      <div className="stories">
        {(friends || []).map(f => (
          <button key={f.username} className="story" onClick={() => go({ type: "profile", user: f.username })}>
            <span className="ring"><Avatar name={f.username} ver={f.photoVer} token={session.token} /></span>
            <small>{f.username}</small>
          </button>
        ))}
        {friends && !friends.length && <p className="muted small pad">Jab aap aur koi ek-doosre ko follow karoge, wo yahan dikhega.</p>}
      </div>
      <div className="note"><b>Stories aur Reels</b><span>Agle update mein aa rahe hain.</span></div>
    </>
  );
}

function Create() {
  return (
    <>
      <TopBar title={x("create")} />
      <div className="opts">
        <div className="opt"><b>Story</b><span>Photo ya video, filter, text, music, sticker, @mention</span><em>Jald aa raha hai</em></div>
        <div className="opt"><b>Reel</b><span>60 second tak, title, description, music</span><em>Jald aa raha hai</em></div>
      </div>
    </>
  );
}

function MessagesTab({ session, go, onAuthFail }) {
  const [chats, setChats] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const read = saved.get("gs_read_" + session.username, {});
  useEffect(() => {
    let stop = false, timer;
    async function load() {
      try { const d = await call("/chats", {}, session.token); if (stop) return; setChats(d.chats); setLoaded(true); }
      catch (e) { if (e.status === 401) return onAuthFail(); }
      if (!stop) timer = setTimeout(load, 3000);
    }
    load();
    return () => { stop = true; clearTimeout(timer); };
  }, []);
  return (
    <>
      <TopBar title={x("messages")} />
      <div className="list">
        {chats.map(c => {
          const unread = c.last.from !== session.username && c.last.id > (read[c.with] || 0);
          return (
            <button key={c.with} className={"row" + (unread ? " unread" : "")} onClick={() => go({ type: "chat", user: c.with })}>
              <Avatar name={c.with} ver={c.photoVer} token={session.token} />
              <div className="grow">
                <div className="top2"><Name u={c.with} /><span className="muted small">{fmt(c.last.time)}</span></div>
                <div className="preview">{c.last.from === session.username ? "Aap: " : ""}{preview(c.last)}</div>
              </div>
              {unread && <span className="dot" />}
            </button>
          );
        })}
        {loaded && !chats.length && <p className="empty">Abhi koi chat nahi. Search tab se kisi ko dhundo, profile kholo aur Message dabao.</p>}
      </div>
    </>
  );
}

function SearchTab({ session, go }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  useEffect(() => {
    const term = q.trim();
    if (!term) { setRes(null); return; }
    const id = setTimeout(async () => {
      try { setRes((await call("/search", { q: term }, session.token)).users); } catch {}
    }, 300);
    return () => clearTimeout(id);
  }, [q]);
  async function toggle(u) {
    const on = !u.iFollow;
    try {
      await call("/follow", { user: u.username, on }, session.token);
      setRes(r => r.map(z => z.username === u.username ? { ...z, iFollow: on } : z));
    } catch {}
  }
  return (
    <>
      <TopBar title={x("search")} />
      <div className="searchbox">
        <input value={q} placeholder="Username search karo…" autoCapitalize="none"
          onChange={e => setQ(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} />
      </div>
      <div className="list">
        {res && res.map(u => (
          <div key={u.username} className="row">
            <button className="rowmain" onClick={() => go({ type: "profile", user: u.username })}>
              <Avatar name={u.username} ver={u.photoVer} token={session.token} />
              <div className="grow"><Name u={u.username} /></div>
            </button>
            <button className={"mini" + (u.iFollow ? " alt" : "")} onClick={() => toggle(u)}>{u.iFollow ? x("following") : x("follow")}</button>
          </div>
        ))}
        {res && !res.length && <p className="empty">“{q}” naam ka koi user nahi mila.</p>}
        {!res && <p className="empty">Kisi ka username likhkar search karo.</p>}
      </div>
    </>
  );
}

function ProfileView({ session, user, onBack, go, onAuthFail }) {
  const [p, setP] = useState(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState(false);
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try { const d = await call("/profile/get", { username: user }, session.token); setP(d); setBio(d.bio || ""); }
    catch (e) { if (e.status === 401) return onAuthFail(); setErr(e.message); }
  }
  useEffect(() => { load(); }, [user]);
  async function act(path, body) {
    setErr("");
    try { await call(path, body, session.token); await load(); } catch (e) { setErr(e.message); }
  }
  async function pick(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setErr("");
    try {
      const photo = await resizePhoto(file);
      const d = await call("/profile/photo", { photo }, session.token);
      photos[user + ":" + d.photoVer] = Promise.resolve(photo);
      await load();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  function share() {
    const text = "@" + user + " ko Blue Premium par dekho";
    if (navigator.share) navigator.share({ title: "Blue Premium", text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => setErr("Copy ho gaya")).catch(() => {});
  }

  if (!p) return <><TopBar title={"@" + user} onBack={onBack} /><p className="empty">{err || "…"}</p></>;
  if (p.blockedMe) return <><TopBar title={"@" + user} onBack={onBack} /><p className="empty">Ye profile available nahi hai.</p></>;

  return (
    <>
      <TopBar title={"@" + user} onBack={onBack}
        right={p.isMe && <button className="ghost gear" onClick={() => go({ type: "settings" })} aria-label={x("settings")}>{ICONS.gear}</button>} />
      <div className="prof">
        <Avatar name={user} ver={p.photoVer} token={session.token} big />
        <h2><Name u={user} /></h2>
        <div className="stats">
          <div><b>{p.followers}</b><span>{x("followers")}</span></div>
          <div><b>{p.following}</b><span>{x("following")}</span></div>
          <div><b>0</b><span>{x("reels")}</span></div>
        </div>
        {edit ? (
          <>
            <textarea value={bio} maxLength={150} rows={3} placeholder="Apne baare mein likho…" onChange={e => setBio(e.target.value)} />
            <button className="mini" onClick={async () => { await act("/profile/bio", { bio }); setEdit(false); }}>{x("save")}</button>
          </>
        ) : <p className="bio">{p.bio || (p.isMe ? "Abhi koi bio nahi hai." : "")}</p>}
        <div className="acts">
          {p.isMe ? (
            <>
              <button className="mini alt" onClick={() => setEdit(e => !e)}>{x("editbio")}</button>
              <label className={"mini alt" + (busy ? " off" : "")}>{x("changephoto")}
                <input type="file" accept="image/*" hidden disabled={busy} onChange={pick} />
              </label>
            </>
          ) : p.iBlocked ? (
            <button className="mini alt" onClick={() => act("/block", { user, on: false })}>{x("unblock")}</button>
          ) : (
            <>
              <button className={"mini" + (p.iFollow ? " alt" : "")} onClick={() => act("/follow", { user, on: !p.iFollow })}>{p.iFollow ? x("following") : x("follow")}</button>
              <button className="mini alt" onClick={() => go({ type: "chat", user })}>{x("message")}</button>
            </>
          )}
          <button className="mini alt" onClick={share}>{x("share")}</button>
        </div>
        {!p.isMe && !p.iBlocked && <button className="link danger" onClick={() => act("/block", { user, on: true })}>{x("block")}</button>}
        <div className="err">{err}</div>
      </div>
    </>
  );
}

function Settings({ session, onBack, onLogout, onLang }) {
  const [blocked, setBlocked] = useState([]);
  const load = () => call("/blocks", {}, session.token).then(d => setBlocked(d.users)).catch(() => {});
  useEffect(() => { load(); }, []);
  return (
    <>
      <TopBar title={x("settings")} onBack={onBack} />
      <div className="sets">
        <h3>{x("language")}</h3>
        <div className="acts">
          {[["en", "English"], ["hi", "हिन्दी"], ["gu", "ગુજરાતી"]].map(([k, n]) => (
            <button key={k} className={"mini" + (lang === k ? "" : " alt")} onClick={() => onLang(k)}>{n}</button>
          ))}
        </div>
        <h3>{x("blocked")}</h3>
        {!blocked.length && <p className="muted small">Koi blocked account nahi hai.</p>}
        {blocked.map(b => (
          <div key={b.username} className="row">
            <Avatar name={b.username} ver={b.photoVer} token={session.token} />
            <div className="grow"><Name u={b.username} /></div>
            <button className="mini alt" onClick={async () => { await call("/block", { user: b.username, on: false }, session.token).catch(() => {}); load(); }}>{x("unblock")}</button>
          </div>
        ))}
        <h3>Account</h3>
        <button className="mini alt wide" onClick={onLogout}>{x("logout")}</button>
        <p className="muted small">Blue Premium v6</p>
      </div>
    </>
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
        <div className="grow"><Name u={other} /><div className="muted small">{online ? "Online" : "Offline"}</div></div>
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
