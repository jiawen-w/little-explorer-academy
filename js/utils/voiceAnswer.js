/**
 * Kid-friendly voice answering engine for Little Explorer Academy.
 * Parses spoken Chinese numbers ("三" -> 3, "二十五" -> 25, "两" -> 2),
 * choice letters ("选A", "第一个"), and option text ("小草") with high tolerance.
 */

const CN_DIGIT = {
  零: 0, 〇: 0, 一: 1, 壹: 1, 二: 2, 两: 2, 俩: 2, 贰: 2,
  三: 3, 叁: 3, 四: 4, 肆: 4, 五: 5, 伍: 5,
  六: 6, 陆: 6, 七: 7, 柒: 7, 八: 8, 捌: 8, 九: 9, 玖: 9,
}

export function chineseToNumber(str) {
  if (!str) return null
  const s = str.trim()
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s)

  // Handle simple Chinese numerals up to 99999
  if (!/^[负零〇一二两俩三四五六七八九十百千万点]+$/.test(s)) return null
  const neg = s.startsWith('负')
  const body = neg ? s.slice(1) : s
  const [intPart, decPart] = body.split('点')

  let total = 0
  let section = 0
  let num = 0
  for (const ch of intPart) {
    if (ch in CN_DIGIT) {
      num = CN_DIGIT[ch]
    } else if (ch === '十') {
      section += (num === 0 && section === 0 ? 1 : num) * 10
      num = 0
    } else if (ch === '百') {
      section += (num === 0 ? 1 : num) * 100
      num = 0
    } else if (ch === '千') {
      section += (num === 0 ? 1 : num) * 1000
      num = 0
    } else if (ch === '万') {
      total += (section + num) * 10000
      section = 0
      num = 0
    }
  }
  let value = total + section + num
  if (decPart) {
    const decStr = decPart.split('').map((c) => (c in CN_DIGIT ? CN_DIGIT[c] : '')).join('')
    if (decStr) value = Number(`${value}.${decStr}`)
  }
  return neg ? -value : value
}

function cleanSpoken(text) {
  return String(text || '')
    .trim()
    .replace(/[，。！？、,.!?\s]/g, '')
    .toLowerCase()
}

function extractNumberFromSpeech(raw) {
  // 1. Direct Arabic digits
  const m = String(raw).match(/-?\d+(\.\d+)?/)
  if (m) return m[0]

  // 2. Chinese numeral span inside a sentence (e.g. "我觉得等于二十三朵")
  const cnMatch = String(raw).match(/[负]?[零〇一二两俩三四五六七八九十百千万点]+/)
  if (cnMatch) {
    const parsed = chineseToNumber(cnMatch[0])
    if (parsed !== null) return String(parsed)
  }
  return null
}

/**
 * Given what the child spoke and the current question, returns the matched answer value
 * (e.g. "A" for choice, "3" for numeric, or cleaned text for short answer).
 */
export function parseSpokenAnswer(transcript, question) {
  const raw = String(transcript || '').trim()
  if (!raw) return null
  const cleaned = cleanSpoken(raw)
  const hasChoices = Array.isArray(question.choices) && question.choices.length > 0

  if (hasChoices) {
    // 1. Match option text directly (most natural for 1st graders: "小草", "4", "前面")
    for (const c of question.choices) {
      const optClean = cleanSpoken(c.text)
      if (!optClean) continue
      if (cleaned === optClean || cleaned.includes(optClean) || (cleaned.length >= 2 && optClean.includes(cleaned))) {
        return c.key
      }
      // If option is a number (e.g. "4") and child said "四"
      const spokenNum = extractNumberFromSpeech(raw)
      if (spokenNum !== null && optClean === spokenNum) {
        return c.key
      }
    }

    // 2. Match explicit letter A/B/C/D ("选A", "A", "选b")
    const letterMatch = raw.toUpperCase().match(/(?:选|是|第)?\s*([ABCD])\b|([ABCD])/)
    if (letterMatch) {
      const letter = letterMatch[1] || letterMatch[2]
      if (question.choices.some((c) => c.key.toUpperCase() === letter)) {
        return letter
      }
    }

    // 3. Match ordinal ("第一个", "第二个", "第三个", "第四个")
    const ordMap = [
      { re: /第[一1]|选[一1]/, idx: 0 },
      { re: /第[二两2]|选[二两2]/, idx: 1 },
      { re: /第[三3]|选[三3]/, idx: 2 },
      { re: /第[四4]|选[四4]/, idx: 3 },
    ]
    for (const o of ordMap) {
      if (o.re.test(raw) && question.choices[o.idx]) {
        return question.choices[o.idx].key
      }
    }

    return null
  }

  // Numeric question
  if (question.type === 'numeric') {
    const num = extractNumberFromSpeech(raw)
    return num !== null ? num : cleaned
  }

  // Short text answer: strip common polite prefixes/suffixes
  return raw
    .replace(/^(老师|我觉得|答案是|应该是|是|等于)+/g, '')
    .replace(/(呀|啊|哦|呢|吧|。|！|？)+$/g, '')
    .trim()
}

export function isSpeechRecognitionSupported() {
  return Boolean(
    typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition)
  )
}

export function createVoiceListener({
  lang = 'zh-CN',
  maxWaitMs = 20000,
  onInterim,
  onFinal,
  onEnd,
  onError,
}) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SR) {
    onError?.('当前浏览器暂不支持语音答题，建议用 Chrome / Edge / Safari，或直接点大按钮答题～')
    return null
  }

  let stopped = false
  let rec = null
  let maxTimer = null

  const cleanupTimer = () => {
    if (maxTimer) {
      clearTimeout(maxTimer)
      maxTimer = null
    }
  }

  const finishAll = (reason) => {
    if (stopped) return
    stopped = true
    cleanupTimer()
    try { rec?.abort() } catch {}
    if (reason) onError?.(reason)
    onEnd?.(false)
  }

  const startRec = () => {
    if (stopped) return
    rec = new SR()
    rec.lang = lang
    rec.continuous = true // Stay open while the child thinks!
    rec.interimResults = true
    rec.maxAlternatives = 3

    rec.onresult = (event) => {
      if (stopped) return
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i]
        const text = (r[0]?.transcript || '').trim()
        if (r.isFinal && text) {
          const alts = []
          for (let k = 0; k < r.length; k++) alts.push(r[k].transcript)
          // Return true from onFinal to indicate answer was accepted and listening should stop
          const accepted = onFinal?.(text, alts)
          if (accepted) {
            stopped = true
            cleanupTimer()
            try { rec.abort() } catch {}
            onEnd?.(true)
            return
          }
        } else if (text) {
          interim += text
        }
      }
      if (interim) onInterim?.(interim)
    }

    rec.onerror = (e) => {
      if (stopped || e.error === 'aborted') return
      // Ignore transient silence so child has plenty of time to think
      if (e.error === 'no-speech') return
      const msgMap = {
        'not-allowed': '请允许浏览器使用麦克风，才能语音答题哦！',
        'service-not-allowed': '请允许浏览器使用麦克风，才能语音答题哦！',
        network: '语音识别网络有点卡，可直接点下面按钮答题～',
      }
      finishAll(msgMap[e.error] || `语音识别提示：${e.error}`)
    }

    rec.onend = () => {
      // Auto-resume silently if browser timed out early before maxWaitMs
      if (!stopped) {
        setTimeout(() => {
          if (!stopped) startRec()
        }, 120)
      }
    }

    try {
      rec.start()
    } catch {
      finishAll('麦克风正在忙，请稍后再试一下～')
    }
  }

  // Patient 20-second listening window so 1st graders never feel rushed
  maxTimer = setTimeout(() => {
    finishAll('等了 20 秒没听到答案，想好后再点麦克风说哦～')
  }, maxWaitMs)

  startRec()

  return {
    stop() {
      stopped = true
      cleanupTimer()
      try { rec?.abort() } catch {}
    },
  }
}
