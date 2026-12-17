import { Fragment, useEffect, useRef, useState } from "react";

// App builder /api ko aapke server par bhejta hai.
// Browser mein alag server ho to .env mein VITE_API_URL set karo.
const API = (import.meta.env.VITE_API_URL || "") + "/api";

const saved = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) ?? d : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

const A11Y = "gs_a11y";
function applyA11y(o) {
  const c = document.documentElement.classList;
  c.toggle("a11y-large", !!o.large); c.toggle("a11y-contrast", !!o.contrast); c.toggle("a11y-still", !!o.still);
}
applyA11y(saved.get(A11Y, {}));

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

function Avatar({ name, ver, token, big, mid, lg }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    if (!ver) { setSrc(null); return; }
    let live = true;
    loadPhoto(name, ver, token).then(p => { if (live) setSrc(p); });
    return () => { live = false; };
  }, [name, ver]);
  const cls = "av" + (big ? " big" : mid ? " mid" : lg ? " lg" : "");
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
  en: { home: "Home", create: "Create", messages: "Messages", search: "Search", profile: "Profile", settings: "Settings", ai: "AI Assistant", language: "Language", blocked: "Blocked accounts", logout: "Logout", follow: "Follow", following: "Following", message: "Message", block: "Block", unblock: "Unblock", share: "Share profile", followers: "Followers", reels: "Reels", editbio: "Edit bio", changephoto: "Change photo", save: "Save", friends: "Friends" },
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
  ai: svg(<><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /></>),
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
const Logo = ({ size = 40 }) => (
  <svg className="blogo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="blg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a9bff" /><stop offset="1" stopColor="#1240c8" /></linearGradient></defs>
    <path d="M12 21h40a6 6 0 0 1 6 6v21a6 6 0 0 1-6 6H35l-10 8v-8H12a6 6 0 0 1-6-6V27a6 6 0 0 1 6-6z" fill="url(#blg)" />
    <text x="32" y="48" textAnchor="middle" fontSize="28" fontWeight="800" fill="#fff" fontFamily="system-ui,sans-serif">B</text>
    <path d="M17 19l3-10 8 6 4-9 4 9 8-6 3 10z" fill="#f7c948" stroke="#c88a10" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);
const IC = {
  bell: svg(<><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  reel: svg(<><rect x="3" y="4" width="18" height="16" rx="4" /><path d="M3 9h18M8 4l3 5M14 4l3 5" /><path d="M10 13l5 3-5 3z" fill="currentColor" /></>),
  grid: svg(<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></>),
  heart: svg(<path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z" />),
  bars: svg(<path d="M5 20V12M12 20V5M19 20v-5" />),
  people: svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2.2.6 4 2.2 4 5.2" /></>),
  heartOutline: svg(<path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z" />),
  sparkle: svg(<><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /></>),
  phone: svg(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />),
  video: svg(<><rect x="2" y="6" width="13" height="12" rx="3" /><path d="M15 10l6-3v10l-6-3z" /></>),
  mic: svg(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>),
  micoff: svg(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18" /></>),
  camoff: svg(<><rect x="2" y="6" width="13" height="12" rx="3" /><path d="M15 10l6-3v10l-6-3zM3 3l18 18" /></>),
  hang: svg(<path d="M3 15c5-5 13-5 18 0l-2 3-4-1.5V14c-2-.7-4-.7-6 0v2.5L5 18z" fill="currentColor" />),
  send: svg(<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />),
  exit: svg(<><path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" /><path d="M16 8l4 4-4 4M20 12H9" /></>)
};
const TopBar = ({ title, onBack, right, cls }) => (
  <header className={"top" + (cls ? " " + cls : "")}>
    {onBack && <button className="ghost back" onClick={onBack} aria-label="Wapas">{RI.back}</button>}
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

  useEffect(() => {   // ?reel=ID link se app khule to wahi reel dikhao (login ke baad bhi)
    try {
      const id = new URLSearchParams(location.search).get("reel");
      if (id && /^[A-Za-z0-9_-]+$/.test(id)) { saved.set("gs_pending_reel", id); history.replaceState(null, "", location.pathname); }
    } catch {}
  }, []);
  useEffect(() => {
    if (!session) return;
    const id = saved.get("gs_pending_reel", null);
    if (id) { saved.set("gs_pending_reel", null); setView({ type: "reelfeed", items: [id], start: 0, more: false }); }
  }, [session]);

  const calls = useCall(session);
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
    return <><Conversation session={session} other={view.user} onBack={back} onAuthFail={logout} onCall={v => calls.start(view.user, v)} go={setView} /><CallOverlay c={calls} token={session.token} /></>;

  let page;
  if (view && view.type === "profile") page = <ProfileView key={view.user} session={session} user={view.user} onBack={back} go={setView} onAuthFail={logout} />;
  else if (view && view.type === "reel") page = <ReelPage session={session} id={view.id} onBack={back} go={setView} />;
  else if (view && view.type === "reelfeed") page = <ReelFeed session={session} items={view.items} start={view.start} more={view.more} onBack={back} go={setView} />;
  else if (view && view.type === "notifs") page = <NotifPage session={session} go={setView} onBack={back} onRead={() => setNc(0)} onAuthFail={logout} />;
  else if (view && view.type === "editprofile") page = <EditProfile session={session} onBack={back} go={setView} onAuthFail={logout} />;
  else if (view && view.type === "settings") page = <Settings session={session} onBack={back} onLogout={logout} onLang={changeLang} />;
  else if (tab === "home") page = <MessagesTab session={session} go={setView} onAuthFail={logout} nc={nc} onRead={() => setNc(0)} toSearch={() => { setView(null); setTab("search"); }} toCreate={() => { setView(null); setTab("create"); }} />;
  else if (tab === "ai") page = <AIChat session={session} />;
  else if (tab === "create") page = <Create session={session} done={() => setTab("home")} toSettings={() => setView({ type: "settings" })} />;
  else if (tab === "search") page = <SearchTab session={session} go={setView} />;
  else page = <ProfileView key="me" session={session} user={session.username} go={setView} onAuthFail={logout} toCreate={() => { setView(null); setTab("create"); }} />;

  return (
    <div className="app">
      <div className={"page" + (tab === "ai" && !view ? " aipage" : "")}>{page}</div>
      <CallOverlay c={calls} token={session.token} />
      <nav className="nav">
        {["home", "create", "ai", "search", "profile"].map(k => (
          <button key={k} className={(tab === k && !view ? "on " : "") + (k === "create" ? "plus" : "")}
            aria-label={x(k)} onClick={() => { setView(null); setTab(k); }}>{ICONS[k]}</button>
        ))}
      </nav>
    </div>
  );
}

const CLOUD = "reyyavjw", PRESET = "bluepremium";

const AI_PRESETS = [
  { id: "glow", name: "Auto Glow", filter: "Beauty", adj: [108, 102, 118, 4], text: "" },
  { id: "cinema", name: "Cinema AI", filter: "Cinema", adj: [98, 118, 92, 10], text: "" },
  { id: "neon", name: "Neon AI", filter: "Neon", adj: [105, 116, 155, 0], text: "" },
  { id: "warm", name: "Golden Warm", filter: "Warm", adj: [106, 105, 128, 16], text: "" },
  { id: "noir", name: "B&W Mood", filter: "B&W", adj: [102, 124, 0, 0], text: "" },
];

function parseAiPrompt(rawPrompt) {
  const q = String(rawPrompt || "").trim();
  const low = q.toLowerCase();
  let filter = null;
  let adj = null;
  let overlayText = null;

  if (low.includes("neon") || low.includes("cyber") || low.includes("glow night")) {
    filter = "Neon";
    adj = [106, 118, 155, 0];
  } else if (low.includes("cinema") || low.includes("cinematic") || low.includes("film") || low.includes("movie")) {
    filter = "Cinema";
    adj = [98, 120, 95, 12];
  } else if (low.includes("b&w") || low.includes("bw") || low.includes("black and white") || low.includes("noir") || low.includes("monochrome")) {
    filter = low.includes("noir") || low.includes("dark") ? "Noir" : "B&W";
    adj = [100, 125, 0, 0];
  } else if (low.includes("vintage") || low.includes("retro") || low.includes("old")) {
    filter = "Vintage";
    adj = [105, 96, 110, 14];
  } else if (low.includes("warm") || low.includes("sunset") || low.includes("golden") || low.includes("dhoop")) {
    filter = low.includes("sunset") ? "Sunset" : "Warm";
    adj = [108, 106, 130, 18];
  } else if (low.includes("cool") || low.includes("teal") || low.includes("blue")) {
    filter = low.includes("teal") ? "Teal" : "Cool";
    adj = [104, 108, 122, 0];
  } else if (low.includes("beauty") || low.includes("glow") || low.includes("bright") || low.includes("smooth") || low.includes("saaf")) {
    filter = "Beauty";
    adj = [112, 102, 120, 4];
  } else if (low.includes("vivid") || low.includes("pop") || low.includes("color") || low.includes("rang")) {
    filter = "Vivid";
    adj = [106, 114, 150, 4];
  }

  if (low.includes("bright") || low.includes("zyada roshni") || low.includes("light")) {
    const base = adj || [115, 105, 110, 4];
    adj = [Math.min(150, base[0] + 10), base[1], base[2], base[3]];
  }
  if (low.includes("dark") || low.includes("andhera") || low.includes("moody")) {
    const base = adj || [88, 115, 105, 6];
    adj = [Math.max(50, base[0] - 10), Math.min(150, base[1] + 6), base[2], base[3]];
  }

  const quoteMatch = q.match(/["“']([^"”']+)["”']/);
  const textMatch = q.match(/(?:text|caption|likho|quote|title)\s*[:\-]\s*(.+)$/i);
  if (quoteMatch && quoteMatch[1].trim()) {
    overlayText = quoteMatch[1].trim().slice(0, 120);
  } else if (textMatch && textMatch[1].trim()) {
    overlayText = textMatch[1].trim().slice(0, 120);
  }

  return { filter, adj, overlayText };
}

const TEMPLATE_CATS = ["Sab", "Trending", "Birthday", "Love", "Festival", "Travel", "Party", "Quotes", "Minimal"];
const TEMPLATES = [
  { id: "none", name: "Default", cat: "Minimal", filter: "Normal", adj: [100, 100, 100, 0], textStyle: "classic", text: "", sticker: "", bg: "linear-gradient(160deg,#cbd5e1,#64748b)" },
  { id: "cinema", name: "Cinema Bar", cat: "Trending", filter: "Cinema", adj: [98, 120, 95, 10], textStyle: "typewriter", text: "Now Showing", sticker: "🎬", bg: "linear-gradient(160deg,#334155,#0f172a)" },
  { id: "neon", name: "Neon Frame", cat: "Trending", filter: "Neon", adj: [106, 118, 155, 0], textStyle: "neon", text: "Night Vibes", sticker: "", bg: "linear-gradient(160deg,#0ea5e9,#312e81)" },
  { id: "polaroid", name: "Polaroid", cat: "Trending", filter: "Vintage", adj: [106, 98, 112, 14], textStyle: "box", text: "Memories", sticker: "", bg: "linear-gradient(160deg,#fde68a,#d97706)" },
  { id: "bold", name: "Bold Impact", cat: "Trending", filter: "Pop", adj: [108, 116, 145, 4], textStyle: "bold", text: "LET'S GO", sticker: "🔥", bg: "linear-gradient(160deg,#facc15,#dc2626)" },
  { id: "sunset", name: "Golden Hour", cat: "Travel", filter: "Sunset", adj: [108, 108, 135, 16], textStyle: "gradient", text: "Golden Hour", sticker: "🌅", bg: "linear-gradient(160deg,#fb923c,#be185d)" },
  { id: "birthday", name: "Happy Birthday", cat: "Birthday", filter: "Beauty", adj: [108, 104, 125, 6], textStyle: "bold", text: "Happy Birthday!", sticker: "🎂", bg: "linear-gradient(160deg,#f9a8d4,#a855f7)" },
  { id: "bdaygold", name: "Birthday Gold", cat: "Birthday", filter: "Warm", adj: [106, 108, 120, 8], textStyle: "gradient", text: "Many Happy Returns", sticker: "🎉", bg: "linear-gradient(160deg,#fde047,#b45309)" },
  { id: "love", name: "Love Hearts", cat: "Love", filter: "Dream", adj: [108, 100, 120, 10], textStyle: "classic", text: "Love You", sticker: "❤️", bg: "linear-gradient(160deg,#fda4af,#be123c)" },
  { id: "couple", name: "Couple Goals", cat: "Love", filter: "Fade", adj: [104, 100, 110, 8], textStyle: "box", text: "Forever Us", sticker: "💑", bg: "linear-gradient(160deg,#fecdd3,#fb7185)" },
  { id: "diwali", name: "Shubh Diwali", cat: "Festival", filter: "Warm", adj: [108, 112, 130, 10], textStyle: "gradient", text: "Shubh Diwali", sticker: "🪔", bg: "linear-gradient(160deg,#f59e0b,#7c2d12)" },
  { id: "eid", name: "Eid Mubarak", cat: "Festival", filter: "Cool", adj: [106, 104, 115, 6], textStyle: "classic", text: "Eid Mubarak", sticker: "🌙", bg: "linear-gradient(160deg,#34d399,#065f46)" },
  { id: "holi", name: "Happy Holi", cat: "Festival", filter: "Vivid", adj: [108, 108, 150, 4], textStyle: "bold", text: "Happy Holi", sticker: "🎨", bg: "linear-gradient(160deg,#f472b6,#22d3ee)" },
  { id: "newyear", name: "New Year", cat: "Festival", filter: "Noir", adj: [100, 118, 100, 0], textStyle: "neon", text: "Happy New Year", sticker: "🎆", bg: "linear-gradient(160deg,#1e293b,#a16207)" },
  { id: "travel", name: "Postcard", cat: "Travel", filter: "Vivid", adj: [106, 104, 125, 6], textStyle: "typewriter", text: "Greetings from…", sticker: "✈️", bg: "linear-gradient(160deg,#7dd3fc,#0369a1)" },
  { id: "film", name: "Film Strip", cat: "Travel", filter: "Vintage", adj: [104, 108, 105, 12], textStyle: "typewriter", text: "", sticker: "📷", bg: "linear-gradient(160deg,#a8a29e,#44403c)" },
  { id: "party", name: "Party Time", cat: "Party", filter: "Pop", adj: [108, 112, 145, 4], textStyle: "neon", text: "Party Time", sticker: "🥳", bg: "linear-gradient(160deg,#c084fc,#db2777)" },
  { id: "friends", name: "Best Friends", cat: "Party", filter: "Beauty", adj: [106, 104, 118, 6], textStyle: "box", text: "Best Friends", sticker: "👯", bg: "linear-gradient(160deg,#fcd34d,#f97316)" },
  { id: "gm", name: "Good Morning", cat: "Quotes", filter: "Warm", adj: [110, 102, 115, 10], textStyle: "gradient", text: "Good Morning", sticker: "☀️", bg: "linear-gradient(160deg,#fef08a,#fb923c)" },
  { id: "quote", name: "Quote Card", cat: "Quotes", filter: "Noir", adj: [90, 110, 100, 0], textStyle: "classic", text: "Apna quote likho", sticker: "", bg: "linear-gradient(160deg,#475569,#020617)" },
  { id: "retro", name: "Retro VHS", cat: "Trending", filter: "Fade", adj: [104, 108, 120, 8], textStyle: "typewriter", text: "▶ PLAY", sticker: "", bg: "linear-gradient(160deg,#818cf8,#4c1d95)" },
  { id: "minimal", name: "Minimal Line", cat: "Minimal", filter: "Normal", adj: [102, 102, 100, 0], textStyle: "classic", text: "", sticker: "", bg: "linear-gradient(160deg,#e2e8f0,#94a3b8)" }
];
const tplById = id => TEMPLATES.find(t => t.id === id);

function TemplateGallery({ initMode, onUse, onClose }) {
  const [cat, setCat] = useState("Sab");
  const [sel, setSel] = useState(null);
  const [mode, setMode] = useState(initMode || "story");
  const list = TEMPLATES.filter(t => t.id !== "none" && (cat === "Sab" || t.cat === cat));
  const Prev = ({ tp }) => (
    <div className="tplprev"><div className={"sfx tpl-" + tp.id} style={{ background: tp.bg }}>
      {tp.text && <div className={"stext ts-" + tp.textStyle}>{tp.text}</div>}
      {tp.sticker && <div className="ssticker">{tp.sticker}</div>}
    </div></div>
  );
  return (
    <div className="tplgal">
      <header className="eph">
        <button className="gbtn" onClick={onClose} aria-label="Band karo">{RI.back}</button>
        <h1>Templates</h1>
        <span style={{ width: 44 }} />
      </header>
      <p className="tplsub">Template chuno, apni photo/video lagao — story ya reel taiyaar.</p>
      <div className="tplcats">{TEMPLATE_CATS.map(c => <button key={c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>{c}</button>)}</div>
      <div className="tplgrid">
        {list.map(tp => (
          <button key={tp.id} className={"tplcard" + (sel && sel.id === tp.id ? " on" : "")} onClick={() => setSel(tp)}>
            <Prev tp={tp} /><b>{tp.name}</b><small>{tp.cat}</small>
          </button>
        ))}
      </div>
      <div className="tplbar">
        <div className="tplmodes">{[["story", "Story"], ["reel", "Reel"], ["post", "Post"]].map(([k, n]) => <button key={k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}>{n}</button>)}</div>
        <button className="tpluse" disabled={!sel} onClick={() => onUse(sel, mode)}>{sel ? "Use: " + sel.name : "Template chuno"}</button>
      </div>
    </div>
  );
}

const TEXT_STYLES = [
  ["classic", "Classic"],
  ["bold", "Bold"],
  ["neon", "Neon"],
  ["box", "Box"],
  ["typewriter", "Mono"],
  ["gradient", "Gradient"]
];

const EXTRA_STICKERS = ["🔥", "❤️", "😂", "✨", "👑", "💯", "🎉", "🤩", "🫶", "⚡", "🎵", "📸", "🌟", "💬", "📍", "🎯"];

const PLACES_LIST = [
  "Mumbai, Maharashtra", "Delhi, India", "Bengaluru, Karnataka", "Ahmedabad, Gujarat",
  "Surat, Gujarat", "Jaipur, Rajasthan", "Hyderabad, Telangana", "Pune, Maharashtra",
  "Kolkata, West Bengal", "Chennai, Tamil Nadu", "Goa, India", "Manali, Himachal Pradesh",
  "Udaipur, Rajasthan", "Dubai, UAE", "London, UK", "New York, USA", "Tokyo, Japan", "Seoul, South Korea"
];

function makeSynthWavDataUrl(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  const notes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];
  const baseFreq = notes[Math.abs(h) % notes.length];
  const sr = 11025, dur = 4, nSamples = sr * dur;
  const buf = new Uint8Array(44 + nSamples);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) buf[off + i] = s.charCodeAt(i); };
  const write32 = (off, v) => { buf[off] = v & 255; buf[off + 1] = (v >> 8) & 255; buf[off + 2] = (v >> 16) & 255; buf[off + 3] = (v >> 24) & 255; };
  const write16 = (off, v) => { buf[off] = v & 255; buf[off + 1] = (v >> 8) & 255; };
  writeStr(0, "RIFF"); write32(4, 36 + nSamples); writeStr(8, "WAVE"); writeStr(12, "fmt ");
  write32(16, 16); write16(20, 1); write16(22, 1); write32(24, sr); write32(28, sr); write16(32, 1); write16(34, 8);
  writeStr(36, "data"); write32(40, nSamples);
  for (let i = 0; i < nSamples; i++) {
    const t = i / sr;
    const step = Math.floor(t * 4) % 4;
    const f = baseFreq * [1, 1.25, 1.5, 1.125][step];
    const env = Math.min(1, (i % (sr / 4)) / 300) * Math.max(0, 1 - ((i % (sr / 4)) / (sr / 4)));
    const wave = Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 0.5 * t) * 0.4;
    buf[44 + i] = Math.max(0, Math.min(255, Math.floor(128 + wave * 90 * env)));
  }
  let bin = "";
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  return "data:audio/wav;base64," + btoa(bin);
}

function resolveAudioSrc(url, idOrName) {
  if (!url) return "";
  if (url.startsWith("builtin://")) return makeSynthWavDataUrl(url + (idOrName || ""));
  return url;
}

async function applyAiPromptToImageFile(file, promptText) {
  if (!file || !file.type || !file.type.startsWith("image/")) return file;
  const parsed = parseAiPrompt(promptText);
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = rej;
      el.src = imgUrl;
    });
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round((img.width || 640) * scale));
    const h = Math.max(1, Math.round((img.height || 640) * scale));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    const adjStr = parsed.adj ? parsed.adj.join(",") : "106,112,135,5";
    const cssFilter = [fcss(parsed.filter || "Vivid"), adjCss(adjStr)].filter(Boolean).join(" ");
    g.filter = cssFilter || "none";
    g.drawImage(img, 0, 0, w, h);
    g.filter = "none";
    const low = String(promptText || "").toLowerCase();
    if (low.includes("neon") || low.includes("glow") || low.includes("cyber")) {
      const grad = g.createRadialGradient(w * 0.5, h * 0.5, w * 0.1, w * 0.5, h * 0.5, w * 0.7);
      grad.addColorStop(0, "rgba(56,189,248,0.04)");
      grad.addColorStop(1, "rgba(168,85,247,0.22)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    } else if (low.includes("warm") || low.includes("sunset") || low.includes("golden")) {
      g.fillStyle = "rgba(251,146,60,0.14)";
      g.fillRect(0, 0, w, h);
    }
    const blob = await new Promise(res => c.toBlob(res, "image/jpeg", 0.9));
    if (!blob) return file;
    return new File([blob], (file.name || "ai-edit").replace(/\.[^.]+$/, "") + "-ai.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}


const FILTERS = [["Normal", ""], ["Beauty", "brightness(1.08) contrast(.95) saturate(1.15) blur(.3px)"], ["Cinema", "contrast(1.25) saturate(.85) brightness(.95) sepia(.15)"], ["Fade", "contrast(.85) brightness(1.1) saturate(.8)"], ["Pop", "contrast(1.2) saturate(1.5) brightness(1.05)"], ["Teal", "hue-rotate(160deg) saturate(1.3) contrast(1.1)"], ["Vivid", "saturate(1.6) contrast(1.1)"], ["Warm", "sepia(.35) saturate(1.4) hue-rotate(-10deg)"], ["Cool", "saturate(1.2) hue-rotate(15deg) brightness(1.05)"], ["B&W", "grayscale(1)"], ["Vintage", "sepia(.7) contrast(.9) brightness(1.1)"], ["Dream", "brightness(1.15) contrast(.9) saturate(1.3)"], ["Neon", "saturate(2.2) contrast(1.25) hue-rotate(-20deg)"], ["Noir", "grayscale(1) contrast(1.5) brightness(.9)"], ["Sunset", "sepia(.5) saturate(1.8) hue-rotate(-25deg)"]];
const fcss = n => (FILTERS.find(f => f[0] === n) || [])[1] || "";
const thumbOf = (url, kind) => kind === "photo"
  ? url.replace("/image/upload/", "/image/upload/w_300,h_400,c_fill/")
  : url.replace("/video/upload/", "/video/upload/so_0,w_300,h_400,c_fill/").replace(/\.\w+$/, ".jpg");
const adjCss = a => { const p = String(a || "").split(",").map(Number); return p.length === 4 && !p.some(isNaN) ? `brightness(${p[0]}%) contrast(${p[1]}%) saturate(${p[2]}%) sepia(${p[3]}%)` : ""; };
const mstyle = (f, a) => ({ filter: [fcss(f), adjCss(a)].filter(Boolean).join(" ") || undefined });
const playUrl = (url, trim) => url.includes("/video/upload/")
  ? url.replace("/video/upload/", "/video/upload/" + ["f_mp4", "vc_h264", "q_auto", ...(trim ? ["so_" + trim[0].toFixed(1), "eo_" + trim[1].toFixed(1)] : [])].join(",") + "/").replace(/\.\w+$/, ".mp4")
  : url;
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

function StoryViewer({ groups: groups0, start, token, onClose }) {
  const [groups, setGroups] = useState(groups0);
  const [gi, setGi] = useState(() => Math.max(0, Math.min(start || 0, (groups0 && groups0.length ? groups0.length - 1 : 0))));
  const [ii, setIi] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [viewers, setViewers] = useState(null);
  const g = groups && groups[gi], it = g && g.items && g.items[ii];
  useEffect(() => {
    if (!it) return;
    const s = saved.get("gs_seen", []);
    if (!s.includes(it.id)) saved.set("gs_seen", [...s, it.id].slice(-300));
    if (it.mine) { setViewers(null); call("/story/viewers", { story: it.id }, token).then(d => setViewers(d.viewers)).catch(() => setViewers([])); }
    else call("/story/view", { story: it.id }, token).catch(() => {});
    if (it.type === "image" && !sheet) { const t = setTimeout(next, 5000); return () => clearTimeout(t); }
  }, [gi, ii, it && it.id, sheet]);
  async function delStory() {
    if (!confirm("Ye story delete karni hai?")) return;
    try { await call("/story/delete", { story: it.id }, token); } catch (e) { return alert(e.message); }
    setSheet(false);
    const left = groups.map((x, k) => k === gi ? { ...x, items: x.items.filter(y => y.id !== it.id) } : x).filter(x => x.items.length);
    if (!left.length) return onClose();
    setGroups(left);
    if (!left[gi] || left[gi].username !== g.username) { setGi(Math.min(gi, left.length - 1)); setIi(0); }
    else setIi(Math.min(ii, left[gi].items.length - 1));
  }
  if (!g || !it) return null;
  function applyPreset(p) {
    setFilter(p.filter);
    setAdj(p.adj);
    if (p.text) setText(p.text);
    setAiNote("Preset applied: " + p.name + " (" + p.filter + ")");
  }
  function applyPromptEdit() {
    const res = parseAiPrompt(aiPrompt);
    const applied = [];
    if (res.filter) { setFilter(res.filter); applied.push("Filter: " + res.filter); }
    if (res.adj) { setAdj(res.adj); applied.push("Adjust updated"); }
    if (res.overlayText) { setText(res.overlayText); applied.push('Text: "' + res.overlayText + '"'); }
    if (!applied.length) {
      setFilter("Vivid");
      setAdj([106, 112, 132, 6]);
      if (aiPrompt.trim()) setText(aiPrompt.trim().slice(0, 120));
      setAiNote("AI auto-style applied");
    } else {
      setAiNote("Applied: " + applied.join(" • "));
    }
  }
  async function runAiEdit() {
    const isImg = !isVideo && curFile && curFile.type && curFile.type.startsWith("image/");
    if (!isImg) return applyPromptEdit();           // video par sirf filter-style
    if (!aiPrompt.trim() || aiBusy) return setAiNote("Pehle prompt likho");
    setAiBusy(true); setAiNote("AI edit kar raha hai…");
    try {
      setCurFile(await aiEditFile(curFile, aiPrompt, token));
      setAiNote("AI edit ho gaya ✓");
    } catch (e) {
      if (e.status === 503) {
        applyPromptEdit();
        setCurFile(await applyAiPromptToImageFile(curFile, aiPrompt));
        setAiNote("AI key set nahi hai — sirf filter-style laga");
      } else setAiNote(e.message);
    }
    setAiBusy(false);
  }



  function next() {
    if (ii + 1 < g.items.length) setIi(ii + 1);
    else if (gi + 1 < groups.length) { setGi(gi + 1); setIi(0); }
    else onClose();
  }
  const st = mstyle(it.filter, it.adj);
  return (
    <div className="sview" onClick={next}>
      <div className="sbars">{g.items.map((_, k) => <i key={k} className={k <= ii ? "on" : ""} />)}</div>
      <div className="shead">
        <Avatar name={g.username} ver={g.photoVer} token={token} />
        <Name u={g.username} />
        <button onClick={e => { e.stopPropagation(); onClose(); }} aria-label="Band karo">{RI.close}</button>
      </div>
      <div className="stage">
        <div className={"sfx" + (it.template ? " tpl-" + it.template : "")}>
          {it.type === "video"
            ? <video key={it.id} src={playUrl(it.url, it.trim)} style={st} autoPlay playsInline muted={!!it.music} onEnded={next} />
            : <img key={it.id} src={it.url} style={st} alt="" />}
          {it.draw && <img className="sdraw" src={it.draw} alt="" />}
          {it.location && <div className="sloc">📍 {it.location}</div>}
          {it.text && <div className={"stext ts-" + (it.textStyle || "classic")}>{it.text}</div>}
          {it.sticker && <div className="ssticker">{it.sticker}</div>}
          {it.mention && <div className="smention">@{it.mention}</div>}
          {it.poll && it.poll.q && (
            <div className="spoll" onClick={e => e.stopPropagation()}>
              <b>{it.poll.q}</b>
              <div className="spoll-opts">
                {(it.poll.opts || []).map((op, idx) => <span key={idx} className="spoll-opt">{op}</span>)}
              </div>
            </div>
          )}
          {it.caption && <div className="scap">{it.caption}</div>}
          {it.music && <audio key={"a" + it.id} src={resolveAudioSrc(it.music.url, it.music.name)} autoPlay loop />}
          {it.music && <div className="mchip">🎵 {it.music.name}</div>}
          {it.audience === "close" && <div className="cflabel">⭐ Close friends</div>}
        </div>
      </div>
      {it.mine && (
        <div className="sowner" onClick={e => e.stopPropagation()}>
          <button className="sviews" onClick={() => setSheet(true)}>{RI.eye}<b>{viewers ? viewers.length : "…"}</b><span>dekha</span></button>
          <button className="sdel" onClick={delStory} aria-label="Story delete karo">{RI.trash}<span>Delete</span></button>
        </div>
      )}
      {sheet && (
        <div className="svsheet" onClick={e => e.stopPropagation()}>
          <header><b>Story kisne dekhi ({viewers ? viewers.length : 0})</b><button className="ghost" onClick={() => setSheet(false)} aria-label="Band karo">{RI.close}</button></header>
          <div className="svlist">
            {!viewers && <p className="muted small">Load ho raha hai…</p>}
            {viewers && !viewers.length && <p className="muted small">Abhi kisi ne nahi dekhi.</p>}
            {(viewers || []).map(v => (
              <div key={v.username} className="svrow"><Avatar name={v.username} ver={v.photoVer} token={token} /><span className="shname"><Name u={v.username} /></span><small>{fmt(v.t)}</small></div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ReelCard({ r, session, go, onUpdate, onDelete }) {
  const vr = useRef(null), ar = useRef(null);
  const [playing, setPlaying] = useState(false);
  const vPlay = () => { if (ar.current && vr.current) { ar.current.currentTime = vr.current.currentTime % (ar.current.duration || 1e9); ar.current.play().catch(() => {}); } };
  const vPause = () => { if (ar.current) ar.current.pause(); };
  const vTime = () => { if (ar.current && vr.current && vr.current.currentTime < 0.3 && ar.current.currentTime > 1) ar.current.currentTime = 0; };
  const toggleMusic = () => { if (!ar.current) return; if (playing) ar.current.pause(); else ar.current.play().catch(() => {}); setPlaying(!playing); };
  useEffect(() => { call("/reel/view", { reel: r.id }, session.token).then(d => onUpdate(r.id, { views: d.views })).catch(() => {}); }, [r.id]);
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
      <div className={"rmedia" + (r.template ? " tpl-" + r.template : "")}>
        {r.kind === "photo"
          ? <img src={r.url} style={mstyle(r.filter, r.adj)} alt={r.title} />
          : <video ref={vr} src={playUrl(r.url, r.trim)} style={mstyle(r.filter, r.adj)} controls playsInline loop preload="metadata"
              muted={!!r.music} onPlay={vPlay} onPause={vPause} onTimeUpdate={vTime} />}
        {r.location && <div className="sloc">📍 {r.location}</div>}
        {r.text && <div className={"stext ts-" + (r.textStyle || "classic")}>{r.text}</div>}
        {r.sticker && <div className="ssticker">{r.sticker}</div>}
        {r.poll && r.poll.q && (
          <div className="spoll">
            <b>{r.poll.q}</b>
            <div className="spoll-opts">
              {(r.poll.opts || []).map((op, idx) => <span key={idx} className="spoll-opt">{op}</span>)}
            </div>
          </div>
        )}
        {r.music && <audio ref={ar} src={resolveAudioSrc(r.music.url, r.music.name)} loop />}
        {r.music && <div className="mchip">🎵 {r.music.name}</div>}
        {r.music && r.kind === "photo" && <button className="mplay" onClick={toggleMusic}>{playing ? "⏸" : "▶"} 🎵</button>}
      </div>
      <div className="rbody">
        <b>{r.title}</b>
        {r.desc && <p className="rdesc">{linkify(r.desc)}</p>}
        <p className="rdesc rviewline">👁 {r.hideCounts ? "Views" : (r.views || 0) + " views"}</p>
        <div className="racts">
          <button className={r.mine === 1 ? "on" : ""} onClick={() => react(1)}>👍 {r.hideCounts ? "" : r.likes}</button>
          <button className={r.mine === -1 ? "on" : ""} onClick={() => react(-1)}>👎 {r.hideCounts ? "" : r.dislikes}</button>
          <button onClick={toggle}>💬 {r.hideCounts ? "" : r.comments}</button>
          {!r.noShare && <button onClick={share}>↗ Share</button>}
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

// ---------- Instagram jaisa Reels feed: poori screen, upar-neeche swipe, ek ke baad ek ----------
const RI = {
  up: svg(<path d="M7 11v9H4v-9zM7 11l4-8c1.7 0 2.6 1.3 2.2 3L12.7 9H19a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.6 20H7" />),
  down: svg(<path d="M7 13V4H4v9zM7 13l4 8c1.7 0 2.6-1.3 2.2-3l-.5-3H19a2 2 0 0 0 2-2.4l-1.4-7A2 2 0 0 0 17.6 4H7" />),
  chat: svg(<path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12z" />),
  send: svg(<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />),
  trash: svg(<><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>),
  vol: svg(<><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>),
  mute: svg(<><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M17 9l5 6M22 9l-5 6" /></>),
  back: svg(<path d="M15 5l-7 7 7 7" />),
  close: svg(<path d="M6 6l12 12M18 6L6 18" />),
  eye: svg(<><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  userplus: svg(<><circle cx="9" cy="8" r="4" /><path d="M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6" /></>),
  gear: svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>),
  user: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>),
  at: svg(<><circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" /></>),
  info: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>),
  link: svg(<><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></>),
  image: svg(<><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-9 9" /></>),
  gender: svg(<><circle cx="10" cy="14" r="5" /><path d="M14 10l6-6M15 4h5v5" /></>),
  cam: svg(<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>),
  check: svg(<path d="M5 12.5l4.5 4.5L19 7" />),
  chev: svg(<path d="M9 5l7 7-7 7" />),
  pen: svg(<path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3" />),
};
const reelLink = r => location.origin + "/?reel=" + r.id;
function ShareSheet({ session, reel, onClose }) {
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState("");
  const [sent, setSent] = useState({});
  const [err, setErr] = useState("");
  useEffect(() => {
    (async () => {
      const seen = new Map();
      const add = (u, ver) => { if (u && u !== session.username && !seen.has(u)) seen.set(u, ver || 0); };
      try { (await call("/chats", {}, session.token)).chats.forEach(c => add(c.with, c.photoVer)); } catch {}
      try { (await call("/friends", {}, session.token)).users.forEach(c => add(c.username, c.photoVer)); } catch {}
      try { (await call("/follow/list", { username: session.username, type: "following" }, session.token)).users.forEach(c => add(c.username, c.photoVer)); } catch {}
      setUsers([...seen].map(([username, photoVer]) => ({ username, photoVer })));
    })();
  }, []);
  async function sendTo(u) {
    setErr(""); setSent(m => ({ ...m, [u]: "…" }));
    try {
      await call("/send", { to: u, text: "🎬 " + reel.title + " — @" + reel.user + "\n" + reelLink(reel) }, session.token);
      setSent(m => ({ ...m, [u]: "ok" }));
    } catch (e) { setSent(m => { const n = { ...m }; delete n[u]; return n; }); setErr(u + ": " + e.message); }
  }
  function other() {
    const link = reelLink(reel), msg = "🎬 " + reel.title + " — @" + reel.user + " (Blue Premium)";
    if (navigator.share) navigator.share({ title: reel.title, text: msg, url: link }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(msg + "\n" + link).then(() => setErr("Link copy ho gaya")).catch(() => {});
  }
  const list = (users || []).filter(u => u.username.includes(q.trim().toLowerCase()));
  return (
    <div className="shsheet">
      <header><b>Dost ko bhejo</b><button className="ghost" onClick={onClose} aria-label="Band karo">{RI.close}</button></header>
      <div className="shsearch"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Dost ka username dhundo…" /></div>
      <div className="shlist">
        {!users && <p className="muted small">Dost load ho rahe hain…</p>}
        {users && !list.length && <p className="muted small">{users.length ? "Koi nahi mila." : "Abhi koi dost nahi. Pehle kisi ko follow karo ya chat shuru karo."}</p>}
        {list.map(u => (
          <div key={u.username} className="shrow">
            <Avatar name={u.username} ver={u.photoVer} token={session.token} />
            <span className="shname"><Name u={u.username} /></span>
            <button className={"shbtn" + (sent[u.username] === "ok" ? " done" : "")} disabled={!!sent[u.username]} onClick={() => sendTo(u.username)}>
              {sent[u.username] === "ok" ? "Bheja ✓" : sent[u.username] ? "…" : "Bhejo"}
            </button>
          </div>
        ))}
      </div>
      {err && <div className="rerr shabs">{err}</div>}
      <button className="shother" onClick={other}>{RI.send} Dusre apps me share karo</button>
    </div>
  );
}

function ReelSlide({ r, near, active, muted, setMuted, session, go, onUpdate, onDelete }) {
  const vr = useRef(null), ar = useRef(null);
  const [paused, setPaused] = useState(false);
  const [heart, setHeart] = useState(false);
  const [pct, setPct] = useState(0);
  const [open, setOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [longDesc, setLongDesc] = useState(false);
  const [cm, setCm] = useState(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const lastTap = useRef(0), tapT = useRef(0);
  const loaded = !!(r && r.user);
  const isVid = loaded && r.kind !== "photo";
  const hasMusic = loaded && !!r.music;

  // Jo reel screen par hai wahi chale, baaki ruk jaayein
  useEffect(() => {
    if (!loaded) return;
    const v = vr.current, a = ar.current;
    if (active) {
      setPaused(false);
      if (v) {
        v.currentTime = 0;
        v.muted = muted || hasMusic;
        v.play().catch(() => { v.muted = true; setMuted(true); v.play().catch(() => {}); });
      }
      if (a && !isVid) { a.muted = muted; a.currentTime = 0; a.play().catch(() => {}); }
    } else {
      if (v) v.pause();
      if (a) a.pause();
      setOpen(false); setShareOpen(false);
    }
  }, [active, near, loaded]);
  const viewed = useRef(false);
  useEffect(() => {
    if (!active || !loaded || viewed.current) return;
    viewed.current = true;
    call("/reel/view", { reel: r.id }, session.token).then(d => onUpdate(r.id, { views: d.views })).catch(() => {});
  }, [active, loaded]);
  useEffect(() => {
    if (vr.current) vr.current.muted = muted || hasMusic;
    if (ar.current) ar.current.muted = muted;
  }, [muted, near, hasMusic]);

  const vPlay = () => { if (ar.current && vr.current) { ar.current.currentTime = vr.current.currentTime % (ar.current.duration || 1e9); ar.current.play().catch(() => {}); } };
  const vPause = () => { if (ar.current) ar.current.pause(); };
  const vTime = () => {
    const v = vr.current; if (!v) return;
    if (v.duration) setPct(v.currentTime / v.duration * 100);
    if (ar.current && v.currentTime < 0.3 && ar.current.currentTime > 1) ar.current.currentTime = 0;
  };
  function togglePlay() {
    const m = vr.current || ar.current; if (!m) return;
    if (m.paused) { m.play().catch(() => {}); setPaused(false); } else { m.pause(); setPaused(true); }
  }
  async function react(v) {
    try { onUpdate(r.id, (await call("/reel/react", { reel: r.id, v: r.mine === v ? 0 : v }, session.token)).reel); } catch (e) { setErr(e.message); }
  }
  function tap() {   // 1 tap = pause/play, double tap = like
    const now = Date.now();
    if (now - lastTap.current < 300) {
      clearTimeout(tapT.current); lastTap.current = 0;
      if (r.mine !== 1) react(1);
      setHeart(true); setTimeout(() => setHeart(false), 700);
      return;
    }
    lastTap.current = now;
    tapT.current = setTimeout(togglePlay, 300);
  }
  async function loadCm() { try { setCm((await call("/reel/comments", { reel: r.id }, session.token)).comments); } catch {} }
  function toggleCm() { setShareOpen(false); setOpen(o => !o); if (!cm) loadCm(); }
  async function addCm(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    try { await call("/reel/comment", { reel: r.id, text: t }, session.token); onUpdate(r.id, { comments: r.comments + 1 }); loadCm(); } catch (e) { setErr(e.message); }
  }
  function share() {
    const msg = "🎬 " + r.title + " — @" + r.user + " (Blue Premium)";
    if (navigator.share) navigator.share({ title: r.title, text: msg }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(msg).then(() => setErr("Copy ho gaya")).catch(() => {});
  }
  async function del() {
    if (!confirm("Ye reel delete karni hai?")) return;
    await call("/reel/delete", { reel: r.id }, session.token).catch(() => {});
    onDelete(r.id);
  }

  if (!loaded) return <section className="rslide"><div className="rinner rempty">{r.gone ? "Ye reel ab nahi hai" : "…"}</div></section>;
  return (
    <section className="rslide" data-id={r.id}>
      <div className="rinner">
        <div className={"rmedia rfill" + (r.template ? " tpl-" + r.template : "")} onClick={tap}>
          {!near
            ? <img src={thumbOf(r.url, r.kind)} alt="" style={mstyle(r.filter, r.adj)} />
            : isVid
              ? <video ref={vr} src={playUrl(r.url, r.trim)} style={mstyle(r.filter, r.adj)} loop playsInline preload={active ? "auto" : "metadata"}
                  poster={thumbOf(r.url, r.kind)} onPlay={vPlay} onPause={vPause} onTimeUpdate={vTime} />
              : <img src={r.url} style={mstyle(r.filter, r.adj)} alt={r.title} />}
          {r.location && <div className="sloc">📍 {r.location}</div>}
          {r.text && <div className={"stext ts-" + (r.textStyle || "classic")}>{r.text}</div>}
          {r.sticker && <div className="ssticker">{r.sticker}</div>}
          {r.poll && r.poll.q && (
            <div className="spoll"><b>{r.poll.q}</b>
              <div className="spoll-opts">{(r.poll.opts || []).map((op, idx) => <span key={idx} className="spoll-opt">{op}</span>)}</div>
            </div>
          )}
          {near && hasMusic && <audio ref={ar} src={resolveAudioSrc(r.music.url, r.music.name)} loop />}
        </div>
        {paused && <div className="rpause"><svg viewBox="0 0 24 24" width="38" height="38" fill="#fff"><path d="M8 5v14l11-7z"/></svg></div>}
        {heart && <div className="rheart"><svg viewBox="0 0 24 24" width="84" height="84" fill="#ff3b6b"><path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z"/></svg></div>}
        <div className="rshade" />
        <div className="rside">
          <button className={r.mine === 1 ? "on" : ""} onClick={() => react(1)} aria-label="Like"><span className="gi">{RI.up}</span><small>{r.hideCounts ? "" : r.likes}</small></button>
          <button className={r.mine === -1 ? "on" : ""} onClick={() => react(-1)} aria-label="Dislike"><span className="gi">{RI.down}</span><small>{r.hideCounts ? "" : r.dislikes}</small></button>
          <button onClick={toggleCm} aria-label="Comments"><span className="gi">{RI.chat}</span><small>{r.hideCounts ? "" : r.comments}</small></button>
          {!r.noShare && <button onClick={() => { setOpen(false); setShareOpen(true); }} aria-label="Share"><span className="gi">{RI.send}</span><small>Share</small></button>}
          {r.user === session.username && <button onClick={del} aria-label="Delete"><span className="gi">{RI.trash}</span></button>}
        </div>
        <div className="rinfo">
          <button className="ruser" onClick={() => go({ type: "profile", user: r.user })}>
            <Avatar name={r.user} ver={r.photoVer} token={session.token} /><Name u={r.user} />
          </button>
          <b className="rt">{r.title}</b>
          {r.desc && <div className={"rd" + (longDesc ? " open" : "")} onClick={() => setLongDesc(v => !v)}>{linkify(r.desc)}</div>}
          <div className="rmusic rviews">{RI.eye}<span>{r.hideCounts ? "Views" : (r.views || 0) + " views"}</span></div>
          {hasMusic && <div className="rmusic">🎵 {r.music.name}</div>}
          {err && <div className="rerr">{err}</div>}
        </div>
        {isVid && <div className="rprog"><i style={{ width: pct + "%" }} /></div>}
        {shareOpen && <ShareSheet session={session} reel={r} onClose={() => setShareOpen(false)} />}
        {open && (
          <div className="rsheet">
            <header><b>Comments</b><button className="ghost" onClick={() => setOpen(false)} aria-label="Band karo">{RI.close}</button></header>
            <div className="cms">
              {(cm || []).map(c => <p key={c.id}><b>{c.user}</b> {c.text}</p>)}
              {cm && !cm.length && <p className="muted small">Pehla comment likho.</p>}
            </div>
            <form onSubmit={addCm} className="cmform"><input value={text} maxLength={300} placeholder="Comment likho…" onChange={e => setText(e.target.value)} /><button>Bhejo</button></form>
          </div>
        )}
      </div>
    </section>
  );
}

// ---------- Ads ----------
function adEvent(token, id, type) { call("/ads/event", { ad: id, type }, token).catch(() => {}); }
const adFrame = html => '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#fff;font-family:sans-serif}</style></head><body>' + html + '</body></html>';
function AdCard({ ad, token }) {
  const ref = useRef(null), sent = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || sent.current) return;
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting && !sent.current) { sent.current = true; adEvent(token, ad.id, "view"); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [ad.id]);
  const open = () => { if (ad.link) { adEvent(token, ad.id, "click"); window.open(ad.link, "_blank", "noopener,noreferrer"); } };
  return (
    <div className="adcard" ref={ref}>
      <span className="adtag">Sponsored</span>
      {ad.html
        ? <iframe className="adframe" title="ad" style={{ height: (ad.h || 280) + "px" }} sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" src={"/adframe/" + ad.id} />
        : <>
            {ad.media && (ad.kind === "video" ? <video src={ad.media} muted loop playsInline autoPlay onClick={open} /> : <img src={ad.media} alt={ad.title} onClick={open} />)}
            <div className="adbody"><b>{ad.title}</b>{ad.text && <p>{ad.text}</p>}{ad.link && <button onClick={open}>{ad.cta || "Dekho"}</button>}</div>
          </>}
    </div>
  );
}
function AdSlide({ ad, active, near, token }) {
  const sent = useRef(false), vr = useRef(null);
  useEffect(() => {
    if (active && !sent.current) { sent.current = true; adEvent(token, ad.id, "view"); }
    if (vr.current) { if (active) vr.current.play().catch(() => {}); else vr.current.pause(); }
  }, [active]);
  const open = () => { if (ad.link) { adEvent(token, ad.id, "click"); window.open(ad.link, "_blank", "noopener,noreferrer"); } };
  return (
    <section className="rslide">
      <div className="rinner adslide">
        <span className="adtag big">Sponsored</span>
        {ad.html
          ? (near ? <div className="adwhite"><iframe className="adframe tall" title="ad" style={{ height: Math.min((ad.h || 280) + 40, 600) + "px" }} sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" src={"/adframe/" + ad.id} /></div> : null)
          : <>
              {ad.media && (ad.kind === "video"
                ? <video ref={vr} src={near ? ad.media : undefined} muted loop playsInline onClick={open} />
                : <img src={near ? ad.media : undefined} alt={ad.title} onClick={open} />)}
              <div className="rshade" />
              <div className="adinfo"><b>{ad.title}</b>{ad.text && <p>{ad.text}</p>}{ad.link && <button onClick={open}>{ad.cta || "Dekho"}</button>}</div>
            </>}
      </div>
    </section>
  );
}
function AdsManager({ token }) {
  const blank = { id: "", title: "", text: "", media: "", kind: "image", link: "", cta: "Dekho", html: "", placement: "both", active: true, h: 280 };
  const [ads, setAds] = useState(null);
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (k, v) => setF(o => ({ ...o, [k]: v }));
  const load = () => call("/ads/admin/list", {}, token).then(d => setAds(d.ads)).catch(e => setMsg(e.message));
  useEffect(() => { load(); }, []);
  async function up(e) {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    setBusy(true); setMsg("Upload ho raha hai…");
    try { const kind = file.type.startsWith("video") ? "video" : "image"; set("media", await cloudUpload(file, kind)); set("kind", kind); setMsg("Upload ho gaya ✓"); }
    catch (er) { setMsg(er.message); }
    setBusy(false);
  }
  async function save() {
    setBusy(true); setMsg("");
    try { await call("/ads/admin/save", f, token); setF(blank); setMsg("Ad save ho gaya ✓"); load(); } catch (er) { setMsg(er.message); }
    setBusy(false);
  }
  async function toggle(ad) { await call("/ads/admin/save", { ...ad, active: !ad.active }, token).catch(() => {}); load(); }
  async function del(ad) { if (!confirm("Ye ad delete karna hai?")) return; await call("/ads/admin/delete", { id: ad.id }, token).catch(() => {}); load(); }
  return (
    <div className="admgr">
      <p className="muted small">Ad Reels ke beech aur Home chat list me "Sponsored" likh kar dikhta hai. Ya to apna ad (photo/video + link) banao, ya kisi ad network ka code neeche paste karo.</p>
      <div className="adform">
        <h4>{f.id ? "Ad edit karo" : "Naya ad"}</h4>
        <input placeholder="Title (jaise: Diwali Sale 50% off)" maxLength={80} value={f.title} onChange={e => set("title", e.target.value)} />
        <input placeholder="Chhota text (optional)" maxLength={160} value={f.text} onChange={e => set("text", e.target.value)} />
        <div className="adrow"><input placeholder="Photo/video ka link (https://…)" value={f.media} onChange={e => set("media", e.target.value)} />
          <label className="mini alt">Upload<input type="file" accept="image/*,video/*" hidden disabled={busy} onChange={up} /></label></div>
        <input placeholder="Tap karne par kahan jaye (https://…)" value={f.link} onChange={e => set("link", e.target.value)} />
        <div className="adrow"><input placeholder="Button ka text" maxLength={20} value={f.cta} onChange={e => set("cta", e.target.value)} />
          <select value={f.placement} onChange={e => set("placement", e.target.value)}><option value="both">Reels + Home</option><option value="reels">Sirf Reels</option><option value="home">Sirf Home</option></select></div>
        <textarea rows={4} placeholder="Ya ad network ka code yahan paste karo (AdSense / Adsterra / Monetag…) — optional" value={f.html} onChange={e => set("html", e.target.value)} />
        <div className="adrow"><input type="number" min="50" max="700" placeholder="Ad ki ooncha'i (px): 300x250 ke liye 280" value={f.h} onChange={e => set("h", e.target.value)} /></div>
        <label className="adchk"><input type="checkbox" checked={f.active} onChange={e => set("active", e.target.checked)} /> Chalu rakho</label>
        {msg && <p className="muted small">{msg}</p>}
        <div className="adrow"><button className="mini" disabled={busy} onClick={save}>{f.id ? "Update karo" : "Ad save karo"}</button>{f.id && <button className="mini alt" onClick={() => { setF(blank); setMsg(""); }}>Cancel</button>}</div>
      </div>
      <h4>Aapke ads</h4>
      {ads === null && <p className="muted small">Load ho raha hai…</p>}
      {ads && !ads.length && <p className="muted small">Abhi koi ad nahi.</p>}
      {(ads || []).map(ad => (
        <div key={ad.id} className={"adrowitem" + (ad.active ? "" : " off")}>
          <div className="grow"><b>{ad.title || "(network code)"}</b>
            <small>{ad.placement === "both" ? "Reels + Home" : ad.placement === "reels" ? "Reels" : "Home"}{ad.html ? " • network code" : ""}{ad.active ? "" : " • band"}</small>
            <small>👁 {ad.views} dikha • 👆 {ad.clicks} tap • {ad.views ? Math.round(ad.clicks / ad.views * 1000) / 10 : 0}% CTR</small></div>
          <button className="mini alt" onClick={() => setF({ ...blank, ...ad })}>Edit</button>
          <button className="mini alt" onClick={() => toggle(ad)}>{ad.active ? "Band" : "Chalu"}</button>
          <button className="mini alt" onClick={() => del(ad)}>🗑</button>
        </div>
      ))}
    </div>
  );
}

function interleaveAds(list, from, ads, seed) {
  if (!ads || !ads.length) return list;
  const out = []; let n = seed || 0;
  list.forEach((z, i) => { out.push(z); if (i >= from && (i + 1) % 4 === 0) { out.push({ id: "adslot-" + n, ad: ads[n % ads.length] }); n++; } });
  return out;
}
function ReelFeed(props) {
  const [ads, setAds] = useState(null);
  useEffect(() => { call("/ads/list", { where: "reels" }, props.session.token).then(d => setAds(d.ads)).catch(() => setAds([])); }, []);
  if (ads === null) return <div className="rfeed rwait" />;
  return <ReelFeedInner {...props} ads={ads} />;
}
function ReelFeedInner({ session, items: init, start, more, onBack, go, ads }) {
  const [items, setItems] = useState(() => interleaveAds(init.map(z => typeof z === "string" ? { id: z } : z), start || 0, ads, 0));
  const adSeed = useRef(100);
  const [active, setActive] = useState(start || 0);
  const [muted, setMuted] = useState(false);
  const box = useRef(null), busy = useRef(new Set()), done = useRef(!more), cur = useRef(items);
  cur.current = items;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (start) el.scrollTop = start * el.clientHeight;
    el.focus();
  }, []);
  function onScroll() {
    const el = box.current;
    if (!el || !el.clientHeight) return;
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== active) setActive(i);
  }
  useEffect(() => {   // paas ki reels ka data pehle se le aao, aakhir ke paas naya feed
    for (let i = Math.max(0, active - 1); i <= active + 2 && i < items.length; i++) {
      const it = items[i];
      if (it.ad || it.user || it.gone || busy.current.has(it.id)) continue;
      busy.current.add(it.id);
      call("/reel/get", { id: it.id }, session.token)
        .then(d => setItems(l => l.map(z => z.id === it.id ? d.reel : z)))
        .catch(() => setItems(l => l.map(z => z.id === it.id ? { ...z, gone: true } : z)));
    }
    if (!done.current && active >= items.length - 3 && !busy.current.has("more")) {
      busy.current.add("more");
      const last = [...items].reverse().find(z => z.t);
      call("/reel/feed", { before: last ? last.t : undefined }, session.token).then(d => {
        const have = new Set(cur.current.map(z => z.id));
        const fresh = d.reels.filter(z => !have.has(z.id));
        if (!fresh.length) done.current = true;
        else setItems(l => [...l, ...interleaveAds(fresh.filter(z => !l.some(y => y.id === z.id)), 0, ads, (adSeed.current += 50))]);
      }).catch(() => { done.current = true; }).finally(() => busy.current.delete("more"));
    }
  }, [active, items.length]);
  function key(e) {
    const el = box.current;
    if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); el.scrollBy({ top: el.clientHeight, behavior: "smooth" }); }
    else if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); el.scrollBy({ top: -el.clientHeight, behavior: "smooth" }); }
    else if (e.key === "Escape") onBack();
  }
  const update = (id, patch) => setItems(l => l.map(z => z.id === id ? { ...z, ...patch } : z));
  const remove = id => { const rest = cur.current.filter(z => z.id !== id); if (!rest.length) onBack(); else setItems(rest); };
  return (
    <>
      <div className="rfeed" ref={box} onScroll={onScroll} tabIndex={0} onKeyDown={key}>
        {items.map((r, i) => r.ad ? <AdSlide key={r.id} ad={r.ad} active={i === active} near={Math.abs(i - active) <= 1} token={session.token} /> : (
          <ReelSlide key={r.id} r={r} near={Math.abs(i - active) <= 1} active={i === active} muted={muted} setMuted={setMuted}
            session={session} go={go} onUpdate={update} onDelete={remove} />
        ))}
      </div>
      <button className="rback" onClick={onBack} aria-label="Wapas">{RI.back}</button>
      <button className="rmute" onClick={() => setMuted(m => !m)} aria-label="Awaaz">{muted ? RI.mute : RI.vol}</button>
    </>
  );
}

const COLORS = ["#ffffff", "#000000", "#ff3b30", "#ffcc00", "#34c759", "#0a84ff", "#bf5af2"];
const ADJ0 = [100, 100, 100, 0];
const SLIDERS = [["Brightness", 0, 50, 150], ["Contrast", 1, 50, 150], ["Saturation", 2, 0, 200], ["Warmth", 3, 0, 60]];

// ---------- AI image edit: photo + prompt -> nayi photo ----------
function shrinkForAi(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let out = c.toDataURL("image/jpeg", 0.85);
      if (out.length > 600000) out = c.toDataURL("image/jpeg", 0.6);
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Ye photo khul nahi paayi")); };
    img.src = url;
  });
}
async function aiEditFile(file, prompt, token) {
  const image = await shrinkForAi(file);
  const d = await call("/ai/image", { image, prompt }, token);
  const blob = await (await fetch(d.image)).blob();
  return new File([blob], "ai-edit." + (blob.type.includes("png") ? "png" : "jpg"), { type: blob.type || "image/png" });
}

const AI_IDEAS = ["Background sunset wala karo", "Cartoon style me badlo", "Photo ko black & white karo", "Background blur karo", "Sunglasses laga do"];
function AIStudio({ token, onClose, onUse }) {
  const [orig, setOrig] = useState(null);
  const [cur, setCur] = useState(null);
  const [curUrl, setCurUrl] = useState("");
  const [origUrl, setOrigUrl] = useState("");
  const [showOrig, setShowOrig] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const inp = useRef(null);
  useEffect(() => { if (!orig) { setOrigUrl(""); return; } const u = URL.createObjectURL(orig); setOrigUrl(u); return () => URL.revokeObjectURL(u); }, [orig]);
  useEffect(() => { if (!cur) { setCurUrl(""); return; } const u = URL.createObjectURL(cur); setCurUrl(u); return () => URL.revokeObjectURL(u); }, [cur]);
  function pick(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return setErr("AI edit ke liye photo chuno");
    setErr(""); setNote(""); setOrig(f); setCur(f);
  }
  async function run() {
    const q = prompt.trim();
    if (!cur || !q || busy) return;
    setBusy(true); setErr(""); setNote("");
    try {
      setCur(await aiEditFile(cur, q, token));
      setNote("Ho gaya ✓ — pasand na aaye to dusra prompt likho (edit isi photo par chalega)");
    } catch (e) {
      if (e.status === 503) {
        // Server par AI key nahi: purane tareeke se sirf filter-style lagao
        setCur(await applyAiPromptToImageFile(cur, q));
        setNote("AI key set nahi hai, isliye sirf filter-style laga");
      } else setErr(e.message);
    }
    setBusy(false);
  }
  const shown = showOrig && origUrl ? origUrl : curUrl;
  return (
    <div className="aistudio">
      <input ref={inp} type="file" accept="image/*" hidden onChange={pick} />
      <div className="cs-head">
        <button className="cs-round" onClick={onClose} aria-label="Band karo">{RI.close}</button>
        <b>✨ AI Image Edit</b>
        <span className="cs-round ghosted" />
      </div>
      <div className="ais-stage">
        {shown ? (
          <>
            <img src={shown} alt="" />
            {busy && <div className="ais-busy"><i /><i /><i /><span>AI edit kar raha hai…</span></div>}
            {cur !== orig && <button className="ais-orig"
              onPointerDown={() => setShowOrig(true)} onPointerUp={() => setShowOrig(false)} onPointerLeave={() => setShowOrig(false)}>Original dekho (dabaye rakho)</button>}
          </>
        ) : (
          <button className="ais-pick" onClick={() => inp.current.click()}><span>📷</span><b>Photo chuno</b><small>Phir likho ki usme kya badalna hai</small></button>
        )}
      </div>
      {cur && (
        <div className="ais-ctl">
          <div className="ais-ideas">{AI_IDEAS.map(i => <button key={i} onClick={() => setPrompt(i)}>{i}</button>)}</div>
          <div className="ais-row">
            <textarea rows={2} value={prompt} maxLength={300} disabled={busy} placeholder='Kya badalna hai? jaise "background me pahad aur badal laga do"'
              onChange={e => setPrompt(e.target.value)} />
            <button className="ais-go" disabled={busy || !prompt.trim()} onClick={run}>{busy ? "…" : "✨ Edit"}</button>
          </div>
          {err && <div className="err">{err}</div>}
          {note && !err && <div className="ainote">{note}</div>}
          <div className="ais-acts">
            <button disabled={busy} onClick={() => inp.current.click()}>📷 Doosri photo</button>
            {cur !== orig && <button disabled={busy} onClick={() => { setCur(orig); setNote(""); }}>↺ Original</button>}
            <button className="ais-use" disabled={busy} onClick={() => onUse(cur)}>Aage badho ➜</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Music library (Create screen aur editor dono mein) ----------
function MusicPicker({ token, selected, onSelect, onClose, full }) {
  const [mq, setMq] = useState("");
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [prev, setPrev] = useState("");
  async function search(q) {
    setErr("");
    try { setList((await call("/music/search", { q }, token)).tracks); } catch (e) { setErr(e.message); setList([]); }
  }
  useEffect(() => { search(""); }, []);
  const [tab, setTab] = useState("all");
  const shown = (list || []).filter(t => tab === "all" || (tab === "community" ? t.community : !t.community));
  return (
    <div className={"musicpanel" + (full ? " full" : "")}>
      <div className="mhead">
        <input value={mq} placeholder="Gaana ya artist search karo…" autoFocus={!!full}
          onChange={e => setMq(e.target.value)} onKeyDown={e => e.key === "Enter" && search(mq)} />
        <button onClick={() => search(mq)}>Search</button>
        <button onClick={() => { setPrev(""); onClose(); }}>{full ? "✕" : "Done"}</button>
      </div>
      {full && <p className="muted small mnote">Music library se gaana chuno, phir apni photo/video chunna hoga.</p>}
      <div className="mtabs">{[["all", "Sab"], ["community", "👥 Community"], ["lib", "Library"]].map(([k, n]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{n}</button>)}</div>
      {err && <p className="err">{err}</p>}
      <div className="mlist">
        {list === null && !err && <p className="muted small">Music library load ho rahi hai…</p>}
        {shown.map(t => {
          const sel = selected && selected.id === t.id;
          return (
            <div key={t.id} className="mrow">
              {t.image ? <img src={t.image} alt="" /> : <span className="mph">🎵</span>}
              <div className="grow"><b>{t.name}</b><small>{t.community ? "👥 Community • " + t.uses + " baar use" : t.artist}{t.community && t.artist ? " • " + t.artist : ""}</small></div>
              <button onClick={() => setPrev(prev === t.id ? "" : t.id)} aria-label="Preview">{prev === t.id ? "⏸" : "▶"}</button>
              <button className={sel ? "sel" : ""} onClick={() => { setPrev(""); onSelect(sel ? null : { id: t.id, url: t.audio, name: t.name, artist: t.artist }); }}>{sel ? "✓" : "Use"}</button>
            </div>
          );
        })}
        {list && !shown.length && !err && <p className="muted small">{tab === "community" ? "Abhi community me koi gaana nahi. Story/reel me gaana lagaoge to yahan aayega." : "Kuch nahi mila."}</p>}
      </div>
      {prev && <audio src={resolveAudioSrc((list || []).find(x => x.id === prev)?.audio, prev)} autoPlay onEnded={() => setPrev("")} />}
    </div>
  );
}

function StoryEditor({ file, isVideo, kind, token, me, onClose, onDone, initTool, initAud, initMusic, initTpl }) {
  const story = kind === "story";
  const [curFile, setCurFile] = useState(file);
  const [src, setSrc] = useState(() => URL.createObjectURL(file));
  useEffect(() => {
    const nextUrl = URL.createObjectURL(curFile);
    setSrc(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [curFile]);
  const [tool, setTool] = useState(initTool || null);
  const [text, setText] = useState(initTpl ? initTpl.text || "" : "");
  const [sticker, setSticker] = useState(initTpl ? initTpl.sticker || "" : "");
  const [mention, setMention] = useState("");
  const [caption, setCaption] = useState("");
  const [filter, setFilter] = useState(initTpl ? initTpl.filter : "Normal");
  const [adj, setAdj] = useState(initTpl ? initTpl.adj : ADJ0);
  const [music, setMusic] = useState(initMusic || null);
  const [vdur, setVdur] = useState(0);
  const [trim, setTrim] = useState(null);
  const [aud, setAud] = useState(initAud || "all");
  const [color, setColor] = useState("#ffffff");
  const [step, setStep] = useState("edit");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [aiFileInput, setAiFileInput] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [template, setTemplate] = useState(initTpl && initTpl.id !== "none" ? initTpl.id : "");
  const [textStyle, setTextStyle] = useState(initTpl ? initTpl.textStyle : "classic");
  const [location, setLocation] = useState("");
  const [locQuery, setLocQuery] = useState("");
  const [pollQ, setPollQ] = useState("");
  const [pollOpt1, setPollOpt1] = useState("Yes");
  const [pollOpt2, setPollOpt2] = useState("No");
  const [pollOpt3, setPollOpt3] = useState("");
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionList, setMentionList] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const cv = useRef(null), strokes = useRef([]), cur = useRef(null), vref = useRef(null);
  const adjStr = adj.join(",");
  const len = trim ? trim[1] - trim[0] : vdur;

  const pos = e => { const b = cv.current.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 360, (e.clientY - b.top) / b.height * 640]; };
  function redraw() {
    const g = cv.current.getContext("2d");
    g.clearRect(0, 0, 360, 640); g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = 6;
    strokes.current.forEach(s => { g.strokeStyle = s.c; g.beginPath(); s.p.forEach(([a, b], k) => k ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); });
  }
  const down = e => { if (tool !== "draw") return; cur.current = { c: color, p: [pos(e)] }; strokes.current.push(cur.current); redraw(); };
  const move = e => { if (!cur.current) return; cur.current.p.push(pos(e)); redraw(); };
  const up = () => { cur.current = null; };

  useEffect(() => {
    if (tool !== "mention") return;
    let active = true;
    const q = mentionQuery.trim().toLowerCase().replace(/^@/, "");
    call("/search", { q: q || "a" }, token)
      .then(d => { if (active) setMentionList((d.users || []).slice(0, 12)); })
      .catch(() => { if (active) setMentionList([]); });
    return () => { active = false; };
  }, [tool, mentionQuery, token]);


  function setStart(v) {
    if (!trim) return;
    const nv = Math.max(0, Math.min(v, trim[1] - 0.5));
    const end = kind === "reel" ? Math.min(trim[1], nv + 60) : trim[1];
    setTrim([nv, end]);
    if (vref.current) vref.current.currentTime = nv;
  }
  function setEnd(v) {
    if (!trim) return;
    const nv = Math.max(trim[0] + 0.5, Math.min(v, vdur || v));
    const st = kind === "reel" ? Math.max(trim[0], nv - 60) : trim[0];
    setTrim([st, nv]);
  }

  function next() {
    if (kind === "reel" && !(len > 0 && len <= 60.5)) return setErr("Reel 60 second se zyada nahi ho sakti. Trim se chhoti karo.");
    setErr(""); setStep("details");
  }
  async function share() {
    setBusy(true); setErr("");
    try {
      if (kind === "reel" && !title.trim()) throw new Error("Title likho");
      if (isVideo && curFile.size > 100 * 1024 * 1024) throw new Error("Video 100 MB se badi hai, chhoti video chuno");
      const url = isVideo ? await cloudUpload(curFile, "video") : await cloudUpload(await resizeImage(curFile, 1080), "image");
      const pollOpts = [pollOpt1, pollOpt2, pollOpt3].map(x => x.trim()).filter(Boolean).slice(0, 4);
      const pollObj = pollQ.trim() && pollOpts.length >= 2 ? { q: pollQ.trim().slice(0, 120), opts: pollOpts } : null;
      const base = { url, filter, adj: adjStr, music, text, sticker, trim: isVideo ? trim : null, template, textStyle, location, poll: pollObj };
      if (story) {
        const draw = strokes.current.length ? cv.current.toDataURL("image/png") : "";
        await call("/story/create", { ...base, type: isVideo ? "video" : "image", mention, caption, draw, audience: aud }, token);
      } else if (kind === "reel") {
        await call("/reel/create", { ...base, kind: "video", title, desc, duration: Math.ceil(len) }, token);
      } else {
        await call("/reel/create", { ...base, kind: "photo", title: desc }, token);
      }
      onDone();
    } catch (e) { setErr(e.message); setBusy(false); }
  }

  const TOOLS = [["ai", "🤖", "AI Edit"], ["template", "▣", "Template"], ["poll", "📊", "Poll"], ["location", "📍", "Location"], ["text", "Aa", "Text"], ["sticker", "😊", "Stickers"], ["fx", "✨", "Effects"], ["adjust", "◐", "Adjust"], ["music", "🎵", "Music"]];
  if (isVideo) TOOLS.push(["trim", "✂", "Trim"]);
  if (story) TOOLS.push(["mention", "@", "Mention"], ["draw", "✎", "Draw"]);
  const st = mstyle(filter, adjStr);

  if (step === "details") return (
    <div className="details">
      <TopBar title={kind === "reel" ? "Nayi reel" : "Nayi post"} onBack={() => setStep("edit")} />
      <div className="comp">
        {kind === "reel" && <input value={title} maxLength={80} placeholder="Title" onChange={e => setTitle(e.target.value)} />}
        <textarea value={desc} maxLength={500} rows={4} placeholder={kind === "reel" ? "Description (link bhi daal sakte ho)" : "Caption likho…"} onChange={e => setDesc(e.target.value)} />
        {music && <p className="muted small">🎵 {music.name} — {music.artist}</p>}
        <button disabled={busy} onClick={share}>{busy ? "Upload ho raha hai… ruko" : "Post karo"}</button>
        <div className="err">{err}</div>
      </div>
    </div>
  );

  return (
    <div className="edit">
      <div className="eframe">
        <div className={"sfx" + (kind === "post" ? " post" : "") + (template ? " tpl-" + template : "")}>
          {isVideo
            ? <video ref={vref} src={src} style={st} autoPlay loop muted playsInline
                onLoadedMetadata={e => { const d = e.target.duration; if (!Number.isFinite(d) || d <= 0) return; setVdur(d); setTrim([0, kind === "reel" ? Math.min(d, 60) : d]); }}
                onTimeUpdate={e => { if (trim && e.target.currentTime >= trim[1]) e.target.currentTime = trim[0]; }} />
            : <img src={src} style={st} alt="" />}
          {location && <div className="sloc">📍 {location}</div>}
          {text && <div className={"stext ts-" + (textStyle || "classic")}>{text}</div>}
          {sticker && <div className="ssticker">{sticker}</div>}
          {mention && <div className="smention">@{mention}</div>}
          {pollQ.trim() && (
            <div className="spoll">
              <b>{pollQ.trim()}</b>
              <div className="spoll-opts">
                {[pollOpt1, pollOpt2, pollOpt3].map(x => x.trim()).filter(Boolean).map((op, i) => <span key={i} className="spoll-opt">{op}</span>)}
              </div>
            </div>
          )}
          {music && <div className="mchip emchip">🎵 {music.name}</div>}
          {story && <canvas ref={cv} width="360" height="640" className={"dcv" + (tool === "draw" ? " on" : "")}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />}
          {story && tool !== "fx" && tool !== "draw" && tool !== "adjust" && tool !== "music" && tool !== "trim" && (
            <input className="capin" value={caption} maxLength={120} placeholder="Add a caption…" onChange={e => setCaption(e.target.value)} />
          )}
        </div>
        {music && tool !== "music" && <audio src={resolveAudioSrc(music.url, music.name)} autoPlay loop />}
        {tool === null && <button className="eback" onClick={onClose} aria-label="Wapas">{RI.back}</button>}
        {tool === null && (
          <div className="rtools">
            {TOOLS.map(([k, ic, lb]) => <button key={k} className="rt" onClick={() => setTool(k)}><span>{lb}</span><i>{ic}</i></button>)}
          </div>
        )}
        {tool === "draw" && (
          <div className="dtop">
            <button onClick={() => { strokes.current.pop(); redraw(); }}>↶</button>
            <div className="cols">{COLORS.map(k => <b key={k} className={color === k ? "on" : ""} style={{ background: k }} onClick={() => setColor(k)} />)}</div>
            <button onClick={() => setTool(null)}>Done</button>
          </div>
        )}
        {tool === "text" && (
          <div className="aipanel">
            <div className="aihead">
              <b>Aa Text & Style</b>
              <button type="button" className="fxdone" onClick={() => setTool(null)}>Done</button>
            </div>
            <div className="aipresets">
              {TEXT_STYLES.map(([k, lb]) => (
                <button key={k} type="button" className={"aipill" + (textStyle === k ? " on" : "")} onClick={() => setTextStyle(k)}>{lb}</button>
              ))}
            </div>
            <input autoFocus maxLength={120} placeholder="Text likho…" value={text} onChange={e => setText(e.target.value)} />
          </div>
        )}
        {tool === "mention" && (
          <div className="aipanel">
            <div className="aihead">
              <b>@ Dost Ki ID Search Karo</b>
              <button type="button" className="fxdone" onClick={() => setTool(null)}>Done</button>
            </div>
            <input autoFocus maxLength={20} autoCapitalize="none" placeholder="Dost ki ID / username search karo…"
              value={mentionQuery || mention}
              onChange={e => {
                const clean = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "");
                setMentionQuery(clean);
                setMention(clean);
              }} />
            <div className="aipresets">
              {mentionList.map(u => (
                <button key={u.username} type="button" className={"aipill" + (mention === u.username ? " on" : "")}
                  onClick={() => { setMention(u.username); setMentionQuery(u.username); setTool(null); }}>
                  @{u.username}
                </button>
              ))}
            </div>
          </div>
        )}
        {tool === "sticker" && (
          <div className="stkpanel">
            <div className="stkgrid">{[...new Set([...STICKERS, ...EXTRA_STICKERS])].map(s => <button key={s} onClick={() => { setSticker(sticker === s ? "" : s); setTool(null); }}>{s}</button>)}</div>
            <button className="fxdone" onClick={() => setTool(null)}>Done</button>
          </div>
        )}
        {tool === "ai" && (
          <div className="aipanel">
            <div className="aihead">
              <b>✨ AI Image Edit (Upload + Prompt)</b>
              <button type="button" className="fxdone" onClick={() => setTool(null)}>Done</button>
            </div>
            <div className="aiuploadrow">
              <label className="aibtn">
                📷 {isVideo ? "Nayi Image Chuno" : "Image Upload / Badlo"}
                <input type="file" accept="image/*" hidden onChange={e => {
                  const f = e.target.files && e.target.files[0];
                  e.target.value = "";
                  if (!f) return;
                  setCurFile(f);
                  setAiNote("Image loaded: " + f.name + " — ab prompt likh kar Apply dabayein");
                }} />
              </label>
              {aiFileInput && <span className="ainote">{aiFileInput}</span>}
            </div>
            <div className="aipresets">
              {AI_PRESETS.map(p => (
                <button
                  key={p.id}
                  type="button"
                  className={"aipill" + (filter === p.filter ? " on" : "")}
                  onClick={() => applyPreset(p)}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="aipromptrow">
              <input
                value={aiPrompt}
                maxLength={300}
                disabled={aiBusy}
                placeholder='Kya badalna hai? jaise "background sunset karo", "cartoon style"…'
                onChange={e => setAiPrompt(e.target.value)}
                onKeyDown={e => e.key === "Enter" && runAiEdit()}
              />
              <button type="button" disabled={aiBusy} onClick={runAiEdit}>{aiBusy ? "…" : "Apply"}</button>
            </div>
            {aiNote && <div className="ainote">{aiNote}</div>}
          </div>
        )}
        {tool === "template" && (
          <div className="aipanel">
            <div className="aihead">
              <b>▣ Template Chuno ({kind.toUpperCase()})</b>
              <button type="button" className="fxdone" onClick={() => setTool(null)}>Done</button>
            </div>
            <div className="aipresets">
              {TEMPLATES.map(tp => (
                <button
                  key={tp.id}
                  type="button"
                  className={"aipill" + (template === tp.id ? " on" : "")}
                  onClick={() => {
                    const prev = tplById(template || "none");
                    setTemplate(tp.id === "none" ? "" : tp.id);
                    setFilter(tp.filter);
                    setAdj(tp.adj);
                    setTextStyle(tp.textStyle);
                    if (!text || (prev && text === prev.text)) setText(tp.text || "");
                    if (!sticker || (prev && sticker === prev.sticker)) setSticker(tp.sticker || "");
                  }}
                >
                  {tp.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {tool === "poll" && (
          <div className="aipanel">
            <div className="aihead">
              <b>📊 Question & Poll Options</b>
              <button type="button" className="fxdone" onClick={() => setTool(null)}>Done</button>
            </div>
            <input value={pollQ} maxLength={120} placeholder="Sawal likho (jaise: Kaunsa look best hai?)…" onChange={e => setPollQ(e.target.value)} />
            <div className="pollopts-grid">
              <input value={pollOpt1} maxLength={50} placeholder="Option 1" onChange={e => setPollOpt1(e.target.value)} />
              <input value={pollOpt2} maxLength={50} placeholder="Option 2" onChange={e => setPollOpt2(e.target.value)} />
              <input value={pollOpt3} maxLength={50} placeholder="Option 3 (optional)" onChange={e => setPollOpt3(e.target.value)} />
            </div>
          </div>
        )}
        {tool === "location" && (
          <div className="aipanel">
            <div className="aihead">
              <b>📍 Location Search & Set</b>
              <button type="button" className="fxdone" onClick={() => setTool(null)}>Done</button>
            </div>
            <div className="aipromptrow">
              <input value={locQuery} maxLength={80} placeholder="Location search ya likho…" onChange={e => { setLocQuery(e.target.value); setLocation(e.target.value); }} />
              {location && <button type="button" onClick={() => { setLocation(""); setLocQuery(""); }}>Clear</button>}
            </div>
            <div className="aipresets">
              {PLACES_LIST.filter(pl => !locQuery.trim() || pl.toLowerCase().includes(locQuery.trim().toLowerCase())).map(pl => (
                <button key={pl} type="button" className={"aipill" + (location === pl ? " on" : "")} onClick={() => { setLocation(pl); setLocQuery(pl); }}>
                  {pl}
                </button>
              ))}
            </div>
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
        {tool === "adjust" && (
          <div className="adjpanel">
            {SLIDERS.map(([n, i, mn, mx]) => (
              <label key={n}><span>{n}</span><b>{adj[i]}</b>
                <input type="range" min={mn} max={mx} value={adj[i]} onChange={e => setAdj(a => a.map((v, k) => k === i ? +e.target.value : v))} />
              </label>
            ))}
            <div className="rowbtn"><button onClick={() => setAdj(ADJ0)}>Reset</button><button onClick={() => setTool(null)}>Done</button></div>
          </div>
        )}
        {tool === "trim" && trim && vdur > 0 && (
          <div className="adjpanel">
            <label><span>Start</span><b>{trim[0].toFixed(1)}s</b><input type="range" min="0" max={vdur} step="0.1" value={trim[0]} onChange={e => setStart(+e.target.value)} /></label>
            <label><span>End</span><b>{trim[1].toFixed(1)}s</b><input type="range" min="0" max={vdur} step="0.1" value={trim[1]} onChange={e => setEnd(+e.target.value)} /></label>
            <p className="small">Length: {len.toFixed(1)}s {kind === "reel" ? "(max 60s)" : ""}</p>
            <div className="rowbtn"><button onClick={() => setTool(null)}>Done</button></div>
          </div>
        )}
        {tool === "music" && <MusicPicker token={token} selected={music} onSelect={setMusic} onClose={() => setTool(null)} />}
      </div>
      {err && <div className="err pad">{err}</div>}
      <div className="ebar">
        {story ? (
          <>
            <button className={"pill" + (aud === "all" ? " sel" : "")} onClick={() => setAud("all")}><Avatar name={me} ver={0} token={token} />Your story</button>
            <button className={"pill" + (aud === "close" ? " sel" : "")} onClick={() => setAud("close")}><span className="cfstar">★</span>Close friends</button>
            <button className="go" disabled={busy} onClick={share} aria-label="Share karo">{busy ? "…" : "➜"}</button>
          </>
        ) : <button className="nextbtn" onClick={next}>Next ➜</button>}
      </div>
    </div>
  );
}

function Create({ session, done, toSettings }) {
  const [mode, setMode] = useState("story");
  const [sf, setSf] = useState(null);
  const [err, setErr] = useState("");
  const [aud, setAud] = useState("all");
  const [showMusic, setShowMusic] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [pickedMusic, setPickedMusic] = useState(null);
  const [showTpl, setShowTpl] = useState(false);
  const [pendTpl, setPendTpl] = useState(null);
  const inp = useRef(null), want = useRef(null);
  const accGallery = mode === "story" ? "image/*,video/*" : mode === "reel" ? "video/*" : "image/*";
  function choose(accept, capture, tool) {
    setErr("");
    want.current = tool || null;
    inp.current.accept = accept;
    if (capture) inp.current.setAttribute("capture", capture); else inp.current.removeAttribute("capture");
    inp.current.click();
  }
  function pick(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (mode === "reel" && !f.type.startsWith("video")) return setErr("Reel ke liye video chuno");
    if (mode === "post" && !f.type.startsWith("image")) return setErr("Post ke liye photo chuno");
    setErr(""); setSf({ file: f, isVideo: f.type.startsWith("video"), tool: want.current, tpl: pendTpl });
  }
  function useTool(t) {
    setErr("");
    if (t.key === "music") return setShowMusic(true);
    if (t.key === "ai") return setShowAi(true);
    if (t.key === "template") return setShowTpl(true);
    if (t.only && t.only !== mode) {
      setMode(t.only);
      setErr(t.lb + " ke liye " + t.only.toUpperCase() + " mode select kiya gaya hai — media chuno");
      const nextAcc = t.only === "reel" ? "video/*" : t.only === "post" ? "image/*" : "image/*,video/*";
      return choose(nextAcc, null, t.key || "text");
    }
    choose(accGallery, null, t.key || "text");
  }
  if (sf) return <StoryEditor file={sf.file} isVideo={sf.isVideo} kind={mode} token={session.token} me={session.username}
    initTool={sf.tool} initTpl={sf.tpl} initMusic={pickedMusic} initAud={mode === "story" ? aud : "all"} onClose={() => { setSf(null); setPendTpl(null); }} onDone={() => { setSf(null); setPendTpl(null); done(); }} />;

  const Big = ({ cls, ic, lb, onClick }) => <button className={"cbig " + cls} onClick={onClick}><span>{ic}</span><b>{lb}</b></button>;
  const Small = t => <button key={t.lb} className="csmall" onClick={() => useTool(t)}>{t.isNew && <em>New</em>}<span>{t.ic}</span><b>{t.lb}</b></button>;
  const CREATE_TOOLS = [
    { lb: "AI Edit", ic: "✨", key: "ai", isNew: 1 }, { lb: "Music", ic: "♫", key: "music" }, { lb: "Templates", ic: "▣", key: "template" },
    { lb: "Poll", ic: "▮▮", key: "poll" }, { lb: "Questions", ic: "?", key: "poll" }, { lb: "GIF", ic: "GIF", key: "sticker" }, { lb: "Link", ic: "🔗", key: "text" }
  ];
  const MORE_TOOLS = [
    { lb: "Text", ic: "Aa", key: "text" }, { lb: "Stickers", ic: "☺", key: "sticker" }, { lb: "Mention", ic: "@", key: "mention" },
    { lb: "Location", ic: "📍", key: "location" }, { lb: "Draw", ic: "✎", key: "draw", only: "story" }, { lb: "Frame", ic: "▨", key: "template" }, { lb: "Add yours", ic: "◎", key: "poll" }
  ];
  const label = mode === "story" ? "Story" : mode === "reel" ? "Reel" : "Post";
  return (
    <div className="addstory uploadstudio">
      <input ref={inp} type="file" hidden onChange={pick} />
      <div className="cs-head">
        <button className="cs-round" onClick={done} aria-label="Band karo">{RI.close}</button>
        <b>{mode === "story" ? "Add to story" : mode === "reel" ? "Create a Reel" : "Create a Post"}</b>
        <button className="cs-round" onClick={toSettings} aria-label="Settings">⚙</button>
      </div>
      <div className="cs-tabs">
        {[["story", "◉", "Story"], ["reel", "▶", "Reel"], ["post", "▦", "Post"]].map(([k, ic, n]) => (
          <button key={k} className={mode === k ? "active" : ""} onClick={() => { setMode(k); setErr(""); }}><span>{ic}</span>{n}</button>
        ))}
      </div>
      <div className="cs-row"><h3>Recents <i>⌄</i></h3></div>
      <div className="cs-big">
        {mode !== "reel" && <Big cls="cam" ic="📷" lb="Camera" onClick={() => choose("image/*", "environment")} />}
        {mode !== "post" && <Big cls="vid" ic="🎬" lb="Video" onClick={() => choose("video/*", "environment")} />}
        <Big cls="gal" ic="🖼" lb="Gallery" onClick={() => choose(accGallery)} />
      </div>
      <h3 className="cs-h">Create</h3>
      <div className="cs-tools">{CREATE_TOOLS.map(Small)}</div>
      <h3 className="cs-h">More options</h3>
      <div className="cs-tools">{MORE_TOOLS.map(Small)}</div>
      <div className="cs-err">{err}</div>
      {pickedMusic && <div className="cs-music">🎵 {pickedMusic.name} — {pickedMusic.artist}<button onClick={() => setPickedMusic(null)} aria-label="Gaana hatao">✕</button></div>}
      {showTpl && <TemplateGallery initMode={mode} onClose={() => setShowTpl(false)}
        onUse={(tp, m) => { setShowTpl(false); setMode(m); setPendTpl(tp); choose(m === "story" ? "image/*,video/*" : m === "reel" ? "video/*" : "image/*"); }} />}
      {showAi && <AIStudio token={session.token} onClose={() => setShowAi(false)}
        onUse={f => { setShowAi(false); if (mode === "reel") setMode("story"); setErr(""); setSf({ file: f, isVideo: false, tool: null }); }} />}
      {showMusic && <MusicPicker full token={session.token} selected={pickedMusic} onClose={() => setShowMusic(false)}
        onSelect={m => {
          setPickedMusic(m); setShowMusic(false);
          if (m) { setErr(""); choose(accGallery); }  // gaana chunte hi photo/video chunne ko kahe
        }} />}
      <div className="cs-bottom">
        {mode === "story" && (
          <button className={"cs-cf" + (aud === "close" ? " on" : "")} onClick={() => setAud(a => a === "close" ? "all" : "close")}>
            <i>★</i><div><b>Close Friends</b><small>{aud === "close" ? "Selected ✓ — sirf close friends dekhenge" : "Share only with close friends"}</small></div><em>›</em>
          </button>
        )}
        <button className="cs-share" onClick={() => choose(accGallery)}>➤ Share {label}</button>
      </div>
    </div>
  );
}

// ---------- Voice / video calls (WebRTC) ----------
const WHY = { noanswer: "Koi jawab nahi mila", declined: "Call decline ho gayi", cancelled: "Missed call", hangup: "Call khatam" };

function Stream({ stream, muted, cls, video }) {
  const r = useRef(null);
  useEffect(() => { if (r.current) { r.current.srcObject = stream || null; if (stream) r.current.play().catch(() => {}); } }, [stream]);
  return video ? <video ref={r} className={cls} autoPlay playsInline muted={muted} /> : <audio ref={r} autoPlay />;
}

function useCall(session) {
  const [st, setSt] = useState(null);
  const [streams, setStreams] = useState({ local: null, remote: null });
  const R = useRef({ id: null, pc: null, local: null, inc: null, seq: 0, pend: [], answered: false, remoteSet: false, busy: false, accepting: false, startAt: 0, timer: null });
  const token = session && session.token;

  function cleanup(note) {
    const r = R.current;
    if (r.pc) { try { r.pc.close(); } catch {} }
    if (r.local) r.local.getTracks().forEach(t => t.stop());
    Object.assign(r, { id: null, pc: null, local: null, inc: null, seq: 0, pend: [], remoteSet: false, busy: false, accepting: false, startAt: 0 });
    setStreams({ local: null, remote: null });
    if (note) {
      setSt(s => ({ ...(s || {}), phase: "ended", note }));
      setTimeout(() => setSt(s => (s && s.phase === "ended" ? null : s)), 2200);
    } else setSt(null);
  }
  function hangup(note) {
    const r = R.current, id = r.id || (r.inc && r.inc.id);
    if (id) call("/call/end", { id }, token).catch(() => {});
    cleanup(note);
  }
  function flushPend() {
    const r = R.current;
    r.pend.splice(0).forEach(c => call("/call/ice", { id: r.id, c }, token).catch(() => {}));
  }
  function makePc(ice, stream) {
    const r = R.current, pc = new RTCPeerConnection({ iceServers: ice }), remote = new MediaStream();
    stream.getTracks().forEach(t => pc.addTrack(t, stream));
    pc.ontrack = e => { remote.addTrack(e.track); setStreams(s => (s.remote === remote ? s : { ...s, remote })); };
    pc.onicecandidate = e => {
      if (!e.candidate) return;
      const c = e.candidate.toJSON();
      if (r.id) call("/call/ice", { id: r.id, c }, token).catch(() => {}); else r.pend.push(c);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") { r.startAt = r.startAt || Date.now(); setSt(s => s && s.phase !== "ended" ? { ...s, phase: "active", since: r.startAt } : s); }
      if (pc.connectionState === "failed") hangup("Connection nahi ban paaya");
    };
    r.pc = pc;
    return pc;
  }
  async function media(video) {
    if (!navigator.mediaDevices || !window.RTCPeerConnection) throw new Error("Is device/browser par call support nahi hai");
    try { return await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { facingMode: "user" } : false }); }
    catch { throw new Error(video ? "Camera aur mic ki permission do" : "Mic ki permission do"); }
  }
  async function start(peer, video) {
    const r = R.current;
    if (r.busy) return;
    r.busy = true;
    setSt({ phase: "calling", dir: "out", peer, video });
    try {
      const stream = await media(video);
      if (!r.busy) { stream.getTracks().forEach(t => t.stop()); return; }
      r.local = stream; setStreams(s => ({ ...s, local: stream }));
      const cfg = await call("/call/config", {}, token);
      const pc = makePc(cfg.iceServers, stream);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const d = await call("/call/start", { to: peer, video, offer: { type: offer.type, sdp: offer.sdp } }, token);
      if (!r.busy) { call("/call/end", { id: d.id }, token).catch(() => {}); return; }
      r.id = d.id; flushPend();
      setSt(s => (s && s.phase === "calling" ? { ...s, phase: "ringing" } : s));
    } catch (e) { cleanup(e.message); }
  }
  async function accept() {
    const r = R.current, inc = r.inc;
    if (!inc || r.accepting) return;
    r.accepting = true;
    setSt(s => ({ ...s, phase: "connecting" }));
    try {
      const stream = await media(inc.video);
      r.local = stream; setStreams(s => ({ ...s, local: stream }));
      const cfg = await call("/call/config", {}, token);
      const pc = makePc(cfg.iceServers, stream);
      await pc.setRemoteDescription(inc.offer);
      for (const c of inc.cands) await pc.addIceCandidate(c).catch(() => {});
      r.seq = inc.cands.length; r.remoteSet = true;
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      r.id = inc.id;
      await call("/call/answer", { id: inc.id, answer: { type: ans.type, sdp: ans.sdp } }, token);
      flushPend();
    } catch (e) { hangup(e.message); }
  }
  function toggle(kind) {
    const r = R.current;
    if (!r.local) return;
    const tr = kind === "mic" ? r.local.getAudioTracks() : r.local.getVideoTracks();
    const on = !(tr[0] && tr[0].enabled);
    tr.forEach(t => { t.enabled = on; });
    setSt(s => s && { ...s, [kind === "mic" ? "muted" : "camOff"]: !on });
  }

  useEffect(() => {
    if (!token) return;
    let stop = false;
    const tick = async () => {
      const r = R.current;
      try {
        if (r.id) {
          const d = await call("/call/poll", { id: r.id, since: r.seq }, token);
          if (!stop && r.id) {
            if (d.call.state === "ended") cleanup(WHY[d.call.why] || "Call khatam");
            else {
              if (d.call.answer && !r.remoteSet && r.pc) { r.remoteSet = true; await r.pc.setRemoteDescription(d.call.answer); }
              if (r.remoteSet && r.pc) for (const c of d.cands) { await r.pc.addIceCandidate(c).catch(() => {}); r.seq++; }
            }
          }
        } else if (!r.busy) {
          const d = await call("/call/poll", {}, token);
          if (d.incoming && !stop && !R.current.busy) {
            r.inc = d.incoming; r.busy = true;
            setSt({ phase: "incoming", dir: "in", peer: d.incoming.from, video: d.incoming.video, photoVer: d.incoming.photoVer });
          }
        } else if (r.inc && !r.accepting) {
          const d = await call("/call/poll", {}, token);
          if (!r.accepting && !r.id) {
            if (!d.incoming || d.incoming.id !== r.inc.id) cleanup("Missed call");
            else r.inc = d.incoming;
          }
        }
      } catch {}
      if (!stop) R.current.timer = setTimeout(tick, R.current.id ? 800 : 2000);
    };
    tick();
    return () => { stop = true; clearTimeout(R.current.timer); };
  }, [token]);

  return { st, streams, start, accept, hangup: () => hangup(), toggle };
}

function CallOverlay({ c, token }) {
  const { st, streams } = c;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!st || st.phase !== "active") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [st && st.phase]);
  if (!st) return null;
  const secs = st.since ? Math.max(0, Math.floor((now - st.since) / 1000)) : 0;
  const clock = String(Math.floor(secs / 60)).padStart(2, "0") + ":" + String(secs % 60).padStart(2, "0");
  const label = { calling: "Call lag rahi hai…", ringing: "Ring ho raha hai…", incoming: st.video ? "Incoming video call" : "Incoming voice call", connecting: "Jud raha hai…", active: clock, ended: st.note || "Call khatam" }[st.phase];
  const bigVideo = st.video && st.phase === "active" && streams.remote;
  return (
    <div className={"callov" + (bigVideo ? " vid" : "")}>
      <Stream stream={streams.remote} video={!!st.video} cls="rvid" />
      {st.video && streams.local && <Stream stream={streams.local} video muted cls="lvid" />}
      <div className="cinfo">
        <Avatar name={st.peer} ver={st.photoVer || 0} token={token} big />
        <b>{st.peer}</b>
        <span>{label}</span>
      </div>
      <div className="cbtns">
        {st.phase === "incoming" ? (
          <>
            <button className="cb red" onClick={c.hangup} aria-label="Decline">{IC.hang}</button>
            <button className="cb green" onClick={c.accept} aria-label="Accept">{st.video ? IC.video : IC.phone}</button>
          </>
        ) : st.phase !== "ended" && (
          <>
            <button className={"cb" + (st.muted ? " off" : "")} onClick={() => c.toggle("mic")} aria-label="Mute">{st.muted ? IC.micoff : IC.mic}</button>
            {st.video && <button className={"cb" + (st.camOff ? " off" : "")} onClick={() => c.toggle("cam")} aria-label="Camera">{st.camOff ? IC.camoff : IC.video}</button>}
            <button className="cb red" onClick={c.hangup} aria-label="End call">{IC.hang}</button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- AI assistant ----------
const AI_CHIPS = ["Story kaise lagate hain?", "Reel mein music kaise add karu?", "Account private kaise karu?", "Video call kaise karte hain?"];
function AIChat({ session }) {
  const key = "gs_ai_" + session.username;
  const [msgs, setMsgs] = useState(() => saved.get(key, []));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef(null);
  useEffect(() => {
    saved.set(key, msgs.slice(-40));
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [msgs, busy]);
  async function ask(q) {
    q = (q === undefined ? text : q).trim();
    if (!q || busy) return;
    setText(""); setErr("");
    const next = [...msgs, { role: "user", content: q }];
    setMsgs(next); setBusy(true);
    try {
      const d = await call("/ai", { messages: next.slice(-20) }, session.token);
      setMsgs(m => [...m, { role: "assistant", content: d.reply }]);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  return (
    <div className="aiwrap">
      <header className="top brandtop">
        <span className="aibadge">{IC.sparkle}</span>
        <div className="grow"><b>Blue AI</b><div className="aisub">Aapka AI assistant — kuch bhi poochho</div></div>
        {msgs.length > 0 && <button className="ghost" onClick={() => { setMsgs([]); setErr(""); }} aria-label="Chat saaf karo">🗑</button>}
      </header>
      <div className="aimsgs" ref={box}>
        {!msgs.length && (
          <div className="aihello">
            <div className="aibig">{IC.sparkle}</div>
            <h3>Namaste! Main Blue AI hu 👋</h3>
            <p>App ya kisi bhi topic ke baare mein sawal poochho. Main Hindi, English aur Gujarati mein jawab de sakta hu.</p>
            <div className="aichips">{AI_CHIPS.map(c => <button key={c} onClick={() => ask(c)}>{c}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => <div key={i} className={"aim " + (m.role === "user" ? "me" : "bot")}>{linkify(m.content)}</div>)}
        {busy && <div className="aim bot typing"><i /><i /><i /></div>}
      </div>
      {err && <div className="err pad">{err}</div>}
      <form className="aiform" onSubmit={e => { e.preventDefault(); ask(); }}>
        <input value={text} maxLength={1000} placeholder="Apna sawal likho…" onChange={e => setText(e.target.value)} />
        <button disabled={busy || !text.trim()} aria-label="Bhejo">{IC.send}</button>
      </form>
    </div>
  );
}


const ntext = n => n.type === "follow" ? "ne aapko follow kiya"
  : n.type === "like" ? "ne aapki post ko like kiya"
  : n.type === "comment" ? "ne comment kiya: " + n.text
  : n.where === "story" ? "ne aapko story mein mention kiya"
  : "ne comment mein aapko mention kiya: " + n.text;

function NotifPage({ session, go, onBack, onRead, onAuthFail }) {
  const [notifs, setNotifs] = useState(null);
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    call("/notifs/list", {}, session.token).then(d => {
      setNotifs(d.notifs); setSeen(d.seen);
      call("/notifs/read", {}, session.token).then(onRead).catch(() => {});
    }).catch(e => { if (e.status === 401) return onAuthFail(); setNotifs([]); });
  }, []);
  return (
    <div className="npage">
      <header className="eph">
        <button className="gbtn" onClick={onBack} aria-label="Wapas">{RI.back}</button>
        <h1>Notifications</h1>
        <span style={{ width: 44 }} />
      </header>
      <div className="list nlist">
          {(notifs || []).map(n => (
            <button key={n.id} className={"nrow" + (n.t > seen ? " unread" : "")}
              onClick={() => n.reel ? go({ type: "reel", id: n.reel }) : go({ type: "profile", user: n.from })}>
              <span className="nic">{n.type === "follow" ? RI.userplus : n.type === "like" ? RI.up : n.type === "comment" ? RI.chat : RI.at}</span>
              <Avatar name={n.from} ver={n.photoVer} token={session.token} />
              <div className="grow">
                <div className="nt"><b>{n.from}</b> {ntext(n)}</div>
                <span className="nts">{fmt(n.t)}</span>
              </div>
              {n.t > seen && <span className="ndot" />}
            </button>
          ))}
          {notifs && !notifs.length && <p className="nempty">Abhi koi notification nahi hai. Like, comment, mention aur follow yahan dikhenge.</p>}
        </div>
    </div>
  );
}

let lastSub = "chats";   // reel dekhkar wapas aao to usi tab par (Reels) khule
function MessagesTab({ session, go, onAuthFail, nc, onRead, toSearch, toCreate }) {
  const [sub, setSub0] = useState(lastSub);
  const [homeAd, setHomeAd] = useState(null);
  useEffect(() => { call("/ads/list", { where: "home" }, session.token).then(d => setHomeAd(d.ads[0] || null)).catch(() => {}); }, []);
  const setSub = v => { if (["chats", "stories", "reels"].includes(v)) lastSub = v; setSub0(v); };
  const [chats, setChats] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [notifs, setNotifs] = useState(null);
  const [seen, setSeen] = useState(0);
  const [groups, setGroups] = useState(null);
  const [open, setOpen] = useState(null);
  const [vreels, setVreels] = useState(null);
  const rk = "gs_read_" + session.username;
  useEffect(() => {
    let stop = false, timer;
    async function load() {
      try { const d = await call("/chats", { read: saved.get(rk, {}) }, session.token); if (stop) return; setChats(d.chats); setLoaded(true); }
      catch (e) { if (e.status === 401) return onAuthFail(); }
      if (!stop) timer = setTimeout(load, 3000);
    }
    load();
    return () => { stop = true; clearTimeout(timer); };
  }, []);
  useEffect(() => {
    if (sub === "notifs") {
      call("/notifs/list", {}, session.token).then(d => {
        setNotifs(d.notifs); setSeen(d.seen);
        call("/notifs/read", {}, session.token).then(onRead).catch(() => {});
      }).catch(() => setNotifs([]));
    } else if (sub === "stories") {
      call("/story/feed", {}, session.token).then(d => setGroups(d.groups)).catch(() => setGroups([]));
    } else if (sub === "reels") {
      call("/reel/feed", {}, session.token).then(d => setVreels(d.reels)).catch(() => setVreels([]));
    }
  }, [sub, session.token]);
  const totalUnread = chats.reduce((n, c) => n + (c.unread || 0), 0);
  return (
    <>
      <header className="top brandtop">
        <Logo size={46} />
        <b className="grow">Blue Premium</b>
        <button className="ghost" onClick={toSearch} aria-label={x("search")}>{ICONS.search}</button>
        <button className="ghost bell" onClick={() => go({ type: "notifs" })} aria-label="Notifications">
          {IC.bell}{nc > 0 && <u className="badge">{nc > 9 ? "9+" : nc}</u>}
        </button>
      </header>
      <div className="bpills">
        {[["chats", "Chats"], ["stories", "Stories"], ["reels", "Reels"]].map(([k, n]) => (
          <button key={k} className={sub === k ? "on" : ""} onClick={() => setSub(k)}>{n}{k === "chats" && totalUnread > 0 ? <i>{totalUnread > 99 ? "99+" : totalUnread}</i> : null}</button>
        ))}
      </div>
      {sub === "chats" && (
        <div className="list chatlist">
          {chats.map((c, ci) => {
            const unread = c.unread || 0;
            return (
              <Fragment key={c.with}>
              {ci === 2 && homeAd && <AdCard ad={homeAd} token={session.token} />}
              <button key={c.with} className={"crow" + (unread ? " unread" : "")} onClick={() => go({ type: "chat", user: c.with })}>
                <span className="avwrap"><Avatar name={c.with} ver={c.photoVer} token={session.token} lg />{c.online && <u className="on" />}</span>
                <div className="grow">
                  <Name u={c.with} />
                  <div className="preview">{c.last.from === session.username ? "Aap: " : ""}{preview(c.last)}</div>
                </div>
                <div className="cmeta"><span>{fmt(c.last.time)}</span>{unread > 0 && <em>{unread > 99 ? "99+" : unread}</em>}</div>
              </button>
              </Fragment>
            );
          })}
          {chats.length > 0 && chats.length < 3 && homeAd && <AdCard ad={homeAd} token={session.token} />}
          {loaded && !chats.length && <p className="empty">Abhi koi chat nahi. Search tab se kisi ko dhundo, profile kholo aur Message dabao.</p>}
        </div>
      )}
      {sub === "stories" && (
        <div className="list">
          {open !== null && groups && <StoryViewer groups={groups} start={open} token={session.token} onClose={() => setOpen(null)} />}
          <button className="crow" onClick={toCreate}>
            <span className="ring add"><Avatar name={session.username} ver={0} token={session.token} /></span>
            <div className="grow"><b>+ Story lagao</b><div className="preview">Apni nayi story banao</div></div>
          </button>
          {(groups || []).map((g, k) => (
            <button key={g.username} className="crow" onClick={() => setOpen(k)}>
              <span className="ring"><Avatar name={g.username} ver={g.photoVer} token={session.token} /></span>
              <div className="grow"><Name u={g.username} /><div className="preview">{g.items.length} {g.items.length > 1 ? "stories" : "story"}</div></div>
            </button>
          ))}
          {groups && !groups.length && <p className="empty">Abhi koi story nahi hai.</p>}
        </div>
      )}
      {sub === "reels" && (
        <>
          <div className="tiles">
            {(vreels || []).map(z => (
              <button key={z.id} className="tile" onClick={() => go({ type: "reelfeed", items: vreels, start: vreels.indexOf(z), more: true })}>
                <img src={thumbOf(z.url, z.kind)} alt={z.title} style={mstyle(z.filter, z.adj)} /><span>▶ {z.views || 0}</span>
              </button>
            ))}
          </div>
          {vreels && !vreels.length && <p className="empty">Abhi koi reel nahi hai.</p>}
        </>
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

const BANNER_LIST = [["", "Koi nahi"], ["ocean", "Ocean"], ["aurora", "Aurora"], ["sunset", "Sunset"], ["night", "Night"], ["royal", "Royal"]];
const GENDER_LIST = [["", "Chuno"], ["male", "Male"], ["female", "Female"], ["other", "Other"], ["none", "Batana nahi chahta"]];
function EditProfile({ session, onBack, go, onAuthFail }) {
  const [p, setP] = useState(null);
  const [f, setF] = useState({ name: "", pronouns: "", bio: "", links: [], banner: "", gender: "" });
  const [bannerOpen, setBannerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const set = (k, v) => setF(o => ({ ...o, [k]: v }));
  useEffect(() => {
    call("/profile/get", { username: session.username }, session.token).then(d => {
      setP(d); setF({ name: d.name || "", pronouns: d.pronouns || "", bio: d.bio || "", links: d.links || [], banner: d.banner || "", gender: d.gender || "" });
    }).catch(e => { if (e.status === 401) return onAuthFail(); setErr(e.message); });
  }, []);
  async function pick(e) {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    setBusy(true); setErr("");
    try {
      const photo = await resizePhoto(file);
      const d = await call("/profile/photo", { photo }, session.token);
      photos[session.username + ":" + d.photoVer] = Promise.resolve(photo);
      setP(o => ({ ...o, photoVer: d.photoVer }));
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  async function save() {
    setBusy(true); setErr(""); setMsg("");
    try { await call("/profile/save", { ...f, links: f.links.filter(l => l.trim()) }, session.token); setMsg("Save ho gaya ✓"); setTimeout(onBack, 600); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  const row = (icon, label, child, onClick) => (
    <div className={"epr" + (onClick ? " tap" : "")} onClick={onClick}><span className="epi">{RI[icon]}</span><div className="epb"><small>{label}</small>{child}</div></div>
  );
  if (!p) return <div className="epage"><p className="empty">{err || "…"}</p></div>;
  return (
    <div className="epage">
      <header className="eph">
        <button className="gbtn" onClick={onBack} aria-label="Wapas">{RI.back}</button>
        <h1>Edit Profile</h1>
        <button className="gbtn" onClick={() => go({ type: "settings" })} aria-label="Settings">{RI.gear}</button>
      </header>
      <div className="epav">
        <div className="epring"><Avatar name={session.username} ver={p.photoVer} token={session.token} mid />
          <label className="epcam" aria-label="Photo badlo">{RI.cam}<input type="file" accept="image/*" hidden disabled={busy} onChange={pick} /></label>
        </div>
        <label className="epedit">{RI.pen} Edit Picture<input type="file" accept="image/*" hidden disabled={busy} onChange={pick} /></label>
      </div>
      {row("user", "Name", <input value={f.name} maxLength={30} placeholder="Apna naam" onChange={e => set("name", e.target.value)} />)}
      {row("at", "Username", <div className="epro">{session.username}</div>)}
      {row("chat", "Pronouns", <input value={f.pronouns} maxLength={20} placeholder="(Optional)" onChange={e => set("pronouns", e.target.value)} />)}
      {row("info", "Bio", <textarea rows={2} value={f.bio} maxLength={150} placeholder="Apne baare me likho…" onChange={e => set("bio", e.target.value)} />)}
      <div className="epr col"><span className="epi">{RI.link}</span>
        <div className="epb"><small>Links</small>
          {f.links.map((l, i) => (
            <div key={i} className="eplink"><input value={l} placeholder="https://…" onChange={e => set("links", f.links.map((x, j) => j === i ? e.target.value : x))} />
              <button type="button" className="gbtn sm" onClick={() => set("links", f.links.filter((_, j) => j !== i))} aria-label="Hatao">{RI.close}</button></div>
          ))}
          {f.links.length < 3 && <button type="button" className="epadd" onClick={() => set("links", [...f.links, ""])}>+ Add link</button>}
        </div>
      </div>
      {row("image", "Banners", <span className="epval">{(BANNER_LIST.find(b => b[0] === f.banner) || BANNER_LIST[0])[1]}</span>, () => setBannerOpen(o => !o))}
      {bannerOpen && <div className="epbanners">{BANNER_LIST.map(([k, n]) => <button key={k} type="button" className={"epbn bn-" + (k || "none") + (f.banner === k ? " on" : "")} onClick={() => set("banner", k)}>{n}</button>)}</div>}
      {row("gender", "Gender", <select value={f.gender} onChange={e => set("gender", e.target.value)}>{GENDER_LIST.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>)}
      <p className="epnote">Gender sirf aapko dikhta hai, doosre nahi dekhte.</p>
      {err && <div className="eperr">{err}</div>}
      {msg && <div className="epok">{msg}</div>}
      <button className="epsave" disabled={busy} onClick={save}>{RI.check} Save Changes</button>
    </div>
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
  const [ptab, setPtab] = useState("reels");
  const [liked, setLiked] = useState(null);
  const [followModal, setFollowModal] = useState(null);
  const [followList, setFollowList] = useState([]);

  async function load() {
    try { const d = await call("/profile/get", { username: user }, session.token); setP(d); setBio(d.bio || ""); }
    catch (e) { if (e.status === 401) return onAuthFail(); setErr(e.message); }
  }
  useEffect(() => {
    if (ptab !== "liked" || !p || !p.isMe) return;
    call("/reel/user", { username: user, liked: true }, session.token).then(d => setLiked(d.reels)).catch(() => setLiked([]));
  }, [ptab, p && p.isMe]);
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
      {onBack ? <button className="ghost back" onClick={onBack} aria-label="Wapas">{RI.back}</button>
        : <button className="ghost" onClick={toCreate} aria-label="Create">{ICONS.create}</button>}
      <b className="grow ptitle"><Name u={user} /></b>
      {p && p.isMe && <button className="ghost menu" onClick={() => go({ type: "settings" })} aria-label="Menu">☰</button>}
    </header>
  );
  if (!p) return <>{head}<p className="empty">{err || "…"}</p></>;
  if (p.blockedMe) return <>{head}<p className="empty">Ye profile available nahi hai.</p></>;

  const shown = ptab === "liked" ? liked : reels.filter(z => ptab === "post" ? z.kind === "photo" : z.kind !== "photo");
  return (
    <div className="pvwrap">
      {head}
      <div className={"ph premium-profile" + (p.banner ? " hasbn bn-" + p.banner : "")}>
        <div className="phtop">
          {story
            ? <button className="ring bigring" onClick={() => setShowStory(true)} aria-label="Story dekho"><Avatar name={user} ver={p.photoVer} token={session.token} mid /></button>
            : <Avatar name={user} ver={p.photoVer} token={session.token} mid />}
          <div className="pstats">
            <div><b>{p.reels || 0}</b><span>posts</span></div>
            <button type="button" className="ghost pstatbtn" onClick={async () => {
              setErr("");
              try { const d = await call("/follow/list", { username: user, type: "followers" }, session.token); setFollowList(d.users || []); setFollowModal("followers"); }
              catch (e) { setErr(e.message); }
            }}><b>{p.followers}</b><span>followers</span></button>
            <button type="button" className="ghost pstatbtn" onClick={async () => {
              setErr("");
              try { const d = await call("/follow/list", { username: user, type: "following" }, session.token); setFollowList(d.users || []); setFollowModal("following"); }
              catch (e) { setErr(e.message); }
            }}><b>{p.following}</b><span>following</span></button>
          </div>
        </div>
        {showStory && story && <StoryViewer groups={[story]} start={0} token={session.token} onClose={() => setShowStory(false)} />}
        <div className="pname"><Name u={user} />{p.pronouns && <span className="ppro"> · {p.pronouns}</span>}</div>
        {p.name && <div className="pdisp">{p.name}</div>}
        {p.bio && <p className="pbio">{p.bio}</p>}
        {!p.locked && (p.links || []).map((l, i) => <a key={i} className="plink" href={l} target="_blank" rel="noopener noreferrer nofollow">{l.replace(/^https?:\/\//, "")}</a>)}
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
        <div className={"pbtns" + (p.isMe ? " me" : "")}>
          {p.isMe ? (
            <>
              <button onClick={() => go({ type: "editprofile" })}>Edit profile</button>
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
        {p.isMe && (
          <div className="pinsight">
            <div>{IC.bars}<span><small>Total likes</small><b>{p.totalLikes || 0}</b></span></div>
            <div>{IC.heartOutline}<span><small>Comments</small><b>{p.totalComments || 0}</b></span></div>
            <div>{IC.people}<span><small>Followers</small><b>{p.followers || 0}</b></span></div>
          </div>
        )}
        {!p.isMe && !p.iBlocked && <button className="link danger" onClick={() => act("/block", { user, on: true })}>Block karo</button>}
        <div className="err">{err}</div>
      </div>
      <div className="ptabs3">
        <button className={ptab === "reels" ? "on" : ""} onClick={() => setPtab("reels")}>{IC.reel}<span>Reels</span></button>
        <button className={ptab === "post" ? "on" : ""} onClick={() => setPtab("post")}>{IC.grid}<span>Post</span></button>
        {p.isMe && <button className={ptab === "liked" ? "on" : ""} onClick={() => setPtab("liked")}>{IC.heart}<span>Like Reels</span></button>}
      </div>
      {followModal && (
        <div className="viewer" onClick={() => setFollowModal(null)}>
          <div className="card fmodal" onClick={e => e.stopPropagation()}>
            <div className="fmodal-top">
              <b>{followModal === "followers" ? "Followers" : "Following"}</b>
              <button type="button" className="ghost" onClick={() => setFollowModal(null)}>✕</button>
            </div>
            {!followList.length ? <p className="empty small">Koi user nahi mila.</p> : followList.map(u => (
              <div key={u.username} className="row">
                <button type="button" className="rowmain" onClick={() => { setFollowModal(null); go({ type: "profile", user: u.username }); }}>
                  <Avatar name={u.username} ver={u.photoVer} token={session.token} />
                  <div className="grow"><Name u={u.username} /></div>
                </button>
                {!u.isMe && (
                  <button type="button" className={"mini" + (u.iFollow ? " alt" : "")} onClick={async () => {
                    const nextOn = !u.iFollow;
                    await call("/follow", { user: u.username, on: nextOn }, session.token);
                    setFollowList(list => list.map(x => x.username === u.username ? { ...x, iFollow: nextOn } : x));
                    load();
                  }}>{u.iFollow ? "Following" : "Follow"}</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {shown && shown.length > 0 ? (
        <div className="tiles">
          {shown.map(z => (
            <button key={z.id} className="tile" onClick={() => go({ type: "reelfeed", items: shown.map(x => x.id), start: shown.indexOf(z), more: false })}>
              <img src={thumbOf(z.url, z.kind)} alt={z.title} style={mstyle(z.filter, z.adj)} /><span>{z.kind === "photo" ? "▣" : "▶"} {z.views || 0}</span>
            </button>
          ))}
        </div>
      ) : <p className="empty small">{p.locked ? "" : ptab === "liked" ? "Abhi tak kisi reel ko like nahi kiya." : ptab === "post" ? "Abhi koi post nahi hai." : "Abhi koi reel nahi hai."}</p>}
    </div>
  );
}

const LANGNAME = { en: "English", hi: "हिन्दी", gu: "ગુજરાતી" };

function Settings({ session, onBack, onLogout, onLang }) {
  const [page, setPage] = useState(null);
  const [isAdm, setIsAdm] = useState(false);
  useEffect(() => { call("/ads/admin/list", {}, session.token).then(() => setIsAdm(true)).catch(() => {}); }, []);
  const [s, setS] = useState({ private: false, hideOnline: false, dmOnly: false, storyAud: "followers" });
  const [me, setMe] = useState(null);
  const [cf, setCf] = useState(null);
  const [blocked, setBlocked] = useState(null);
  const [oldP, setOldP] = useState("");
  const [newP, setNewP] = useState("");
  const [msg, setMsg] = useState("");
  const [ax, setAx] = useState(() => saved.get(A11Y, {}));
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
  function flipAx(k) { const n = { ...ax, [k]: !ax[k] }; setAx(n); saved.set(A11Y, n); applyA11y(n); }
  async function download() {
    setMsg("Taiyaar ho raha hai…");
    try {
      const [pr, rl, md] = await Promise.all([call("/profile/get", { username: session.username }, tk), call("/reel/user", { username: session.username }, tk), call("/me", {}, tk)]);
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), account: md, profile: pr, posts: rl.reels, settings: s }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "blue-premium-" + session.username + ".json"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setMsg("Download shuru ho gaya ✓");
    } catch (e) { setMsg(e.message); }
  }
  const Row = ({ icon, label, sub, value, to, tint }) => (
    <button className="srow" onClick={() => setPage(to)}>
      <i style={tint ? { background: tint } : undefined}>{icon}</i>
      <span><strong>{label}</strong>{sub && <small>{sub}</small>}</span><em>{value}</em><b>›</b>
    </button>
  );
  const Sec = ({ icon, t }) => <h4><i>{icon}</i>{t}</h4>;
  const Sw = ({ on, k, fn }) => <button className={"sw" + (on ? " on" : "")} role="switch" aria-checked={on} onClick={() => fn ? fn(k) : flip(k)}><i /></button>;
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
      <h3>Story audience</h3>
      <p className="muted small">Aapki story kaun dekh sakta hai:</p>
      {[["followers", "Mere followers", "Jo aapko follow karte hain wo dekhenge"], ["mutual", "Mutual followers", "Sirf wo jinhe aap bhi follow karte ho"], ["all", "Sab log", "Koi bhi (block kiye hue ko chhodkar)"]].map(([k, n, d]) => (
        <button key={k} className="item btn" onClick={() => { setS({ ...s, storyAud: k }); call("/settings/set", { storyAud: k }, tk).catch(() => {}); }}>
          <div><span>{n}</span><small>{d}</small></div><b>{s.storyAud === k ? "✓" : ""}</b>
        </button>
      ))}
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
  if (page === "sharing") return (
    <Page title="Sharing">
      <div className="item"><div><span>Mere content ko share karne do</span><small>Band karne par doosron ko aapki reels/posts par Share button nahi dikhega.</small></div><Sw on={!s.noShare} k="noShare" /></div>
    </Page>
  );
  if (page === "counts") return (
    <Page title="Like and view counts">
      <div className="item"><div><span>Likes aur comments ginti chhupao</span><small>Doosre log aapki reels/posts par likes aur comments ki ginti nahi dekhenge. Aap khud apni dekh sakte ho.</small></div><Sw on={s.hideCounts} k="hideCounts" /></div>
    </Page>
  );
  if (page === "ads") return <Page title="Ads manager"><AdsManager token={tk} /></Page>;
  if (page === "download") return (
    <Page title="Download your information">
      <p className="muted">Apne account, profile aur posts ki copy ek file (JSON) mein download karo.</p>
      <button className="mini" onClick={download}>Download karo</button>
      {msg && <p className="muted small">{msg}</p>}
    </Page>
  );
  if (page === "access") return (
    <Page title="Accessibility">
      <div className="item"><div><span>Bada text</span><small>App ka text bada dikhega.</small></div><Sw on={!!ax.large} k="large" fn={flipAx} /></div>
      <div className="item"><div><span>High contrast</span><small>Halka text zyada gehra dikhega.</small></div><Sw on={!!ax.contrast} k="contrast" fn={flipAx} /></div>
      <div className="item"><div><span>Animation kam karo</span><small>Move hone wale effects band.</small></div><Sw on={!!ax.still} k="still" fn={flipAx} /></div>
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
      <div className="item"><span>Blue Premium</span><b>v18.2</b></div>
    </Page>
  );

  return (
    <>
      <TopBar title="Settings and activity" onBack={onBack} cls="sethead" right={<span className="gearicon">⚙</span>} />
      <div className="sets2 premium-settings">
        <Sec icon="👤" t="Your account" />
        <Row icon="👤" tint="#e1ecff" label="Account" sub="Manage your account details" to="account" />
        <Row icon="🔒" tint="#dfeaff" label="Account privacy" sub="Private account, who can see your content" value={s.private ? "Private" : "Public"} to="privacy" />
        <Row icon="⭐" tint="#fff3cc" label="Close friends" sub="Share with your close friends" value={cf ? cf.filter(z => z.close).length : ""} to="close" />
        <Row icon="🚫" tint="#ffe2e2" label="Blocked" sub="Manage blocked accounts" value={blocked ? blocked.length : ""} to="blocked" />
        <Sec icon="👥" t="How others can interact with you" />
        <Row icon="✉️" tint="#e1ecff" label="Messages" sub="Control who can message you" value={s.dmOnly ? "Followed only" : "Everyone"} to="messages" />
        <Row icon="🟢" tint="#dcf6e3" label="Activity status" sub="Show when you're active" value={s.hideOnline ? "Off" : "On"} to="activity" />
        <Row icon="🔗" tint="#e1ecff" label="Sharing" sub="Choose who can share your content" to="sharing" />
        <Row icon="👁" tint="#e1ecff" label="Like and view counts" sub="Control who can see your likes and views" to="counts" />
        <Sec icon="▦" t="Your app and media" />
        <Row icon="🌐" tint="#dcf0ff" label="Language and translations" value={LANGNAME[lang]} to="language" />
        <Row icon="📱" tint="#e1ecff" label="Device permissions" sub="Manage device access" to="perms" />
        <Row icon="⬇️" tint="#e1ecff" label="Download your information" sub="Get a copy of your data" to="download" />
        {isAdm && <Row icon="📢" tint="#fff1d6" label="Ads manager" sub="Sponsored ads aur network code" to="ads" />}
        <Row icon="♿" tint="#dfeaff" label="Accessibility" sub="Make the app easier to use" to="access" />
        <Sec icon="ℹ️" t="More info and support" />
        <Row icon="🛟" tint="#ffe2e2" label="Help" sub="Get help and support" to="help" />
        <Row icon="🛡" tint="#dfeaff" label="Privacy Center" sub="Learn about your privacy" to="privacy2" />
        <Row icon="ℹ️" tint="#dfeaff" label="About" sub="App version, terms and more" to="about" />
        <button className="logoutbtn" onClick={onLogout}>{IC.exit}<span>Log out</span></button>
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

function ChatText({ t, go }) {
  const m = /(https?:\/\/[^\s]*\/\?reel=([A-Za-z0-9_-]+))/.exec(t || "");
  if (!m || !go) return <div>{linkify(t)}</div>;
  const head = t.replace(m[1], "").trim();
  return (
    <div className="chreel">
      <div>{head}</div>
      <button onClick={() => go({ type: "reelfeed", items: [m[2]], start: 0, more: false })}>▶ Reel dekho</button>
    </div>
  );
}
function Conversation({ session, other, onBack, onAuthFail, onCall, go }) {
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
    lastId.current = 0;
    setMsgs([]);
    setLoaded(false);
    setErr("");
    setPanel(false);
    setView(null);
  }, [other]);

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
        <button className="ghost back" onClick={onBack} aria-label="Wapas">{RI.back}</button>
        <Avatar name={other} ver={ver} token={session.token} />
        <div className="grow"><Name u={other} /><div className="muted small">{online ? "Online" : "Offline"}</div></div>
        <button className="ghost callbtn" onClick={() => onCall(false)} aria-label="Voice call">{IC.phone}</button>
        <button className="ghost callbtn" onClick={() => onCall(true)} aria-label="Video call">{IC.video}</button>
      </header>
      <div className="msgs" ref={box}>
        {loaded && !msgs.length && <p className="empty">{other} ko pehla message bhejo.</p>}
        {msgs.map(m => (
          <div key={m.id} className={"m" + (m.from === session.username ? " me" : "") + (m.type === "sticker" ? " stk" : m.type === "image" ? " img" : "")}>
            {m.type === "image" ? <ChatImage id={m.img} token={session.token} onOpen={setView} />
              : m.type === "sticker" ? <div className="sticker">{m.text}</div> : <ChatText t={m.text} go={go} />}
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
