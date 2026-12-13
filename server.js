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

// Blue AI route (Groq API + safe fallback — har message ka jawab)
app.post('/api/ai', async (req, res) => {
  try {
    const body = req.body;
    let rawPrompt = '';

    if (typeof body === 'string') {
      rawPrompt = body;
    } else if (body && typeof body === 'object') {
      rawPrompt =
        body.prompt ??
        body.message ??
        body.text ??
        body.input ??
        body.question ??
        body.query ??
        body.content ??
        body.msg ??
        '';
    }

    const prompt = String(rawPrompt).trim() || 'Hello';

    const groqKey = (process.env.GROQ_API_KEY || '').trim();
    const groqModel = (process.env.GROQ_MODEL || 'openai/gpt-oss-20b').trim();

    if (!groqKey) {
      return res.json({
        reply: 'AI abhi setup nahi hua hai (Render par GROQ_API_KEY add karein).'
      });
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: groqModel,
        messages: [
          {
            role: 'system',
            content:
              'Tum Blue AI ho — ek helpful Hindi/Hinglish assistant. User ke har message ka seedha, clear aur helpful jawab do.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 800
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Groq AI error:', response.status, JSON.stringify(data));
      return res.json({
        reply: 'Blue AI abhi busy hai, thodi der baad dubara try karein.'
      });
    }

    const reply =
      data?.choices?.[0]?.message?.content?.trim() ||
      'Namaste! Main Blue AI hoon, bataiye main aapki kya madad kar sakta hoon?';
    return res.json({ reply });
  } catch (err) {
    console.error('AI route error:', err);
    return res.json({
      reply: 'Network error aaya hai, kripya thodi der baad try karein.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
