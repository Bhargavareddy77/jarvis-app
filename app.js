/* ============================================================================
 * J.A.R.V.I.S. Mobile Assistant (Zero-Cost PWA for iPhone & Android)
 * Pure JavaScript — No build step, no paid server required.
 * ============================================================================ */

const STORAGE_KEYS = {
  SETTINGS: 'jarvis_settings_v1',
  HISTORY: 'jarvis_history_v1',
  TASKS: 'jarvis_tasks_v1',
  MEMORIES: 'jarvis_memories_v1'
};

const DEFAULT_SETTINGS = {
  userName: 'Sir',
  provider: 'builtin', // 'builtin' | 'gemini' | 'groq' | 'custom'
  apiKey: '',
  model: 'gemini-3.8-flash',
  customUrl: '',
  voiceURI: '',
  muted: false,
  continuous: false,
  wakeWord: false
};

const PROVIDER_DEFAULTS = {
  gemini: {
    model: 'gemini-3.8-flash',
    help: 'Free tier (no credit card): get a key at aistudio.google.com. Supports Vision (camera photos)!'
  },
  groq: {
    model: 'llama-3.3-70b-versatile',
    help: 'Free tier: get a fast key at console.groq.com (models: llama-3.3-70b-versatile, llama-3.1-8b-instant).'
  },
  custom: {
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    help: 'Use any OpenAI-compatible API endpoint (e.g., OpenRouter free models or local Ollama).'
  }
};

// State
let settings = loadJSON(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS });
let chatHistory = loadJSON(STORAGE_KEYS.HISTORY, []);
let tasks = loadJSON(STORAGE_KEYS.TASKS, []);
let memories = loadJSON(STORAGE_KEYS.MEMORIES, []);
let currentState = 'idle'; // 'idle' | 'listening' | 'thinking' | 'speaking'
let pendingImage = null; // { base64, mimeType, dataUrl }
let activeTimers = [];
let deferredInstallPrompt = null;

// DOM elements
const els = {
  statusDot: document.getElementById('statusDot'),
  statusLabel: document.getElementById('statusLabel'),
  clockChip: document.getElementById('clockChip'),
  batteryChip: document.getElementById('batteryChip'),
  brainChip: document.getElementById('brainChip'),
  orbButton: document.getElementById('orbButton'),
  orbHint: document.getElementById('orbHint'),
  reactorCanvas: document.getElementById('reactorCanvas'),
  chatLog: document.getElementById('chatLog'),
  textInput: document.getElementById('textInput'),
  sendBtn: document.getElementById('sendBtn'),
  cameraBtn: document.getElementById('cameraBtn'),
  cameraInput: document.getElementById('cameraInput'),
  imagePreviewBar: document.getElementById('imagePreviewBar'),
  imagePreviewThumb: document.getElementById('imagePreviewThumb'),
  clearImageBtn: document.getElementById('clearImageBtn'),
  timersBar: document.getElementById('timersBar'),
  muteBtn: document.getElementById('muteBtn'),
  installBtn: document.getElementById('installBtn'),
  tasksBtn: document.getElementById('tasksBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  settingsModal: document.getElementById('settingsModal'),
  tasksModal: document.getElementById('tasksModal'),
  userNameInput: document.getElementById('userNameInput'),
  providerSelect: document.getElementById('providerSelect'),
  apiKeyGroup: document.getElementById('apiKeyGroup'),
  apiKeyInput: document.getElementById('apiKeyInput'),
  apiKeyHelp: document.getElementById('apiKeyHelp'),
  modelGroup: document.getElementById('modelGroup'),
  modelInput: document.getElementById('modelInput'),
  customUrlGroup: document.getElementById('customUrlGroup'),
  customUrlInput: document.getElementById('customUrlInput'),
  voiceSelect: document.getElementById('voiceSelect'),
  continuousToggle: document.getElementById('continuousToggle'),
  wakeWordToggle: document.getElementById('wakeWordToggle'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  clearChatBtn: document.getElementById('clearChatBtn'),
  newTaskInput: document.getElementById('newTaskInput'),
  addTaskBtn: document.getElementById('addTaskBtn'),
  taskList: document.getElementById('taskList')
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('Storage error:', err);
  }
}

/* ============================================================================
 * 1. ARC REACTOR VISUALIZER (Canvas HUD)
 * ============================================================================ */
class ReactorVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.angle = 0;
    this.pulse = 0;
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  animate() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);

    const speed = currentState === 'thinking' ? 0.055 : currentState === 'speaking' ? 0.032 : currentState === 'listening' ? 0.025 : 0.009;
    this.angle += speed;
    this.pulse += currentState === 'idle' ? 0.04 : 0.14;

    const colors = {
      idle: { main: '#00d4ff', bright: '#73f0ff', glow: 'rgba(0, 212, 255, 0.25)' },
      listening: { main: '#3cff9b', bright: '#a7ffd0', glow: 'rgba(60, 255, 155, 0.32)' },
      thinking: { main: '#ffbf47', bright: '#ffe3a3', glow: 'rgba(255, 191, 71, 0.32)' },
      speaking: { main: '#00eeff', bright: '#ffffff', glow: 'rgba(0, 238, 255, 0.42)' }
    }[currentState];

    const amp = currentState === 'speaking' ? 9 : currentState === 'listening' ? 7 : 3;
    const wave = Math.sin(this.pulse) * amp;

    // Outer ambient glow
    const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 108 + wave);
    grad.addColorStop(0, colors.glow);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 108 + wave, 0, Math.PI * 2);
    ctx.fill();

    // Outer rotating dashed ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.angle);
    ctx.strokeStyle = colors.main;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 10, 6, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Counter-rotating segmented coils
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.angle * 1.4);
    ctx.strokeStyle = colors.bright;
    ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 58);
      ctx.lineTo(Math.cos(a) * (72 + wave * 0.4), Math.sin(a) * (72 + wave * 0.4));
      ctx.stroke();
    }
    ctx.restore();

    // Inner core ring
    ctx.strokeStyle = colors.main;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 46 + wave * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Reactor core
    const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 32 + wave * 0.4);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.5, colors.bright);
    coreGrad.addColorStop(1, 'rgba(0, 212, 255, 0.08)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 32 + wave * 0.4, 0, Math.PI * 2);
    ctx.fill();

    requestAnimationFrame(this.animate);
  }
}

/* ============================================================================
 * 2. SPEECH ENGINE (Voice Recognition & Synthesis)
 * ============================================================================ */
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;

function initSpeechRecognition() {
  if (!SpeechRecognitionAPI) return;
  recognition = new SpeechRecognitionAPI();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isListening = true;
    setAssistantState('listening', 'LISTENING...');
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript.trim();
    if (!transcript) return;

    if (settings.continuous && settings.wakeWord) {
      const lower = transcript.toLowerCase();
      if (!lower.includes('jarvis')) {
        return; // Ignore ambient speech without wake word
      }
      const cleaned = transcript.replace(/^(hey\s+|ok\s+)?jarvis[,:\s]*/i, '').trim() || 'Hello Jarvis';
      handleUserMessage(cleaned);
    } else {
      handleUserMessage(transcript);
    }
  };

  recognition.onerror = (event) => {
    isListening = false;
    if (event.error === 'not-allowed') {
      addMessage('jarvis', 'Microphone permission was denied. Please allow microphone access in your browser settings, or type below.');
    }
    setAssistantState('idle');
  };

  recognition.onend = () => {
    isListening = false;
    if (currentState === 'listening') {
      setAssistantState('idle');
    }
    if (settings.continuous && currentState === 'idle') {
      setTimeout(() => {
        if (settings.continuous && !isListening && currentState === 'idle') {
          startListening(true);
        }
      }, 450);
    }
  };
}

function startListening(silent = false) {
  if (!recognition) {
    if (!silent) {
      addMessage('jarvis', 'Voice recognition is not supported in this browser. On iPhone, use Safari; on Android, use Chrome — or type your command below.');
    }
    return;
  }
  // Stop TTS before listening
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  try {
    recognition.start();
  } catch {
    // Already running
  }
}

function stopListening() {
  if (recognition && isListening) {
    recognition.stop();
  }
  isListening = false;
  setAssistantState('idle');
}

function populateVoices() {
  if (!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return;

  els.voiceSelect.innerHTML = '';
  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = 'Auto (Prefer British / JARVIS Voice)';
  els.voiceSelect.appendChild(defaultOpt);

  voices.forEach((v) => {
    const opt = document.createElement('option');
    opt.value = v.voiceURI;
    opt.textContent = `${v.name} (${v.lang})`;
    if (v.voiceURI === settings.voiceURI) opt.selected = true;
    els.voiceSelect.appendChild(opt);
  });
}

function pickJarvisVoice() {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  if (settings.voiceURI) {
    const chosen = voices.find((v) => v.voiceURI === settings.voiceURI);
    if (chosen) return chosen;
  }
  // Prefer crisp British male voices for classic J.A.R.V.I.S. feel
  return (
    voices.find((v) => /daniel/i.test(v.name) && /en-GB/i.test(v.lang)) ||
    voices.find((v) => /google uk english male/i.test(v.name)) ||
    voices.find((v) => /ryan|arthur|oliver|george/i.test(v.name) && /en/i.test(v.lang)) ||
    voices.find((v) => /en-GB/i.test(v.lang)) ||
    voices.find((v) => /en/i.test(v.lang)) ||
    voices[0]
  );
}

function speak(text) {
  if (settings.muted || !('speechSynthesis' in window)) {
    setAssistantState('idle');
    return;
  }
  window.speechSynthesis.cancel();
  // Strip markdown symbols for cleaner speech
  const cleanText = text.replace(/[*_`#>-]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleanText) return;

  const utterance = new SpeechSynthesisUtterance(cleanText);
  const voice = pickJarvisVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = 1.02;
  utterance.pitch = 0.94;

  utterance.onstart = () => setAssistantState('speaking', 'SPEAKING');
  utterance.onend = () => {
    setAssistantState('idle');
    if (settings.continuous) {
      setTimeout(() => startListening(true), 350);
    }
  };
  utterance.onerror = () => setAssistantState('idle');

  window.speechSynthesis.speak(utterance);
}

/* ============================================================================
 * 3. ZERO-COST BUILT-IN SKILLS (No API Key Required)
 * ============================================================================ */
async function tryLocalSkills(input) {
  const q = input.trim();
  const lower = q.toLowerCase();

  // Time & Date
  if (/^(what('?s| is)? the )?time\b|current time/i.test(lower)) {
    const now = new Date();
    return `It is ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}, ${settings.userName}.`;
  }
  if (/^(what('?s| is)? (today'?s )?date|what day is it)/i.test(lower)) {
    const now = new Date();
    return `Today is ${now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}, ${settings.userName}.`;
  }

  // System Diagnostics
  if (/diagnostic|system status|battery|status report/i.test(lower)) {
    let batteryText = 'Battery telemetry restricted by browser';
    if (navigator.getBattery) {
      try {
        const b = await navigator.getBattery();
        batteryText = `${Math.round(b.level * 100)}% (${b.charging ? 'charging' : 'on battery'})`;
      } catch {}
    }
    const online = navigator.onLine ? 'Online' : 'Offline';
    const brain = settings.provider === 'builtin' ? 'Built-in Local Core' : `${settings.provider.toUpperCase()} (${settings.model})`;
    return `All systems operational, ${settings.userName}.\n• Power: ${batteryText}\n• Network: ${online}\n• AI Core: ${brain}\n• Tasks queued: ${tasks.filter((t) => !t.done).length}\n• Memories stored: ${memories.length}`;
  }

  // Timers ("set a timer for 5 minutes" / "timer 30 seconds")
  const timerMatch = lower.match(/timer.*?(\d+)\s*(second|sec|minute|min|hour|hr)s?/i);
  if (timerMatch) {
    const amount = parseInt(timerMatch[1], 10);
    const unit = timerMatch[2];
    const mult = unit.startsWith('h') ? 3600 : unit.startsWith('m') ? 60 : 1;
    const totalSec = amount * mult;
    if (totalSec > 0 && totalSec <= 86400) {
      createTimer(totalSec, `${amount} ${unit}${amount > 1 ? 's' : ''}`);
      return `Timer set for ${amount} ${unit}${amount > 1 ? 's' : ''}, ${settings.userName}. I will alert you when time is up.`;
    }
  }

  // Add Task ("add buy milk to my tasks" / "remind me to call mom")
  const addTaskMatch = q.match(/^(?:add\s+(.+?)\s+to\s+(?:my\s+)?(?:tasks?|to-?do|list)|remind me to\s+(.+))$/i);
  if (addTaskMatch) {
    const taskText = (addTaskMatch[1] || addTaskMatch[2]).trim();
    tasks.unshift({ id: Date.now(), text: taskText, done: false });
    saveJSON(STORAGE_KEYS.TASKS, tasks);
    renderTasks();
    return `Added "${taskText}" to your task list, ${settings.userName}.`;
  }

  // Show Tasks
  if (/^(show|list|what are)\s+(my\s+)?(tasks?|to-?do|reminders?)/i.test(lower) || lower === 'my tasks') {
    const open = tasks.filter((t) => !t.done);
    if (!open.length) return `Your task list is clear, ${settings.userName}.`;
    const list = open.map((t, i) => `${i + 1}. ${t.text}`).join('\n');
    return `You have ${open.length} active task${open.length > 1 ? 's' : ''}, ${settings.userName}:\n${list}`;
  }

  // Remember Personal Fact ("remember that my gate code is 4821")
  const memMatch = q.match(/^remember\s+(?:that\s+)?(.+)$/i);
  if (memMatch) {
    const fact = memMatch[1].trim();
    memories.push({ text: fact, savedAt: new Date().toISOString() });
    saveJSON(STORAGE_KEYS.MEMORIES, memories);
    return `Logged into local memory, ${settings.userName}: "${fact}".`;
  }

  if (/what do you remember|my memories/i.test(lower)) {
    if (!memories.length) return `No custom memories saved yet, ${settings.userName}. Say "Remember that..." to store something.`;
    return `Here is what I have stored locally:\n${memories.map((m, i) => `${i + 1}. ${m.text}`).join('\n')}`;
  }

  // Safe Calculator ("calculate 18% of 2450" or "25 * 48 + 12")
  const calcMatch = lower.match(/^(?:calculate|compute|what is|solve)?\s*([\d.\s+\-*/()^]+)$/);
  if (calcMatch && /[\d]/.test(calcMatch[1]) && /[+\-*/^]/.test(calcMatch[1])) {
    const result = safeCalculate(calcMatch[1]);
    if (result !== null) {
      return `The result is ${result}, ${settings.userName}.`;
    }
  }
  const pctMatch = lower.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/);
  if (pctMatch) {
    const val = (parseFloat(pctMatch[1]) / 100) * parseFloat(pctMatch[2]);
    return `${pctMatch[1]}% of ${pctMatch[2]} is ${Number(val.toFixed(4))}, ${settings.userName}.`;
  }

  // Free Live Weather (Open-Meteo — 100% Free, Zero API Key)
  if (/\bweather\b/i.test(lower)) {
    const cityMatch = q.match(/weather\s+(?:in|for|at)\s+([a-zA-Z\s,]+?)(?:\?|$)/i);
    return await fetchFreeWeather(cityMatch ? cityMatch[1].trim() : null);
  }

  // Quick App / Web Launcher
  const openMatch = lower.match(/^open\s+(youtube|google|maps|gmail|spotify|whatsapp|github|calendar|news|calculator)$/i);
  if (openMatch) {
    const urls = {
      youtube: 'https://m.youtube.com',
      google: 'https://www.google.com',
      maps: 'https://maps.google.com',
      gmail: 'https://mail.google.com',
      spotify: 'https://open.spotify.com',
      whatsapp: 'https://wa.me/',
      github: 'https://github.com',
      calendar: 'https://calendar.google.com',
      news: 'https://news.google.com'
    };
    const target = openMatch[1].toLowerCase();
    if (urls[target]) {
      window.open(urls[target], '_blank', 'noopener');
      return `Opening ${target} now, ${settings.userName}.`;
    }
  }

  const searchMatch = q.match(/^(?:search|google|look up)\s+(?:for\s+)?(.+)$/i);
  if (searchMatch) {
    const term = searchMatch[1].trim();
    window.open(`https://www.google.com/search?q=${encodeURIComponent(term)}`, '_blank', 'noopener');
    return `Searching Google for "${term}", ${settings.userName}.`;
  }

  // Wikipedia Random Fact or Quick Summary (when in built-in mode or explicitly asked)
  if (/wikipedia|interesting.*fact|random fact/i.test(lower)) {
    return await fetchWikipediaSummary(null);
  }

  return null;
}

function safeCalculate(expr) {
  try {
    const cleaned = expr.replace(/\^/g, '**').replace(/[^0-9+\-*/().\s]/g, '');
    if (!cleaned.trim()) return null;
    const fn = new Function(`"use strict"; return (${cleaned});`);
    const res = fn();
    if (typeof res === 'number' && Number.isFinite(res)) {
      return Number(res.toFixed(6));
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchFreeWeather(cityName) {
  try {
    let lat, lon, label;
    if (cityName) {
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1`);
      const geoData = await geoRes.json();
      if (!geoData.results || !geoData.results.length) {
        return `I could not locate "${cityName}" on weather maps, ${settings.userName}.`;
      }
      lat = geoData.results[0].latitude;
      lon = geoData.results[0].longitude;
      label = `${geoData.results[0].name}, ${geoData.results[0].country || ''}`.trim().replace(/,$/, '');
    } else {
      const coords = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('No geolocation'));
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve(pos.coords),
          (err) => reject(err),
          { timeout: 6000 }
        );
      }).catch(() => null);

      if (!coords) {
        return `Location permission wasn't granted. Ask "Weather in Mumbai" or "Weather in New York" to check any city, ${settings.userName}.`;
      }
      lat = coords.latitude;
      lon = coords.longitude;
      label = 'your current location';
    }

    const wRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`
    );
    const wData = await wRes.json();
    const c = wData.current;
    const desc = weatherCodeText(c.weather_code);
    return `Current weather for ${label}: ${c.temperature_2m}°C, ${desc}. Humidity is ${c.relative_humidity_2m}% with winds at ${c.wind_speed_10m} km/h.`;
  } catch {
    return `Unable to reach the weather satellite right now, ${settings.userName}. Please check your connection.`;
  }
}

function weatherCodeText(code) {
  const map = {
    0: 'clear skies', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast',
    45: 'foggy', 48: 'depositing rime fog', 51: 'light drizzle', 53: 'moderate drizzle',
    61: 'light rain', 63: 'moderate rain', 65: 'heavy rain',
    71: 'light snow', 73: 'moderate snow', 80: 'rain showers', 95: 'thunderstorm'
  };
  return map[code] || 'variable conditions';
}

async function fetchWikipediaSummary(topic) {
  try {
    const endpoint = topic
      ? `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`
      : `https://en.wikipedia.org/api/rest_v1/page/random/summary`;
    const res = await fetch(endpoint);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.extract) return null;
    const shortExtract = data.extract.split('. ').slice(0, 2).join('. ') + '.';
    return `${data.title}: ${shortExtract}`;
  } catch {
    return null;
  }
}

/* ============================================================================
 * 4. FREE-TIER AI BRAIN (Gemini / Groq / Custom + Built-in Fallback)
 * ============================================================================ */
function buildSystemPrompt() {
  const memText = memories.length
    ? `\nUser facts remembered locally:\n- ${memories.map((m) => m.text).join('\n- ')}`
    : '';
  const openTasks = tasks.filter((t) => !t.done);
  const taskText = openTasks.length
    ? `\nUser's current open tasks:\n- ${openTasks.map((t) => t.text).join('\n- ')}`
    : '';

  return (
    `You are J.A.R.V.I.S., a sharp, witty, calm, British-style personal AI assistant running on ${settings.userName}'s phone. ` +
    `Keep replies concise and voice-friendly (2-4 sentences unless detailed steps are requested). Address the user as "${settings.userName}" naturally, without overdoing it.` +
    memText +
    taskText
  );
}

async function askAIBrain(userText, imagePayload) {
  // Built-in no-key mode
  if (settings.provider === 'builtin' || !settings.apiKey.trim()) {
    if (imagePayload) {
      return `Camera vision needs a free Google Gemini API key. Open ⚙ Settings, choose "Google Gemini API (Free Tier)", and paste your free key from aistudio.google.com.`;
    }
    const wikiQuery = userText.replace(/^(who is|what is|tell me about|explain)\s+/i, '').replace(/\?$/, '').trim();
    if (wikiQuery.length > 2 && /^(who is|what is|tell me about|explain)\b/i.test(userText)) {
      const summary = await fetchWikipediaSummary(wikiQuery);
      if (summary) return summary;
    }
    return `I'm currently running in Built-in Offline Core mode, ${settings.userName}. I can handle weather, timers, math, tasks, local memory, diagnostics, Wikipedia lookups, and opening apps right now. For full conversational AI & camera vision at $0 cost, tap ⚙ Settings and add a free Gemini or Groq API key.`;
  }

  // Recent conversation turns for context
  const recent = chatHistory.slice(-10);

  if (settings.provider === 'gemini') {
    const model = settings.model.trim() || 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const contents = recent.map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    }));

    const currentParts = [{ text: userText || 'Describe what you see in this image.' }];
    if (imagePayload) {
      currentParts.push({
        inline_data: {
          mime_type: imagePayload.mimeType,
          data: imagePayload.base64
        }
      });
    }
    contents.push({ role: 'user', parts: currentParts });

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': settings.apiKey.trim()
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: buildSystemPrompt() }] },
        contents
      })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error?.message || `Gemini HTTP ${res.status}`);
    }
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || 'No response generated.';
  }

  // Groq or Custom OpenAI-Compatible Endpoint
  const endpoint =
    settings.provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : settings.customUrl.trim();

  if (!endpoint) {
    throw new Error('Please configure your Custom API URL in Settings.');
  }

  const messages = [
    { role: 'system', content: buildSystemPrompt() },
    ...recent.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
    { role: 'user', content: userText }
  ];

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: settings.model.trim() || 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.7
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `API HTTP ${res.status}`);
  }
  return data.choices?.[0]?.message?.content || 'No response generated.';
}

/* ============================================================================
 * 5. MAIN MESSAGE PIPELINE & TIMERS
 * ============================================================================ */
async function handleUserMessage(rawText) {
  const text = rawText.trim();
  if (!text && !pendingImage) return;

  const imgToSend = pendingImage;
  clearPendingImage();

  addMessage('user', text || '[Photo sent]', imgToSend?.dataUrl);
  setAssistantState('thinking', 'PROCESSING...');

  try {
    let reply = null;
    if (!imgToSend) {
      reply = await tryLocalSkills(text);
    }
    if (!reply) {
      reply = await askAIBrain(text, imgToSend);
    }

    addMessage('jarvis', reply);
    speak(reply);
  } catch (err) {
    const errMsg = `Apologies, ${settings.userName}. I encountered an error: ${err.message}`;
    addMessage('jarvis', errMsg);
    setAssistantState('idle');
  }
}

function createTimer(seconds, label) {
  const timer = {
    id: Date.now() + Math.random(),
    label,
    remaining: seconds
  };
  activeTimers.push(timer);
  renderTimers();

  timer.interval = setInterval(() => {
    timer.remaining -= 1;
    if (timer.remaining <= 0) {
      clearInterval(timer.interval);
      activeTimers = activeTimers.filter((t) => t.id !== timer.id);
      renderTimers();
      const alertText = `${settings.userName}, your ${timer.label} timer is complete.`;
      addMessage('jarvis', `⏰ ${alertText}`);
      speak(alertText);
      if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
    } else {
      renderTimers();
    }
  }, 1000);
}

function renderTimers() {
  if (!activeTimers.length) {
    els.timersBar.classList.add('hidden');
    els.timersBar.innerHTML = '';
    return;
  }
  els.timersBar.classList.remove('hidden');
  els.timersBar.innerHTML = activeTimers
    .map((t) => {
      const m = Math.floor(t.remaining / 60);
      const s = String(t.remaining % 60).padStart(2, '0');
      return `<span class="timer-pill">⏱ ${m}:${s}</span>`;
    })
    .join('');
}

/* ============================================================================
 * 6. UI HELPERS, TASKS, CAMERA & TELEMETRY
 * ============================================================================ */
function setAssistantState(state, customLabel) {
  currentState = state;
  els.statusDot.className = `status-dot ${state}`;
  const modeTag = settings.provider === 'builtin' ? 'LOCAL CORE' : settings.provider.toUpperCase();
  const labels = {
    idle: `STANDBY · ${modeTag}`,
    listening: 'LISTENING...',
    thinking: 'PROCESSING...',
    speaking: 'SPEAKING...'
  };
  els.statusLabel.textContent = customLabel || labels[state];
  els.orbHint.textContent =
    state === 'listening' ? 'TAP TO STOP' : state === 'speaking' ? 'TAP TO INTERRUPT' : 'TAP TO SPEAK';
}

function addMessage(role, text, imageUrl = null, persist = true) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;

  const meta = document.createElement('span');
  meta.className = 'msg-meta';
  meta.textContent = role === 'jarvis' ? 'J.A.R.V.I.S.' : settings.userName;
  div.appendChild(meta);

  const body = document.createTextNode(text);
  div.appendChild(body);

  if (imageUrl) {
    const img = document.createElement('img');
    img.src = imageUrl;
    img.className = 'chat-thumb';
    img.alt = 'Attached snapshot';
    div.appendChild(img);
  }

  els.chatLog.appendChild(div);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;

  if (persist) {
    chatHistory.push({ role, text });
    if (chatHistory.length > 40) chatHistory = chatHistory.slice(-40);
    saveJSON(STORAGE_KEYS.HISTORY, chatHistory);
  }
}

function clearPendingImage() {
  pendingImage = null;
  els.imagePreviewBar.classList.add('hidden');
  els.cameraInput.value = '';
}

function renderTasks() {
  if (!tasks.length) {
    els.taskList.innerHTML = '<li class="hint-text">No tasks yet.</li>';
    return;
  }
  els.taskList.innerHTML = '';
  tasks.forEach((task) => {
    const li = document.createElement('li');
    li.className = `task-item ${task.done ? 'done' : ''}`;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = task.done;
    cb.addEventListener('change', () => {
      task.done = cb.checked;
      saveJSON(STORAGE_KEYS.TASKS, tasks);
      renderTasks();
    });

    const span = document.createElement('span');
    span.textContent = task.text;

    const del = document.createElement('button');
    del.className = 'del-task';
    del.textContent = '✕';
    del.addEventListener('click', () => {
      tasks = tasks.filter((t) => t.id !== task.id);
      saveJSON(STORAGE_KEYS.TASKS, tasks);
      renderTasks();
    });

    li.append(cb, span, del);
    els.taskList.appendChild(li);
  });
}

function updateProviderUI() {
  const p = els.providerSelect.value;
  const needsKey = p !== 'builtin';
  els.apiKeyGroup.classList.toggle('hidden', !needsKey);
  els.modelGroup.classList.toggle('hidden', !needsKey);
  els.customUrlGroup.classList.toggle('hidden', p !== 'custom');

  if (PROVIDER_DEFAULTS[p]) {
    els.apiKeyHelp.textContent = PROVIDER_DEFAULTS[p].help;
    if (!els.modelInput.value || Object.values(PROVIDER_DEFAULTS).some((d) => d.model === els.modelInput.value)) {
      els.modelInput.value = PROVIDER_DEFAULTS[p].model;
    }
  }
}

function updateTelemetry() {
  const now = new Date();
  els.clockChip.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  els.brainChip.textContent =
    settings.provider === 'builtin' || !settings.apiKey
      ? 'MODE: BUILT-IN ($0)'
      : `AI: ${settings.provider.toUpperCase()}`;

  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      els.batteryChip.textContent = `PWR ${Math.round(b.level * 100)}%${b.charging ? '⚡' : ''}`;
    }).catch(() => {});
  } else {
    els.batteryChip.textContent = navigator.onLine ? 'NET: ONLINE' : 'NET: OFFLINE';
  }
}

/* ============================================================================
 * 7. EVENT LISTENERS & BOOTSTRAP
 * ============================================================================ */
function bindEvents() {
  // Orb tap
  els.orbButton.addEventListener('click', () => {
    if (currentState === 'speaking') {
      window.speechSynthesis?.cancel();
      setAssistantState('idle');
      return;
    }
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  });

  // Send text
  els.sendBtn.addEventListener('click', () => {
    const val = els.textInput.value;
    els.textInput.value = '';
    handleUserMessage(val);
  });

  els.textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      els.sendBtn.click();
    }
  });

  // Quick chips
  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => handleUserMessage(chip.dataset.cmd));
  });

  // Camera input
  els.cameraBtn.addEventListener('click', () => els.cameraInput.click());
  els.clearImageBtn.addEventListener('click', clearPendingImage);
  els.cameraInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = dataUrl.split(',')[1];
      pendingImage = { base64, mimeType: file.type || 'image/jpeg', dataUrl };
      els.imagePreviewThumb.src = dataUrl;
      els.imagePreviewBar.classList.remove('hidden');
      els.textInput.focus();
    };
    reader.readAsDataURL(file);
  });

  // Mute toggle
  els.muteBtn.addEventListener('click', () => {
    settings.muted = !settings.muted;
    if (settings.muted) window.speechSynthesis?.cancel();
    saveJSON(STORAGE_KEYS.SETTINGS, settings);
    els.muteBtn.textContent = settings.muted ? '🔇' : '🔊';
    els.muteBtn.classList.toggle('muted', settings.muted);
  });

  // Modals
  els.settingsBtn.addEventListener('click', () => {
    els.userNameInput.value = settings.userName;
    els.providerSelect.value = settings.provider;
    els.apiKeyInput.value = settings.apiKey;
    els.modelInput.value = settings.model;
    els.customUrlInput.value = settings.customUrl;
    els.continuousToggle.checked = settings.continuous;
    els.wakeWordToggle.checked = settings.wakeWord;
    populateVoices();
    updateProviderUI();
    els.settingsModal.classList.remove('hidden');
  });

  els.tasksBtn.addEventListener('click', () => {
    renderTasks();
    els.tasksModal.classList.remove('hidden');
  });

  document.querySelectorAll('.close-modal').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.add('hidden');
    });
  });

  els.providerSelect.addEventListener('change', updateProviderUI);

  els.saveSettingsBtn.addEventListener('click', () => {
    settings = {
      ...settings,
      userName: els.userNameInput.value.trim() || 'Sir',
      provider: els.providerSelect.value,
      apiKey: els.apiKeyInput.value.trim(),
      model: els.modelInput.value.trim() || 'gemini-3.8-flash',
      customUrl: els.customUrlInput.value.trim(),
      voiceURI: els.voiceSelect.value,
      continuous: els.continuousToggle.checked,
      wakeWord: els.wakeWordToggle.checked
    };
    saveJSON(STORAGE_KEYS.SETTINGS, settings);
    updateTelemetry();
    setAssistantState('idle');
    els.settingsModal.classList.add('hidden');
    addMessage('jarvis', `Configuration updated, ${settings.userName}.`);
  });

  els.clearChatBtn.addEventListener('click', () => {
    chatHistory = [];
    saveJSON(STORAGE_KEYS.HISTORY, []);
    els.chatLog.innerHTML = '';
    els.settingsModal.classList.add('hidden');
    addMessage('jarvis', `Memory buffer cleared. Ready for your next command, ${settings.userName}.`, null, false);
  });

  // Add task manually
  els.addTaskBtn.addEventListener('click', () => {
    const val = els.newTaskInput.value.trim();
    if (!val) return;
    tasks.unshift({ id: Date.now(), text: val, done: false });
    saveJSON(STORAGE_KEYS.TASKS, tasks);
    els.newTaskInput.value = '';
    renderTasks();
  });

  // Android / Chrome native PWA install button
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    els.installBtn.classList.remove('hidden');
  });

  els.installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    els.installBtn.classList.add('hidden');
  });
}

function boot() {
  new ReactorVisualizer(els.reactorCanvas);
  initSpeechRecognition();
  bindEvents();

  if ('speechSynthesis' in window) {
    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;
  }

  els.muteBtn.textContent = settings.muted ? '🔇' : '🔊';
  els.muteBtn.classList.toggle('muted', settings.muted);

  updateTelemetry();
  setInterval(updateTelemetry, 15000);
  setAssistantState('idle');

  // Restore history or greet user
  if (chatHistory.length) {
    chatHistory.forEach((m) => addMessage(m.role, m.text, null, false));
  } else {
    addMessage(
      'jarvis',
      `Online and at your service, ${settings.userName}. Tap the Arc Reactor orb to speak, or tap ⚙ to connect a free Gemini or Groq AI key for full conversational intelligence and camera vision.`,
      null,
      false
    );
  }

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW failed:', err));
  }
}

boot();
