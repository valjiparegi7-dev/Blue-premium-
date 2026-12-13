import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.text({ limit: '2mb' }));

const PORT = process.env.PORT || 3000;
const MONGO_URI = (process.env.MONGO_URI || process.env.MONGODB_URI || '').trim();

let dbStatus = 'disconnected';
if (MONGO_URI) {
  mongoose
    .connect(MONGO_URI)
    .then(() => {
      dbStatus = 'mongodb';
      console.log('MongoDB connected');
    })
    .catch((err) => {
      dbStatus = 'error';
      console.error('MongoDB connection error:', err.message);
    });
}

// Health check route
app.get('/', (req, res) => {
  res.json({ ok: true, db: dbStatus });
});

app.get('/health', (req, res) => {
  res.json({ ok: true, db: dbStatus });
});

// Jamendo Music Library routes (/api/music & /api/music/search)
async function fetchJamendoTracks({ q = '', tag = '', limit = 15, offset = 0 } = {}) {
  const clientId = (process.env.JAMENDO_CLIENT_ID || '').trim();
  if (!clientId) {
    return {
      configured: false,
      tracks: [],
      message: 'Music library ke liye Render par JAMENDO_CLIENT_ID set karein.'
    };
  }

  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 15, 1), 50);
  const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

  const params = new URLSearchParams({
    client_id: clientId,
    format: 'json',
    limit: String(safeLimit),
    offset: String(safeOffset),
    audioformat: 'mp32',
    imagesize: '300',
    order: q ? 'relevance' : 'popularity_total'
  });

  if (q) {
    params.set('namesearch', q);
  }
  if (tag) {
    params.set('tags', tag);
  }

  const url = `https://api.jamendo.com/v3.0/tracks/?${params.toString()}`;
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok || data?.headers?.code !== 0) {
    console.error('Jamendo API error:', response.status, JSON.stringify(data));
    return {
      configured: true,
      tracks: [],
      message: 'Jamendo music fetch karne mein dikkat aayi, thodi der baad try karein.'
    };
  }

  const tracks = (data?.results || []).map((t) => ({
    id: String(t.id),
    title: t.name || 'Untitled Track',
    artist: t.artist_name || 'Unknown Artist',
    album: t.album_name || '',
    durationSec: Number(t.duration) || 0,
    coverUrl: t.image || '',
    audioUrl: t.audio || '',
    downloadUrl: t.audiodownload_allowed ? t.audiodownload || '' : '',
    downloadAllowed: Boolean(t.audiodownload_allowed),
    licenseUrl: t.license_ccurl || '',
    source: 'jamendo'
  }));

  return {
    configured: true,
    tracks,
    count: tracks.length
  };
}

app.get('/api/music', async (req, res) => {
  try {
    const { q = '', tag = '', limit = '15', offset = '0' } = req.query;
    const result = await fetchJamendoTracks({
      q: String(q || '').trim(),
      tag: String(tag || '').trim(),
      limit,
      offset
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    console.error('GET /api/music error:', err);
    return res.json({
      ok: false,
      tracks: [],
      message: 'Music library load karte waqt network error aaya.'
    });
  }
});

app.get('/api/music/search', async (req, res) => {
  try {
    const q = String(req.query?.q || req.query?.query || '').trim();
    const tag = String(req.query?.tag || '').trim();
    const limit = req.query?.limit || '20';
    const result = await fetchJamendoTracks({ q, tag, limit });
    return res.json({ ok: true, ...result });
  } catch (err) {
    console.error('GET /api/music/search error:', err);
    return res.json({
      ok: false,
      tracks: [],
      message: 'Song search karte waqt network error aaya.'
    });
  }
});

// Blue AI route (Groq API) — app jo bhi format bheje (prompt / message / messages[] / history), sab chalega
const SYSTEM_PROMPT =
  'Tum Blue AI ho — Blue Premium app ka helpful assistant. User ne jo poocha hai uska seedha, specific aur clear jawab do. ' +
  'Sirf greeting (Namaste) kabhi mat do. User jis bhasha mein likhe (Hindi, Hinglish ya English) usi mein jawab do. Jawab chhota aur kaam ka rakho.';

const textOf = (m) => {
  if (m == null) return '';
  if (typeof m === 'string') return m;
  const v = m.content ?? m.text ?? m.message ?? m.msg ?? m.prompt ?? '';
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : x?.text || '')).join(' ');
  return String(v);
};

const roleOf = (m) => {
  const r = String(m?.role ?? m?.from ?? m?.sender ?? m?.author ?? '').toLowerCase();
  return ['assistant', 'ai', 'bot', 'blue ai', 'blueai', 'model'].includes(r) ? 'assistant' : 'user';
};

function readChat(body) {
  if (typeof body === 'string') {
    try { return readChat(JSON.parse(body)); } catch { return body.trim() ? [{ role: 'user', content: body.trim() }] : []; }
  }
  if (!body || typeof body !== 'object') return [];

  const list = [body.messages, body.history, body.conversation, body.chat].find(Array.isArray);
  let out = [];
  if (list) {
    out = list
      .map((m) => ({ role: roleOf(m), content: textOf(m).trim().slice(0, 4000) }))
      .filter((m) => m.content);
  }

  const single = textOf(
    body.prompt ?? body.message ?? body.text ?? body.input ?? body.question ?? body.query ?? body.content ?? body.msg ?? ''
  ).trim();
  // Alag se aaya naya message list ke aakhri user message se alag ho to use jodo
  if (single && !(out.length && out[out.length - 1].role === 'user' && out[out.length - 1].content === single)) {
    out.push({ role: 'user', content: single.slice(0, 4000) });
  }

  // Aakhri 20 messages, same role ke lagataar messages merge, pehla message user ka
  const merged = [];
  for (const m of out.slice(-20)) {
    if (merged.length && merged[merged.length - 1].role === m.role) merged[merged.length - 1].content += '\n' + m.content;
    else merged.push({ ...m });
  }
  while (merged.length && merged[0].role !== 'user') merged.shift();
  return merged;
}

app.post('/api/ai', async (req, res) => {
  try {
    const chat = readChat(req.body);
    if (!chat.length || chat[chat.length - 1].role !== 'user') {
      console.warn('AI: user ka message nahi mila. Body keys:', Object.keys(req.body || {}));
      return res.json({ reply: 'Kuch likhiye, phir main jawab dunga.' });
    }

    const groqKey = (process.env.GROQ_API_KEY || '').trim();
    const groqModel = (process.env.GROQ_MODEL || 'openai/gpt-oss-20b').trim();
    const groqUrl = (process.env.GROQ_API_URL || 'https://api.groq.com/openai/v1/chat/completions').trim();

    if (!groqKey) {
      return res.json({ reply: 'AI abhi setup nahi hua hai (Render par GROQ_API_KEY add karein).' });
    }

    const payload = {
      model: groqModel,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...chat],
      temperature: 0.7,
      // Reasoning model (gpt-oss) soch-vichar mein tokens kharch karta hai, isliye limit badi rakhi hai
      max_tokens: 2000
    };
    if (groqModel.includes('gpt-oss')) payload.reasoning_effort = 'low';

    const response = await fetch(groqUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error('Groq AI error:', response.status, JSON.stringify(data));
      return res.json({ reply: 'Blue AI abhi busy hai, thodi der baad dubara try karein.' });
    }

    const reply = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!reply) {
      console.error('Groq ne khaali jawab diya:', JSON.stringify(data).slice(0, 500));
      return res.json({ reply: 'Is sawal ka jawab nahi ban paaya, ek baar dobara poochhiye.' });
    }
    return res.json({ reply });
  } catch (err) {
    console.error('AI route error:', err);
    return res.json({ reply: 'Network error aaya hai, kripya thodi der baad try karein.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
