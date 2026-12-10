/**
 * Kid-friendly audio engine for Little Explorer Academy:
 * 1. Natural online Chinese/English MP3 TTS (<audio> element — works reliably on iOS/Android/WeChat)
 *    with automatic fallback to best local neural SpeechSynthesis voice.
 * 2. Complete elementary math & symbol speech normalizer (fixes '-', '+', '×', '÷', '=', blanks, fractions, units).
 * 3. Mobile audio unlock on first user gesture (iOS Safari / WeChat / Android Chrome).
 * 4. Web Audio joyful SFX + Celebration Confetti.
 */

let muted = false
const savedTts = typeof localStorage !== 'undefined' ? localStorage.getItem('little_explorer_tts_engine') : null
let ttsEngine = ['kid', 'gentle', 'local'].includes(savedTts) ? savedTts : 'kid' // 'kid' | 'gentle' | 'local'
let audioCtx = null
let audioUnlocked = false

// Global reusable <audio> element (critical for iOS Safari & WeChat audio playback)
const ttsAudio = typeof Audio !== 'undefined' ? new Audio() : { play() {}, pause() {}, setAttribute() {} }
ttsAudio.setAttribute('playsinline', '')
ttsAudio.setAttribute('webkit-playsinline', '')
ttsAudio.preload = 'auto'

let speakQueue = []
let speakSessionId = 0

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

/**
 * Unlock Web Audio & HTML5 <audio> on the very first user tap (essential for iOS/Android/WeChat).
 */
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
    // Prime <audio> inside user gesture without audible noise
    ttsAudio.muted = true
    ttsAudio.src =
      'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'
    const p = ttsAudio.play()
    if (p && p.then) {
      p.then(() => {
        ttsAudio.pause()
        ttsAudio.muted = false
      }).catch(() => {
        ttsAudio.muted = false
      })
    } else {
      ttsAudio.muted = false
    }
  } catch {
    ttsAudio.muted = false
  }
}

// Auto-bind global first-gesture unlock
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

export function isMuted() {
  return muted
}

export function setTtsEngine(engine) {
  ttsEngine = ['kid', 'gentle', 'local'].includes(engine) ? engine : 'kid'
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('little_explorer_tts_engine', ttsEngine)
  }
}

export function getTtsEngine() {
  return ttsEngine
}

/**
 * Convert math expressions, minus signs, blanks, fractions, and units into natural spoken Chinese.
 * e.g. "5 - 2 = ?" -> "5 减 2 等于 多少"
 */
export function normalizeTextForSpeech(raw) {
  let s = String(raw || '').trim()
  if (!s) return ''

  // Remove markdown formatting
  s = s.replace(/[*#`]/g, '')

  // Fractions like 1/2, 3/4 -> 二分之一, 四分之三
  s = s.replace(/(\d+)\s*\/\s*(\d+)/g, (_, num, den) => `${den}分之${num}`)

  // Blanks after '=' -> 等于多少
  s = s.replace(/[=＝]\s*([？?□_]+|\(\s*\)|（\s*）)/g, ' 等于 多少 ')
  s = s.replace(/[=＝]\s*$/g, ' 等于 多少')

  // Remaining blanks / boxes / empty parentheses
  s = s.replace(/_{2,}|□|\(\s*\)|（\s*）/g, ' 括号 ')

  // Comparisons
  s = s.replace(/≥|>=/g, ' 大于等于 ')
  s = s.replace(/≤|<=/g, ' 小于等于 ')
  s = s.replace(/≠|!=/g, ' 不等于 ')
  s = s.replace(/>/g, ' 大于 ')
  s = s.replace(/</g, ' 小于 ')

  // Arithmetic operators (handle ALL Unicode minus variants: -, −, －, –, —)
  // Between numbers, parentheses, Chinese chars, or spaces -> 减
  s = s.replace(/([0-9)）\]\u4e00-\u9fa5])\s*[-−－–—]\s*([0-9(（\[\u4e00-\u9fa5])/g, '$1 减 $2')
  // Standalone minus with spaces around it
  s = s.replace(/\s[-−－–—]\s/g, ' 减 ')
  // Leading negative number like "-5" -> "负5"
  s = s.replace(/(^|[（(，,：:\s])[-−－](\d)/g, '$1负$2')

  s = s.replace(/[+＋]/g, ' 加 ')
  s = s.replace(/[×✕*]/g, ' 乘以 ')
  s = s.replace(/[÷]/g, ' 除以 ')
  s = s.replace(/[=＝]/g, ' 等于 ')

  // Common elementary math/science units
  s = s.replace(/([\d\u4e00-\u9fa5])\s*cm\b/gi, '$1厘米')
  s = s.replace(/([\d\u4e00-\u9fa5])\s*mm\b/gi, '$1毫米')
  s = s.replace(/([\d\u4e00-\u9fa5])\s*km\b/gi, '$1千米')
  s = s.replace(/([\d\u4e00-\u9fa5])\s*kg\b/gi, '$1千克')
  s = s.replace(/([\d\u4e00-\u9fa5])\s*㎡/g, '$1平方米')

  // Clean up extra spaces
  s = s.replace(/\s+/g, ' ').trim()
  return s
}

/**
 * Split long sentences into natural chunks (<= 75 chars) so online TTS plays smoothly without truncation.
 */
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

/**
 * Pick the highest-quality local Chinese/English neural voice as fallback.
 */
function pickBestLocalVoice(isEnglish) {
  if (!window.speechSynthesis) return null
  const voices = window.speechSynthesis.getVoices() || []
  if (!voices.length) return null

  const scored = voices
    .filter((v) => (isEnglish ? v.lang.toLowerCase().startsWith('en') : v.lang.toLowerCase().startsWith('zh')))
    .map((v) => {
      const name = v.name.toLowerCase()
      let score = 0
      // Prioritize Microsoft Neural Child Voices (Xiaoshuang / Yunxia) when available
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

function speakWithLocalFallback(text, isEnglish, sessionId, onDone) {
  if (muted || sessionId !== speakSessionId || !window.speechSynthesis) {
    onDone?.()
    return
  }
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = isEnglish ? 'en-US' : 'zh-CN'
    const bestVoice = pickBestLocalVoice(isEnglish)
    if (bestVoice) u.voice = bestVoice
    const isNativeChild = bestVoice && /xiaoshuang|yunxia/i.test(bestVoice.name)
    u.rate = isNativeChild ? 0.96 : 0.95
    u.pitch = isNativeChild ? 1.05 : (ttsEngine === 'kid' ? 1.28 : 1.08)
    u.onend = () => { if (sessionId === speakSessionId) onDone?.() }
    u.onerror = () => { if (sessionId === speakSessionId) onDone?.() }
    // Small delay prevents iOS Safari cancel()-immediately-before-speak() silent drop bug
    setTimeout(() => {
      if (sessionId === speakSessionId && !muted) {
        window.speechSynthesis.speak(u)
      }
    }, 60)
  } catch {
    onDone?.()
  }
}

export function stopSpeaking() {
  speakSessionId++
  speakQueue = []
  try {
    ttsAudio.onended = null
    ttsAudio.onerror = null
    ttsAudio.pause()
    ttsAudio.currentTime = 0
  } catch {}
  if (window.speechSynthesis) {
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

  if (ttsEngine === 'local') {
    speakWithLocalFallback(normalized, isEnglish, mySession, onDone)
    return
  }

  // Natural online MP3 TTS (works smoothly on iOS Safari, Android Chrome, WeChat, and Desktop)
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
    const isKid = ttsEngine === 'kid'
    // In kid voice mode: request slightly slower clear speech (spd=4) and shift pitch upward naturally
    // via preservesPitch=false + playbackRate=1.15 -> bright, crisp child voice at comfortable speed!
    const spd = isEnglish ? 4 : (isKid ? 4 : 5)
    const url = `https://fanyi.baidu.com/gettts?lan=${lan}&text=${encodeURIComponent(chunk)}&spd=${spd}&source=web`

    ttsAudio.muted = false
    ttsAudio.src = url
    const preserve = !isKid
    if ('preservesPitch' in ttsAudio) ttsAudio.preservesPitch = preserve
    if ('mozPreservesPitch' in ttsAudio) ttsAudio.mozPreservesPitch = preserve
    if ('webkitPreservesPitch' in ttsAudio) ttsAudio.webkitPreservesPitch = preserve
    ttsAudio.playbackRate = isKid ? (isEnglish ? 1.12 : 1.15) : 1.0
    ttsAudio.onended = () => playNextChunk()
    ttsAudio.onerror = () => {
      // Seamless fallback to best local voice if offline or blocked
      if (mySession === speakSessionId) {
        speakWithLocalFallback([chunk, ...speakQueue].join('，'), isEnglish, mySession, onDone)
        speakQueue = []
      }
    }

    const p = ttsAudio.play()
    if (p && p.catch) {
      p.catch(() => {
        if (mySession === speakSessionId) {
          speakWithLocalFallback([chunk, ...speakQueue].join('，'), isEnglish, mySession, onDone)
          speakQueue = []
        }
      })
    }
  }

  playNextChunk()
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
