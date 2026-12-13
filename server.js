import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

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

// Blue AI route (Groq API + safe fallback)
app.post('/api/ai', async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || req.body?.message || '').trim();
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt zaroori hai' });
    }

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
            content: 'Tum Blue AI ho — ek helpful Hindi/Hinglish assistant. Seedha aur clear jawab do.'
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

    const reply = data?.choices?.[0]?.message?.content?.trim() || 'Jawab nahi mil paaya.';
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
