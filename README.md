# Blue Premium v15

Mobile + username + password se account, profile photo, username search, private chat.

## Server (Render)
- Build Command: npm install && npm run build
- Start Command: npm start
- Environment variable: MONGODB_URI = MongoDB Atlas ka connection string
  (iske bina accounts aur messages sirf memory mein rehte hain aur server sone par mit jaate hain)

Check: https://aapka-url.onrender.com/api/health  ->  {"ok":true,"db":"mongodb"}

## v15 changes
- Chats screen: Blue Premium header (logo, search, bell), Chats / Stories / Reels pills, unread count badges
- Profile: new look, stats strip (total likes, comments, followers), Reels / Post / Like Reels tabs
- Settings: new look + Sharing, Like and view counts, Download your information, Accessibility
- Create: new "Add to story" studio (Camera / Video / Gallery, tools, Close Friends, Share)

## v16 changes
- Home tab = chat list (header, Chats / Stories / Reels pills). Old chat tab replaced by "Blue AI" assistant tab.
- Chat screen: voice call + video call buttons (WebRTC, signaling via /api/call/*)

### Environment variables (Render)
- GEMINI_API_KEY    -> FREE AI ke liye (aistudio.google.com/apikey se free key, card nahi chahiye)
- GEMINI_MODEL      -> optional, default gemini-2.5-flash (agar "model not found" aaye to AI Studio me jo model free ho wo naam daalo)
- ANTHROPIC_API_KEY -> optional paid alternative (GEMINI_API_KEY na ho tab chalta hai)
- AI_MODEL          -> sirf Anthropic ke liye, default claude-haiku-5-5
- TURN_URL, TURN_USER, TURN_PASS -> optional, strict network par call connect karne ke liye

## v18.3 changes
- AI ab Groq se bhi chalta hai. Order: GROQ_API_KEY -> GEMINI_API_KEY -> ANTHROPIC_API_KEY
- GROQ_API_KEY     -> Groq ki key
- GROQ_MODEL       -> optional, default openai/gpt-oss-20b
- JAMENDO_ID ya JAMENDO_CLIENT_ID -> dono naam chalte hain (music library)

## v18.4 changes
- Create screen me "Music" ab seedha Music library kholta hai (pehle file upload khulta tha).
  Gaana chuno -> phir photo/video chuno -> gaana editor me pehle se laga hota hai.

## v18.5 changes
- Create > "AI Edit" ab seedha AI Image Edit screen kholta hai (upload dialog nahi).
  Photo chuno -> prompt likho (jaise "background sunset karo") -> AI nayi photo banata hai -> "Aage badho" se story editor.
- Editor ke AI panel me bhi prompt se asli AI image edit.
- Render environment:
  - GEMINI_API_KEY -> zaroori (aistudio.google.com/apikey). Bina key ke sirf purana filter-style chalta hai.
  - IMAGE_MODEL    -> optional, default gemini-2.5-flash-image

## v18.6 changes
- AI Image Edit ab Hugging Face se bhi chalta hai (Qwen-Image-Edit, fail ho to FLUX.1-Kontext-dev).
- Render environment:
  - HF_TOKEN       -> Hugging Face token ("Make calls to Inference Providers" permission)
  - GEMINI_API_KEY -> optional. Dono ho to pehle Hugging Face, fail ho to Gemini. (Google image models par free quota nahi deta)
  - IMAGE_PROVIDER=gemini -> order ulta karne ke liye (optional)
  - HF_IMAGE_MODEL / HF_PROVIDER -> optional (default Qwen/Qwen-Image-Edit, fal-ai)
