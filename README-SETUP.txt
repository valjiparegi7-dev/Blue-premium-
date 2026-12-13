Blue AI (Groq) Setup Guide for Render
====================================

1. Get a free API key from Groq Console:
   https://console.groq.com/keys

2. Update your server.js:
   - Keep your existing Express setup, MongoDB connection, and health routes intact.
   - Replace or add the /api/ai route using `server-ai-route.js`.

3. Set Environment Variables on Render:
   - GROQ_API_KEY  = gsk_... (your Groq API key, no leading/trailing spaces)
   - GROQ_MODEL    = openai/gpt-oss-20b (optional; defaults to openai/gpt-oss-20b)

4. Redeploy on Render and test Blue AI with "Hi".
