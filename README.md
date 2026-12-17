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

## v18.7 changes
- Image edit error ab saaf batata hai: Hugging Face (402) = credits nahi, (429) = limit. Dono provider fail hone par dono ke error dikhte hain.

## v18.8 changes
- AI Image Edit me Agnes AI (agnes-image-2.1-flash) jud gaya. Order: Agnes -> Hugging Face -> Gemini (jo key Render me ho).
- Render environment:
  - AGNES_API_KEY -> platform.agnes-ai.com se "Create new secret key"
  - AGNES_MODEL, AGNES_BASE_URL -> optional
  - IMAGE_PROVIDER=agnes|hf|gemini -> kisi ko sabse pehle chalane ke liye (optional)

## v18.9 – Instagram jaisa Reels feed
- Reels tab ya profile ki kisi reel par tap karo → poori screen ki reel khulti hai.
- Upar swipe = agli reel, neeche swipe = pichli. Sirf screen wali reel chalti hai.
- Ek tap = pause/play, double tap = like, 🔊 se awaaz on/off, 💬 comments, ↗ share.
- Aakhir ke paas naye reels apne aap load hote hain. ← se wapas Reels tab par.
- v18.9.1: Reels ke buttons glass-style round icons (professional line icons), emoji hata diye.
- v18.10.0: Reel Share ab app ke andar dost ko bhejta hai (chat me reel card, tap par reel khulti). ?reel=ID link bhi khulta hai.
- v18.11.0: Naya glass-blue Edit Profile screen (Name, Username, Pronouns, Bio, Links, Banners, Gender, Save). server.js me /api/profile/save.
- v18.12.0: Notifications ab alag full screen page (glass 3D cards, white text, type icons). Bell dabane par khulta hai.
- v18.13.0: Poora app neela glass theme: white text/icons, glass buttons, cards aur nav. Login/settings dialogs white hi rahe.
- v18.14.0: Neela theme hata diya. Background white, icons/buttons white glass (halki chamak + shadow). Notifications aur Edit Profile bhi white.
- v18.15.0: Browser ka upar ka hissa white (theme-color). Naya Template Gallery: 21 templates (Trending, Birthday, Love, Festival, Travel, Party, Quotes, Minimal), template chuno -> photo/video lagao -> story/reel/post.
- v18.16.0: Story kisne dekhi (viewers list), story delete, reel views count. server.js: /api/story/view, /story/viewers, /story/delete, /reel/view.
- v18.17.0: Community music library: story/reel me lagaya gaana sabke liye Music library (👥 Community tab) me aa jata hai, use count ke saath.
- v18.18.0: Ads system. Settings -> Ads manager (sirf admin: username `bluepremium`, ya Render me ADMIN_USERS=user1,user2). Apna ad (photo/video + link) ya kisi bhi ad network ka code paste karo. Reels me har 4 reel ke baad aur Home chat list me "Sponsored" ad dikhta hai. Views/taps/CTR ginti.
- v18.19.0: Network ad code ab apne domain ke /adframe/ page me chalta hai (ad scripts ko asli site ka naam dikhta hai, document.write bhi chalta hai). Ads manager me ad ki ooncha'i (px) ka field.
