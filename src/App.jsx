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

function Avatar({ name, ver, token, big, mid }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    if (!ver) { setSrc(null); return; }
    let live = true;
    loadPhoto(name, ver, token).then(p => { if (live) setSrc(p); });
    return () => { live = false; };
  }, [name, ver]);
  const cls = "av" + (big ? " big" : mid ? " mid" : "");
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
  const [nc, setNc] = useState(0);
  useEffect(() => {
    if (!session) return;
    let stop = false, t;
    const tick = async () => {
      try { const d = await call("/notifs/count", {}, session.token); if (!stop) setNc(d.count); } catch {}
      if (!stop) t = setTimeout(tick, 20000);
    };
    tick();
    return () => { stop = true; clearTimeout(t); };
  }, [session]);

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
  else if (view && view.type === "reel") page = <ReelPage session={session} id={view.id} onBack={back} go={setView} />;
  else if (view && view.type === "settings") page = <Settings session={session} onBack={back} onLogout={logout} onLang={changeLang} />;
  else if (tab === "home") page = <Home session={session} go={setView} toCreate={() => { setView(null); setTab("create"); }} />;
  else if (tab === "create") page = <Create session={session} done={() => setTab("home")} />;
  else if (tab === "messages") page = <MessagesTab session={session} go={setView} onAuthFail={logout} nc={nc} onRead={() => setNc(0)} />;
  else if (tab === "search") page = <SearchTab session={session} go={setView} />;
  else page = <ProfileView key="me" session={session} user={session.username} go={setView} onAuthFail={logout} toCreate={() => { setView(null); setTab("create"); }} />;

  return (
    <div className="app">
      <div className="page">{page}</div>
      <nav className="nav">
        {["home", "create", "messages", "search", "profile"].map(k => (
          <button key={k} className={(tab === k && !view ? "on " : "") + (k === "create" ? "plus" : "")}
            aria-label={x(k)} onClick={() => { setView(null); setTab(k); }}>{ICONS[k]}{k === "messages" && nc > 0 && <u className="badge">{nc > 9 ? "9+" : nc}</u>}</button>
        ))}
      </nav>
    </div>
  );
}

const CLOUD = "reyyavjw", PRESET = "bluepremium";
const FILTERS = [["Normal", ""], ["Vivid", "saturate(1.6) contrast(1.1)"], ["Warm", "sepia(.35) saturate(1.4) hue-rotate(-10deg)"], ["Cool", "saturate(1.2) hue-rotate(15deg) brightness(1.05)"], ["B&W", "grayscale(1)"], ["Vintage", "sepia(.7) contrast(.9) brightness(1.1)"], ["Dream", "brightness(1.15) contrast(.9) saturate(1.3)"], ["Neon", "saturate(2.2) contrast(1.25) hue-rotate(-20deg)"], ["Noir", "grayscale(1) contrast(1.5) brightness(.9)"], ["Sunset", "sepia(.5) saturate(1.8) hue-rotate(-25deg)"]];
const fcss = n => (FILTERS.find(f => f[0] === n) || [])[1] || "";
const thumbOf = url => url.replace("/video/upload/", "/video/upload/so_0,w_300,h_400,c_fill/").replace(/\.\w+$/, ".jpg");
const linkify = text => String(text || "").split(/(https?:\/\/[^\s]+)/g).map((p, i) =>
  /^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noopener noreferrer">{p}</a> : p);

async function cloudUpload(file, kind) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", PRESET);
  let res;
  try { res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/${kind}/upload`, { method: "POST", body: fd }); }
  catch { throw new Error("Upload nahi ho paaya, internet check karo"); }
  const d = await res.json().catch(() => ({}));
  if (!res.ok || !d.secure_url) throw new Error((d.error && d.error.message) || "Upload nahi hua");
  return d.secure_url;
}

function Home({ session, go, toCreate }) {
  const [groups, setGroups] = useState([]);
  const [reels, setReels] = useState(null);
  const [open, setOpen] = useState(null);
  const [seenTick, setSeenTick] = useState(0);
  const seen = saved.get("gs_seen", []);
  useEffect(() => {
    call("/story/feed", {}, session.token).then(d => setGroups(d.groups)).catch(() => {});
    call("/reel/feed", {}, session.token).then(d => setReels(d.reels)).catch(() => setReels([]));
  }, []);
  const upd = r => setReels(l => l.map(z => z.id === r.id ? { ...z, ...r } : z));
  return (
    <>
      <TopBar title="Blue Premium" />
      <div className="stories">
        <button className="story" onClick={toCreate}>
          <span className="ring add"><Avatar name={session.username} ver={0} token={session.token} /></span><small>+ Story</small>
        </button>
        {groups.map((g, k) => (
          <button key={g.username} className="story" onClick={() => setOpen(k)}>
            <span className={"ring" + (g.items.every(i => seen.includes(i.id)) ? " seen" : "")}>
              <Avatar name={g.username} ver={g.photoVer} token={session.token} />
            </span>
            <small>{g.username === session.username ? "Aapki story" : g.username}</small>
          </button>
        ))}
      </div>
      {open !== null && <StoryViewer groups={groups} start={open} token={session.token} onClose={() => { setOpen(null); setSeenTick(seenTick + 1); }} />}
      {reels && !reels.length && <p className="empty">Abhi koi reel nahi hai. + dabakar pehli reel banao.</p>}
      {(reels || []).map(r => (
        <ReelCard key={r.id} r={r} session={session} go={go} onUpdate={upd} onDelete={id => setReels(l => l.filter(z => z.id !== id))} />
      ))}
    </>
  );
}

function StoryViewer({ groups, start, token, onClose }) {
  const [gi, setGi] = useState(start);
  const [ii, setIi] = useState(0);
  const g = groups[gi], it = g.items[ii];
  useEffect(() => {
    const s = saved.get("gs_seen", []);
    if (!s.includes(it.id)) saved.set("gs_seen", [...s, it.id].slice(-300));
    if (it.type === "image") { const t = setTimeout(next, 5000); return () => clearTimeout(t); }
  }, [gi, ii]);
  function next() {
    if (ii + 1 < g.items.length) setIi(ii + 1);
    else if (gi + 1 < groups.length) { setGi(gi + 1); setIi(0); }
    else onClose();
  }
  const st = { filter: fcss(it.filter) };
  return (
    <div className="sview" onClick={next}>
      <div className="sbars">{g.items.map((_, k) => <i key={k} className={k <= ii ? "on" : ""} />)}</div>
      <div className="shead">
        <Avatar name={g.username} ver={g.photoVer} token={token} />
        <Name u={g.username} />
        <button onClick={e => { e.stopPropagation(); onClose(); }} aria-label="Band karo">✕</button>
      </div>
      <div className="stage">
        <div className="sfx">
          {it.type === "video"
            ? <video key={it.id} src={it.url} style={st} autoPlay playsInline onEnded={next} />
            : <img key={it.id} src={it.url} style={st} alt="" />}
          {it.draw && <img className="sdraw" src={it.draw} alt="" />}
          {it.text && <div className="stext">{it.text}</div>}
          {it.sticker && <div className="ssticker">{it.sticker}</div>}
          {it.mention && <div className="smention">@{it.mention}</div>}
          {it.caption && <div className="scap">{it.caption}</div>}
          {it.audience === "close" && <div className="cflabel">⭐ Close friends</div>}
        </div>
      </div>
    </div>
  );
}

function ReelCard({ r, session, go, onUpdate, onDelete }) {
  const [open, setOpen] = useState(false);
  const [cm, setCm] = useState(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  async function react(v) {
    try { const d = await call("/reel/react", { reel: r.id, v: r.mine === v ? 0 : v }, session.token); onUpdate(d.reel); } catch (e) { setErr(e.message); }
  }
  async function loadCm() { try { setCm((await call("/reel/comments", { reel: r.id }, session.token)).comments); } catch {} }
  function toggle() { setOpen(o => !o); if (!cm) loadCm(); }
  async function addCm(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    try { await call("/reel/comment", { reel: r.id, text: t }, session.token); onUpdate({ id: r.id, comments: r.comments + 1 }); loadCm(); } catch (e) { setErr(e.message); }
  }
  function share() {
    const msg = "🎬 " + r.title + " — @" + r.user + " (Blue Premium)";
    if (navigator.share) navigator.share({ title: r.title, text: msg }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(msg).then(() => setErr("Copy ho gaya")).catch(() => {});
  }
  async function del() { await call("/reel/delete", { reel: r.id }, session.token).catch(() => {}); onDelete(r.id); }
  return (
    <div className="reel">
      <button className="rhead" onClick={() => go({ type: "profile", user: r.user })}>
        <Avatar name={r.user} ver={r.photoVer} token={session.token} /><Name u={r.user} />
      </button>
      <video src={r.url} style={{ filter: fcss(r.filter) }} controls playsInline loop preload="metadata" />
      <div className="rbody">
        <b>{r.title}</b>
        {r.desc && <p className="rdesc">{linkify(r.desc)}</p>}
        <div className="racts">
          <button className={r.mine === 1 ? "on" : ""} onClick={() => react(1)}>👍 {r.likes}</button>
          <button className={r.mine === -1 ? "on" : ""} onClick={() => react(-1)}>👎 {r.dislikes}</button>
          <button onClick={toggle}>💬 {r.comments}</button>
          <button onClick={share}>↗ Share</button>
          {r.user === session.username && <button onClick={del}>🗑</button>}
        </div>
        {open && (
          <div className="cms">
            {(cm || []).map(c => <p key={c.id}><b>{c.user}</b> {c.text}</p>)}
            {cm && !cm.length && <p className="muted small">Pehla comment likho.</p>}
            <form onSubmit={addCm} className="cmform"><input value={text} maxLength={300} placeholder="Comment likho…" onChange={e => setText(e.target.value)} /><button>Bhejo</button></form>
          </div>
        )}
        <div className="err">{err}</div>
      </div>
    </div>
  );
}

function ReelPage({ session, id, onBack, go }) {
  const [r, setR] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { call("/reel/get", { id }, session.token).then(d => setR(d.reel)).catch(e => setErr(e.message)); }, [id]);
  return (
    <>
      <TopBar title="Reel" onBack={onBack} />
      {r ? <ReelCard r={r} session={session} go={go} onUpdate={z => setR(v => ({ ...v, ...z }))} onDelete={onBack} /> : <p className="empty">{err || "…"}</p>}
    </>
  );
}

const COLORS = ["#ffffff", "#000000", "#ff3b30", "#ffcc00", "#34c759", "#0a84ff", "#bf5af2"];

function StoryEditor({ file, isVideo, token, me, onClose, onDone }) {
  const [src] = useState(() => URL.createObjectURL(file));
  const [tool, setTool] = useState(null);
  const [text, setText] = useState("");
  const [sticker, setSticker] = useState("");
  const [mention, setMention] = useState("");
  const [caption, setCaption] = useState("");
  const [filter, setFilter] = useState("Normal");
  const [aud, setAud] = useState("all");
  const [color, setColor] = useState("#ffffff");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const cv = useRef(null), strokes = useRef([]), cur = useRef(null);

  const pos = e => { const b = cv.current.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 360, (e.clientY - b.top) / b.height * 640]; };
  function redraw() {
    const g = cv.current.getContext("2d");
    g.clearRect(0, 0, 360, 640); g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = 6;
    strokes.current.forEach(s => { g.strokeStyle = s.c; g.beginPath(); s.p.forEach(([a, b], k) => k ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); });
  }
  const down = e => { if (tool !== "draw") return; cur.current = { c: color, p: [pos(e)] }; strokes.current.push(cur.current); redraw(); };
  const move = e => { if (!cur.current) return; cur.current.p.push(pos(e)); redraw(); };
  const up = () => { cur.current = null; };

  async function share() {
    setBusy(true); setErr("");
    try {
      const draw = strokes.current.length ? cv.current.toDataURL("image/png") : "";
      const url = isVideo ? await cloudUpload(file, "video") : await cloudUpload(await resizeImage(file, 1080), "image");
      await call("/story/create", { url, type: isVideo ? "video" : "image", filter, text, sticker, mention, caption, draw, audience: aud }, token);
      onDone();
    } catch (e) { setErr(e.message); setBusy(false); }
  }
  const TOOLS = [["text", "Aa", "Text"], ["sticker", "😊", "Stickers"], ["fx", "✨", "Effects"], ["mention", "@", "Mention"], ["draw", "✎", "Draw"]];
  const media = (st) => isVideo ? <video src={src} style={st} autoPlay loop muted playsInline /> : <img src={src} style={st} alt="" />;
  return (
    <div className="edit">
      <div className="eframe">
        <div className="sfx">
          {media({ filter: fcss(filter) })}
          {text && <div className="stext">{text}</div>}
          {sticker && <div className="ssticker">{sticker}</div>}
          {mention && <div className="smention">@{mention}</div>}
          <canvas ref={cv} width="360" height="640" className={"dcv" + (tool === "draw" ? " on" : "")}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
          {tool !== "fx" && tool !== "draw" && (
            <input className="capin" value={caption} maxLength={120} placeholder="Add a caption…" onChange={e => setCaption(e.target.value)} />
          )}
        </div>
        {tool === null && <button className="eback" onClick={onClose} aria-label="Wapas">←</button>}
        {tool === null && (
          <div className="rtools">
            {TOOLS.map(([k, ic, lb]) => (
              <button key={k} className="rt" onClick={() => setTool(k)}><span>{lb}</span><i>{ic}</i></button>
            ))}
          </div>
        )}
        {tool === "draw" && (
          <div className="dtop">
            <button onClick={() => { strokes.current.pop(); redraw(); }}>↶</button>
            <div className="cols">{COLORS.map(k => <b key={k} className={color === k ? "on" : ""} style={{ background: k }} onClick={() => setColor(k)} />)}</div>
            <button onClick={() => setTool(null)}>Done</button>
          </div>
        )}
        {(tool === "text" || tool === "mention") && (
          <div className="inpanel">
            <input autoFocus maxLength={tool === "text" ? 120 : 20} autoCapitalize="none"
              placeholder={tool === "text" ? "Text likho…" : "Kisi ka username (@mention)"}
              value={tool === "text" ? text : mention}
              onChange={e => tool === "text" ? setText(e.target.value) : setMention(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} />
            <button onClick={() => setTool(null)}>Done</button>
          </div>
        )}
        {tool === "sticker" && (
          <div className="stkpanel">
            <div className="stkgrid">{STICKERS.map(s => <button key={s} onClick={() => { setSticker(sticker === s ? "" : s); setTool(null); }}>{s}</button>)}</div>
            <button className="fxdone" onClick={() => setTool(null)}>Done</button>
          </div>
        )}
        {tool === "fx" && (
          <div className="fxbar">
            <button className="fxdone" onClick={() => setTool(null)}>Done</button>
            <div className="fxrow">
              {FILTERS.map(([n]) => (
                <button key={n} className={"fxc" + (filter === n ? " on" : "")} onClick={() => setFilter(n)}>
                  <span>{isVideo ? <video src={src} style={{ filter: fcss(n) }} muted playsInline preload="metadata" /> : <img src={src} style={{ filter: fcss(n) }} alt="" />}</span>
                  <small>{n}</small>
                </button>
              ))}
            </div>
            <div className="fxname">{filter}</div>
          </div>
        )}
      </div>
      {err && <div className="err pad">{err}</div>}
      <div className="ebar">
        <button className={"pill" + (aud === "all" ? " sel" : "")} onClick={() => setAud("all")}>
          <Avatar name={me} ver={0} token={token} />Your story
        </button>
        <button className={"pill" + (aud === "close" ? " sel" : "")} onClick={() => setAud("close")}>
          <span className="cfstar">★</span>Close friends
        </button>
        <button className="go" disabled={busy} onClick={share} aria-label="Share karo">{busy ? "…" : "➜"}</button>
      </div>
    </div>
  );
}

function Create({ session, done }) {
  const [mode, setMode] = useState("story");
  const [sf, setSf] = useState(null);
  const [file, setFile] = useState(null);
  const [src, setSrc] = useState("");
  const [dur, setDur] = useState(0);
  const [filter, setFilter] = useState("Normal");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  function reset() { setSf(null); setFile(null); setSrc(""); setDur(0); setTitle(""); setDesc(""); setFilter("Normal"); setErr(""); }
  function pickStory(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (f) setSf({ file: f, isVideo: f.type.startsWith("video") });
  }
  function pickReel(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("video")) return setErr("Reel ke liye video chuno");
    const url = URL.createObjectURL(f), v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      if (v.duration > 60.5) return setErr("Reel 60 second se badi hai (" + Math.round(v.duration) + " sec). Chhoti video chuno.");
      setErr(""); setDur(v.duration); setFile(f); setSrc(url);
    };
    v.onerror = () => setErr("Ye video khul nahi paayi");
    v.src = url;
  }
  async function postReel() {
    setBusy(true); setErr("");
    try {
      const url = await cloudUpload(file, "video");
      await call("/reel/create", { url, title, desc, filter, duration: Math.ceil(dur) }, session.token);
      reset(); setBusy(false); done();
    } catch (e) { setErr(e.message); setBusy(false); }
  }
  const Seg = () => (
    <div className="seg">
      <button className={mode === "story" ? "on" : ""} onClick={() => { setMode("story"); reset(); }}>Story</button>
      <button className={mode === "reel" ? "on" : ""} onClick={() => { setMode("reel"); reset(); }}>Reel</button>
    </div>
  );
  if (mode === "story") {
    if (sf) return <StoryEditor file={sf.file} isVideo={sf.isVideo} token={session.token} me={session.username} onClose={reset} onDone={() => { reset(); done(); }} />;
    return (
      <div className="addstory">
        <div className="ahead"><button onClick={done} aria-label="Band karo">✕</button><b>Add to story</b><span /></div>
        <Seg />
        <p className="arec">Recents</p>
        <div className="agrid">
          <label className="atile">📷<b>Camera</b><input type="file" hidden accept="image/*" capture="environment" onChange={pickStory} /></label>
          <label className="atile">🎥<b>Video</b><input type="file" hidden accept="video/*" capture="environment" onChange={pickStory} /></label>
          <label className="atile">🖼<b>Gallery</b><input type="file" hidden accept="image/*,video/*" onChange={pickStory} /></label>
        </div>
        <p className="ahint">Photo ya video chuno. Phir text, sticker, effects, mention aur drawing lagao, aur neeche ➜ dabakar share karo.</p>
      </div>
    );
  }
  return (
    <>
      <TopBar title="Nayi reel" />
      <Seg />
      <div className="comp">
        {!file && <label className="drop">🎬 Video chuno (60 second tak)<input type="file" hidden accept="video/*" onChange={pickReel} /></label>}
        {file && (
          <>
            <div className="prev"><video src={src} style={{ filter: fcss(filter) }} controls playsInline muted /></div>
            <div className="chips">{FILTERS.map(([n]) => <button key={n} className={filter === n ? "on" : ""} onClick={() => setFilter(n)}>{n}</button>)}</div>
            <input value={title} maxLength={80} placeholder="Title" onChange={e => setTitle(e.target.value)} />
            <textarea value={desc} maxLength={500} rows={3} placeholder="Description (link bhi daal sakte ho)" onChange={e => setDesc(e.target.value)} />
            <button disabled={busy} onClick={postReel}>{busy ? "Upload ho raha hai… ruko" : "Post karo"}</button>
            <button className="link" disabled={busy} onClick={reset}>Cancel</button>
          </>
        )}
        <div className="err">{err}</div>
      </div>
    </>
  );
}

const ntext = n => n.type === "follow" ? "ne aapko follow kiya"
  : n.type === "like" ? "ne aapki reel ko like kiya"
  : n.type === "comment" ? "ne comment kiya: " + n.text
  : n.where === "story" ? "ne aapko story mein mention kiya"
  : "ne comment mein aapko mention kiya: " + n.text;

function MessagesTab({ session, go, onAuthFail, nc, onRead }) {
  const [sub, setSub] = useState("chats");
  const [chats, setChats] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [notifs, setNotifs] = useState(null);
  const [seen, setSeen] = useState(0);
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
  useEffect(() => {
    if (sub !== "notifs") return;
    call("/notifs/list", {}, session.token).then(d => {
      setNotifs(d.notifs); setSeen(d.seen);
      call("/notifs/read", {}, session.token).then(onRead).catch(() => {});
    }).catch(() => setNotifs([]));
  }, [sub]);
  return (
    <>
      <TopBar title={x("messages")} />
      <div className="seg">
        <button className={sub === "chats" ? "on" : ""} onClick={() => setSub("chats")}>Messages</button>
        <button className={sub === "notifs" ? "on" : ""} onClick={() => setSub("notifs")}>Notifications{nc > 0 ? " (" + nc + ")" : ""}</button>
      </div>
      {sub === "chats" ? (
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
      ) : (
        <div className="list">
          {(notifs || []).map(n => (
            <button key={n.id} className={"row" + (n.t > seen ? " unread" : "")}
              onClick={() => n.reel ? go({ type: "reel", id: n.reel }) : go({ type: "profile", user: n.from })}>
              <Avatar name={n.from} ver={n.photoVer} token={session.token} />
              <div className="grow">
                <div className="preview nt"><b>{n.from}</b> {ntext(n)}</div>
                <span className="muted small">{fmt(n.t)}</span>
              </div>
              {n.t > seen && <span className="dot" />}
            </button>
          ))}
          {notifs && !notifs.length && <p className="empty">Abhi koi notification nahi hai. Like, comment, mention aur follow yahan dikhenge.</p>}
        </div>
      )}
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

function ProfileView({ session, user, onBack, go, onAuthFail, toCreate }) {
  const [p, setP] = useState(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState(false);
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [reels, setReels] = useState([]);
  const [story, setStory] = useState(null);
  const [showStory, setShowStory] = useState(false);

  async function load() {
    try { const d = await call("/profile/get", { username: user }, session.token); setP(d); setBio(d.bio || ""); }
    catch (e) { if (e.status === 401) return onAuthFail(); setErr(e.message); }
  }
  useEffect(() => {
    load();
    call("/reel/user", { username: user }, session.token).then(d => setReels(d.reels)).catch(() => {});
    call("/story/user", { username: user }, session.token).then(d => setStory(d.group)).catch(() => {});
  }, [user]);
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

  const head = (
    <header className="top phdr">
      {onBack ? <button className="ghost back" onClick={onBack} aria-label="Wapas">←</button>
        : <button className="ghost" onClick={toCreate} aria-label="Create">{ICONS.create}</button>}
      <b className="grow ptitle"><Name u={user} /></b>
      {p && p.isMe && <button className="ghost menu" onClick={() => go({ type: "settings" })} aria-label="Menu">☰</button>}
    </header>
  );
  if (!p) return <>{head}<p className="empty">{err || "…"}</p></>;
  if (p.blockedMe) return <>{head}<p className="empty">Ye profile available nahi hai.</p></>;

  return (
    <>
      {head}
      <div className="ph">
        <div className="phtop">
          {story
            ? <button className="ring bigring" onClick={() => setShowStory(true)} aria-label="Story dekho"><Avatar name={user} ver={p.photoVer} token={session.token} mid /></button>
            : <Avatar name={user} ver={p.photoVer} token={session.token} mid />}
          <div className="pstats">
            <div><b>{p.reels || 0}</b><span>reels</span></div>
            <div><b>{p.followers}</b><span>followers</span></div>
            <div><b>{p.following}</b><span>following</span></div>
          </div>
        </div>
        {showStory && story && <StoryViewer groups={[story]} start={0} token={session.token} onClose={() => setShowStory(false)} />}
        <div className="pname"><Name u={user} /></div>
        {p.bio && <p className="pbio">{p.bio}</p>}
        {p.locked && <p className="pbio muted">🔒 Ye account private hai. Reels dekhne ke liye follow karo.</p>}
        {edit && (
          <div className="editbox">
            <textarea value={bio} maxLength={150} rows={3} placeholder="Bio likho…" onChange={e => setBio(e.target.value)} />
            <div className="acts">
              <label className={"mini alt" + (busy ? " off" : "")}>Photo badlo
                <input type="file" accept="image/*" hidden disabled={busy} onChange={pick} />
              </label>
              <button className="mini" onClick={async () => { await act("/profile/bio", { bio }); setEdit(false); }}>Save</button>
            </div>
          </div>
        )}
        <div className="pbtns">
          {p.isMe ? (
            <>
              <button onClick={() => setEdit(e => !e)}>Edit profile</button>
              <button onClick={share}>Share profile</button>
            </>
          ) : p.iBlocked ? (
            <button onClick={() => act("/block", { user, on: false })}>Unblock</button>
          ) : (
            <>
              <button className={p.iFollow ? "" : "blue"} onClick={() => act("/follow", { user, on: !p.iFollow })}>{p.iFollow ? "Following" : "Follow"}</button>
              <button onClick={() => go({ type: "chat", user })}>Message</button>
              <button onClick={share}>Share</button>
            </>
          )}
        </div>
        {!p.isMe && !p.iBlocked && <button className="link danger" onClick={() => act("/block", { user, on: true })}>Block karo</button>}
        <div className="err">{err}</div>
      </div>
      <div className="ptabs"><span className="on">▦</span></div>
      {reels.length > 0 ? (
        <div className="tiles">
          {reels.map(z => (
            <button key={z.id} className="tile" onClick={() => go({ type: "reel", id: z.id })}>
              <img src={thumbOf(z.url)} alt={z.title} style={{ filter: fcss(z.filter) }} /><span>▶</span>
            </button>
          ))}
        </div>
      ) : <p className="empty small">{p.locked ? "" : "Abhi koi reel nahi hai."}</p>}
    </>
  );
}

const LANGNAME = { en: "English", hi: "हिन्दी", gu: "ગુજરાતી" };

function Settings({ session, onBack, onLogout, onLang }) {
  const [page, setPage] = useState(null);
  const [s, setS] = useState({ private: false, hideOnline: false, dmOnly: false });
  const [me, setMe] = useState(null);
  const [cf, setCf] = useState(null);
  const [blocked, setBlocked] = useState(null);
  const [oldP, setOldP] = useState("");
  const [newP, setNewP] = useState("");
  const [msg, setMsg] = useState("");
  const tk = session.token;
  const loadBlocked = () => call("/blocks", {}, tk).then(d => setBlocked(d.users)).catch(() => {});
  useEffect(() => {
    call("/settings/get", {}, tk).then(setS).catch(() => {});
    call("/me", {}, tk).then(setMe).catch(() => {});
    call("/close/list", {}, tk).then(d => setCf(d.users)).catch(() => {});
    loadBlocked();
  }, []);
  function flip(k) {
    const v = !s[k];
    setS({ ...s, [k]: v });
    call("/settings/set", { [k]: v }, tk).catch(() => setS(s));
  }
  async function changePw(e) {
    e.preventDefault(); setMsg("");
    try { await call("/password", { old: oldP, new: newP }, tk); setMsg("Password badal gaya ✓"); setOldP(""); setNewP(""); }
    catch (e) { setMsg(e.message); }
  }
  const Row = ({ icon, label, value, to }) => (
    <button className="srow" onClick={() => setPage(to)}><i>{icon}</i><span>{label}</span><em>{value}</em><b>›</b></button>
  );
  const Sw = ({ on, k }) => <button className={"sw" + (on ? " on" : "")} role="switch" aria-checked={on} onClick={() => flip(k)}><i /></button>;
  const Page = ({ title, children }) => (
    <><TopBar title={title} onBack={() => setPage(null)} /><div className="sets">{children}</div></>
  );

  if (page === "account") return (
    <Page title="Account">
      <div className="item"><span>Username</span><b>@{session.username}</b></div>
      <div className="item"><span>Mobile number</span><b>{me ? me.mobile : "…"}</b></div>
      <h3>Password badlo</h3>
      <form className="subform" onSubmit={changePw}>
        <input type="password" placeholder="Purana password" value={oldP} onChange={e => setOldP(e.target.value)} />
        <input type="password" placeholder="Naya password (6+ akshar)" value={newP} onChange={e => setNewP(e.target.value)} />
        <button className="mini">Save</button>
      </form>
      {msg && <p className="muted small">{msg}</p>}
    </Page>
  );
  if (page === "privacy") return (
    <Page title="Account privacy">
      <div className="item"><div><span>Private account</span><small>Sirf aapke followers aapki reels dekh sakte hain. Naye log pehle follow karenge.</small></div><Sw on={s.private} k="private" /></div>
    </Page>
  );
  if (page === "close") return (
    <Page title="Close friends">
      <p className="muted small">Close friends ke liye lagayi story sirf inhe dikhti hai. Yahan wahi log hain jinhe aap aur jo aapko follow karte hain.</p>
      {cf && !cf.length && <p className="muted small">Abhi koi nahi hai.</p>}
      {(cf || []).map(f => (
        <div key={f.username} className="row">
          <Avatar name={f.username} ver={f.photoVer} token={tk} />
          <div className="grow"><Name u={f.username} /></div>
          <button className={"mini" + (f.close ? "" : " alt")} onClick={async () => {
            await call("/close/set", { user: f.username, on: !f.close }, tk).catch(() => {});
            setCf(l => l.map(z => z.username === f.username ? { ...z, close: !f.close } : z));
          }}>{f.close ? "★ Added" : "Add"}</button>
        </div>
      ))}
    </Page>
  );
  if (page === "blocked") return (
    <Page title="Blocked">
      {blocked && !blocked.length && <p className="muted small">Koi blocked account nahi hai.</p>}
      {(blocked || []).map(b => (
        <div key={b.username} className="row">
          <Avatar name={b.username} ver={b.photoVer} token={tk} />
          <div className="grow"><Name u={b.username} /></div>
          <button className="mini alt" onClick={async () => { await call("/block", { user: b.username, on: false }, tk).catch(() => {}); loadBlocked(); }}>Unblock</button>
        </div>
      ))}
    </Page>
  );
  if (page === "messages") return (
    <Page title="Messages">
      <div className="item"><div><span>Sirf follow kiye logon se message</span><small>Aap jinhe follow karte ho, sirf wahi aapko message bhej payenge.</small></div><Sw on={s.dmOnly} k="dmOnly" /></div>
    </Page>
  );
  if (page === "activity") return (
    <Page title="Activity status">
      <div className="item"><div><span>Online status dikhao</span><small>Band karne par doosre nahi dekh paayenge ki aap online ho.</small></div><Sw on={!s.hideOnline} k="hideOnline" /></div>
    </Page>
  );
  if (page === "language") return (
    <Page title="Language and translations">
      {Object.entries(LANGNAME).map(([k, n]) => (
        <button key={k} className="item btn" onClick={() => onLang(k)}><span>{n}</span><b>{lang === k ? "✓" : ""}</b></button>
      ))}
    </Page>
  );
  if (page === "perms") return (
    <Page title="Device permissions">
      <p className="muted">Photo, video aur camera chalane ke liye phone ki Settings → Apps → Blue Premium → Permissions mein Photos/Videos aur Camera ko Allow karo.</p>
    </Page>
  );
  if (page === "help") return (
    <Page title="Help">
      <p className="muted">Story lagane ke liye + dabao → Camera/Gallery chuno → Text, Stickers, Effects, Mention ya Draw lagao → ➜ dabao.</p>
      <p className="muted">Reel 60 second tak ki ho sakti hai. Kisi ko block karne ke liye uski profile kholo.</p>
    </Page>
  );
  if (page === "privacy2") return (
    <Page title="Privacy Center">
      <p className="muted">Aapka password encrypted rakha jaata hai. Mobile number doosre users ko nahi dikhta. Story 24 ghante baad hat jaati hai.</p>
    </Page>
  );
  if (page === "about") return (
    <Page title="About">
      <div className="item"><span>Blue Premium</span><b>v11</b></div>
    </Page>
  );

  return (
    <>
      <TopBar title="Settings and activity" onBack={onBack} />
      <div className="sets2">
        <h4>Your account</h4>
        <Row icon="👤" label="Account" to="account" />
        <h4>Who can see your content</h4>
        <Row icon="🔒" label="Account privacy" value={s.private ? "Private" : "Public"} to="privacy" />
        <Row icon="⭐" label="Close friends" value={cf ? cf.filter(z => z.close).length : ""} to="close" />
        <Row icon="🚫" label="Blocked" value={blocked ? blocked.length : ""} to="blocked" />
        <h4>How others can interact with you</h4>
        <Row icon="✉️" label="Messages" value={s.dmOnly ? "Followed only" : "Everyone"} to="messages" />
        <Row icon="🟢" label="Activity status" value={s.hideOnline ? "Off" : "On"} to="activity" />
        <h4>Your app and media</h4>
        <Row icon="🌐" label="Language and translations" value={LANGNAME[lang]} to="language" />
        <Row icon="📱" label="Device permissions" to="perms" />
        <h4>More info and support</h4>
        <Row icon="🛟" label="Help" to="help" />
        <Row icon="🛡" label="Privacy Center" to="privacy2" />
        <Row icon="ℹ️" label="About" to="about" />
        <h4>Login</h4>
        <button className="srow danger" onClick={onLogout}>Log out</button>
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
