/**
 * Kid-friendly audio engine for Little Explorer Academy:
 * Priority chain for Microsoft Child Neural Voices (XiaoshuangNeural / YunxiaNeural):
 * 1. Optional custom OpenAI-compatible Edge-TTS endpoint (e.g. openai-edge-tts / CF Worker) -> works on ALL phones & APK!
 * 2. Native Microsoft Edge browser Neural Child Voices (Microsoft Xiaoshuang / Yunxia Online Natural) -> 100% free & zero config!
 * 3. Built-in online MP3 child-pitched voice (reliable fallback on iOS/Android/WeChat).
 * 4. Best local system neural voice fallback when offline.
 */

const LS_ENGINE = 'little_explorer_tts_engine_v2'
const LS_CUSTOM_URL = 'little_explorer_tts_custom_url'
const LS_CUSTOM_KEY = 'little_explorer_tts_custom_key'
const LS_LOCAL_VOICE = 'little_explorer_tts_local_voice'

const lsGet = (k, def = '') => (typeof localStorage !== 'undefined' ? localStorage.getItem(k) || def : def)
const lsSet = (k, v) => { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v) }

let muted = false
let ttsEngine = lsGet(LS_ENGINE, 'ms-girl') // 'ms-girl' (Xiaoshuang) | 'ms-boy' (Yunxia) | 'gentle' | 'local'
let customTtsUrl = lsGet(LS_CUSTOM_URL, '')
let customTtsKey = lsGet(LS_CUSTOM_KEY, '')
let preferredLocalVoice = lsGet(LS_LOCAL_VOICE, '')

let audioCtx = null
let audioUnlocked = false

const ttsAudio = typeof Audio !== 'undefined' ? new Audio() : { play() {}, pause() {}, setAttribute() {} }
ttsAudio.setAttribute('playsinline', '')
ttsAudio.setAttribute('webkit-playsinline', '')
ttsAudio.preload = 'auto'

let speakQueue = []
let speakSessionId = 0
let cachedVoices = []
let nativeTtsCallbacks = new Map()

if (typeof window !== 'undefined') {
  window.__onNativeTtsDone = (utteranceId) => {
    const cb = nativeTtsCallbacks.get(utteranceId)
    if (cb) {
      nativeTtsCallbacks.delete(utteranceId)
      cb()
    }
  }
}

export function isAndroidApp() {
  return typeof window !== 'undefined' && Boolean(window.AndroidTTS)
}

function refreshVoices() {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    cachedVoices = window.speechSynthesis.getVoices() || []
  }
}
refreshVoices()
if (typeof window !== 'undefined' && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = refreshVoices
}

function getCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (AC) audioCtx = new AC()
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function unlockMobileAudio() {
  if (audioUnlocked) return
  audioUnlocked = true
  try {
    const ctx = getCtx()
    if (ctx) {
      const buf = ctx.createBuffer(1, 1, 22050)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(0)
    }
  } catch {}
  try {
    ttsAudio.muted = true
    ttsAudio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'
    const p = ttsAudio.play()
    if (p && p.then) {
      p.then(() => { ttsAudio.pause(); ttsAudio.muted = false }).catch(() => { ttsAudio.muted = false })
    } else {
      ttsAudio.muted = false
    }
  } catch {
    ttsAudio.muted = false
  }
}

if (typeof window !== 'undefined') {
  const onFirstGesture = () => {
    unlockMobileAudio()
    window.removeEventListener('touchstart', onFirstGesture, true)
    window.removeEventListener('pointerdown', onFirstGesture, true)
    window.removeEventListener('click', onFirstGesture, true)
  }
  window.addEventListener('touchstart', onFirstGesture, true)
  window.addEventListener('pointerdown', onFirstGesture, true)
  window.addEventListener('click', onFirstGesture, true)
}

export function setMuted(val) {
  muted = Boolean(val)
  if (muted) stopSpeaking()
}
export function isMuted() { return muted }

export function setTtsEngine(engine) {
  ttsEngine = ['ms-girl', 'ms-boy', 'gentle', 'local'].includes(engine) ? engine : 'ms-girl'
  lsSet(LS_ENGINE, ttsEngine)
}
export function getTtsEngine() { return ttsEngine }

export function setCustomTtsConfig(url, key = '') {
  customTtsUrl = String(url || '').trim()
  customTtsKey = String(key || '').trim()
  lsSet(LS_CUSTOM_URL, customTtsUrl)
  lsSet(LS_CUSTOM_KEY, customTtsKey)
}
export function getCustomTtsConfig() {
  return { url: customTtsUrl, key: customTtsKey }
}

export function setPreferredLocalVoice(name) {
  preferredLocalVoice = String(name || '')
  lsSet(LS_LOCAL_VOICE, preferredLocalVoice)
}
export function getPreferredLocalVoice() { return preferredLocalVoice }

export function getChineseLocalVoices() {
  refreshVoices()
  return cachedVoices.filter((v) => v.lang.toLowerCase().startsWith('zh'))
}

/**
 * Detect whether the current browser natively exposes Microsoft Neural Child Voices (Edge browser).
 */
export function detectMicrosoftChildVoice(preferBoy = false) {
  refreshVoices()
  if (!cachedVoices.length) return null
  const primary = preferBoy ? /yunxia/i : /xiaoshuang/i
  const secondary = preferBoy ? /xiaoshuang/i : /yunxia/i
  return (
    cachedVoices.find((v) => primary.test(v.name)) ||
    cachedVoices.find((v) => secondary.test(v.name)) ||
    null
  )
}

/**
 * Convert math expressions, minus signs, blanks, fractions, and units into natural spoken Chinese.
 */
export function normalizeTextForSpeech(raw) {
  let s = String(raw || '').trim()
  if (!s) return ''

  s = s.replace(/[*#`]/g, '')
  s = s.replace(/(\d+)\s*\/\s*(\d+)/g, (_, num, den) => `${den}分之${num}`)
  s = s.replace(/[=＝]\s*([？?□_]+|\(\s*\)|（\s*）)/g, ' 等于 多少 ')
  s = s.replace(/[=＝]\s*$/g, ' 等于 多少')
  s = s.replace(/_{2,}|□|\(\s*\)|（\s*）/g, ' 括号 ')

  s = s.replace(/≥|>=/g, ' 大于等于 ')
  s = s.replace(/≤|<=/g, ' 小于等于 ')
  s = s.replace(/≠|!=/g, ' 不等于 ')
  s = s.replace(/>/g, ' 大于 ')
  s = s.replace(/</g, ' 小于 ')

  s = s.replace(/([0-9)）\]\u4e00-\u9fa5])\s*[-−－–—]\s*([0-9(（\[\u4e00-\u9fa5])/g, '$1 减 $2')
  s = s.replace(/\s[-−－–—]\s/g, ' 减 ')
  s = s.replace(/(^|[（(，,：:\s])[-−－](\d)/g, '$1负$2')

  s = s.replace(/[+＋]/g, ' 加 ')
  s = s.replace(/[×✕*]/g, ' 乘以 ')
  s = s.replace(/[÷]/g, ' 除以 ')
  s = s.replace(/[=＝]/g, ' 等于 ')

  s = s.replace(/([\d\u4e00-\u9fa5])\s*cm\b/gi, '$1厘米')
  s = s.replace(/([\d\u4e00-\u9fa5])\s*mm\b/gi, '$1毫米')
  s = s.replace(/([\d\u4e00-\u9fa5])\s*km\b/gi, '$1千米')
  s = s.replace(/([\d\u4e00-\u9fa5])\s*kg\b/gi, '$1千克')
  s = s.replace(/([\d\u4e00-\u9fa5])\s*㎡/g, '$1平方米')

  return s.replace(/\s+/g, ' ').trim()
}

function splitSpeechChunks(text) {
  const maxLen = 72
  if (text.length <= maxLen) return [text]
  const parts = text.split(/(?<=[。！？；;!?，,])\s*/).filter(Boolean)
  const chunks = []
  let buf = ''
  for (const p of parts) {
    if ((buf + p).length > maxLen && buf) {
      chunks.push(buf.trim())
      buf = p
    } else {
      buf += p
    }
  }
  if (buf.trim()) chunks.push(buf.trim())
  return chunks.length ? chunks : [text]
}

function pickBestLocalVoice(isEnglish) {
  refreshVoices()
  if (!cachedVoices.length) return null

  if (!isEnglish && ttsEngine === 'local' && preferredLocalVoice) {
    const exact = cachedVoices.find((v) => v.name === preferredLocalVoice)
    if (exact) return exact
  }

  const scored = cachedVoices
    .filter((v) => (isEnglish ? v.lang.toLowerCase().startsWith('en') : v.lang.toLowerCase().startsWith('zh')))
    .map((v) => {
      const name = v.name.toLowerCase()
      let score = 0
      if (ttsEngine === 'ms-boy' && name.includes('yunxia')) score += 260
      if (ttsEngine === 'ms-girl' && name.includes('xiaoshuang')) score += 260
      if (name.includes('xiaoshuang') || name.includes('yunxia')) score += 200
      if (name.includes('xiaoxiao') || name.includes('xiaoyi') || name.includes('yunxi')) score += 100
      if (name.includes('natural') || name.includes('neural') || name.includes('premium') || name.includes('enhanced')) score += 80
      if (name.includes('siri') || name.includes('tingting') || name.includes('ting-ting') || name.includes('meijia')) score += 60
      if (name.includes('google')) score += 45
      if (v.lang.toLowerCase() === 'zh-cn') score += 20
      return { v, score }
    })
    .sort((a, b) => b.score - a.score)

  return scored[0]?.v || null
}

function speakWithLocalVoice(text, isEnglish, sessionId, forcedVoice, onDone) {
  if (muted || sessionId !== speakSessionId || !window.speechSynthesis) {
    onDone?.()
    return
  }
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = isEnglish ? 'en-US' : 'zh-CN'
    const voice = forcedVoice || pickBestLocalVoice(isEnglish)
    if (voice) u.voice = voice
    const isNativeChild = voice && /xiaoshuang|yunxia/i.test(voice.name)
    u.rate = isNativeChild ? 0.96 : 0.95
    u.pitch = isNativeChild ? 1.0 : (ttsEngine === 'ms-girl' || ttsEngine === 'ms-boy' ? 1.24 : 1.04)
    u.onend = () => { if (sessionId === speakSessionId) onDone?.() }
    u.onerror = () => { if (sessionId === speakSessionId) onDone?.() }
    setTimeout(() => {
      if (sessionId === speakSessionId && !muted) {
        window.speechSynthesis.speak(u)
      }
    }, 60)
  } catch {
    onDone?.()
  }
}

async function speakWithCustomEdgeTts(text, isEnglish, sessionId, onDone, onFail) {
  try {
    const voice = isEnglish
      ? 'en-US-AnaNeural' // Microsoft English child voice!
      : ttsEngine === 'ms-boy'
        ? 'zh-CN-YunxiaNeural'
        : ttsEngine === 'gentle'
          ? 'zh-CN-XiaoxiaoNeural'
          : 'zh-CN-XiaoshuangNeural'

    const endpoint = customTtsUrl.replace(/\/+$/, '')
    const url = endpoint.endsWith('/audio/speech') ? endpoint : `${endpoint}/v1/audio/speech`
    const headers = { 'Content-Type': 'application/json' }
    if (customTtsKey) headers.Authorization = `Bearer ${customTtsKey}`

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'tts-1', input: text, voice, response_format: 'mp3' }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = await res.blob()
    if (muted || sessionId !== speakSessionId) return

    const objUrl = URL.createObjectURL(blob)
    ttsAudio.muted = false
    ttsAudio.playbackRate = 1.0
    if ('preservesPitch' in ttsAudio) ttsAudio.preservesPitch = true
    ttsAudio.src = objUrl
    ttsAudio.onended = () => { URL.revokeObjectURL(objUrl); if (sessionId === speakSessionId) onDone?.() }
    ttsAudio.onerror = () => { URL.revokeObjectURL(objUrl); onFail() }
    await ttsAudio.play()
  } catch {
    onFail()
  }
}

export function stopSpeaking() {
  speakSessionId++
  speakQueue = []
  nativeTtsCallbacks.clear()
  if (isAndroidApp()) {
    try { window.AndroidTTS.stop() } catch {}
  }
  try {
    ttsAudio.onended = null
    ttsAudio.onerror = null
    ttsAudio.pause()
    ttsAudio.currentTime = 0
  } catch {}
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try { window.speechSynthesis.cancel() } catch {}
  }
}

export function speakText(rawText, onDone) {
  if (muted || !rawText) {
    onDone?.()
    return
  }
  unlockMobileAudio()

  const normalized = normalizeTextForSpeech(rawText)
  if (!normalized) {
    onDone?.()
    return
  }

  stopSpeaking()
  const mySession = speakSessionId
  const isEnglish = /[a-zA-Z]{5,}/.test(normalized) && !/[\u4e00-\u9fa5]/.test(normalized)

  // 0. Inside Android APK: use native Android TextToSpeech bridge (100% reliable, works offline too!)
  if (isAndroidApp() && !customTtsUrl) {
    try {
      const uid = `u_${mySession}_${Date.now()}`
      const isKid = ttsEngine === 'ms-girl' || ttsEngine === 'ms-boy'
      const rate = isEnglish ? 0.9 : 0.96
      const pitch = ttsEngine === 'ms-girl' ? 1.25 : ttsEngine === 'ms-boy' ? 1.15 : 1.02
      if (onDone) {
        nativeTtsCallbacks.set(uid, () => {
          if (mySession === speakSessionId) onDone()
        })
      }
      window.AndroidTTS.speak(normalized, isEnglish, rate, pitch, uid)
      return
    } catch {}
  }

  // 1. User explicitly chose local system voice
  if (ttsEngine === 'local') {
    speakWithLocalVoice(normalized, isEnglish, mySession, null, onDone)
    return
  }

  // 2. If custom Microsoft Edge-TTS endpoint is configured (works on all phones/APK with real XiaoshuangNeural!)
  const playBuiltInOnline = () => {
    // 3. In Edge browser (or any OS exposing Microsoft Xiaoshuang / Yunxia), use native Microsoft Neural Child Voice!
    if (!isEnglish && (ttsEngine === 'ms-girl' || ttsEngine === 'ms-boy')) {
      const msChild = detectMicrosoftChildVoice(ttsEngine === 'ms-boy')
      if (msChild) {
        speakWithLocalVoice(normalized, false, mySession, msChild, onDone)
        return
      }
    }

    // 4. Built-in online MP3 voice fallback (works reliably on iOS/Android/WeChat without config)
    const chunks = splitSpeechChunks(normalized)
    speakQueue = [...chunks]

    const playNextChunk = () => {
      if (muted || mySession !== speakSessionId) return
      if (speakQueue.length === 0) {
        onDone?.()
        return
      }
      const chunk = speakQueue.shift()
      const lan = isEnglish ? 'en' : 'zh'
      const isKid = ttsEngine === 'ms-girl' || ttsEngine === 'ms-boy'
      const spd = isEnglish ? 4 : (isKid ? 4 : 5)
      const url = `https://fanyi.baidu.com/gettts?lan=${lan}&text=${encodeURIComponent(chunk)}&spd=${spd}&source=web`

      ttsAudio.muted = false
      ttsAudio.src = url
      const preserve = !isKid
      if ('preservesPitch' in ttsAudio) ttsAudio.preservesPitch = preserve
      if ('mozPreservesPitch' in ttsAudio) ttsAudio.mozPreservesPitch = preserve
      if ('webkitPreservesPitch' in ttsAudio) ttsAudio.webkitPreservesPitch = preserve
      ttsAudio.playbackRate = isKid ? (ttsEngine === 'ms-boy' ? 1.11 : 1.15) : 1.0
      ttsAudio.onended = () => playNextChunk()
      ttsAudio.onerror = () => {
        if (mySession === speakSessionId) {
          speakWithLocalVoice([chunk, ...speakQueue].join('，'), isEnglish, mySession, null, onDone)
          speakQueue = []
        }
      }

      const p = ttsAudio.play()
      if (p && p.catch) {
        p.catch(() => {
          if (mySession === speakSessionId) {
            speakWithLocalVoice([chunk, ...speakQueue].join('，'), isEnglish, mySession, null, onDone)
            speakQueue = []
          }
        })
      }
    }

    playNextChunk()
  }

  if (customTtsUrl) {
    speakWithCustomEdgeTts(normalized, isEnglish, mySession, onDone, playBuiltInOnline)
  } else {
    playBuiltInOnline()
  }
}

/* ==========================================================================
   Web Audio SFX & Confetti
   ========================================================================== */
function playTone(freq, startOffset, duration, type = 'sine', gainVal = 0.14) {
  if (muted) return
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, now)
  gain.gain.setValueAtTime(0.001, now)
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

export function playCorrectSound() {
  playTone(523.25, 0, 0.14, 'triangle', 0.16)
  playTone(659.25, 0.09, 0.15, 'triangle', 0.16)
  playTone(783.99, 0.18, 0.22, 'triangle', 0.18)
}

export function playWrongSound() {
  playTone(330, 0, 0.15, 'sine', 0.1)
  playTone(277, 0.13, 0.2, 'sine', 0.09)
}

export function playLevelUpSound() {
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((n, i) => playTone(n, i * 0.1, 0.24, 'triangle', 0.16))
}

export function playPopSound() {
  playTone(680, 0, 0.06, 'sine', 0.08)
}

export function fireConfetti() {
  const canvas = document.getElementById('confettiCanvas')
  if (!canvas) return
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
  const ctx = canvas.getContext('2d')
  const colors = ['#f97316', '#facc15', '#22c55e', '#38bdf8', '#f472b6', '#a855f7']
  const particles = Array.from({ length: 58 }, () => ({
    x: window.innerWidth * (0.3 + Math.random() * 0.4),
    y: window.innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 4,
    size: 6 + Math.random() * 7,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.25,
    life: 1,
  }))

  let frame = 0
  const tick = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    let alive = false
    for (const p of particles) {
      p.x += p.vx
      p.y += p.vy
      p.vy += 0.42
      p.rot += p.vrot
      p.life -= 0.015
      if (p.life > 0) {
        alive = true
        ctx.save()
        ctx.globalAlpha = Math.max(0, p.life)
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65)
        ctx.restore()
      }
    }
    frame++
    if (alive && frame < 110) {
      requestAnimationFrame(tick)
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }
  requestAnimationFrame(tick)
}
