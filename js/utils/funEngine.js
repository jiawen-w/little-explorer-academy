/**
 * Gameification engine for 1st-grade kids:
 * 1. Cute cartoon monsters with HP bars & hit/defeat animations for every quiz.
 * 2. Visual concrete counting helper (apples/flowers/stars with crossed-out subtraction).
 * 3. Gacha sticker capsule machine (20 collectible N / R / SSR stickers).
 */

export const MONSTERS = [
  {
    id: 'slime',
    name: '果冻史莱姆',
    taunt: '咕噜咕噜！答对题才能打败我哦～',
    hurt: '哎呀！好厉害，我掉了一格血！',
    color: '#a855f7',
    bg: '#f3e8ff',
    svg: `
      <svg viewBox="0 0 120 120" class="monster-svg" aria-hidden="true">
        <path d="M22 86 C22 44, 42 26, 60 26 C78 26, 98 44, 98 86 C98 98, 84 102, 60 102 C36 102, 22 98, 22 86 Z" fill="#c084fc" stroke="#7e22ce" stroke-width="3.5"/>
        <ellipse cx="44" cy="48" rx="9" ry="5" transform="rotate(-24 44 48)" fill="#f3e8ff" opacity="0.7"/>
        <circle cx="46" cy="68" r="6" fill="#1e1b4b"/><circle cx="48" cy="66" r="2" fill="#fff"/>
        <circle cx="74" cy="68" r="6" fill="#1e1b4b"/><circle cx="76" cy="66" r="2" fill="#fff"/>
        <path d="M52 80 Q60 88 68 80" fill="none" stroke="#1e1b4b" stroke-width="3" stroke-linecap="round"/>
      </svg>
    `,
  },
  {
    id: 'cloud',
    name: '糊涂乌云怪',
    taunt: '嘿嘿！我把答案藏在云朵里啦！',
    hurt: '哇！一道彩虹把我照晕了！',
    color: '#38bdf8',
    bg: '#e0f2fe',
    svg: `
      <svg viewBox="0 0 120 120" class="monster-svg" aria-hidden="true">
        <path d="M30 88 H90 C100 88, 106 80, 106 71 C106 62, 99 55, 90 55 C88 39, 75 28, 60 28 C46 28, 35 37, 32 50 C22 52, 14 60, 14 70 C14 80, 21 88, 30 88 Z" fill="#7dd3fc" stroke="#0284c7" stroke-width="3.5"/>
        <circle cx="46" cy="64" r="5.5" fill="#0c4a6e"/><circle cx="48" cy="62" r="2" fill="#fff"/>
        <circle cx="74" cy="64" r="5.5" fill="#0c4a6e"/><circle cx="76" cy="62" r="2" fill="#fff"/>
        <ellipse cx="60" cy="76" rx="7" ry="4.5" fill="#fb7185"/>
        <path d="M56 92 L50 104 H58 L54 114 L68 98 H60 Z" fill="#facc15" stroke="#ca8a04" stroke-width="2"/>
      </svg>
    `,
  },
  {
    id: 'octo',
    name: '淘气小章鱼',
    taunt: '我有八条触手，你算得过我吗？',
    hurt: '呜哇！我的墨水都吓出来啦！',
    color: '#fb7185',
    bg: '#ffe4e6',
    svg: `
      <svg viewBox="0 0 120 120" class="monster-svg" aria-hidden="true">
        <circle cx="60" cy="54" r="34" fill="#fb7185" stroke="#be123c" stroke-width="3.5"/>
        <path d="M30 78 Q26 98 38 98 Q44 98 44 82 Q48 102 60 102 Q72 102 76 82 Q76 98 82 98 Q94 98 90 78" fill="#fb7185" stroke="#be123c" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="47" cy="52" r="6" fill="#4c0519"/><circle cx="49" cy="50" r="2" fill="#fff"/>
        <circle cx="73" cy="52" r="6" fill="#4c0519"/><circle cx="75" cy="50" r="2" fill="#fff"/>
        <circle cx="60" cy="65" r="5" fill="#ffe4e6" stroke="#be123c" stroke-width="2.5"/>
      </svg>
    `,
  },
  {
    id: 'cookie',
    name: '贪吃饼干怪',
    taunt: '咔嚓咔嚓！答对了送你大宝箱！',
    hurt: '哎哟！饼干渣都震掉啦！',
    color: '#f59e0b',
    bg: '#fef3c7',
    svg: `
      <svg viewBox="0 0 120 120" class="monster-svg" aria-hidden="true">
        <circle cx="60" cy="60" r="38" fill="#fbbf24" stroke="#b45309" stroke-width="3.5"/>
        <circle cx="38" cy="40" r="4" fill="#78350f"/>
        <circle cx="82" cy="44" r="3.5" fill="#78350f"/>
        <circle cx="78" cy="82" r="4" fill="#78350f"/>
        <circle cx="46" cy="58" r="6" fill="#451a03"/><circle cx="48" cy="56" r="2" fill="#fff"/>
        <circle cx="74" cy="58" r="6" fill="#451a03"/><circle cx="76" cy="56" r="2" fill="#fff"/>
        <path d="M48 74 Q60 84 72 74" fill="none" stroke="#451a03" stroke-width="3.5" stroke-linecap="round"/>
      </svg>
    `,
  },
]

export function pickRandomMonster() {
  return MONSTERS[Math.floor(Math.random() * MONSTERS.length)]
}

/**
 * Generate a concrete visual counting widget for 1st-grade arithmetic/comparison questions.
 * Helps 6-7yo kids count with their fingers instead of staring at dry text!
 */
export function buildVisualCountingHtml(prompt) {
  const s = String(prompt || '')

  // Pick a cute object emoji matching the story in the question
  let itemIcon = '🍎'
  if (/花|朵/.test(s)) itemIcon = '🌸'
  else if (/星/.test(s)) itemIcon = '⭐'
  else if (/鸟|小鸡|鸭/.test(s)) itemIcon = '🐥'
  else if (/鱼/.test(s)) itemIcon = '🐟'
  else if (/糖|果/.test(s)) itemIcon = '🍬'
  else if (/铅笔|书/.test(s)) itemIcon = '✏️'
  else if (/球/.test(s)) itemIcon = '⚽'

  // Pattern 1: Explicit addition like "3 + 2" or "有 2 朵花，又放进来 1 朵"
  const addOp = s.match(/(\d+)\s*[+＋]\s*(\d+)/)
  if (addOp) {
    const a = Number(addOp[1])
    const b = Number(addOp[2])
    if (a >= 1 && a <= 12 && b >= 1 && b <= 12 && a + b <= 20) {
      return `
        <div class="visual-helper">
          <div class="vh-label">👀 数一数小帮手：</div>
          <div class="vh-groups">
            <div class="vh-group">${itemIcon.repeat(a)}</div>
            <span class="vh-op">＋</span>
            <div class="vh-group">${itemIcon.repeat(b)}</div>
          </div>
        </div>
      `
    }
  }

  // Pattern 2: Explicit subtraction like "5 - 2"
  const subOp = s.match(/(\d+)\s*[-−－]\s*(\d+)/)
  if (subOp) {
    const a = Number(subOp[1])
    const b = Number(subOp[2])
    if (a >= 1 && a <= 15 && b >= 1 && b <= a) {
      const remain = a - b
      const items =
        Array.from({ length: remain }, () => `<span class="vh-item">${itemIcon}</span>`).join('') +
        Array.from({ length: b }, () => `<span class="vh-item crossed">${itemIcon}</span>`).join('')
      return `
        <div class="visual-helper">
          <div class="vh-label">👀 划掉 ${b} 个，数一数还剩几个：</div>
          <div class="vh-groups">${items}</div>
        </div>
      `
    }
  }

  // Pattern 3: Word-problem addition ("左边 1 个... 右边 3 个" / "有 2 朵... 又... 1 朵")
  if (/(一共|合起来|又放|又来|右边|总共)/.test(s)) {
    const nums = (s.match(/\d+/g) || []).map(Number)
    if (nums.length === 2 && nums[0] >= 1 && nums[1] >= 1 && nums[0] + nums[1] <= 18) {
      return `
        <div class="visual-helper">
          <div class="vh-label">👀 点着小图案一起数一数：</div>
          <div class="vh-groups">
            <div class="vh-group">${itemIcon.repeat(nums[0])}</div>
            <span class="vh-op">＋</span>
            <div class="vh-group">${itemIcon.repeat(nums[1])}</div>
          </div>
        </div>
      `
    }
  }

  // Pattern 4: Word-problem subtraction ("飞走了" / "吃掉了" / "拿走" / "还剩")
  if (/(飞走|吃掉|拿走|剪去|送给|还剩)/.test(s)) {
    const nums = (s.match(/\d+/g) || []).map(Number)
    if (nums.length === 2 && nums[0] >= nums[1] && nums[0] <= 15 && nums[1] >= 1) {
      const remain = nums[0] - nums[1]
      const items =
        Array.from({ length: remain }, () => `<span class="vh-item">${itemIcon}</span>`).join('') +
        Array.from({ length: nums[1] }, () => `<span class="vh-item crossed">${itemIcon}</span>`).join('')
      return `
        <div class="visual-helper">
          <div class="vh-label">👀 划掉拿走的 ${nums[1]} 个，数一数还剩几个：</div>
          <div class="vh-groups">${items}</div>
        </div>
      `
    }
  }

  // Pattern 5: Direction / spatial awareness (面向黑板 / 上下前后左右)
  if (/(面向黑板|上下前后左右|正对着|左手|右手|左边|右边|前面|后面)/.test(s) && !/\d+\s*[+＋\-−－]\s*\d+/.test(s)) {
    return `
      <div class="visual-helper">
        <div class="vh-label">🧭 方位小剧场（想象你正面向前方站好）：</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:14px;padding:6px 0;">
          <svg viewBox="0 0 220 104" style="width:210px;height:100px;" aria-hidden="true">
            <rect x="64" y="6" width="92" height="22" rx="6" fill="#166534" stroke="#14532d" stroke-width="2"/>
            <text x="110" y="21" text-anchor="middle" fill="#fff" font-size="11" font-weight="800">前（黑板方向）</text>
            <circle cx="110" cy="54" r="13" fill="#fde68a" stroke="#d97706" stroke-width="2.5"/>
            <circle cx="106" cy="52" r="2" fill="#78350f"/><circle cx="114" cy="52" r="2" fill="#78350f"/>
            <path d="M105 58 Q110 62 115 58" fill="none" stroke="#78350f" stroke-width="2" stroke-linecap="round"/>
            <text x="28" y="58" text-anchor="middle" fill="#0369a1" font-size="12" font-weight="900">← 左边</text>
            <text x="192" y="58" text-anchor="middle" fill="#be123c" font-size="12" font-weight="900">右边 →</text>
            <text x="110" y="94" text-anchor="middle" fill="#6b7280" font-size="11" font-weight="800">↓ 后面（背后）</text>
          </svg>
        </div>
      </div>
    `
  }

  // Pattern 6: 3D shapes (长方体 / 正方体 / 圆柱 / 球)
  if (/(长方体|正方体|圆柱|立体图形|圆锥|球体)/.test(s)) {
    return `
      <div class="visual-helper">
        <div class="vh-label">🧱 立体积木好朋友：</div>
        <div style="display:flex;justify-content:space-around;align-items:center;gap:8px;flex-wrap:wrap;padding:4px 0;">
          <div style="text-align:center;font-size:11px;font-weight:800;color:#0369a1;">
            <svg viewBox="0 0 60 50" width="52" height="44"><polygon points="8,16 38,16 48,8 18,8" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/><rect x="8" y="16" width="30" height="24" fill="#38bdf8" stroke="#0284c7" stroke-width="2"/><polygon points="38,16 48,8 48,32 38,40" fill="#0ea5e9" stroke="#0284c7" stroke-width="2"/></svg>
            <div>长方体</div>
          </div>
          <div style="text-align:center;font-size:11px;font-weight:800;color:#15803d;">
            <svg viewBox="0 0 56 50" width="48" height="44"><polygon points="12,18 34,18 42,10 20,10" fill="#86efac" stroke="#16a34a" stroke-width="2"/><rect x="12" y="18" width="22" height="22" fill="#4ade80" stroke="#16a34a" stroke-width="2"/><polygon points="34,18 42,10 42,32 34,40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/></svg>
            <div>正方体</div>
          </div>
          <div style="text-align:center;font-size:11px;font-weight:800;color:#b45309;">
            <svg viewBox="0 0 54 50" width="46" height="44"><path d="M12,14 v22 a15,6 0 0,0 30,0 v-22" fill="#fbbf24" stroke="#d97706" stroke-width="2"/><ellipse cx="27" cy="14" rx="15" ry="6" fill="#fde68a" stroke="#d97706" stroke-width="2"/></svg>
            <div>圆柱</div>
          </div>
          <div style="text-align:center;font-size:11px;font-weight:800;color:#be123c;">
            <svg viewBox="0 0 50 50" width="44" height="44"><circle cx="25" cy="25" r="17" fill="#fb7185" stroke="#e11d48" stroke-width="2"/><ellipse cx="19" cy="18" rx="5" ry="3" transform="rotate(-30 19 18)" fill="#fff" opacity="0.6"/></svg>
            <div>球</div>
          </div>
        </div>
      </div>
    `
  }

  return ''
}

/**
 * Collectible Gacha Sticker Album (20 cute stickers with kid-friendly Chinese rarities)
 */
export const RARITY_LABEL = {
  SSR: '👑 超级稀有',
  R: '💎 稀有',
  N: '🌟 普通',
}

export const STICKERS = [
  { id: 's01', icon: '🦖', name: '微笑霸王龙', rarity: 'SSR' },
  { id: 's02', icon: '🦄', name: '彩虹独角兽', rarity: 'SSR' },
  { id: 's03', icon: '🚀', name: '超级星星火箭', rarity: 'SSR' },
  { id: 's04', icon: '🏰', name: '云端魔法城堡', rarity: 'SSR' },
  { id: 's05', icon: '🐳', name: '喷水蓝鲸', rarity: 'R' },
  { id: 's06', icon: '🦊', name: '聪明小狐狸', rarity: 'R' },
  { id: 's07', icon: '🦋', name: '梦幻彩蝶', rarity: 'R' },
  { id: 's08', icon: '🐙', name: '音乐小章鱼', rarity: 'R' },
  { id: 's09', icon: '🛸', name: '外星小飞碟', rarity: 'R' },
  { id: 's10', icon: '🌈', name: '七色彩虹桥', rarity: 'R' },
  { id: 's11', icon: '🍓', name: '甜甜大草莓', rarity: 'N' },
  { id: 's12', icon: '🍦', name: '双球冰淇淋', rarity: 'N' },
  { id: 's13', icon: '🐥', name: '毛绒小黄鸡', rarity: 'N' },
  { id: 's14', icon: '🐢', name: '慢吞吞小龟', rarity: 'N' },
  { id: 's15', icon: '🌻', name: '太阳向日葵', rarity: 'N' },
  { id: 's16', icon: '🎈', name: '热气球冒险', rarity: 'N' },
  { id: 's17', icon: '🐝', name: '勤劳小蜜蜂', rarity: 'N' },
  { id: 's18', icon: '🍉', name: '夏日大西瓜', rarity: 'N' },
  { id: 's19', icon: '🐬', name: '跳跃小海豚', rarity: 'N' },
  { id: 's20', icon: '🎨', name: '魔法调色盘', rarity: 'N' },
]

export function drawRandomSticker(ownedIds = []) {
  // Slightly favor unowned stickers so kids feel joyful progress!
  const unowned = STICKERS.filter((s) => !ownedIds.includes(s.id))
  const pool = unowned.length > 0 && Math.random() < 0.78 ? unowned : STICKERS
  return pool[Math.floor(Math.random() * pool.length)]
}
