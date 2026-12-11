import { useEffect, useRef, useState } from "react";

// Server address: app builder /api ko aapke server par bhejta hai.
// Browser mein alag server use karna ho to .env mein VITE_API_URL set karo.
const API = (import.meta.env.VITE_API_URL || "") + "/api";

async function call(path, body) {
  const res = await fetch(API + path, body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : undefined);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Server se connect nahi ho paaya");
  return data;
}

export default function App() {
  const [me, setMe] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [msgs, setMsgs] = useState([]);
  const [online, setOnline] = useState([]);
  const [typing, setTyping] = useState([]);
  const [text, setText] = useState("");
  const lastId = useRef(0);
  const typingUntil = useRef(0);
  const box = useRef(null);

  async function join() {
    const n = name.trim();
    if (!n) return setErr("Username likho");
    try {
      await call("/join", { name: n });
      setErr("");
      setMe(n);
    } catch (e) { setErr(e.message); }
  }

  // Har 1.5 second par naye messages lo
  useEffect(() => {
    if (!me) return;
    let stop = false;
    async function poll() {
      try {
        const isTyping = Date.now() < typingUntil.current;
        const d = await call("/poll", { name: me, after: lastId.current, typing: isTyping });
        if (stop) return;
        if (d.messages.length) {
          lastId.current = d.messages[d.messages.length - 1].id;
          setMsgs(m => [...m, ...d.messages]);
        }
        setOnline(d.online);
        setTyping(d.typing.filter(t => t !== me));
      } catch {}
      if (!stop) setTimeout(poll, 1500);
    }
    poll();
    return () => { stop = true; };
  }, [me]);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [msgs]);

  async function send(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    typingUntil.current = 0;
    try { await call("/send", { name: me, text: t }); } catch (e) { setErr(e.message); }
  }

  if (!me) {
    return (
      <div className="login">
        <div className="card">
          <h1>Gupshup</h1>
          <p>Bas apna naam likho aur chat shuru karo.</p>
          <input value={name} maxLength={20} placeholder="Username" autoFocus
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === "Enter" && join()} />
          <button onClick={join}>Chat mein jao</button>
          <div className="err">{err}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="chat">
      <header>
        <b>Gupshup</b>
        <span className="online">{online.length} online: {online.join(", ")}</span>
      </header>
      <div className="msgs" ref={box}>
        {msgs.map(m => m.system
          ? <div key={m.id} className="sys">{m.text}</div>
          : (
            <div key={m.id} className={"m" + (m.name === me ? " me" : "")}>
              {m.name !== me && <div className="n">{m.name}</div>}
              <div>{m.text}</div>
              <div className="t">
                {new Date(m.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          ))}
      </div>
      <div className="typing">{typing.length ? typing.join(", ") + " likh rahe hain…" : err}</div>
      <form onSubmit={send}>
        <input value={text} maxLength={1000} placeholder="Message likho…"
          onChange={e => { setText(e.target.value); typingUntil.current = Date.now() + 2000; }} />
        <button>Bhejo</button>
      </form>
    </div>
  );
}
