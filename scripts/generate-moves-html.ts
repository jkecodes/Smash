import fs from 'node:fs'
import path from 'node:path'

// Provide minimal browser shims before importing game modules
const g = globalThis as Record<string, unknown>
if (typeof g.window === 'undefined') {
  g.window = {
    location: { search: '', hostname: 'localhost' },
    matchMedia: () => ({ matches: false }),
    addEventListener: () => {},
    removeEventListener: () => {},
  }
}
if (typeof g.localStorage === 'undefined') {
  g.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
}
if (typeof g.navigator === 'undefined') {
  g.navigator = { maxTouchPoints: 0, language: 'zh-TW' }
}
if (typeof g.document === 'undefined') {
  g.document = {
    visibilityState: 'visible',
    hidden: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }
}

type MoveCategory = 'normal' | 'smash' | 'special' | 'ult'

interface CodexMove {
  slotKey: string
  slotLabel: string
  category: MoveCategory
  id: string
  name: string
  baseDamage: number
  effectiveDamage: number
  startupFrames: number
  activeFrames: number
  recoveryFrames: number
  cooldownSec: number
  kbBase: number
  kbScaling: number
  elementLabel: string | null
  elementColor: string | null
  tags: string[]
}

interface CodexCharacter {
  index: number
  id: string
  name: string
  zhName: string
  engName: string
  color: string
  seriesName: string
  seriesIcon: string
  trait: string
  damageMult: number
  speedMult: number
  weightMult: number
  extraJumps: number
  maxEffectiveDamage: number
  ultDamage: number
  moves: CodexMove[]
}

async function main() {
  await import('../src/game/skills')
  const { CHARACTERS, CHARACTER_IDS } = await import('../src/game/characters')
  const { getSkill, allSkills } = await import('../src/game/skills/registry')
  const { seriesOf } = await import('../src/game/series')
  const { ELEMENT_INFO, resolveSkillElement } = await import('../src/game/elements')
  const { engPartOf, zhPartOf } = await import('../src/game/charNames')

  const orderedSlots: Array<{ key: string; label: string; category: MoveCategory }> = [
    { key: 'attack', label: '普攻 1 段', category: 'normal' },
    { key: 'attack:side', label: '橫強攻擊', category: 'normal' },
    { key: 'attack:up', label: '上強攻擊', category: 'normal' },
    { key: 'attack:down', label: '下強攻擊', category: 'normal' },
    { key: 'smash', label: '橫猛擊 Smash', category: 'smash' },
    { key: 'smash:up', label: '上猛擊 U-Smash', category: 'smash' },
    { key: 'smash:down', label: '下猛擊 D-Smash', category: 'smash' },
    { key: 'skill1', label: '通常特招 N-B', category: 'special' },
    { key: 'skill1:side', label: '橫向特招 S-B', category: 'special' },
    { key: 'skill1:up', label: '上特回場 U-B', category: 'special' },
    { key: 'skill1:down', label: '下向特招 D-B', category: 'special' },
    { key: 'skill2', label: '蓄力特招 S2', category: 'special' },
    { key: 'ult', label: '最終大招 ULT', category: 'ult' },
  ]

  const allSkillList = allSkills()
  const msToF = (ms: number) => Math.max(0, Math.round(ms / (1000 / 60)))

  const toCodexMove = (
    def: NonNullable<ReturnType<typeof getSkill>>,
    slotKey: string,
    slotLabel: string,
    category: MoveCategory,
    damageMult: number,
  ): CodexMove => {
    const slotBoost = category === 'normal' ? 1.12 : 1.25
    const baseDamage = Number(def.damage.toFixed(1))
    const effectiveDamage = Number((def.damage * damageMult * slotBoost).toFixed(1))
    const elKey = resolveSkillElement(def)
    const elInfo = elKey ? ELEMENT_INFO[elKey] : null

    const tags: string[] = []
    if (def.projectile) tags.push('投射物')
    if (def.comboStarter) tags.push('連段起手')
    if (def.allowHitCancel || def.chain) tags.push('命中取消')
    if (def.charge) tags.push('蓄力')
    if (def.requiresUlt) tags.push(def.ultStyle === 'catch' ? '大招捕獲' : '最終絕招')
    if (def.zone) tags.push('領域／地面技')
    if (def.crowdControl) {
      tags.push(
        def.crowdControl.type === 'BURY'
          ? '埋地控制'
          : def.crowdControl.type === 'STUN_PARALYZE'
            ? '麻痺控制'
            : '睡眠控制',
      )
    }

    return {
      slotKey,
      slotLabel,
      category,
      id: def.id,
      name: def.name,
      baseDamage,
      effectiveDamage,
      startupFrames: msToF(def.startupMs),
      activeFrames: msToF(def.activeMs),
      recoveryFrames: msToF(def.recoveryMs),
      cooldownSec: def.cooldownMs ? Number((def.cooldownMs / 1000).toFixed(2)) : 0,
      kbBase: Number((def.knockback?.base ?? 0).toFixed(1)),
      kbScaling: Number((def.knockback?.scaling ?? 0).toFixed(1)),
      elementLabel: elInfo ? `${elInfo.icon} ${elInfo.name}` : null,
      elementColor: elInfo ? elInfo.color : null,
      tags,
    }
  }

  const characters: CodexCharacter[] = []
  let totalMoves = 0
  let topSingleMove: { charName: string; moveName: string; effDmg: number } = {
    charName: '',
    moveName: '',
    effDmg: 0,
  }
  let ultSum = 0
  let ultCount = 0

  CHARACTER_IDS.forEach((cid, idx) => {
    const c = CHARACTERS[cid]
    const lo = c.loadout
    const sr = seriesOf(cid)
    const damageMult = Number((c.damageMult ?? 1).toFixed(2))
    const speedMult = Number((c.speedMult ?? 1).toFixed(2))
    const weightMult = Number((c.weightMult ?? 1).toFixed(2))
    const extraJumps = c.extraJumps ?? 0

    const moves: CodexMove[] = []
    const seenSkillIds = new Set<string>()

    for (const sl of orderedSlots) {
      const sid = lo[sl.key]
      if (!sid) continue
      const def = getSkill(sid)
      if (!def) continue
      if (seenSkillIds.has(def.id) && sl.key !== 'ult') continue
      seenSkillIds.add(def.id)

      const cm = toCodexMove(def, sl.key, sl.label, sl.category, damageMult)
      moves.push(cm)

      // Follow chained Jab 2 / Jab 3 moves
      if (sl.key === 'attack') {
        let cur = def
        let step = 2
        while (cur.chain && step <= 5) {
          const nextDef = getSkill(cur.chain)
          if (!nextDef || seenSkillIds.has(nextDef.id)) break
          seenSkillIds.add(nextDef.id)
          moves.push(toCodexMove(nextDef, `attack:jab${step}`, `普攻 ${step} 段`, 'normal', damageMult))
          cur = nextDef
          step++
        }
      }
    }

    // Extra form / dive / awakening skills belonging to this character
    const prefix = `${cid}.`
    for (const sk of allSkillList) {
      if (!sk.id.startsWith(prefix) || seenSkillIds.has(sk.id)) continue
      seenSkillIds.add(sk.id)
      const cat: MoveCategory = sk.requiresUlt || sk.id.endsWith('.ult') ? 'ult' : 'special'
      const label = sk.id.endsWith('.dive')
        ? '空中下特（俯衝）'
        : sk.id.endsWith('.gdown')
          ? '地面下特衍生'
          : '形態／衍生技'
      moves.push(toCodexMove(sk, sk.id, label, cat, damageMult))
    }

    let maxEff = 0
    let ultDmg = 0
    for (const m of moves) {
      totalMoves += 1
      if (m.effectiveDamage > maxEff) maxEff = m.effectiveDamage
      if (m.category === 'ult' && m.effectiveDamage > ultDmg) ultDmg = m.effectiveDamage
      if (m.effectiveDamage > topSingleMove.effDmg) {
        topSingleMove = { charName: c.name, moveName: m.name, effDmg: m.effectiveDamage }
      }
    }
    if (ultDmg > 0) {
      ultSum += ultDmg
      ultCount += 1
    }

    characters.push({
      index: idx + 1,
      id: cid,
      name: c.name,
      zhName: zhPartOf(c.name),
      engName: engPartOf(cid),
      color: c.color,
      seriesName: sr?.name ?? '原創參戰',
      seriesIcon: sr?.icon ?? '✨',
      trait: c.trait ?? '',
      damageMult,
      speedMult,
      weightMult,
      extraJumps,
      maxEffectiveDamage: Number(maxEff.toFixed(1)),
      ultDamage: Number(ultDmg.toFixed(1)),
      moves,
    })
  })

  const avgUltDmg = ultCount > 0 ? Number((ultSum / ultCount).toFixed(1)) : 0
  const payload = {
    generatedAt: new Date().toISOString(),
    totalCharacters: characters.length,
    totalMoves,
    topSingleMove,
    avgUltDmg,
    characters,
  }

  const safeJson = JSON.stringify(payload).replace(/<\/script/gi, '<\\/script')

  const html = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Smash!!! 全角色 156 位招式與傷害圖鑑</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #050814;
      --panel: rgba(15, 23, 42, 0.82);
      --panel-2: rgba(2, 6, 23, 0.9);
      --border: rgba(148, 163, 184, 0.22);
      --text: #f8fafc;
      --muted: #94a3b8;
      --gold: #fde047;
      --cyan: #38bdf8;
      --rose: #fb7185;
      --emerald: #34d399;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans TC", "PingFang TC", sans-serif;
      background: radial-gradient(circle at 20% 0%, #1e1b4b 0%, var(--bg) 52%, #020617 100%);
      color: var(--text);
      min-height: 100vh;
    }
    .wrap { max-width: 1440px; margin: 0 auto; padding: 24px 18px 64px; }
    .hero {
      display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
      gap: 16px; margin-bottom: 20px; padding-bottom: 18px; border-bottom: 1px solid var(--border);
    }
    .hero h1 {
      margin: 0; font-size: clamp(1.6rem, 3.2vw, 2.5rem); font-weight: 900; letter-spacing: -0.02em;
      background: linear-gradient(90deg, #fff, #fde047 55%, #38bdf8);
      -webkit-background-clip: text; background-clip: text; color: transparent;
    }
    .hero p { margin: 6px 0 0; color: var(--muted); font-size: 0.92rem; }
    .kpis {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 12px; margin-bottom: 20px;
    }
    .kpi {
      background: var(--panel); border: 1px solid var(--border); border-radius: 14px;
      padding: 14px 16px; backdrop-filter: blur(8px);
    }
    .kpi-label { font-size: 0.76rem; color: var(--muted); font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
    .kpi-val { font-size: 1.55rem; font-weight: 900; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 0.78rem; color: var(--cyan); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .toolbar {
      position: sticky; top: 8px; z-index: 40;
      display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
      padding: 12px 14px; border-radius: 16px;
      background: rgba(2, 6, 23, 0.92); border: 1px solid rgba(253, 224, 71, 0.28);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6); backdrop-filter: blur(12px);
      margin-bottom: 20px;
    }
    .toolbar input, .toolbar select {
      background: #0f172a; color: var(--text); border: 1px solid var(--border);
      border-radius: 10px; padding: 8px 12px; font-size: 0.88rem; outline: none;
    }
    .toolbar input:focus, .toolbar select:focus { border-color: var(--gold); }
    .toolbar input { flex: 1 1 240px; min-width: 180px; }
    .seg-group { display: inline-flex; background: #0f172a; border-radius: 10px; padding: 3px; border: 1px solid var(--border); gap: 3px; }
    .seg-btn {
      border: 0; background: transparent; color: var(--muted); font-weight: 800; font-size: 0.8rem;
      padding: 6px 11px; border-radius: 7px; cursor: pointer; transition: 0.15s;
    }
    .seg-btn.active { background: var(--gold); color: #020617; }
    .status-line { font-size: 0.82rem; color: var(--muted); margin: 0 0 14px; font-variant-numeric: tabular-nums; }

    /* Cards Grid */
    .cards-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(420px, 1fr)); gap: 16px; }
    @media (max-width: 520px) { .cards-grid { grid-template-columns: 1fr; } }
    .char-card {
      background: var(--panel); border: 1px solid var(--border); border-radius: 18px;
      overflow: hidden; display: flex; flex-direction: column;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
    }
    .char-head {
      padding: 14px 16px; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;
      border-bottom: 1px solid var(--border);
      background: linear-gradient(135deg, rgba(255,255,255,0.05), transparent);
    }
    .char-title { font-size: 1.12rem; font-weight: 900; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .char-idx { font-family: monospace; font-size: 0.78rem; color: var(--muted); }
    .series-pill {
      display: inline-flex; align-items: center; gap: 4px; font-size: 0.74rem; font-weight: 700;
      background: rgba(255,255,255,0.08); border: 1px solid var(--border); border-radius: 999px; padding: 2px 9px;
    }
    .char-trait { font-size: 0.78rem; color: #cbd5e1; margin-top: 5px; line-height: 1.35; }
    .char-stats {
      display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 16px; background: rgba(2,6,23,0.45);
      border-bottom: 1px solid var(--border); font-size: 0.74rem; font-variant-numeric: tabular-nums;
    }
    .stat-chip { background: rgba(255,255,255,0.06); padding: 2px 8px; border-radius: 6px; color: #e2e8f0; }
    .stat-chip strong { color: var(--gold); }
    .moves-list { width: 100%; border-collapse: collapse; font-size: 0.8rem; font-variant-numeric: tabular-nums; }
    .moves-list th {
      text-align: left; padding: 6px 10px; font-size: 0.7rem; color: var(--muted);
      border-bottom: 1px solid var(--border); background: rgba(2,6,23,0.35); font-weight: 700;
    }
    .moves-list td { padding: 6px 10px; border-bottom: 1px solid rgba(148,163,184,0.1); vertical-align: middle; }
    .moves-list tr:last-child td { border-bottom: 0; }
    .slot-badge {
      display: inline-block; padding: 2px 6px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; white-space: nowrap;
    }
    .cat-normal { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.35); }
    .cat-smash { background: rgba(251, 146, 60, 0.18); color: #fdba74; border: 1px solid rgba(251, 146, 60, 0.4); }
    .cat-special { background: rgba(192, 132, 252, 0.18); color: #d8b4fe; border: 1px solid rgba(192, 132, 252, 0.4); }
    .cat-ult { background: rgba(250, 204, 21, 0.22); color: #fde047; border: 1px solid rgba(250, 204, 21, 0.55); }
    .dmg-cell { font-weight: 900; white-space: nowrap; }
    .dmg-bar-wrap { width: 62px; height: 5px; border-radius: 999px; background: rgba(255,255,255,0.1); overflow: hidden; margin-top: 3px; }
    .dmg-bar { height: 100%; border-radius: 999px; }
    .tags-row { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px; }
    .mini-tag { font-size: 0.66rem; padding: 1px 5px; border-radius: 4px; background: rgba(255,255,255,0.08); color: #cbd5e1; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }

    /* Table Mode */
    .table-wrap {
      overflow-x: auto; border: 1px solid var(--border); border-radius: 16px; background: var(--panel);
    }
    .global-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; font-variant-numeric: tabular-nums; }
    .global-table th {
      position: sticky; top: 0; background: #0f172a; padding: 10px 12px; text-align: left;
      font-size: 0.76rem; color: var(--gold); border-bottom: 1px solid var(--border); cursor: pointer; user-select: none; white-space: nowrap;
    }
    .global-table th:hover { background: #1e293b; }
    .global-table td { padding: 8px 12px; border-bottom: 1px solid rgba(148,163,184,0.12); }
    .global-table tr:hover td { background: rgba(255,255,255,0.04); }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <div>
        <h1>SMASH!!! 全角色招式與傷害圖鑑</h1>
        <p id="heroSub">載入全角色即時技能庫（含 60Hz 連段校準與實戰傷害倍率計算）</p>
      </div>
      <div class="series-pill mono" id="genBadge">GENERATED</div>
    </div>

    <div class="kpis" id="kpis"></div>

    <div class="toolbar">
      <input id="qInput" type="search" placeholder="搜尋角色名稱、ID、作品或招式名稱（例：黃泉、Chuck、天動萬象）…" />
      <select id="seriesSelect"><option value="ALL">全部作品系列</option></select>
      <div class="seg-group" id="catGroup">
        <button class="seg-btn active" data-cat="ALL">全部招式</button>
        <button class="seg-btn" data-cat="normal">普攻 / 強攻</button>
        <button class="seg-btn" data-cat="smash">猛擊 Smash</button>
        <button class="seg-btn" data-cat="special">特招 Specials</button>
        <button class="seg-btn" data-cat="ult">大招 ULT</button>
      </div>
      <select id="sortSelect">
        <option value="index">排序：官方角色順序</option>
        <option value="maxDmg">排序：單招最高實戰傷害</option>
        <option value="ultDmg">排序：大招傷害高→低</option>
        <option value="dmgMult">排序：角色攻擊倍率高→低</option>
        <option value="weightMult">排序：重量係數高→低</option>
        <option value="speedMult">排序：移動速度高→低</option>
      </select>
      <div class="seg-group" id="viewGroup">
        <button class="seg-btn active" data-view="cards">角色卡片</button>
        <button class="seg-btn" data-view="table">全招式排行榜</button>
      </div>
    </div>

    <div class="status-line" id="statusLine"></div>
    <div id="contentRoot"></div>
  </div>

  <script id="codex-data" type="application/json">${safeJson}</script>
  <script>
    (function () {
      const DATA = JSON.parse(document.getElementById('codex-data').textContent || '{}');
      const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

      const state = {
        q: '',
        series: 'ALL',
        cat: 'ALL',
        sort: 'index',
        view: 'cards',
        tableSortKey: 'effectiveDamage',
        tableSortDir: -1,
      };

      const dmgColor = (v) => v >= 28 ? '#f43f5e' : v >= 16 ? '#fb923c' : v >= 9 ? '#fde047' : '#38bdf8';

      document.getElementById('genBadge').textContent = 'VER · ' + String(DATA.generatedAt || '').slice(0, 10);
      document.getElementById('heroSub').textContent =
        '完整收錄 ' + DATA.totalCharacters + ' 位參戰角色 × ' + DATA.totalMoves + ' 招式（含實戰 slot 倍率與角色 damageMult 計算）';

      const kpisEl = document.getElementById('kpis');
      kpisEl.innerHTML = [
        { label: '總參戰角色', val: DATA.totalCharacters, sub: '100% 獨立建檔登錄' },
        { label: '總收錄招式', val: DATA.totalMoves, sub: '含派生連段 / 形態技' },
        { label: '最高單招實戰傷害', val: DATA.topSingleMove.effDmg + '%', sub: DATA.topSingleMove.charName + ' · ' + DATA.topSingleMove.moveName },
        { label: '全角色平均大招傷害', val: DATA.avgUltDmg + '%', sub: '含 1.25× 必殺倍率補正' },
      ].map((k) =>
        '<div class="kpi"><div class="kpi-label">' + esc(k.label) + '</div>' +
        '<div class="kpi-val">' + esc(k.val) + '</div>' +
        '<div class="kpi-sub">' + esc(k.sub) + '</div></div>'
      ).join('');

      // Populate series dropdown
      const seriesMap = new Map();
      DATA.characters.forEach((c) => {
        const key = c.seriesName;
        const cur = seriesMap.get(key) || { name: key, icon: c.seriesIcon, count: 0 };
        cur.count += 1;
        seriesMap.set(key, cur);
      });
      const seriesSel = document.getElementById('seriesSelect');
      Array.from(seriesMap.values())
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
        .forEach((s) => {
          const opt = document.createElement('option');
          opt.value = s.name;
          opt.textContent = s.icon + ' ' + s.name + ' (' + s.count + ')';
          seriesSel.appendChild(opt);
        });

      function render() {
        const q = state.q.trim().toLowerCase();
        const filteredChars = [];

        for (let i = 0; i < DATA.characters.length; i++) {
          const c = DATA.characters[i];
          if (state.series !== 'ALL' && c.seriesName !== state.series) continue;
          const charMatch = !q ||
            c.id.toLowerCase().includes(q) ||
            c.name.toLowerCase().includes(q) ||
            c.seriesName.toLowerCase().includes(q) ||
            c.trait.toLowerCase().includes(q);

          const moves = c.moves.filter((m) => {
            if (state.cat !== 'ALL' && m.category !== state.cat) return false;
            if (!q || charMatch) return true;
            return m.name.toLowerCase().includes(q) || m.slotLabel.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
          });

          if (moves.length === 0) continue;
          filteredChars.push({ char: c, moves });
        }

        filteredChars.sort((a, b) => {
          if (state.sort === 'maxDmg') return b.char.maxEffectiveDamage - a.char.maxEffectiveDamage;
          if (state.sort === 'ultDmg') return b.char.ultDamage - a.char.ultDamage;
          if (state.sort === 'dmgMult') return b.char.damageMult - a.char.damageMult;
          if (state.sort === 'weightMult') return b.char.weightMult - a.char.weightMult;
          if (state.sort === 'speedMult') return b.char.speedMult - a.char.speedMult;
          return a.char.index - b.char.index;
        });

        const totalShownMoves = filteredChars.reduce((acc, item) => acc + item.moves.length, 0);
        document.getElementById('statusLine').textContent =
          '顯示 ' + filteredChars.length + ' / ' + DATA.totalCharacters + ' 位角色 · 共 ' + totalShownMoves + ' 招式';

        const root = document.getElementById('contentRoot');
        if (state.view === 'cards') {
          const html = ['<div class="cards-grid">'];
          for (let i = 0; i < filteredChars.length; i++) {
            const { char: c, moves } = filteredChars[i];
            html.push(
              '<article class="char-card" style="border-top: 3px solid ' + esc(c.color) + '">' +
              '<div class="char-head">' +
                '<div style="min-width:0;flex:1">' +
                  '<div class="char-title">' +
                    '<span class="char-idx">#' + String(c.index).padStart(3, '0') + '</span>' +
                    '<span style="color:' + esc(c.color) + '">' + esc(c.name) + '</span>' +
                  '</div>' +
                  (c.trait ? '<div class="char-trait">' + esc(c.trait) + '</div>' : '') +
                '</div>' +
                '<span class="series-pill">' + esc(c.seriesIcon) + ' ' + esc(c.seriesName) + '</span>' +
              '</div>' +
              '<div class="char-stats">' +
                '<span class="stat-chip">攻擊倍率 <strong>' + c.damageMult + '×</strong></span>' +
                '<span class="stat-chip">移動速度 <strong>' + c.speedMult + '×</strong></span>' +
                '<span class="stat-chip">重量係數 <strong>' + c.weightMult + '×</strong></span>' +
                '<span class="stat-chip">最高單傷 <strong>' + c.maxEffectiveDamage + '%</strong></span>' +
              '</div>' +
              '<table class="moves-list"><thead><tr>' +
                '<th>操作定位</th><th>招式名稱</th><th>實戰 / 基礎傷害</th><th>幀數 (前/有/收)</th><th>KB 基/成長</th>' +
              '</tr></thead><tbody>'
            );
            for (let j = 0; j < moves.length; j++) {
              const m = moves[j];
              const pct = Math.min(100, (m.effectiveDamage / 45) * 100);
              const col = dmgColor(m.effectiveDamage);
              const tagHtml = (m.elementLabel ? '<span class="mini-tag" style="color:' + esc(m.elementColor) + '">' + esc(m.elementLabel) + '</span>' : '') +
                m.tags.map((t) => '<span class="mini-tag">' + esc(t) + '</span>').join('') +
                (m.cooldownSec > 0 ? '<span class="mini-tag">CD ' + m.cooldownSec + 's</span>' : '');
              html.push(
                '<tr>' +
                  '<td><span class="slot-badge cat-' + m.category + '">' + esc(m.slotLabel) + '</span></td>' +
                  '<td><strong>' + esc(m.name) + '</strong>' + (tagHtml ? '<div class="tags-row">' + tagHtml + '</div>' : '') + '</td>' +
                  '<td class="dmg-cell" style="color:' + col + '">' + m.effectiveDamage + '% <span style="color:var(--muted);font-weight:500;font-size:0.72rem">(' + m.baseDamage + '%)</span>' +
                    '<div class="dmg-bar-wrap"><div class="dmg-bar" style="width:' + pct.toFixed(0) + '%;background:' + col + '"></div></div>' +
                  '</td>' +
                  '<td class="mono">' + m.startupFrames + ' / ' + m.activeFrames + ' / ' + m.recoveryFrames + 'f</td>' +
                  '<td class="mono">' + m.kbBase + ' / ' + m.kbScaling + '</td>' +
                '</tr>'
              );
            }
            html.push('</tbody></table></article>');
          }
          html.push('</div>');
          root.innerHTML = html.join('');
        } else {
          const rows = [];
          filteredChars.forEach(({ char: c, moves }) => {
            moves.forEach((m) => rows.push({ c, m }));
          });
          const sk = state.tableSortKey;
          const sd = state.tableSortDir;
          rows.sort((a, b) => {
            const va = sk === 'charName' ? a.c.name : a.m[sk];
            const vb = sk === 'charName' ? b.c.name : b.m[sk];
            if (typeof va === 'string') return va.localeCompare(vb) * sd;
            return (va - vb) * sd;
          });
          const arrow = (k) => state.tableSortKey === k ? (state.tableSortDir < 0 ? ' ▼' : ' ▲') : '';
          const tHtml = [
            '<div class="table-wrap"><table class="global-table"><thead><tr>',
            '<th data-tsort="charName">角色' + arrow('charName') + '</th>',
            '<th>作品</th>',
            '<th>操作定位</th>',
            '<th>招式名稱</th>',
            '<th data-tsort="effectiveDamage">實戰傷害' + arrow('effectiveDamage') + '</th>',
            '<th data-tsort="baseDamage">基礎傷害' + arrow('baseDamage') + '</th>',
            '<th data-tsort="startupFrames">發生幀' + arrow('startupFrames') + '</th>',
            '<th data-tsort="recoveryFrames">收招幀' + arrow('recoveryFrames') + '</th>',
            '<th data-tsort="kbScaling">擊飛成長' + arrow('kbScaling') + '</th>',
            '</tr></thead><tbody>'
          ];
          for (let i = 0; i < rows.length; i++) {
            const { c, m } = rows[i];
            const col = dmgColor(m.effectiveDamage);
            tHtml.push(
              '<tr>' +
                '<td><strong style="color:' + esc(c.color) + '">' + esc(c.name) + '</strong></td>' +
                '<td>' + esc(c.seriesIcon) + ' ' + esc(c.seriesName) + '</td>' +
                '<td><span class="slot-badge cat-' + m.category + '">' + esc(m.slotLabel) + '</span></td>' +
                '<td>' + esc(m.name) + '</td>' +
                '<td class="dmg-cell mono" style="color:' + col + '">' + m.effectiveDamage + '%</td>' +
                '<td class="mono">' + m.baseDamage + '%</td>' +
                '<td class="mono">' + m.startupFrames + 'f</td>' +
                '<td class="mono">' + m.recoveryFrames + 'f</td>' +
                '<td class="mono">' + m.kbScaling + '</td>' +
              '</tr>'
            );
          }
          tHtml.push('</tbody></table></div>');
          root.innerHTML = tHtml.join('');
          root.querySelectorAll('th[data-tsort]').forEach((th) => {
            th.addEventListener('click', () => {
              const k = th.getAttribute('data-tsort');
              if (state.tableSortKey === k) state.tableSortDir *= -1;
              else { state.tableSortKey = k; state.tableSortDir = k === 'startupFrames' || k === 'recoveryFrames' ? 1 : -1; }
              render();
            });
          });
        }
      }

      document.getElementById('qInput').addEventListener('input', (e) => { state.q = e.target.value; render(); });
      document.getElementById('seriesSelect').addEventListener('change', (e) => { state.series = e.target.value; render(); });
      document.getElementById('sortSelect').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
      document.getElementById('catGroup').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-cat]');
        if (!btn) return;
        state.cat = btn.getAttribute('data-cat');
        document.querySelectorAll('#catGroup button').forEach((b) => b.classList.toggle('active', b === btn));
        render();
      });
      document.getElementById('viewGroup').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-view]');
        if (!btn) return;
        state.view = btn.getAttribute('data-view');
        document.querySelectorAll('#viewGroup button').forEach((b) => b.classList.toggle('active', b === btn));
        render();
      });

      render();
    })();
  </script>
</body>
</html>
`

  const outPath = path.resolve(process.cwd(), 'public', 'moves-codex.html')
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, html, 'utf8')
  console.log(
    JSON.stringify({
      ok: true,
      outPath,
      totalCharacters: characters.length,
      totalMoves,
      topSingleMove,
      avgUltDmg,
      bytes: Buffer.byteLength(html, 'utf8'),
    }),
  )
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
