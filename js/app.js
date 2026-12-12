import { PETS, PET_ACCESSORIES, getPetLevel, renderPetSvg } from './utils/pets.js'
import {
  pickRandomMonster,
  buildVisualCountingHtml,
  STICKERS,
  RARITY_LABEL,
  drawRandomSticker,
} from './utils/funEngine.js'
import {
  parseSpokenAnswer,
  isSpeechRecognitionSupported,
  createVoiceListener,
} from './utils/voiceAnswer.js'
import {
  playCorrectSound,
  playWrongSound,
  playLevelUpSound,
  playPopSound,
  speakText,
  stopSpeaking,
  fireConfetti,
  setMuted,
  isMuted,
  setTtsEngine,
  getTtsEngine,
  detectMicrosoftChildVoice,
  getChineseLocalVoices,
  setPreferredLocalVoice,
  getPreferredLocalVoice,
  setCustomTtsConfig,
  getCustomTtsConfig,
  isAndroidApp,
} from './utils/sound.js'

const STORAGE_KEY = 'little_explorer_state_v1'

const SUBJECT_META = {
  all: { label: '全部学科', icon: '🌈', cls: '' },
  math: { label: '数学', icon: '🔢', cls: 'subj-math' },
  chinese: { label: '语文', icon: '📖', cls: 'subj-chinese' },
  science: { label: '科学', icon: '🔬', cls: 'subj-science' },
  morality: { label: '道德与法治', icon: '🌻', cls: 'subj-morality' },
  english: { label: '英语', icon: '🔤', cls: 'subj-english' },
}

const GRADE_ISLANDS = [
  { g: 1, name: '一年级', island: '启蒙阳光岛' },
  { g: 2, name: '二年级', island: '童话森林岛' },
  { g: 3, name: '三年级', island: '彩虹风车岛' },
  { g: 4, name: '四年级', island: '奇幻海洋岛' },
  { g: 5, name: '五年级', island: '星辰火山岛' },
  { g: 6, name: '六年级', island: '毕业魔法岛' },
]

const SNACKS = [
  { id: 'apple', name: '脆脆小苹果', icon: '🍎', cost: 15, xp: 20, msg: '咔嚓咔嚓！好甜呀～' },
  { id: 'cake', name: '草莓纸杯蛋糕', icon: '🧁', cost: 30, xp: 45, msg: '哇塞！最爱吃蛋糕啦！' },
  { id: 'candy', name: '彩虹能量糖', icon: '🌈', cost: 50, xp: 85, msg: '能量满满！我们继续探险吧！' },
]

const ACHIEVEMENTS = [
  { id: 'first', icon: '🌟', title: '初次起航', desc: '完成第 1 道题目', check: (s) => s.totalCorrect >= 1 },
  { id: 'streak5', icon: '🔥', title: '五连击小超人', desc: '连续答对 5 题', check: (s) => s.bestStreak >= 5 },
  { id: 'topics3', icon: '🗺️', title: '小小探险家', desc: '点亮 3 个知识点关卡', check: (s) => s.completedTopics.length >= 3 },
  { id: 'topics10', icon: '🏆', title: '闯关大明星', desc: '点亮 10 个知识点关卡', check: (s) => s.completedTopics.length >= 10 },
  { id: 'pet2', icon: '🦖', title: '最佳拍档', desc: '把小伙伴养到 2 级', check: (s) => getPetLevel(s.petXp).level >= 2 },
  { id: 'pet4', icon: '👑', title: '彩虹魔法师', desc: '把小伙伴养到满级 4 级', check: (s) => getPetLevel(s.petXp).level >= 4 },
  { id: 'stars100', icon: '💰', title: '星星小富翁', desc: '累计赚取 100 颗星星币', check: (s) => s.totalStarsEarned >= 100 },
  { id: 'clearWrong', icon: '💪', title: '知错就改小英雄', desc: '在错题加油站攻克 1 道错题', check: (s) => s.fixedWrongCount >= 1 },
]

function loadState() {
  const fallback = {
    grade: 1,
    subject: 'all',
    semester: '上',
    petId: 'dino',
    petAccessory: 'none',
    ownedAccessories: ['none'],
    ownedStickers: [],
    petXp: 0,
    stars: 40, // Welcome gift so kids can immediately try Gacha / feeding / dress-up!
    totalStarsEarned: 40,
    totalCorrect: 0,
    bestStreak: 0,
    fixedWrongCount: 0,
    autoSpeak: true,
    voiceChatMode: false,
    hasSeenGuide: false,
    completedTopics: [],
    wrongQuestions: [], // { q, topicId, topicName, grade, reviewedOnce?, reviewAfter? }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback
  } catch {
    return fallback
  }
}

const state = loadState()
const saveState = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state))

// Data caches
let manifest = null
let depsMap = {}
const topicsCache = new Map()
const questionsCache = new Map()
const allTopicsIndex = new Map()

let currentView = 'map'
let searchKeyword = ''
let expandedChapters = new Set()
let activeQuiz = null
let activeVoiceListener = null
let autoNextTimer = null
let bubbleTimer = null

const stageEl = document.getElementById('appStage')
const quizModal = document.getElementById('quizModal')
const quizCard = document.getElementById('quizCard')
const parentModal = document.getElementById('parentModal')
const parentCard = document.getElementById('parentCard')
const guideModal = document.getElementById('guideModal')
const guideCard = document.getElementById('guideCard')
const toastEl = document.getElementById('toast')

let toastTimer = null
function showToast(msg) {
  toastEl.textContent = msg
  toastEl.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600)
}

function updateHud() {
  document.getElementById('hudStars').textContent = state.stars
  document.getElementById('hudDone').textContent = state.completedTopics.length
  const now = Date.now()
  const activeWrong = state.wrongQuestions.filter((w) => !w.reviewAfter || w.reviewAfter <= now).length
  document.getElementById('wrongBadge').textContent = activeWrong
}

function kidFriendlyDesc(raw) {
  return String(raw || '')
    .replace(/^(理解并践行|掌握并运用|能够正确|会正确|学会用|能分辨|能在|理解|掌握|认识并)/, '一起来学：')
    .replace(/一课的基本要求，落实.*?正确做法。?/, '的校园小习惯。')
    .trim()
}

async function ensureGradeData(grade) {
  if (!manifest) {
    const [mRes, dRes] = await Promise.all([
      fetch('./data/manifest.json'),
      fetch('./data/deps-elementary.json'),
    ])
    manifest = await mRes.json()
    depsMap = await dRes.json()
  }
  if (!topicsCache.has(grade)) {
    const [tRes, qRes] = await Promise.all([
      fetch(`./data/topics-g${grade}.json`),
      fetch(`./data/questions-g${grade}.json`),
    ])
    const topics = await tRes.json()
    const questions = await qRes.json()
    topicsCache.set(grade, topics)
    questionsCache.set(grade, questions)
    topics.forEach((t) => allTopicsIndex.set(t.id, t))
  }
}

function getCurrentPet() {
  return PETS.find((p) => p.id === state.petId) || PETS[0]
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/* ==========================================================================
   VIEW 1: Adventure Island Map
   ========================================================================== */
async function renderMapView() {
  stageEl.innerHTML = `<div class="panel-card" style="text-align:center;padding:48px;font-weight:800;color:var(--ink-soft);">🏝️ 正在打开魔法探险岛...</div>`
  await ensureGradeData(state.grade)

  const topics = topicsCache.get(state.grade) || []
  const qMap = questionsCache.get(state.grade) || {}
  const pet = getCurrentPet()
  const petLv = getPetLevel(state.petXp)
  const islandMeta = GRADE_ISLANDS.find((x) => x.g === state.grade) || GRADE_ISLANDS[0]

  // Available subjects in this grade
  const availSubjects = ['all', ...new Set(topics.map((t) => t.subject))]
  if (!availSubjects.includes(state.subject)) state.subject = 'all'

  const renderChaptersHtml = () => {
    const filtered = topics.filter((t) => {
      if (state.subject !== 'all' && t.subject !== state.subject) return false
      if (state.semester !== 'all' && t.semester !== state.semester) return false
      if (searchKeyword.trim()) {
        const kw = searchKeyword.trim().toLowerCase()
        const hay = `${t.name} ${t.chapter} ${t.description} ${t.domain}`.toLowerCase()
        if (!hay.includes(kw)) return false
      }
      return true
    })

    const chapterGroups = new Map()
    for (const t of filtered) {
      const ch = t.chapter || `${islandMeta.name}${t.semester}册 · 综合探险`
      if (!chapterGroups.has(ch)) chapterGroups.set(ch, [])
      chapterGroups.get(ch).push(t)
    }

    if (chapterGroups.size === 0) {
      return `<div class="panel-card" style="text-align:center;padding:44px;color:var(--ink-soft);font-weight:700;">没有找到匹配的关卡，试试换个关键词或学科吧！</div>`
    }

    const entries = Array.from(chapterGroups.entries())
    const isSearching = Boolean(searchKeyword.trim())
    // Auto-expand only the first chapter with unfinished topics if user hasn't manually opened any
    let defaultOpenKey = null
    if (!isSearching && expandedChapters.size === 0 && entries.length > 0) {
      const firstUnfinished = entries.find(([, list]) => list.some((t) => !state.completedTopics.includes(t.id)))
      defaultOpenKey = (firstUnfinished || entries[0])[0]
    }

    return entries
      .map(([chTitle, list]) => {
        const isOpen = isSearching || expandedChapters.has(chTitle) || chTitle === defaultOpenKey
        const chDone = list.filter((t) => state.completedTopics.includes(t.id)).length
        return `
        <section class="chapter-section ${isOpen ? 'open' : ''}" data-chapter-box="${escapeHtml(chTitle)}">
          <button type="button" class="chapter-header" data-toggle-chapter="${escapeHtml(chTitle)}">
            <h2 class="chapter-title" style="font-size:15px;">🚩 ${escapeHtml(chTitle)}</h2>
            <span class="chapter-count">
              <span style="color:${chDone === list.length ? 'var(--green-dark)' : 'var(--ink-soft)'};">${chDone}/${list.length} 关</span>
              <span class="chapter-chevron">▾</span>
            </span>
          </button>
          <div class="chapter-body">
            <div class="topic-grid">
              ${list
                .map((t) => {
                  const m = SUBJECT_META[t.subject] || SUBJECT_META.math
                  const done = state.completedTopics.includes(t.id)
                  const rawQCount = (qMap[t.id] || []).length
                  const displayCount = rawQCount > 0 ? Math.min(4, rawQCount) : t.diag ? 1 : 0
                  return `
                  <button class="topic-card ${done ? 'done' : ''}" data-topic="${t.id}">
                    <div>
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span class="subj-badge ${m.cls}">${m.icon} ${m.label}</span>
                        <span style="font-size:16px;">${done ? '⭐' : '🎯'}</span>
                      </div>
                      <div class="topic-name">${escapeHtml(t.name)}</div>
                      <div class="topic-desc">${escapeHtml(kidFriendlyDesc(t.description))}</div>
                    </div>
                    <div class="topic-foot">
                      <span>${done ? '已点亮 · 再玩一次' : '开始闯关 →'}</span>
                      <span style="color:var(--ink-dim);">${displayCount} 题</span>
                    </div>
                  </button>
                `
                })
                .join('')}
            </div>
          </div>
        </section>
      `
      })
      .join('')
  }

  const gradeDoneCount = topics.filter((t) => state.completedTopics.includes(t.id)).length

  stageEl.innerHTML = `
    <!-- Pet Buddy Welcome Hero -->
    <section class="buddy-hero">
      <div style="cursor:pointer;" id="heroPetClick" title="点我去宠物屋换装喂食！">
        ${renderPetSvg(pet.id, 'happy', petLv.level, state.petAccessory)}
      </div>
      <div>
        <div class="speech-bubble">
          👋 嗨！我是${pet.name}，今天我们在 <strong>${islandMeta.name}·${islandMeta.island}</strong> 打怪寻宝！
        </div>
        <h1 class="hero-headline">
          打败捣蛋小怪兽，收集稀有贴纸吧！
        </h1>
        <div style="font-size:13px;color:var(--ink-soft);font-weight:700;">
          ${petLv.badge} Lv.${petLv.level} ${petLv.title} · 已集贴纸 <strong style="color:var(--pink-dark);">${state.ownedStickers.length}/${STICKERS.length}</strong> · 已点亮 <strong style="color:var(--green-dark);">${gradeDoneCount}/${topics.length}</strong> 关
        </div>
        <div class="xp-track">
          <div class="xp-fill" style="width:${petLv.pct}%;"></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <button class="kbtn kbtn-orange" id="btnDailyAdventure">⚔️ 今日打怪大冒险</button>
        <button class="kbtn kbtn-green kbtn-sm" id="btnQuickStart">
          ${state.completedTopics.length === 0 ? '🚀 开始我的第一关' : '🚀 接着上次继续闯关'}
        </button>
      </div>
    </section>

    <!-- 3 Fun Kid Game Lobby Cards -->
    <section class="game-lobby-strip">
      <button class="lobby-card c-sky" id="btnBubbleGame">
        <div class="lobby-emoji">🎈</div>
        <div>
          <div style="font-size:16px;font-weight:900;color:#0369a1;">泡泡口算大作战</div>
          <div style="font-size:12px;color:#0c4a6e;font-weight:700;margin-top:3px;">30 秒点破彩色算式泡泡，狂赚星星币！</div>
        </div>
      </button>
      <button class="lobby-card c-pink" id="btnLobbyGacha">
        <div class="lobby-emoji">🎁</div>
        <div>
          <div style="font-size:16px;font-weight:900;color:#be123c;">惊喜扭蛋机</div>
          <div style="font-size:12px;color:#881337;font-weight:700;margin-top:3px;">20 款稀有 SSR 恐龙/火箭贴纸等你抽！</div>
        </div>
      </button>
      <button class="lobby-card c-orange" id="btnLobbyDress">
        <div class="lobby-emoji">🕶️</div>
        <div>
          <div style="font-size:16px;font-weight:900;color:#c2410c;">宠物换装 &amp; 零食铺</div>
          <div style="font-size:12px;color:#9a3412;font-weight:700;margin-top:3px;">给小伙伴戴墨镜、蝴蝶结和太空头盔！</div>
        </div>
      </button>
    </section>

    <!-- 6 Grade Islands -->
    <div class="grade-strip" role="tablist" aria-label="选择年级">
      ${GRADE_ISLANDS.map(
        (item) => `
        <button class="grade-btn ${state.grade === item.g ? 'active' : ''}" data-grade="${item.g}">
          <div class="g-num">${item.name}</div>
          <div class="g-sub">${item.island}</div>
        </button>
      `
      ).join('')}
    </div>

    <!-- Subject & Semester Filter Bar -->
    <div class="filter-bar">
      <div class="subj-pills">
        ${availSubjects
          .map((s) => {
            const m = SUBJECT_META[s] || { label: s, icon: '📘' }
            return `<button class="subj-pill ${state.subject === s ? 'active' : ''}" data-subj="${s}">${m.icon} ${m.label}</button>`
          })
          .join('')}
      </div>

      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <select id="semSelect" class="subj-pill" style="cursor:pointer;">
          <option value="all" ${state.semester === 'all' ? 'selected' : ''}>全学年上下册</option>
          <option value="上" ${state.semester === '上' ? 'selected' : ''}>上册</option>
          <option value="下" ${state.semester === '下' ? 'selected' : ''}>下册</option>
        </select>
        <input type="search" id="topicSearch" class="search-box" placeholder="🔍 搜知识点（加减法 / 植物）" value="${escapeHtml(searchKeyword)}" />
      </div>
    </div>

    <!-- Chapters & Topic Cards -->
    <div id="chaptersContainer">
      ${renderChaptersHtml()}
    </div>
  `

  // Bindings
  stageEl.querySelector('#heroPetClick').addEventListener('click', () => switchView('pet'))
  stageEl.querySelector('#btnLobbyGacha').addEventListener('click', () => switchView('gacha'))
  stageEl.querySelector('#btnLobbyDress').addEventListener('click', () => switchView('pet'))
  stageEl.querySelector('#btnBubbleGame').addEventListener('click', startBubbleMathGame)
  stageEl.querySelector('#btnDailyAdventure').addEventListener('click', startDailyAdventure)
  stageEl.querySelector('#btnQuickStart').addEventListener('click', () => {
    const nextTopic = topics.find((t) => !state.completedTopics.includes(t.id)) || topics[0]
    if (nextTopic) startTopicQuiz(nextTopic)
  })

  stageEl.querySelectorAll('[data-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playPopSound()
      state.grade = Number(btn.dataset.grade)
      state.subject = 'all'
      state.semester = '上'
      searchKeyword = ''
      expandedChapters.clear()
      saveState()
      renderMapView()
    })
  })

  stageEl.querySelectorAll('[data-subj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playPopSound()
      state.subject = btn.dataset.subj
      expandedChapters.clear()
      saveState()
      renderMapView()
    })
  })

  stageEl.querySelector('#semSelect').addEventListener('change', (e) => {
    state.semester = e.target.value
    expandedChapters.clear()
    saveState()
    renderMapView()
  })

  const bindTopicCards = () => {
    stageEl.querySelectorAll('[data-toggle-chapter]').forEach((hdr) => {
      hdr.addEventListener('click', () => {
        playPopSound()
        const key = hdr.dataset.toggleChapter
        const box = hdr.closest('.chapter-section')
        const willOpen = !box.classList.contains('open')
        box.classList.toggle('open', willOpen)
        if (willOpen) expandedChapters.add(key)
        else expandedChapters.delete(key)
      })
    })
    stageEl.querySelectorAll('[data-topic]').forEach((card) => {
      card.addEventListener('click', () => {
        const t = topics.find((x) => x.id === card.dataset.topic)
        if (t) startTopicQuiz(t)
      })
    })
  }

  const searchInput = stageEl.querySelector('#topicSearch')
  searchInput.addEventListener('input', (e) => {
    searchKeyword = e.target.value
    const box = stageEl.querySelector('#chaptersContainer')
    if (box) {
      box.innerHTML = renderChaptersHtml()
      bindTopicCards()
    }
  })

  bindTopicCards()
}

/* ==========================================================================
   QUIZ ENGINE (Voice Reader + Choice Buttons + Kid Big Numpad)
   ========================================================================== */
function buildQuestionsForTopic(topic, qMap, freshBatch = false) {
  const list = [...(qMap[topic.id] || [])]
  // Fix difficulty ordering to match actual taxonomy labels: basic -> standard -> challenge
  const diffOrder = { basic: 0, standard: 1, medium: 1, challenge: 2, advanced: 2 }
  let ordered
  if (freshBatch && list.length > 4) {
    // Shuffle within same difficulty bands so kids get a fresh set of questions!
    ordered = list
      .map((q) => ({ q, rank: (diffOrder[q.difficulty] ?? 1) + Math.random() * 0.9 }))
      .sort((a, b) => a.rank - b.rank)
      .map((x) => x.q)
  } else {
    ordered = list.sort((a, b) => (diffOrder[a.difficulty] ?? 1) - (diffOrder[b.difficulty] ?? 1))
  }
  const picked = ordered.slice(0, 4).map((q) => ({
    ...q,
    topicId: topic.id,
    topicName: topic.name,
    grade: topic.grade,
  }))

  if (picked.length === 0 && topic.diag) {
    picked.push({
      id: `${topic.id}_diag`,
      type: 'short',
      difficulty: 'basic',
      prompt: topic.diag.question,
      answer: topic.diag.answer,
      explanation: `正确答案是：${topic.diag.answer}。${topic.description}`,
      topicId: topic.id,
      topicName: topic.name,
      grade: topic.grade,
    })
  }
  return picked
}

function startTopicQuiz(topic, freshBatch = false) {
  playPopSound()
  const qMap = questionsCache.get(topic.grade) || {}
  const qs = buildQuestionsForTopic(topic, qMap, freshBatch)
  if (!qs.length) {
    showToast('这一关正在准备新题目，先玩下一关吧！')
    return
  }
  activeQuiz = {
    mode: 'topic',
    title: topic.name,
    topic,
    monster: pickRandomMonster(),
    questions: qs,
    index: 0,
    correctCount: 0,
    streak: 0,
    answered: false,
    lastCorrect: false,
    numericValue: '',
  }
  quizModal.classList.add('open')
  quizModal.setAttribute('aria-hidden', 'false')
  renderQuizStage()
}

function startDailyAdventure() {
  playPopSound()
  const topics = topicsCache.get(state.grade) || []
  const qMap = questionsCache.get(state.grade) || {}
  const bySubj = {}
  for (const t of topics) {
    if (!qMap[t.id]?.length) continue
    if (!bySubj[t.subject]) bySubj[t.subject] = []
    bySubj[t.subject].push(t)
  }

  const picked = []
  const subjects = Object.keys(bySubj)
  // Pick 1 question from each available subject first, then fill to 5
  for (let round = 0; picked.length < 5 && round < 10; round++) {
    const s = subjects[round % subjects.length]
    if (!s) break
    const pool = bySubj[s]
    const t = pool[Math.floor(Math.random() * pool.length)]
    const qList = qMap[t.id] || []
    const q = qList[Math.floor(Math.random() * qList.length)]
    if (q && !picked.some((x) => x.id === q.id)) {
      picked.push({ ...q, topicId: t.id, topicName: t.name, grade: t.grade })
    }
  }

  if (!picked.length) return showToast('当前年级暂无题目')
  activeQuiz = {
    mode: 'daily',
    title: `⚔️ ${state.grade}年级 · 今日打怪大冒险`,
    topic: null,
    monster: pickRandomMonster(),
    questions: picked,
    index: 0,
    correctCount: 0,
    streak: 0,
    answered: false,
    lastCorrect: false,
    numericValue: '',
  }
  quizModal.classList.add('open')
  quizModal.setAttribute('aria-hidden', 'false')
  renderQuizStage()
}

function startBatchWrongQuiz(entries) {
  if (!entries.length) return
  playPopSound()
  activeQuiz = {
    mode: 'review',
    title: `🎒 错题大扫除（共 ${entries.length} 题）`,
    topic: null,
    monster: pickRandomMonster(),
    questions: entries.map((w) => ({ ...w.q, topicId: w.topicId, topicName: w.topicName, grade: w.grade })),
    index: 0,
    correctCount: 0,
    streak: 0,
    answered: false,
    lastCorrect: false,
    numericValue: '',
  }
  quizModal.classList.add('open')
  quizModal.setAttribute('aria-hidden', 'false')
  renderQuizStage()
}

function normalizeAnswer(val) {
  return String(val ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/。$/g, '')
    .toLowerCase()
}

function checkUserAnswer(q, userVal) {
  const normUser = normalizeAnswer(userVal)
  const normAns = normalizeAnswer(q.answer)
  if (!normUser) return false
  if (normUser === normAns) return true
  // Numeric equivalence (e.g. "4.0" == "4")
  if (!Number.isNaN(Number(normUser)) && !Number.isNaN(Number(normAns))) {
    return Math.abs(Number(normUser) - Number(normAns)) < 1e-6
  }
  return false
}

function renderQuizStage() {
  if (!activeQuiz) return

  // Finished celebration screen
  if (activeQuiz.index >= activeQuiz.questions.length) {
    stopSpeaking()
    const bonus = activeQuiz.mode === 'daily' ? 30 : 20
    if (activeQuiz.correctCount > 0) {
      state.stars += bonus
      state.totalStarsEarned += bonus
      state.petXp += 15
      if (activeQuiz.topic && !state.completedTopics.includes(activeQuiz.topic.id)) {
        state.completedTopics.push(activeQuiz.topic.id)
      }
      saveState()
      updateHud()
      playLevelUpSound()
      fireConfetti()
    }

    const pet = getCurrentPet()
    const petLv = getPetLevel(state.petXp)
    const voiceSupported = isSpeechRecognitionSupported()
  const ansStr = String(q.answer || '')
  const needAdvancedKeys = state.grade >= 3 || /[./\-]/.test(ansStr)
  const padKeys = needAdvancedKeys
    ? ['1', '2', '3', '⌫', '4', '5', '6', '.', '7', '8', '9', '/', '0', '-', '清空', '提交']
    : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫', '提交']

  quizCard.innerHTML = `
      <div style="text-align:center;padding:12px 6px;">
        <div style="display:flex;justify-content:center;margin-bottom:8px;">
          ${renderPetSvg(pet.id, 'excited', petLv.level, state.petAccessory)}
        </div>
        <h2 style="font-size:26px;font-weight:900;color:var(--orange-dark);margin-bottom:8px;">
          🎉 打败${activeQuiz.monster?.name || '小怪兽'}啦！你真棒！
        </h2>
        <p style="font-size:15px;color:var(--ink-soft);font-weight:700;margin-bottom:18px;">
          本次答对 <strong>${activeQuiz.correctCount} / ${activeQuiz.questions.length}</strong> 题，爆出大宝箱 <strong style="color:#ca8a04;">+${activeQuiz.correctCount > 0 ? bonus : 0} ⭐ 星星币</strong>！
        </p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          ${activeQuiz.topic ? '<button class="kbtn kbtn-blue" id="btnReplayFresh">🔄 换一批题再挑战</button>' : ''}
          <button class="kbtn kbtn-orange" id="btnFinishGacha">🎁 去抽扭蛋机</button>
          <button class="kbtn kbtn-green" id="btnFinishPet">🍎 去喂小伙伴</button>
          <button class="kbtn kbtn-white" id="btnFinishClose">🗺️ 返回地图</button>
        </div>
      </div>
    `
    quizCard.querySelector('#btnReplayFresh')?.addEventListener('click', () => {
      const t = activeQuiz.topic
      if (t) startTopicQuiz(t, true)
    })
    quizCard.querySelector('#btnFinishClose').addEventListener('click', closeQuiz)
    quizCard.querySelector('#btnFinishGacha').addEventListener('click', () => {
      closeQuiz()
      switchView('gacha')
    })
    quizCard.querySelector('#btnFinishPet').addEventListener('click', () => {
      closeQuiz()
      switchView('pet')
    })
    return
  }

  const q = activeQuiz.questions[activeQuiz.index]
  const pct = Math.round((activeQuiz.index / activeQuiz.questions.length) * 100)
  const hasChoices = Array.isArray(q.choices) && q.choices.length > 0
  const isNumeric = !hasChoices && q.type === 'numeric'

  // Build readable text for Web Speech
  const speakPrompt = hasChoices
    ? `${q.prompt}。选项：${q.choices.map((c) => `${c.key}，${c.text}`).join('；')}`
    : q.prompt

  // Find prerequisite topics if wrong
  const prereqIds = depsMap[q.topicId] || []
  const prereqTopics = prereqIds.map((id) => allTopicsIndex.get(id)).filter(Boolean).slice(0, 2)

  const monster = activeQuiz.monster || pickRandomMonster()
  const totalHp = activeQuiz.questions.length
  const remainHp = Math.max(0, totalHp - activeQuiz.correctCount)
  const visualHelperHtml = buildVisualCountingHtml(q.prompt)

  const voiceSupported = isSpeechRecognitionSupported()
  const ansStr = String(q.answer || '')
  const needAdvancedKeys = state.grade >= 3 || /[./\-]/.test(ansStr)
  const padKeys = needAdvancedKeys
    ? ['1', '2', '3', '⌫', '4', '5', '6', '.', '7', '8', '9', '/', '0', '-', '清空', '提交']
    : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫', '提交']

  quizCard.innerHTML = `
    <div class="quiz-top">
      <button class="kbtn kbtn-white kbtn-sm" id="btnQuizClose">✕ 退出</button>
      <div class="quiz-prog-track"><div class="quiz-prog-fill" style="width:${pct}%;"></div></div>
      <span style="font-size:13px;font-weight:900;color:var(--ink-soft);">
        ${activeQuiz.index + 1} / ${activeQuiz.questions.length}
      </span>
    </div>

    <!-- Monster Battle Arena -->
    <div class="monster-arena ${activeQuiz.answered && activeQuiz.lastCorrect ? 'hit' : ''}">
      ${monster.svg}
      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
          <span style="font-size:14px;font-weight:900;color:${monster.color};">⚔️ ${monster.name}</span>
          <div style="display:flex;gap:6px;align-items:center;">
            ${activeQuiz.streak >= 2 ? `<span style="background:#fef3c7;color:#b45309;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:900;">🔥 ${activeQuiz.streak} 连击</span>` : ''}
            <button class="kbtn kbtn-blue kbtn-sm" id="btnSpeakQ">🔊 听读题</button>
          </div>
        </div>
        <div style="font-size:12px;color:var(--ink-soft);font-weight:700;margin-top:2px;">
          ${activeQuiz.answered && activeQuiz.lastCorrect ? `💥 ${monster.hurt}` : monster.taunt}
        </div>
        <div class="hp-hearts" title="怪兽剩余体力">
          ${'❤️'.repeat(remainHp)}${'🤍'.repeat(totalHp - remainHp)}
        </div>
      </div>
    </div>

    <div class="question-box">
      <div class="question-text">${escapeHtml(q.prompt)}</div>
      ${visualHelperHtml}
    </div>

    ${
      !activeQuiz.answered
        ? `
      <div class="voice-bar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button class="mic-btn ${activeQuiz.listening ? 'listening' : ''}" id="btnVoiceAnswer" ${voiceSupported ? '' : 'disabled'}>
            ${
              !voiceSupported
                ? '🎙️ 当前浏览器不支持说话答题'
                : activeQuiz.listening
                  ? '🔴 正在听你说...（点此停止）'
                  : '🎙️ 直接张嘴说答案'
            }
          </button>
          <span class="voice-heard" id="voiceHeardText">
            ${
              !voiceSupported
                ? '请直接用手指点下面的大按钮答题哦～'
                : activeQuiz.listening
                  ? '慢慢想，小耳朵一直听着呢（20秒内随时说）～'
                  : activeQuiz.lastHeard
                    ? `刚刚听到：“${escapeHtml(activeQuiz.lastHeard)}”`
                    : '不想点屏幕？直接开口告诉小伙伴！'
            }
          </span>
        </div>
        ${
          voiceSupported
            ? `
          <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#9a3412;cursor:pointer;">
            <input type="checkbox" id="chkVoiceChat" ${state.voiceChatMode ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--orange);" />
            🗣️ 读完自动听我答
          </label>
        `
            : ''
        }
      </div>
    `
        : ''
    }

    ${
      hasChoices
        ? `
      <div class="choices-grid">
        ${q.choices
          .map((c) => {
            let cls = ''
            if (activeQuiz.answered) {
              if (c.key === q.answer) cls = 'correct'
              else if (c.key === activeQuiz.pickedValue && !activeQuiz.lastCorrect) cls = 'wrong'
            }
            return `
            <div class="choice-wrap">
              <button class="choice-btn ${cls}" data-choice="${escapeHtml(c.key)}" ${activeQuiz.answered ? 'disabled' : ''}>
                <span style="width:30px;height:30px;border-radius:10px;background:var(--bg-cream);border:2px solid var(--border);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${escapeHtml(c.key)}</span>
                <span>${escapeHtml(c.text)}</span>
              </button>
              <button type="button" class="choice-speak-btn" data-speak-opt="${escapeHtml(c.text)}" title="听这个选项怎么读">🔊</button>
            </div>
          `
          })
          .join('')}
      </div>
    `
        : isNumeric
          ? `
      <div>
        <input type="text" id="numDisplay" class="answer-display" value="${escapeHtml(activeQuiz.numericValue)}" placeholder="点下面数字或直接输入答案" ${activeQuiz.answered ? 'disabled' : ''} />
        ${
          activeQuiz.answered
            ? ''
            : `
        <div class="numpad-grid ${needAdvancedKeys ? '' : 'simple-pad'}">
          ${padKeys
            .map((k) => {
              const isSubmit = k === '提交'
              const spanStyle = !needAdvancedKeys && isSubmit ? 'grid-column: 1 / -1;' : ''
              return `<button class="num-key ${isSubmit ? 'submit-key' : ''}" data-key="${k}" style="${spanStyle}">${isSubmit ? '✓ 提交答案' : k}</button>`
            })
            .join('')}
        </div>
        `
        }
      </div>
    `
          : `
      <div style="display:flex;gap:10px;">
        <input type="text" id="textAnswerInput" class="answer-display" style="margin:0;text-align:left;font-size:18px;" placeholder="在这里输入答案..." value="${escapeHtml(activeQuiz.numericValue)}" ${activeQuiz.answered ? 'disabled' : ''} />
        <button class="kbtn kbtn-green" id="btnSubmitText" ${activeQuiz.answered ? 'disabled' : ''}>提交</button>
      </div>
    `
    }

    ${
      activeQuiz.answered
        ? `
      <div class="feedback-box ${activeQuiz.lastCorrect ? 'ok' : 'retry'}">
        <div style="font-size:16px;margin-bottom:4px;">
          ${activeQuiz.lastCorrect ? '🌟 太厉害啦！答对 +10 星星币！' : `💡 没关系，我们一起看看小妙招（正确答案：${escapeHtml(q.answer)}）`}
        </div>
        <div>${escapeHtml(q.explanation || '继续加油，你越来越棒啦！')}</div>
        ${
          !activeQuiz.lastCorrect && prereqTopics.length
            ? `
          <div style="margin-top:10px;padding-top:8px;border-top:1px dashed rgba(154,52,18,0.25);font-size:12px;">
            💡 这道题要先学会：
            ${prereqTopics.map((pt) => `<button class="kbtn kbtn-white kbtn-sm" data-prereq="${pt.id}" style="margin:4px 4px 0 4px;">先练：${escapeHtml(pt.name)}</button>`).join('')}
          </div>
        `
            : ''
        }
        <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:10px;">
          <button class="kbtn kbtn-white kbtn-sm" id="btnSpeakExp">🔊 听解析</button>
          <button class="kbtn kbtn-orange" id="btnNextQ">${activeQuiz.index + 1 < activeQuiz.questions.length ? '下一题 →' : '领取通关宝箱 🎁'}</button>
        </div>
      </div>
    `
        : ''
    }
  `

  quizCard.querySelector('#btnQuizClose').addEventListener('click', closeQuiz)
  quizCard.querySelector('#btnSpeakQ').addEventListener('click', () => {
    stopVoiceListening()
    speakText(speakPrompt, () => {
      if (state.voiceChatMode && activeQuiz && !activeQuiz.answered) {
        startVoiceListening()
      }
    })
  })

  const stopVoiceListening = () => {
    if (activeVoiceListener) {
      activeVoiceListener.stop()
      activeVoiceListener = null
    }
    if (activeQuiz) activeQuiz.listening = false
  }

  const startVoiceListening = () => {
    if (!activeQuiz || activeQuiz.answered) return
    stopSpeaking()
    stopVoiceListening()
    if (!isSpeechRecognitionSupported()) {
      showToast('当前浏览器不支持语音答题，建议用 Safari / Chrome / Edge，或直接点下方按钮哦～')
      return
    }
    activeQuiz.listening = true
    const micBtn = quizCard.querySelector('#btnVoiceAnswer')
    const heardEl = quizCard.querySelector('#voiceHeardText')
    if (micBtn) {
      micBtn.classList.add('listening')
      micBtn.textContent = '🔴 正在听你说...（点此停止）'
    }
    if (heardEl) heardEl.textContent = '慢慢想，小耳朵一直听着呢（20秒内随时说）～'

    activeVoiceListener = createVoiceListener({
      lang: /[a-zA-Z]{5,}/.test(q.prompt) && !/[\u4e00-\u9fa5]/.test(q.prompt) ? 'en-US' : 'zh-CN',
      maxWaitMs: 20000,
      onInterim: (txt) => {
        if (heardEl) heardEl.textContent = `听到：“${txt}”...`
      },
      onFinal: (txt, alts) => {
        if (!activeQuiz || activeQuiz.answered) return true
        activeQuiz.lastHeard = txt
        // Try primary transcript and alternatives for best child-speech tolerance
        let matched = parseSpokenAnswer(txt, q)
        if (!matched && Array.isArray(alts)) {
          for (const alt of alts) {
            matched = parseSpokenAnswer(alt, q)
            if (matched) break
          }
        }
        if (matched !== null && matched !== '') {
          activeVoiceListener = null
          activeQuiz.listening = false
          showToast(`🎙️ 听到“${txt}” → 识别为：${matched}`)
          submitAnswer(matched)
          return true
        }
        // Keep listening if child is just thinking out loud (e.g. "让我想想...")
        if (heardEl) heardEl.textContent = `听到“${txt}”，继续说出你的答案吧～`
        return false
      },
      onError: (msg) => {
        activeVoiceListener = null
        if (activeQuiz) activeQuiz.listening = false
        if (micBtn) {
          micBtn.classList.remove('listening')
          micBtn.textContent = '🎙️ 直接张嘴说答案'
        }
        if (heardEl) heardEl.textContent = msg
      },
      onEnd: () => {
        activeVoiceListener = null
        if (activeQuiz && activeQuiz.listening) {
          activeQuiz.listening = false
          if (micBtn) {
            micBtn.classList.remove('listening')
            micBtn.textContent = '🎙️ 直接张嘴说答案'
          }
        }
      },
    })
  }

  quizCard.querySelector('#btnVoiceAnswer')?.addEventListener('click', () => {
    if (activeQuiz?.listening) {
      stopVoiceListening()
      renderQuizStage()
    } else {
      startVoiceListening()
    }
  })

  quizCard.querySelector('#chkVoiceChat')?.addEventListener('change', (e) => {
    state.voiceChatMode = e.target.checked
    saveState()
    showToast(state.voiceChatMode ? '🗣️ 已开启对话模式：老师读完题自动听你答！' : '已关闭自动开启麦克风')
  })

  if (!activeQuiz.answered && state.autoSpeak && !activeQuiz.spokeThisQuestion) {
    activeQuiz.spokeThisQuestion = true
    speakText(speakPrompt, () => {
      if (state.voiceChatMode && activeQuiz && !activeQuiz.answered) {
        startVoiceListening()
      }
    })
  }

  const submitAnswer = (val) => {
    if (activeQuiz.answered) return
    stopVoiceListening()
    const ok = checkUserAnswer(q, val)
    activeQuiz.answered = true
    activeQuiz.lastCorrect = ok
    activeQuiz.pickedValue = val

    if (ok) {
      activeQuiz.correctCount++
      activeQuiz.streak++
      state.stars += 10
      state.totalStarsEarned += 10
      state.petXp += 8
      state.totalCorrect++
      if (activeQuiz.streak > state.bestStreak) state.bestStreak = activeQuiz.streak
      // Spaced repetition for wrong questions:
      // 1st correct review -> schedule 2nd review in 2 days; 2nd correct -> permanently mastered!
      const existingWrong = state.wrongQuestions.find((w) => w.q.id === q.id)
      if (existingWrong) {
        if (existingWrong.reviewedOnce) {
          state.wrongQuestions = state.wrongQuestions.filter((w) => w.q.id !== q.id)
          state.fixedWrongCount++
          showToast('🏆 太棒了！这道错题连续巩固两次，彻底消灭啦！')
        } else {
          existingWrong.reviewedOnce = true
          existingWrong.reviewAfter = Date.now() + 2 * 24 * 60 * 60 * 1000
          state.fixedWrongCount++
          showToast('✨ 订正成功！2 天后再来巩固一次就彻底记住啦～')
        }
      }
      playCorrectSound()
      fireConfetti()
    } else {
      activeQuiz.streak = 0
      const existing = state.wrongQuestions.find((w) => w.q.id === q.id)
      if (existing) {
        existing.reviewedOnce = false
        existing.reviewAfter = 0
      } else {
        state.wrongQuestions.unshift({ q, topicId: q.topicId, topicName: q.topicName, grade: q.grade, reviewedOnce: false, reviewAfter: 0 })
      }
      playWrongSound()
    }
    saveState()
    updateHud()
    renderQuizStage()

    // In hands-free voice chat mode, auto-praise & advance on correct answer!
    if (state.voiceChatMode && ok && activeQuiz) {
      clearTimeout(autoNextTimer)
      autoNextTimer = setTimeout(() => {
        if (activeQuiz && activeQuiz.answered && activeQuiz.lastCorrect) {
          activeQuiz.index++
          activeQuiz.answered = false
          activeQuiz.spokeThisQuestion = false
          activeQuiz.lastHeard = ''
          activeQuiz.numericValue = ''
          renderQuizStage()
        }
      }, 1800)
    }
  }

  quizCard.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.addEventListener('click', () => submitAnswer(btn.dataset.choice))
  })
  quizCard.querySelectorAll('[data-speak-opt]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      speakText(btn.dataset.speakOpt)
    })
  })

  if (isNumeric) {
    const disp = quizCard.querySelector('#numDisplay')
    disp?.addEventListener('input', (e) => { activeQuiz.numericValue = e.target.value })
    disp?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && activeQuiz.numericValue.trim()) submitAnswer(activeQuiz.numericValue) })
    quizCard.querySelectorAll('[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playPopSound()
        const k = btn.dataset.key
        if (k === '⌫') activeQuiz.numericValue = activeQuiz.numericValue.slice(0, -1)
        else if (k === '清空') activeQuiz.numericValue = ''
        else if (k === '提交') {
          if (!activeQuiz.numericValue.trim()) return showToast('先点一个数字再提交哦！')
          submitAnswer(activeQuiz.numericValue)
          return
        } else {
          activeQuiz.numericValue += k
        }
        if (disp) disp.value = activeQuiz.numericValue
      })
    })
  } else if (!hasChoices) {
    const inp = quizCard.querySelector('#textAnswerInput')
    inp?.addEventListener('input', (e) => { activeQuiz.numericValue = e.target.value })
    inp?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && activeQuiz.numericValue.trim()) submitAnswer(activeQuiz.numericValue) })
    quizCard.querySelector('#btnSubmitText')?.addEventListener('click', () => {
      if (!activeQuiz.numericValue.trim()) return showToast('先输入答案再提交哦！')
      submitAnswer(activeQuiz.numericValue)
    })
  }

  quizCard.querySelector('#btnSpeakExp')?.addEventListener('click', () => {
    speakText(q.explanation || `正确答案是${q.answer}`)
  })

  quizCard.querySelector('#btnNextQ')?.addEventListener('click', () => {
    clearTimeout(autoNextTimer)
    stopSpeaking()
    stopVoiceListening()
    activeQuiz.index++
    activeQuiz.answered = false
    activeQuiz.spokeThisQuestion = false
    activeQuiz.lastHeard = ''
    activeQuiz.numericValue = ''
    renderQuizStage()
  })

  quizCard.querySelectorAll('[data-prereq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pt = allTopicsIndex.get(btn.dataset.prereq)
      if (pt) startTopicQuiz(pt)
    })
  })
}

function closeQuiz() {
  clearTimeout(autoNextTimer)
  clearInterval(bubbleTimer)
  stopSpeaking()
  if (activeVoiceListener) {
    activeVoiceListener.stop()
    activeVoiceListener = null
  }
  activeQuiz = null
  quizModal.classList.remove('open')
  quizModal.setAttribute('aria-hidden', 'true')
  renderActiveView()
}

/* ==========================================================================
   MINI-GAME: 30s Bubble Pop Math Game (Super Fun for 1st Graders!)
   ========================================================================== */
function startBubbleMathGame() {
  playPopSound()
  stopSpeaking()
  clearInterval(bubbleTimer)
  quizModal.classList.add('open')
  quizModal.setAttribute('aria-hidden', 'false')

  let timeLeft = 30
  let score = 0
  let combo = 0
  let targetAns = 0
  let exprText = ''

  const nextRound = () => {
    const isAdd = Math.random() < 0.58
    const maxN = state.grade <= 1 ? 10 : 20
    let a, b
    if (isAdd) {
      a = 1 + Math.floor(Math.random() * (maxN - 2))
      b = 1 + Math.floor(Math.random() * (maxN - a))
      targetAns = a + b
      exprText = `${a} ＋ ${b} ＝ ？`
    } else {
      a = 2 + Math.floor(Math.random() * (maxN - 1))
      b = 1 + Math.floor(Math.random() * (a - 1))
      targetAns = a - b
      exprText = `${a} － ${b} ＝ ？`
    }

    const opts = new Set([targetAns])
    while (opts.size < 5) {
      const fake = Math.max(0, targetAns + Math.floor(Math.random() * 9) - 4)
      opts.add(fake)
    }
    const shuffled = Array.from(opts).sort(() => Math.random() - 0.5)
    const arena = quizCard.querySelector('#bubbleArena')
    const exprEl = quizCard.querySelector('#bubbleExpr')
    if (exprEl) exprEl.textContent = exprText
    if (!arena) return

    arena.innerHTML = ''
    const slots = [
      { left: 10, top: 24 },
      { left: 38, top: 12 },
      { left: 68, top: 26 },
      { left: 22, top: 56 },
      { left: 58, top: 54 },
    ]
    shuffled.forEach((val, idx) => {
      const btn = document.createElement('button')
      btn.className = 'math-bubble'
      btn.textContent = val
      btn.style.left = `${slots[idx].left + Math.floor(Math.random() * 8)}%`
      btn.style.top = `${slots[idx].top + Math.floor(Math.random() * 8)}%`
      btn.addEventListener('click', () => {
        if (val === targetAns) {
          score++
          combo++
          playCorrectSound()
          if (combo % 3 === 0) fireConfetti()
          const sEl = quizCard.querySelector('#bubbleScore')
          if (sEl) sEl.textContent = score
          nextRound()
        } else {
          combo = 0
          playWrongSound()
          btn.style.opacity = '0.35'
          btn.disabled = true
        }
      })
      arena.appendChild(btn)
    })
  }

  const voiceSupported = isSpeechRecognitionSupported()
  const ansStr = String(q.answer || '')
  const needAdvancedKeys = state.grade >= 3 || /[./\-]/.test(ansStr)
  const padKeys = needAdvancedKeys
    ? ['1', '2', '3', '⌫', '4', '5', '6', '.', '7', '8', '9', '/', '0', '-', '清空', '提交']
    : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫', '提交']

  quizCard.innerHTML = `
    <div class="quiz-top">
      <button class="kbtn kbtn-white kbtn-sm" id="btnCloseBubble">✕ 退出</button>
      <div style="font-size:16px;font-weight:900;color:#0369a1;">🎈 泡泡口算大作战</div>
      <span style="font-size:15px;font-weight:900;color:var(--orange-dark);">⏱️ <span id="bubbleTime">30</span>s</span>
    </div>
    <div style="text-align:center;background:#fff;border:3px solid var(--border);border-radius:18px;padding:14px;">
      <div style="font-size:12px;font-weight:800;color:var(--ink-soft);">点破正确答案的彩色泡泡！（已戳破 <strong id="bubbleScore" style="color:var(--green-dark);">0</strong> 个）</div>
      <div id="bubbleExpr" style="font-size:32px;font-weight:900;color:var(--ink);margin-top:4px;"></div>
    </div>
    <div class="bubble-arena" id="bubbleArena"></div>
  `

  quizCard.querySelector('#btnCloseBubble').addEventListener('click', closeQuiz)
  nextRound()

  bubbleTimer = setInterval(() => {
    timeLeft--
    const tEl = quizCard.querySelector('#bubbleTime')
    if (tEl) tEl.textContent = timeLeft
    if (timeLeft <= 0) {
      clearInterval(bubbleTimer)
      const reward = score * 5
      state.stars += reward
      state.totalStarsEarned += reward
      state.petXp += score * 3
      state.totalCorrect += score
      saveState()
      updateHud()
      playLevelUpSound()
      fireConfetti()
      const voiceSupported = isSpeechRecognitionSupported()
  const ansStr = String(q.answer || '')
  const needAdvancedKeys = state.grade >= 3 || /[./\-]/.test(ansStr)
  const padKeys = needAdvancedKeys
    ? ['1', '2', '3', '⌫', '4', '5', '6', '.', '7', '8', '9', '/', '0', '-', '清空', '提交']
    : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫', '提交']

  quizCard.innerHTML = `
        <div style="text-align:center;padding:20px 10px;">
          <div style="font-size:58px;margin-bottom:8px;">🎈🎉</div>
          <h2 style="font-size:26px;font-weight:900;color:#0369a1;margin-bottom:8px;">时间到！戳破了 ${score} 个泡泡！</h2>
          <p style="font-size:15px;font-weight:700;color:var(--ink-soft);margin-bottom:20px;">
            获得奖励 <strong style="color:#ca8a04;">+${reward} ⭐ 星星币</strong>！
          </p>
          <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
            <button class="kbtn kbtn-orange" id="btnReplayBubble">🔄 再玩一局</button>
            <button class="kbtn kbtn-green" id="btnBubbleToGacha">🎁 去抽扭蛋机</button>
            <button class="kbtn kbtn-white" id="btnBubbleDone">返回地图</button>
          </div>
        </div>
      `
      quizCard.querySelector('#btnReplayBubble').addEventListener('click', startBubbleMathGame)
      quizCard.querySelector('#btnBubbleToGacha').addEventListener('click', () => { closeQuiz(); switchView('gacha') })
      quizCard.querySelector('#btnBubbleDone').addEventListener('click', closeQuiz)
    }
  }, 1000)
}

/* ==========================================================================
   VIEW 2: My Pet House
   ========================================================================== */
function renderPetView() {
  const pet = getCurrentPet()
  const lv = getPetLevel(state.petXp)

  stageEl.innerHTML = `
    <div style="display:grid;grid-template-columns:1.05fr 1fr;gap:20px;" class="pet-layout">
      <div class="panel-card" style="text-align:center;">
        <div style="display:flex;justify-content:center;margin-bottom:8px;" id="petStageBox">
          ${renderPetSvg(pet.id, 'happy', lv.level, state.petAccessory)}
        </div>
        <div class="speech-bubble" id="petBubble">
          ${pet.name}：${lv.next ? `再获得 ${lv.next.minXp - state.petXp} 成长值就能进化啦！` : '我已经是最强的彩虹魔法师啦！'}
        </div>
        <h2 style="font-size:24px;font-weight:900;margin-bottom:4px;">${pet.name}</h2>
        <div style="font-size:13px;font-weight:800;color:var(--green-dark);margin-bottom:10px;">
          ${lv.badge} Lv.${lv.level} ${lv.title}（成长值 ${state.petXp}）
        </div>
        <div class="xp-track" style="margin:0 auto 14px;">
          <div class="xp-fill" style="width:${lv.pct}%;"></div>
        </div>

        <!-- Quick Feed Strip right under pet for effortless mobile access -->
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:16px;">
          ${SNACKS.map(
            (sn) => `
            <button class="kbtn kbtn-yellow kbtn-sm" data-feed="${sn.id}" ${state.stars < sn.cost ? 'disabled' : ''}>
              ${sn.icon} 喂${sn.name.slice(0, 2)} (⭐${sn.cost})
            </button>
          `
          ).join('')}
        </div>

        <div style="font-size:13px;font-weight:800;color:var(--ink-soft);margin-bottom:10px;">点选更换学习小伙伴（全部免费）：</div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:18px;">
          ${PETS.map(
            (p) => `
            <button class="kbtn ${p.id === state.petId ? 'kbtn-orange' : 'kbtn-white'} kbtn-sm" data-pick-pet="${p.id}">
              ${p.name}
            </button>
          `
          ).join('')}
        </div>

        <div style="border-top:2px dashed var(--border);padding-top:16px;">
          <div style="font-size:14px;font-weight:900;margin-bottom:10px;">🕶️ 宠物魔法换装间</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            ${PET_ACCESSORIES.map((acc) => {
              const owned = state.ownedAccessories.includes(acc.id)
              const equipped = state.petAccessory === acc.id
              return `
                <button class="kbtn ${equipped ? 'kbtn-green' : owned ? 'kbtn-white' : 'kbtn-yellow'} kbtn-sm" data-acc="${acc.id}">
                  ${acc.icon} ${acc.name}${owned ? (equipped ? ' ✓' : '') : ` (⭐${acc.cost})`}
                </button>
              `
            }).join('')}
          </div>
        </div>
      </div>

      <div class="panel-card">
        <h3 style="font-size:20px;font-weight:900;margin-bottom:6px;">🍰 星星零食铺</h3>
        <p style="font-size:13px;color:var(--ink-soft);font-weight:600;">
          当前拥有 <strong style="color:#ca8a04;font-size:16px;">⭐ ${state.stars}</strong> 星星币，用闯关赚的星星喂养小伙伴吧！
        </p>

        <div class="snack-grid">
          ${SNACKS.map(
            (sn) => `
            <div class="snack-card">
              <div style="font-size:38px;">${sn.icon}</div>
              <div style="font-size:14px;font-weight:900;">${sn.name}</div>
              <div style="font-size:12px;color:var(--green-dark);font-weight:800;">+${sn.xp} 成长值</div>
              <button class="kbtn kbtn-yellow kbtn-sm" data-feed="${sn.id}" ${state.stars < sn.cost ? 'disabled' : ''}>
                ⭐ ${sn.cost} 喂食
              </button>
            </div>
          `
          ).join('')}
        </div>

        <div style="margin-top:20px;padding:14px;border-radius:16px;background:var(--bg-cream);font-size:13px;color:var(--ink-soft);line-height:1.6;">
          <strong>🎓 进化路线：</strong><br />
          Lv.1 小小萌芽 → Lv.2 快乐探险家 → Lv.3 戴上博士帽 → Lv.4 戴上金色魔法皇冠！
        </div>
      </div>
    </div>
  `

  stageEl.querySelectorAll('[data-pick-pet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playPopSound()
      state.petId = btn.dataset.pickPet
      saveState()
      renderPetView()
      showToast(`已切换小伙伴：${getCurrentPet().name}`)
    })
  })

  stageEl.querySelectorAll('[data-acc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const acc = PET_ACCESSORIES.find((a) => a.id === btn.dataset.acc)
      if (!acc) return
      if (!state.ownedAccessories.includes(acc.id)) {
        if (state.stars < acc.cost) {
          showToast(`还需要 ${acc.cost - state.stars} 颗星星币才能解锁「${acc.name}」哦！`)
          return
        }
        state.stars -= acc.cost
        state.ownedAccessories.push(acc.id)
        playLevelUpSound()
        fireConfetti()
        showToast(`🎉 解锁并戴上了「${acc.name}」！`)
      } else {
        playPopSound()
        showToast(`已换装：${acc.name}`)
      }
      state.petAccessory = acc.id
      saveState()
      updateHud()
      renderPetView()
    })
  })

  stageEl.querySelectorAll('[data-feed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sn = SNACKS.find((x) => x.id === btn.dataset.feed)
      if (!sn || state.stars < sn.cost) return
      const prevLv = getPetLevel(state.petXp).level
      state.stars -= sn.cost
      state.petXp += sn.xp
      saveState()
      updateHud()
      const nextLv = getPetLevel(state.petXp).level
      if (nextLv > prevLv) {
        playLevelUpSound()
        fireConfetti()
        showToast(`🎉 太棒了！${getCurrentPet().name}进化到了 Lv.${nextLv}！`)
      } else {
        playCorrectSound()
        showToast(`${sn.icon} ${sn.msg}（+${sn.xp} 成长值）`)
      }
      renderPetView()
    })
  })
}

/* ==========================================================================
   VIEW 3: Gacha Sticker Capsule Machine + Achievements
   ========================================================================== */
function renderGachaView() {
  const unlockedAch = ACHIEVEMENTS.filter((a) => a.check(state)).length
  stageEl.innerHTML = `
    <section class="gacha-box">
      <div class="gacha-machine-icon" id="gachaMachineIcon">🎁</div>
      <h2 style="font-size:24px;font-weight:900;color:#be123c;margin-bottom:6px;">
        星星惊喜扭蛋机
      </h2>
      <p style="font-size:14px;color:#881337;font-weight:700;margin-bottom:16px;">
        花 <strong>20 ⭐ 星星币</strong> 扭一颗盲盒扭蛋，收集 20 款超萌稀有贴纸！（当前拥有 ⭐ ${state.stars}）
      </p>
      <button class="kbtn kbtn-orange" id="btnPullGacha" ${state.stars < 20 ? 'disabled' : ''}>
        🎰 扭一颗惊喜扭蛋（⭐ 20 币）
      </button>
      <div id="gachaPrizeBanner" style="margin-top:14px;"></div>
    </section>

    <div class="panel-card" style="margin-bottom:20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
        <h3 style="font-size:19px;font-weight:900;">📖 我的贴纸收集册（${state.ownedStickers.length} / ${STICKERS.length}）</h3>
        <span style="font-size:12px;font-weight:800;color:var(--ink-soft);">👑 超级稀有 4 张 · 💎 稀有 6 张 · 🌟 普通 10 张</span>
      </div>
      <div class="sticker-grid">
        ${STICKERS.map((st) => {
          const owned = state.ownedStickers.includes(st.id)
          const rCls = st.rarity === 'SSR' ? 'ssr' : st.rarity === 'R' ? 'rare' : ''
          return `
            <div class="sticker-card ${owned ? rCls : 'locked'}">
              <div style="font-size:38px;">${owned ? st.icon : '❓'}</div>
              <div style="font-size:13px;font-weight:900;">${owned ? st.name : '未解锁贴纸'}</div>
              <span class="subj-badge" style="background:${st.rarity === 'SSR' ? '#fef08a;color:#854d0e' : st.rarity === 'R' ? '#e0f2fe;color:#0369a1' : '#f3f4f6;color:#6b7280'};">
                ${RARITY_LABEL[st.rarity] || '🌟 普通'}
              </span>
            </div>
          `
        }).join('')}
      </div>
    </div>

    <div class="panel-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
        <h3 style="font-size:19px;font-weight:900;">🏅 荣耀成就勋章（${unlockedAch} / ${ACHIEVEMENTS.length}）</h3>
        <span style="font-size:13px;font-weight:800;color:var(--orange-dark);">累计答对 ${state.totalCorrect} 题 · 最高 ${state.bestStreak} 连击 🔥</span>
      </div>
      <div class="topic-grid">
        ${ACHIEVEMENTS.map((a) => {
          const ok = a.check(state)
          return `
          <div class="topic-card ${ok ? 'done' : ''}" style="cursor:default;opacity:${ok ? 1 : 0.6};text-align:center;align-items:center;justify-content:center;gap:8px;min-height:130px;">
            <div style="font-size:40px;filter:${ok ? 'none' : 'grayscale(1)'};">${a.icon}</div>
            <div style="font-size:15px;font-weight:900;">${a.title}</div>
            <div style="font-size:12px;color:var(--ink-soft);">${a.desc}</div>
          </div>
        `
        }).join('')}
      </div>
    </div>
  `

  stageEl.querySelector('#btnPullGacha').addEventListener('click', () => {
    if (state.stars < 20) return
    const iconEl = stageEl.querySelector('#gachaMachineIcon')
    const btn = stageEl.querySelector('#btnPullGacha')
    btn.disabled = true
    iconEl.classList.add('shaking')
    playPopSound()

    setTimeout(() => {
      state.stars -= 20
      const prize = drawRandomSticker(state.ownedStickers)
      const isNew = !state.ownedStickers.includes(prize.id)
      if (isNew) state.ownedStickers.push(prize.id)
      else state.stars += 8 // Duplicate refund!
      saveState()
      updateHud()
      playLevelUpSound()
      fireConfetti()
      showToast(
        isNew
          ? `🎉 抽到新贴纸 [${RARITY_LABEL[prize.rarity]}] ${prize.icon} ${prize.name}！`
          : `抽到重复贴纸 ${prize.icon} ${prize.name}，自动返还 +8 星星币！`
      )
      renderGachaView()
    }, 550)
  })
}

/* ==========================================================================
   VIEW 3: Wrong Questions Review Hub (with Prerequisite Root-Cause)
   ========================================================================== */
function renderReviewView() {
  if (state.wrongQuestions.length === 0) {
    stageEl.innerHTML = `
      <div class="panel-card" style="text-align:center;padding:56px 24px;">
        <div style="font-size:52px;margin-bottom:12px;">🎉</div>
        <h2 style="font-size:22px;font-weight:900;margin-bottom:8px;">错题加油站空空如也！</h2>
        <p style="font-size:14px;color:var(--ink-soft);margin-bottom:20px;">
          你真棒！以后遇到暂时不会的题目会自动收在这里，随时可以回来打败它们！
        </p>
        <button class="kbtn kbtn-orange" id="btnGoMapFromReview">🗺️ 去探险岛闯关</button>
      </div>
    `
    stageEl.querySelector('#btnGoMapFromReview').addEventListener('click', () => switchView('map'))
    return
  }

  const now = Date.now()
  const dueList = state.wrongQuestions.filter((w) => !w.reviewAfter || w.reviewAfter <= now)
  const waitingList = state.wrongQuestions.filter((w) => w.reviewAfter && w.reviewAfter > now)

  stageEl.innerHTML = `
    <div class="panel-card" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
      <div>
        <div style="font-size:17px;font-weight:900;">🎒 错题加油站（待挑战 ${dueList.length} 题${waitingList.length ? ` · 待巩固 ${waitingList.length} 题` : ''}）</div>
        <div style="font-size:12px;color:var(--ink-soft);margin-top:3px;">每道错题答对后，2 天后会再提醒巩固一次，连续答对 2 次彻底消灭！</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="kbtn kbtn-orange kbtn-sm" id="btnPracticeAllWrong" ${dueList.length === 0 ? 'disabled' : ''}>🔥 全部待挑战一起练 (${dueList.length})</button>
        <button class="kbtn kbtn-white kbtn-sm" id="btnClearWrongBook" style="color:var(--pink-dark);">🧹 清空错题本</button>
      </div>
    </div>

    <div style="display:flex;flex-direction:column;gap:12px;">
      ${state.wrongQuestions
        .map((w, idx) => {
          const isWaiting = w.reviewAfter && w.reviewAfter > now
          const prereqs = (depsMap[w.topicId] || [])
            .map((id) => allTopicsIndex.get(id))
            .filter(Boolean)
            .slice(0, 2)
          return `
          <div class="panel-card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;opacity:${isWaiting ? 0.72 : 1};">
            <div style="flex:1;min-width:240px;">
              <div style="font-size:12px;font-weight:800;color:var(--orange-dark);margin-bottom:4px;">
                ${w.grade}年级 · ${escapeHtml(w.topicName)}
                ${isWaiting ? '<span style="margin-left:8px;background:#dcfce7;color:#15803d;padding:2px 8px;border-radius:99px;">✨ 已订正 · 2天后再巩固</span>' : w.reviewedOnce ? '<span style="margin-left:8px;background:#fef3c7;color:#b45309;padding:2px 8px;border-radius:99px;">🔔 巩固时间到</span>' : ''}
              </div>
              <div style="font-size:16px;font-weight:900;margin-bottom:6px;">${escapeHtml(w.q.prompt)}</div>
              ${
                prereqs.length
                  ? `<div style="font-size:12px;color:var(--ink-soft);">💡 这道题要先学会：${prereqs.map((p) => `<strong>${escapeHtml(p.name)}</strong>`).join('、')}</div>`
                  : ''
              }
            </div>
            <button class="kbtn kbtn-green kbtn-sm" data-retry="${idx}">💪 ${isWaiting ? '提前巩固' : '再挑战一次'}</button>
          </div>
        `
        })
        .join('')}
    </div>
  `

  stageEl.querySelector('#btnPracticeAllWrong')?.addEventListener('click', () => startBatchWrongQuiz(dueList))
  stageEl.querySelector('#btnClearWrongBook')?.addEventListener('click', () => {
    if (!confirm('确定清空错题加油站里的所有记录吗？（不会影响星星币、贴纸和宠物等级）')) return
    state.wrongQuestions = []
    saveState()
    updateHud()
    renderReviewView()
    showToast('已清空错题加油站')
  })

  stageEl.querySelectorAll('[data-retry]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const entry = state.wrongQuestions[Number(btn.dataset.retry)]
      if (entry) startBatchWrongQuiz([entry])
    })
  })
}

/* ==========================================================================
   Parent Companion Modal (Protected with Adult Multiplication Gate)
   ========================================================================== */
function openParentGate() {
  const a = 6 + Math.floor(Math.random() * 4) // 6..9
  const b = 6 + Math.floor(Math.random() * 4) // 6..9
  const ans = a * b

  parentCard.innerHTML = `
    <div style="text-align:center;padding:8px 4px;">
      <div style="font-size:44px;margin-bottom:6px;">🔐</div>
      <h2 style="font-size:20px;font-weight:900;margin-bottom:6px;">家长专属通道</h2>
      <p style="font-size:13px;color:var(--ink-soft);margin-bottom:16px;">请爸爸妈妈算一算下面这道题，防止小朋友误点哦：</p>
      <div style="font-size:28px;font-weight:900;color:var(--orange-dark);margin-bottom:14px;">${a} × ${b} = ?</div>
      <input type="number" id="parentGateInput" class="answer-display" style="max-width:200px;margin:0 auto 14px;" placeholder="输入答案" />
      <div style="display:flex;gap:10px;justify-content:center;">
        <button class="kbtn kbtn-white kbtn-sm" id="btnCancelGate">取消</button>
        <button class="kbtn kbtn-orange kbtn-sm" id="btnUnlockParent">解锁进入</button>
      </div>
    </div>
  `
  parentModal.classList.add('open')
  parentModal.setAttribute('aria-hidden', 'false')

  const inp = parentCard.querySelector('#parentGateInput')
  setTimeout(() => inp?.focus(), 60)

  const checkGate = () => {
    if (Number(inp.value) === ans) {
      openParentModal()
    } else {
      showToast('答案不对哦，请爸爸妈妈帮忙输入～')
      inp.value = ''
      inp.focus()
    }
  }
  parentCard.querySelector('#btnCancelGate').addEventListener('click', () => {
    parentModal.classList.remove('open')
    parentModal.setAttribute('aria-hidden', 'true')
  })
  parentCard.querySelector('#btnUnlockParent').addEventListener('click', checkGate)
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') checkGate() })
}
function openParentModal() {
  const topics = topicsCache.get(state.grade) || []
  const bySubj = {}
  for (const t of topics) {
    if (!bySubj[t.subject]) bySubj[t.subject] = { total: 0, done: 0 }
    bySubj[t.subject].total++
    if (state.completedTopics.includes(t.id)) bySubj[t.subject].done++
  }

  const msChildVoice = detectMicrosoftChildVoice(getTtsEngine() === 'ms-boy')
  const localZhVoices = getChineseLocalVoices()
  const customTts = getCustomTtsConfig()

  parentCard.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 style="font-size:20px;font-weight:900;">👨‍👩‍👧 家长伴学面板</h2>
      <button class="kbtn kbtn-white kbtn-sm" id="btnCloseParent">✕ 关闭</button>
    </div>

    <div style="background:#fff;border:2px solid var(--border);border-radius:18px;padding:16px;margin-bottom:16px;">
      <div style="font-size:14px;font-weight:800;margin-bottom:10px;">
        📊 当前 ${state.grade} 年级各学科点亮进度（全小学共 ${manifest?.totalTopics || 1487} 个知识点 / ${manifest?.totalQuestions || 5948} 题）
      </div>
      ${Object.entries(bySubj)
        .map(([s, stat]) => {
          const m = SUBJECT_META[s] || { label: s, icon: '📘' }
          const pct = Math.round((stat.done / Math.max(1, stat.total)) * 100)
          return `
          <div style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:4px;">
              <span>${m.icon} ${m.label}</span>
              <span>${stat.done} / ${stat.total} (${pct}%)</span>
            </div>
            <div class="xp-track" style="max-width:100%;height:9px;"><div class="xp-fill" style="width:${pct}%;"></div></div>
          </div>
        `
        })
        .join('')}
    </div>

    <div style="background:#fff;border:2px solid var(--border);border-radius:18px;padding:16px;margin-bottom:16px;display:flex;flex-direction:column;gap:12px;">
      <label style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;cursor:pointer;">
        <input type="checkbox" id="chkAutoSpeak" ${state.autoSpeak ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--orange);" />
        新题目自动语音读题（推荐一年级孩子开启）
      </label>

      <div style="padding:10px 12px;border-radius:12px;font-size:12px;font-weight:700;background:${isAndroidApp() || msChildVoice ? '#dcfce7' : '#fff7ed'};color:${isAndroidApp() || msChildVoice ? '#166534' : '#9a3412'};">
        ${
          isAndroidApp()
            ? '✓ 已启用安卓原生语音引擎（零延迟、离线可用、点击 100% 发声！）'
            : msChildVoice
              ? `✓ 已检测到微软原生神经童声：${escapeHtml(msChildVoice.name)}（将自动优先使用！）`
              : '💡 提示：用 Microsoft Edge 浏览器打开会自动启用微软「晓双/云夏」原生神经童声；其他浏览器默认使用内置童声，也可在下方接入 Edge-TTS 接口。'
        }
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <span style="font-size:13px;font-weight:700;color:var(--ink);">🎙️ 读题音色：</span>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <select id="selTtsEngine" class="subj-pill" style="cursor:pointer;padding:6px 12px;">
            <option value="ms-girl" ${getTtsEngine() === 'ms-girl' ? 'selected' : ''}>🐥 微软晓双 / 可爱女童声（默认）</option>
            <option value="ms-boy" ${getTtsEngine() === 'ms-boy' ? 'selected' : ''}>👦 微软云夏 / 阳光男童声</option>
            <option value="gentle" ${getTtsEngine() === 'gentle' ? 'selected' : ''}>👩 温柔姐姐音</option>
            <option value="local" ${getTtsEngine() === 'local' ? 'selected' : ''}>💻 自选本机音色</option>
          </select>
          <button class="kbtn kbtn-blue kbtn-sm" id="btnTestVoice">🔊 试听「5 - 2 = ?」</button>
        </div>
      </div>

      ${
        localZhVoices.length
          ? `
        <div id="localVoiceRow" class="${getTtsEngine() === 'local' ? '' : 'hidden'}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <span style="font-size:12px;font-weight:700;color:var(--ink-soft);">本机中文音色：</span>
          <select id="selLocalVoice" class="subj-pill" style="cursor:pointer;max-width:300px;padding:6px 10px;">
            ${localZhVoices.map((v) => `<option value="${escapeHtml(v.name)}" ${getPreferredLocalVoice() === v.name ? 'selected' : ''}>${escapeHtml(v.name)}</option>`).join('')}
          </select>
        </div>
      `
          : ''
      }

      <details style="font-size:12px;color:var(--ink-soft);">
        <summary style="cursor:pointer;font-weight:800;color:var(--orange-dark);">⚡ 高级：接入自建微软 Edge-TTS 接口（手机/APK 全平台晓双真童声）</summary>
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;">
          <input id="inpCustomTtsUrl" class="search-box" style="width:100%;border-radius:10px;" placeholder="如 https://你的域名 或 http://192.168.1.x:5050（OpenAI 兼容 /v1/audio/speech）" value="${escapeHtml(customTts.url)}" />
          <div style="display:flex;gap:8px;">
            <input id="inpCustomTtsKey" type="password" class="search-box" style="flex:1;border-radius:10px;" placeholder="可选 API Key（无则留空）" value="${escapeHtml(customTts.key)}" />
            <button class="kbtn kbtn-green kbtn-sm" id="btnSaveCustomTts">保存接口</button>
          </div>
        </div>
      </details>
    </div>

    <div style="background:#fff;border:2px solid var(--border);border-radius:16px;padding:12px 14px;margin-bottom:14px;font-size:11px;color:var(--ink-soft);line-height:1.6;">
      📚 <strong>关于与数据来源：</strong>本应用知识图谱与题库源自开源项目
      <a href="https://github.com/xiaoyang111222/cn-math-taxonomy" target="_blank" rel="noopener" style="color:var(--orange-dark);font-weight:700;">cn-math-taxonomy</a>
      （遵循 CC BY-NC 4.0 协议，仅限非商业个人与家庭学习使用）。全部进度保存在本机浏览器，不上传隐私。
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <button class="kbtn kbtn-white kbtn-sm" id="btnResetProgress" style="color:var(--pink-dark);">⚠️ 清空全部进度（含星星/贴纸/宠物）</button>
      <button class="kbtn kbtn-orange kbtn-sm" id="btnParentOk">完成</button>
    </div>
  `

  const closeParent = () => {
    parentModal.classList.remove('open')
    parentModal.setAttribute('aria-hidden', 'true')
  }
  parentModal.classList.add('open')
  parentModal.setAttribute('aria-hidden', 'false')
  parentCard.querySelector('#btnCloseParent').addEventListener('click', closeParent)
  parentCard.querySelector('#btnParentOk').addEventListener('click', closeParent)
  parentCard.querySelector('#chkAutoSpeak').addEventListener('change', (e) => {
    state.autoSpeak = e.target.checked
    saveState()
    showToast(state.autoSpeak ? '已开启自动语音读题' : '已关闭自动读题，可随时点击喇叭手动听题')
  })
  parentCard.querySelector('#selTtsEngine').addEventListener('change', (e) => {
    setTtsEngine(e.target.value)
    const localRow = parentCard.querySelector('#localVoiceRow')
    if (localRow) localRow.classList.toggle('hidden', e.target.value !== 'local')
    const names = {
      'ms-girl': '🐥 微软晓双 / 可爱女童声',
      'ms-boy': '👦 微软云夏 / 阳光男童声',
      gentle: '👩 温柔姐姐音',
      local: '💻 自选本机音色',
    }
    showToast(`已切换为 ${names[e.target.value] || '微软晓双童声'}`)
  })
  parentCard.querySelector('#selLocalVoice')?.addEventListener('change', (e) => {
    setPreferredLocalVoice(e.target.value)
    showToast(`已选用音色：${e.target.value}`)
  })
  parentCard.querySelector('#btnSaveCustomTts')?.addEventListener('click', () => {
    const u = parentCard.querySelector('#inpCustomTtsUrl')?.value || ''
    const k = parentCard.querySelector('#inpCustomTtsKey')?.value || ''
    setCustomTtsConfig(u, k)
    showToast(u.trim() ? '已保存 Edge-TTS 接口，点击试听即可体验微软晓双真童声！' : '已清空自定义接口，切回默认模式')
  })
  parentCard.querySelector('#btnTestVoice').addEventListener('click', () => {
    speakText('小朋友你好！我们来算一算：5 - 2 = ?')
  })
  parentCard.querySelector('#btnResetProgress').addEventListener('click', () => {
    if (!confirm('确定要清空所有闯关进度、星星币和宠物等级吗？')) return
    localStorage.removeItem(STORAGE_KEY)
    window.location.reload()
  })
}

/* ==========================================================================
   Navigation & Global Bindings
   ========================================================================== */
function switchView(view) {
  currentView = view
  document.querySelectorAll('.mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.view === view))
  renderActiveView()
}

function renderActiveView() {
  if (currentView === 'map') renderMapView()
  else if (currentView === 'pet') renderPetView()
  else if (currentView === 'gacha') renderGachaView()
  else if (currentView === 'review') renderReviewView()
}

document.querySelectorAll('.mode-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    playPopSound()
    switchView(btn.dataset.view)
  })
})

document.getElementById('brandHome').addEventListener('click', () => switchView('map'))
document.getElementById('btnParentOpen').addEventListener('click', openParentGate)

/* First-time 3-step Kid Onboarding Guide */
function showOnboardingGuide() {
  if (state.hasSeenGuide) return
  const pet = getCurrentPet()
  guideCard.innerHTML = `
    <div style="display:flex;justify-content:center;margin-bottom:6px;">
      ${renderPetSvg(pet.id, 'excited', 1, state.petAccessory)}
    </div>
    <h2 style="font-size:22px;font-weight:900;color:var(--orange-dark);margin-bottom:10px;">
      👋 欢迎来到小小探险岛！
    </h2>
    <div style="text-align:left;background:#fff;border:2px solid var(--border);border-radius:18px;padding:14px 16px;font-size:14px;font-weight:700;line-height:1.85;margin-bottom:16px;">
      <div>1️⃣ <strong>点彩色卡片去打怪兽</strong>：答对题目赚 ⭐ 星星币！</div>
      <div>2️⃣ <strong>不会认字点 🔊 小喇叭</strong>：可爱童声读给你听，还能直接说话答！</div>
      <div>3️⃣ <strong>用星星币玩扭蛋 &amp; 换装</strong>：抽稀有恐龙贴纸、给小宠物戴墨镜！</div>
    </div>
    <button class="kbtn kbtn-orange" id="btnGuideStart" style="width:100%;">🚀 我知道啦，开始探险！</button>
  `
  guideModal.classList.add('open')
  guideModal.setAttribute('aria-hidden', 'false')
  guideCard.querySelector('#btnGuideStart').addEventListener('click', () => {
    playPopSound()
    state.hasSeenGuide = true
    saveState()
    guideModal.classList.remove('open')
    guideModal.setAttribute('aria-hidden', 'true')
  })
}

const soundBtn = document.getElementById('btnSoundToggle')
soundBtn.addEventListener('click', () => {
  const next = !isMuted()
  setMuted(next)
  soundBtn.textContent = next ? '🔇 已静音' : '🔊 声音开'
  showToast(next ? '已关闭音效和读题语音' : '声音与语音读题已开启')
})

quizModal.addEventListener('click', (e) => { if (e.target === quizModal) closeQuiz() })
parentModal.addEventListener('click', (e) => { if (e.target === parentModal) parentModal.classList.remove('open') })
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (quizModal.classList.contains('open')) closeQuiz()
    if (parentModal.classList.contains('open')) parentModal.classList.remove('open')
  }
})

// Boot
updateHud()
renderActiveView()
showOnboardingGuide()
