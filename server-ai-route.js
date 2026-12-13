// Blue AI (/api/ai) route using Groq API (with safe fallback)
// Add this route to your existing server.js (keeping your DB / healthcheck routes intact).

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
        'Authorization': `Bearer ${groqKey}`,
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
