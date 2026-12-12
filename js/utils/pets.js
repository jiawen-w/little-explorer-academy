/**
 * Hand-crafted cute SVG companion pets for Little Explorer Academy.
 * 3 adorable buddies (Dino, Space Cat, Panda) with evolution tiers & animated states.
 */

export const PETS = [
  {
    id: 'dino',
    name: '豆豆小恐龙',
    tagline: '爱吃苹果的数学探险家',
    color: '#22c55e',
    bg: '#dcfce7',
  },
  {
    id: 'cat',
    name: '橘橘太空猫',
    tagline: '喜欢听故事的星星飞行员',
    color: '#f97316',
    bg: '#ffedd5',
  },
  {
    id: 'panda',
    name: '团团小熊猫',
    tagline: '好奇心满满的科学观察员',
    color: '#3b82f6',
    bg: '#dbeafe',
  },
]

export const PET_LEVELS = [
  { level: 1, minXp: 0, title: '小小萌芽', badge: '🌱' },
  { level: 2, minXp: 60, title: '快乐探险家', badge: '🧭' },
  { level: 3, minXp: 160, title: '星星小博士', badge: '🎓' },
  { level: 4, minXp: 320, title: '彩虹魔法师', badge: '👑' },
]

export function getPetLevel(xp) {
  let current = PET_LEVELS[0]
  for (const lv of PET_LEVELS) {
    if (xp >= lv.minXp) current = lv
  }
  const idx = PET_LEVELS.indexOf(current)
  const next = PET_LEVELS[idx + 1] || null
  const pct = next
    ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
    : 100
  return { ...current, next, pct }
}

export const PET_ACCESSORIES = [
  { id: 'none', name: '原装可爱', icon: '✨', cost: 0 },
  { id: 'shades', name: '酷炫墨镜', icon: '🕶️', cost: 20 },
  { id: 'bow', name: '元气蝴蝶结', icon: '🎀', cost: 20 },
  { id: 'hat', name: '魔法礼帽', icon: '🎩', cost: 35 },
  { id: 'helmet', name: '太空头盔', icon: '🚀', cost: 50 },
]

function renderAccessorySvg(accId) {
  if (accId === 'shades') {
    return `
      <g>
        <rect x="44" y="64" width="28" height="16" rx="5" fill="#111827" stroke="#facc15" stroke-width="2.5"/>
        <rect x="84" y="64" width="28" height="16" rx="5" fill="#111827" stroke="#facc15" stroke-width="2.5"/>
        <line x1="72" y1="71" x2="84" y2="71" stroke="#facc15" stroke-width="3"/>
        <line x1="49" y1="68" x2="56" y2="75" stroke="#fff" stroke-width="2" opacity="0.65"/>
        <line x1="89" y1="68" x2="96" y2="75" stroke="#fff" stroke-width="2" opacity="0.65"/>
      </g>
    `
  }
  if (accId === 'bow') {
    return `
      <g>
        <path d="M78 40 L58 30 L62 48 Z" fill="#fb7185" stroke="#be123c" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M78 40 L98 30 L94 48 Z" fill="#fb7185" stroke="#be123c" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="78" cy="40" r="6" fill="#fda4af" stroke="#be123c" stroke-width="2.2"/>
      </g>
    `
  }
  if (accId === 'hat') {
    return `
      <g>
        <ellipse cx="78" cy="40" rx="34" ry="7" fill="#4c1d95" stroke="#2e1065" stroke-width="2.5"/>
        <path d="M56 39 L64 12 L92 12 L100 39 Z" fill="#6d28d9" stroke="#2e1065" stroke-width="2.5" stroke-linejoin="round"/>
        <rect x="59" y="30" width="38" height="6" rx="3" fill="#facc15"/>
      </g>
    `
  }
  if (accId === 'helmet') {
    return `
      <g>
        <circle cx="78" cy="79" r="54" fill="rgba(186,230,253,0.18)" stroke="#38bdf8" stroke-width="3.5"/>
        <path d="M40 52 Q52 38 68 36" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
      </g>
    `
  }
  return ''
}

export function renderPetSvg(petId, mood = 'happy', level = 1, accessoryId = 'none') {
  const accSvg = renderAccessorySvg(accessoryId)
  const crown =
    accessoryId === 'hat'
      ? ''
      : level >= 4
        ? '<path d="M52 24 L58 10 L68 20 L78 8 L88 20 L98 10 L104 24 Z" fill="#facc15" stroke="#d97706" stroke-width="2.5" stroke-linejoin="round"/>'
        : level >= 3
          ? '<path d="M46 28 L78 14 L110 28 L78 40 Z" fill="#334155"/><rect x="64" y="32" width="28" height="8" rx="4" fill="#1e293b"/><circle cx="108" cy="36" r="4" fill="#facc15"/>'
          : ''

  if (petId === 'cat') {
    const eyes =
      mood === 'excited'
        ? '<path d="M54 74 Q60 66 66 74" fill="none" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/><path d="M90 74 Q96 66 102 74" fill="none" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>'
        : '<circle cx="60" cy="73" r="6.5" fill="#1e293b"/><circle cx="62" cy="70.5" r="2.3" fill="#fff"/><circle cx="96" cy="73" r="6.5" fill="#1e293b"/><circle cx="98" cy="70.5" r="2.3" fill="#fff"/>'
    return `
      <svg viewBox="0 0 156 156" class="pet-svg ${mood === 'excited' ? 'pet-bounce' : 'pet-float'}" aria-hidden="true">
        <circle cx="78" cy="84" r="64" fill="#fff7ed" stroke="#fed7aa" stroke-width="4"/>
        <!-- Ears -->
        <path d="M38 62 L34 26 L64 46 Z" fill="#fb923c" stroke="#ea580c" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M118 62 L122 26 L92 46 Z" fill="#fb923c" stroke="#ea580c" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M42 54 L40 35 L57 47 Z" fill="#fecdd3"/>
        <path d="M114 54 L116 35 L99 47 Z" fill="#fecdd3"/>
        <!-- Body/Head -->
        <ellipse cx="78" cy="84" rx="46" ry="42" fill="#fb923c" stroke="#ea580c" stroke-width="3.5"/>
        <ellipse cx="78" cy="96" rx="28" ry="22" fill="#fff7ed"/>
        <!-- Forehead stripes -->
        <path d="M78 44 V56 M68 46 L71 56 M88 46 L85 56" stroke="#c2410c" stroke-width="3.5" stroke-linecap="round"/>
        <!-- Blush -->
        <ellipse cx="47" cy="85" rx="7" ry="4.5" fill="#fda4af" opacity="0.7"/>
        <ellipse cx="109" cy="85" rx="7" ry="4.5" fill="#fda4af" opacity="0.7"/>
        ${eyes}
        <!-- Nose & Smile -->
        <polygon points="78,84 73,79 83,79" fill="#fb7185"/>
        <path d="M71 89 Q78 96 85 89" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
        <!-- Paws -->
        <ellipse cx="56" cy="122" rx="11" ry="8" fill="#fdba74" stroke="#ea580c" stroke-width="3"/>
        <ellipse cx="100" cy="122" rx="11" ry="8" fill="#fdba74" stroke="#ea580c" stroke-width="3"/>
        ${crown}${accSvg}
      </svg>
    `
  }

  if (petId === 'panda') {
    const eyes =
      mood === 'excited'
        ? '<path d="M52 74 Q58 66 64 74" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M92 74 Q98 66 104 74" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
        : '<circle cx="59" cy="74" r="5" fill="#fff"/><circle cx="60" cy="73" r="2.2" fill="#1e293b"/><circle cx="97" cy="74" r="5" fill="#fff"/><circle cx="98" cy="73" r="2.2" fill="#1e293b"/>'
    return `
      <svg viewBox="0 0 156 156" class="pet-svg ${mood === 'excited' ? 'pet-bounce' : 'pet-float'}" aria-hidden="true">
        <circle cx="78" cy="84" r="64" fill="#eff6ff" stroke="#bfdbfe" stroke-width="4"/>
        <!-- Ears -->
        <circle cx="42" cy="44" r="16" fill="#1e293b"/>
        <circle cx="114" cy="44" r="16" fill="#1e293b"/>
        <!-- Head -->
        <ellipse cx="78" cy="84" rx="46" ry="42" fill="#ffffff" stroke="#334155" stroke-width="3.5"/>
        <!-- Eye patches -->
        <ellipse cx="58" cy="75" rx="14" ry="12" transform="rotate(-14 58 75)" fill="#1e293b"/>
        <ellipse cx="98" cy="75" rx="14" ry="12" transform="rotate(14 98 75)" fill="#1e293b"/>
        ${eyes}
        <!-- Blush -->
        <ellipse cx="46" cy="90" rx="7" ry="4.5" fill="#fda4af" opacity="0.75"/>
        <ellipse cx="110" cy="90" rx="7" ry="4.5" fill="#fda4af" opacity="0.75"/>
        <!-- Nose & Smile -->
        <ellipse cx="78" cy="86" rx="6" ry="4" fill="#1e293b"/>
        <path d="M70 93 Q78 100 86 93" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
        <!-- Bamboo leaf -->
        <path d="M116 112 Q128 96 138 106 Q128 118 116 112 Z" fill="#4ade80" stroke="#16a34a" stroke-width="2"/>
        <!-- Paws -->
        <ellipse cx="56" cy="122" rx="11" ry="8" fill="#1e293b"/>
        <ellipse cx="100" cy="122" rx="11" ry="8" fill="#1e293b"/>
        ${crown}${accSvg}
      </svg>
    `
  }

  // Default: Dino
  const eyes =
    mood === 'excited'
      ? '<path d="M54 72 Q60 64 66 72" fill="none" stroke="#14532d" stroke-width="4" stroke-linecap="round"/><path d="M90 72 Q96 64 102 72" fill="none" stroke="#14532d" stroke-width="4" stroke-linecap="round"/>'
      : '<circle cx="60" cy="71" r="6.5" fill="#14532d"/><circle cx="62" cy="68.5" r="2.3" fill="#fff"/><circle cx="96" cy="71" r="6.5" fill="#14532d"/><circle cx="98" cy="68.5" r="2.3" fill="#fff"/>'
  return `
    <svg viewBox="0 0 156 156" class="pet-svg ${mood === 'excited' ? 'pet-bounce' : 'pet-float'}" aria-hidden="true">
      <circle cx="78" cy="84" r="64" fill="#f0fdf4" stroke="#bbf7d0" stroke-width="4"/>
      <!-- Spikes -->
      <path d="M64 38 L70 24 L78 36 L86 24 L92 38" fill="#facc15" stroke="#ca8a04" stroke-width="2.5" stroke-linejoin="round"/>
      <!-- Body/Head -->
      <ellipse cx="78" cy="84" rx="46" ry="43" fill="#4ade80" stroke="#16a34a" stroke-width="3.5"/>
      <ellipse cx="78" cy="100" rx="29" ry="20" fill="#fef9c3"/>
      <!-- Blush -->
      <ellipse cx="46" cy="84" rx="7" ry="4.5" fill="#fda4af" opacity="0.7"/>
      <ellipse cx="110" cy="84" rx="7" ry="4.5" fill="#fda4af" opacity="0.7"/>
      ${eyes}
      <!-- Smile -->
      <path d="M68 87 Q78 96 88 87" fill="none" stroke="#14532d" stroke-width="3.5" stroke-linecap="round"/>
      <!-- Little feet -->
      <ellipse cx="56" cy="123" rx="12" ry="8" fill="#22c55e" stroke="#16a34a" stroke-width="3"/>
      <ellipse cx="100" cy="123" rx="12" ry="8" fill="#22c55e" stroke="#16a34a" stroke-width="3"/>
      ${crown}${accSvg}
    </svg>
  `
}
