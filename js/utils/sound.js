/**
 * Kid-friendly sound synthesizer (Web Audio API), gentle Chinese voice reader (Web Speech API),
 * and joyful celebration confetti cannon (Canvas 2D). Zero external dependencies.
 */

let muted = false
let audioCtx = null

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

export function setMuted(val) {
  muted = Boolean(val)
  if (muted && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
}

export function isMuted() {
  return muted
}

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
  // Bright C-E-G-C arpeggio
  playTone(523.25, 0, 0.14, 'triangle', 0.16)
  playTone(659.25, 0.09, 0.15, 'triangle', 0.16)
  playTone(783.99, 0.18, 0.22, 'triangle', 0.18)
}

export function playWrongSound() {
  // Gentle soft boop, encouraging rather than harsh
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

export function speakText(text) {
  if (muted || !window.speechSynthesis || !text) return
  window.speechSynthesis.cancel()
  const cleaned = String(text)
    .replace(/[_*#`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return
  const u = new SpeechSynthesisUtterance(cleaned)
  u.lang = /[a-zA-Z]{5,}/.test(cleaned) && !/[\u4e00-\u9fa5]/.test(cleaned) ? 'en-US' : 'zh-CN'
  u.rate = 0.92 // Slightly slower and warmer for 1st graders
  u.pitch = 1.08
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (window.speechSynthesis) window.speechSynthesis.cancel()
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
