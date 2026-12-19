# J.A.R.V.I.S. Mobile App (Zero-Cost PWA for iPhone & Android)

A lightweight, 100% JavaScript Progressive Web App (PWA) that installs directly onto your **iPhone** and **Android** home screen like a native app — with **$0 hosting cost**, **$0 Apple Developer fee**, and **$0 AI API cost** using free tiers.

## Features Included
- **Arc Reactor HUD & Voice Interface**: Animated canvas orb that reacts to idle, listening, thinking, and speaking states.
- **Voice In & Voice Out**: Uses Web Speech API for voice commands and Speech Synthesis (auto-selecting a British voice for a classic J.A.R.V.I.S. feel).
- **Hands-Free & Wake Word Mode**: Optional continuous listening with `"Jarvis"` wake-word filtering.
- **Zero-Key Built-in Skills (Works Immediately)**:
  - Live Weather via Open-Meteo (no API key required)
  - Countdown Timers with spoken alerts & vibration
  - Local Tasks / Reminders & Personal Memory Bank (`localStorage`)
  - Calculator, Date/Time, Device Diagnostics (battery/network), Wikipedia summaries, and quick app/web launcher
- **Full AI Brain & Camera Vision ($0 Free Tier)**:
  - Plug in a free **Google Gemini API key** (from Google AI Studio — no credit card) for full AI chat + **Camera Vision** (snap a photo and ask J.A.R.V.I.S. about it).
  - Or plug in a free **Groq API key** (`llama-3.3-70b-versatile`) or any OpenAI-compatible endpoint (OpenRouter / Ollama).

---

## Step 1: Host for Free (Required for Mic, Camera & Mobile Install)
Mobile browsers require **HTTPS** for microphone access and "Add to Home Screen" installation. Pick either free option (takes ~2 minutes):

### Option A — Netlify Drop (Fastest, No Git Required)
1. Unzip `jarvis-mobile-pwa.zip`.
2. Go to **https://app.netlify.com/drop** on your computer (or phone).
3. Drag and drop the `jarvis-mobile-pwa` folder onto the page.
4. Netlify immediately gives you a free permanent `https://...netlify.app` link.

### Option B — GitHub Pages (Free Forever)
1. Create a free GitHub repository and upload all files inside `jarvis-mobile-pwa/`.
2. Go to **Settings -> Pages**, choose `main` branch and `/ (root)`, and click **Save**.
3. Open your live `https://<username>.github.io/<repo>/` URL.

---

## Step 2: Install on iPhone & Android

### On iPhone (iOS)
1. Open your HTTPS link in **Safari** (must be Safari on iOS).
2. Tap the **Share** button (square with upward arrow).
3. Scroll down and tap **Add to Home Screen** -> **Add**.
4. Launch **J.A.R.V.I.S.** from your home screen — it opens full-screen like a native app.

### On Android
1. Open your HTTPS link in **Chrome**.
2. Tap the **⬇ Install** icon inside the top bar of the app (or Chrome menu `⋮` -> **Install app** / **Add to Home screen**).
3. Launch **J.A.R.V.I.S.** from your home screen or app drawer.

---

## Step 3: Unlock Full AI Chat & Camera Vision ($0 Cost)
1. Open the app and tap the **⚙ Settings** button in the top-right corner.
2. Under **AI Brain Provider**, select **Google Gemini API (Free Tier)** (recommended for both chat + camera vision) or **Groq API (Free Tier)**.
3. Grab a free key (no credit card required):
   - **Gemini**: Go to **https://aistudio.google.com**, sign in with Google, and click **Get API key**.
   - **Groq**: Go to **https://console.groq.com**, sign up, and create an API key.
4. Paste the key into Settings and tap **Save Config**. Your key stays stored **only on your own phone** in `localStorage`.

---

## Note on Mobile Browser Limitations
Because this is a zero-cost web/PWA app (not a native OS-level accessibility app), iOS and Android security sandboxes prevent JavaScript from silently toggling hardware settings (like flashlight/Bluetooth) or controlling third-party apps in the background. Everything else — voice conversation, camera vision, weather, timers, reminders, memory, web search, and launching apps via URLs — works seamlessly on both platforms.
