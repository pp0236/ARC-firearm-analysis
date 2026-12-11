/* ════════════════════════════════════════════════════════════════
   firearm-state.js — Application state, constants, helpers, filters, settings
   Extracted from firearm-analysis.html
   ════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════
   STATE
   ════════════════════════════════════════════════════════════════ */
const state = {
  weapons: [], filtered: [], charts: {}, maxQ: 0, activeTab: 'sandbox',
  qualityLevel: 0,
  filters: { types: new Set(), modes: new Set(), rarities: new Set() },
  comparison: { selected: [null, null, null, null], qualities: [0, 0, 0, 0], mods: [{},{},{},{}], modOpen: [false,false,false,false], metric: 'dps', shield: 'none', deltaMode: false, h2hMetric: 'ttk', brokenUsable: [false, false, false, false] /* [Tencent]: wuminghan - monthly pass broken-usable per slot */ },
  balance: { x: 'dps', y: 'sustainedDps', metricBar: 'dps', pvpMetric: 'ttk', qfMetric: 'dps', headshot: false, scatterQ: 0, pvpQ: 0, metricQ: 0, shieldQ: 0, rarityMetric: 'dps', rarityQ: 0, valueMetric: 'dps', valueQ: 0, costEffMetric: 'sustainedDps', costEffQ: 0, costEffSort: 'ratio', typeOverviewQ: 0, metricSort: 'type', hsSort: 'desc', shieldSort: 'desc', scatterShield: 'none', bvhShield: 'none', metricShield: 'none', forgShield: 'none' },
  details: { weapon: null, quality: 0, metric: 'dps', mode: 'weapon', shield: null, mods: {}, mod: null },
  dt: { search: '', sort: { col: 'Name', asc: true }, hiddenCols: new Set(['LoopingReloadEntryTime','LoopingReloadLoopTime','LoopingReloadExitTime','LoopingReloadBaseAmount']), showPanel: false, mode: 'weapon' },
  settings: {
    playerMaxHP: 100,
    defaultQuality: 0,
    includeDeveloperOnly: false,
    pvpTargetTTK: 2.5,
    outlierSigma: 3.0,
    raritySigma: 1.5,
    valueSigma: 2.0,
    comboTtkThreshold: 0.5,
    comboDpsThreshold: 500,
    headshotHitRate: 0,
    defaultRange: 'close',
    chartPointSize: 6,
  },
  _rawCSV: { firearm: null, armor: null, mod: null },
  _batchLoading: false, _batchWarnings: [],
  shields: [], filteredShields: [], shieldMaxQ: 0, activeShield: 'none',
  mods: [], filteredMods: [],
  economy: { weapons: new Map(), mods: new Map(), armor: new Map() },
  // ── Sandbox (= "Tuning" tab): non-destructive override layer ──
  _originals: { weapons: [], shields: [], mods: [] },
  overrides: { weapons: {}, shields: {}, mods: {} },
  customItems: { weapons: [], shields: [], mods: [] },
  sandbox: { subTab: 'weapons', expanded: new Set(), modifiedOnly: false, showDev: false, typeFilter: 'all', rarityFilter: 'all', shieldTypeFilter: 'all', selectedWeapon: null, sort: { col: 'Name', asc: true }, undoStack: {} },
  calculations: { weapon: null },
  sim: { quality: 0, mods: {}, scenario: { ads: false, moving: false, holster: false, rangeBand: 'close', headshot: false }, showEstimates: true },
  liveData: {
    pvpTTK: null,          // { dates:string[], weapons:{ [displayName]:number[] }, dayCount:int }
    hitShare: null,         // { [weapon]:number } (0–1 fraction)
    bulletHits: null,       // { [weapon]:{ controller:bool, hits:number, close:number, medium:number, long:number, extreme:number }[] }
    damagePerRound: null,   // { [weapon]:number }
    dispersion: null,       // { [weapon]:number }
    encounters: null,       // { weapons:string[], summary:{ [weapon]:obj }, matchups:{ [weapon]:{ [opponent]:obj } } }
    loaded: false,
  },
  liveTab: {
    ttkHighlight: null, rangeInput: 'kbm', tableSort: { col: 'name', asc: true },
    compQ: 0, ttkSort: 'delta',
    f_ttk:     { types: new Set(), sort: 'value' },
    f_hitrate: { types: new Set(), sort: 'value' },
    f_range:   { types: new Set(), sort: 'value' },
    f_dmg:     { types: new Set(), sort: 'value' },
    f_disp:    { types: new Set(), sort: 'value' },
    f_enc:     { types: new Set(), sort: 'value' },
    f_table:   { types: new Set() },
  },
  falloff: {
    loaded: false,
    curves: {},  // keyed by AssetName → { distances: [], multipliers: [], maxRange, curveName, hasCurve }
  },
  recoil: {
    loaded: false,
    profiles: {},  // keyed by AssetName → { profileName, sampleCount, samples:[{yaw,pitch}], recoverySpeed, ... }
  },
};

/* ════════════════════════════════════════════════════════════════
   CONSTANTS  (data constants & pure helpers moved to firearm-core.js)
   ════════════════════════════════════════════════════════════════ */
const CHART_DEFAULTS = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#9A999E', font: { size: 12 } } } }, scales: {} };
// Custom tooltip positioner: anchors tooltip to the top-right of the chart area
Chart.Tooltip.positioners.topRight = function(elements, eventPosition) {
  const chart = this.chart;
  return { x: chart.chartArea.right - 10, y: chart.chartArea.top + 8 };
};
function chartScaleColor() { return { grid: { color: 'rgba(255,255,255,.06)' }, ticks: { color: '#9A999E', font: { size: 11 } } }; }

function renderInlineQuality(wrapperId, renderFn) {
  const wrap = document.getElementById(wrapperId);
  if (!wrap || state.maxQ <= 0) { if (wrap) wrap.innerHTML = ''; return; }
  const q = state.qualityLevel;
  let h = '<span class="q-label-text">Upgrade Tier</span><div class="seg-toggle">';
  for (let i = 0; i <= state.maxQ; i++) h += `<button class="seg-btn${i===q?' active':''}" data-q="${i}">${toRoman(i)}</button>`;
  h += '</div>';
  wrap.innerHTML = h;
  wrap.querySelectorAll('.seg-btn[data-q]').forEach(b => {
    b.onclick = () => { state.qualityLevel = +b.dataset.q; renderFn(); };
  });
}

function makeTableSortable(table) {
  if (!table || table._sortable) return;
  table._sortable = true;
  const headers = table.querySelectorAll('thead th');
  headers.forEach((th, colIdx) => {
    th.style.cursor = 'pointer';
    th.style.userSelect = 'none';
    const indicator = document.createElement('span');
    indicator.className = 'sort-indicator';
    indicator.style.cssText = 'margin-left:4px;font-size:9px;opacity:.5';
    indicator.textContent = '⇅';
    th.appendChild(indicator);
    th.addEventListener('click', () => {
      const tbody = table.querySelector('tbody');
      if (!tbody) return;
      const rows = [...tbody.querySelectorAll('tr')];
      const currentDir = th.dataset.sortDir || '';
      const newDir = currentDir === 'asc' ? 'desc' : 'asc';
      headers.forEach(h => { h.dataset.sortDir = ''; const ind = h.querySelector('.sort-indicator'); if (ind) ind.textContent = '⇅'; });
      th.dataset.sortDir = newDir;
      const ind = th.querySelector('.sort-indicator');
      if (ind) ind.textContent = newDir === 'asc' ? '▲' : '▼';
      rows.sort((a, b) => {
        const aCell = a.cells[colIdx], bCell = b.cells[colIdx];
        if (!aCell || !bCell) return 0;
        const aText = aCell.textContent.trim(), bText = bCell.textContent.trim();
        const aNum = parseFloat(aText.replace(/[^0-9.\-]/g, '')), bNum = parseFloat(bText.replace(/[^0-9.\-]/g, ''));
        if (!isNaN(aNum) && !isNaN(bNum)) return newDir === 'asc' ? aNum - bNum : bNum - aNum;
        return newDir === 'asc' ? aText.localeCompare(bText) : bText.localeCompare(aText);
      });
      rows.forEach(r => tbody.appendChild(r));
    });
  });
}

function renderInlineFilters(wrapperId, qualityOpts, opts = {}) {
  const wrap = document.getElementById(wrapperId);
  if (!wrap) return;
  const types = [...new Set(state.weapons.map(w => w.WeaponType))].sort();
  const modes = [...new Set(state.weapons.map(w => w.FiringMode))].sort();

  const showRarity = opts.showRarity !== false;
  const showShield = opts.showShield !== false;

  // Type row
  let pills = '<div class="filter-pills">';
  for (const t of types) pills += buildPillHTML(t, { active: state.filters.types.has(t), dataAttrs: { type: t }, dotColor: WEAPON_COLORS[t] || '#888' });
  pills += '</div>';
  let h = buildFilterRow('Type', [{ action: 'all-types', text: 'All' }, { action: 'none-types', text: 'None' }], pills);

  // Mode row
  pills = '<div class="filter-pills">';
  for (const m of modes) pills += buildPillHTML(m, { active: state.filters.modes.has(m), dataAttrs: { mode: m } });
  pills += '</div>';
  h += buildFilterRow('Mode', [{ action: 'all-modes', text: 'All' }, { action: 'none-modes', text: 'None' }], pills);

  // Rarity row
  const rarities = [...new Set(state.weapons.map(w => w.Rarity).filter(Boolean))].sort();
  if (showRarity && rarities.length > 0) {
    pills = '<div class="filter-pills">';
    for (const r of rarities) {
      const ri = rarityInfo(r);
      pills += buildPillHTML(ri.name, { active: state.filters.rarities.size === 0 || state.filters.rarities.has(r), dataAttrs: { rarity: r }, dotColor: ri.color });
    }
    pills += '</div>';
    h += buildFilterRow('Rarity', [{ action: 'all-rarities', text: 'All' }, { action: 'none-rarities', text: 'None' }], pills);
  }

  // Shield row
  if (showShield && state.shields.length > 0) {
    pills = '<div class="filter-pills">';
    for (const s of state.shields) {
      pills += buildPillHTML(s.DisplayName || s.ArmorType, { active: state.activeShield === s.Name, dataAttrs: { shield: s.Name }, dotColor: SHIELD_COLORS[s.ArmorType] || '#888' });
    }
    pills += '</div>';
    h += buildFilterRow('Shield', [{ hidden: true, text: 'All' }, { action: 'shield-none', text: 'None' }], pills);
  }
  wrap.innerHTML = h;

  wrap.querySelectorAll('[data-type]').forEach(el => {
    el.onclick = () => {
      const t = el.dataset.type;
      if (state.filters.types.has(t)) { state.filters.types.delete(t); el.classList.remove('active'); }
      else { state.filters.types.add(t); el.classList.add('active'); }
      applyFilters();
    };
  });
  wrap.querySelectorAll('[data-mode]').forEach(el => {
    el.onclick = () => {
      const m = el.dataset.mode;
      if (state.filters.modes.has(m)) { state.filters.modes.delete(m); el.classList.remove('active'); }
      else { state.filters.modes.add(m); el.classList.add('active'); }
      applyFilters();
    };
  });
  wrap.querySelectorAll('[data-rarity]').forEach(el => {
    el.onclick = () => {
      const r = el.dataset.rarity;
      if (state.filters.rarities.size === 0) {
        // Was in show-all mode → narrow to only this rarity
        state.filters.rarities = new Set([r]);
      } else if (state.filters.rarities.has(r) && state.filters.rarities.size === 1) {
        // Last one selected → back to show-all
        state.filters.rarities = new Set();
      } else if (state.filters.rarities.has(r)) {
        state.filters.rarities.delete(r);
      } else {
        state.filters.rarities.add(r);
        if (state.filters.rarities.size >= rarities.length) state.filters.rarities = new Set();
      }
      applyFilters();
    };
  });
  wrap.querySelectorAll('[data-action]').forEach(btn => {
    btn.onclick = () => {
      const action = btn.dataset.action;
      if (action === 'all-types') { types.forEach(t => state.filters.types.add(t)); }
      else if (action === 'none-types') { state.filters.types.clear(); }
      else if (action === 'all-modes') { modes.forEach(m => state.filters.modes.add(m)); }
      else if (action === 'none-modes') { state.filters.modes.clear(); }
      else if (action === 'all-rarities') { state.filters.rarities = new Set(); }
      else if (action === 'none-rarities') { state.filters.rarities = new Set(['\0']); }
      else if (action === 'shield-none') { state.activeShield = 'none'; }
      applyFilters();
    };
  });
  // Render quality toggle into a separate container below the filter panel
  if (qualityOpts && state.maxQ > 0) {
    const qWrap = document.getElementById(wrapperId + '-quality');
    if (qWrap) {
      const q = qualityOpts.getQ();
      let qh = '<span class="q-label-text">Upgrade Tier</span><div class="seg-toggle">';
      for (let i = 0; i <= state.maxQ; i++) qh += `<button class="seg-btn${i===q?' active':''}" data-q="${i}">${toRoman(i)}</button>`;
      qh += '</div>';
      qWrap.innerHTML = qh;
      qWrap.querySelectorAll('.seg-btn[data-q]').forEach(b => {
        b.onclick = () => { qualityOpts.setQ(+b.dataset.q); qualityOpts.renderFn(); };
      });
    }
  }
  wrap.querySelectorAll('[data-shield]').forEach(el => {
    el.onclick = () => {
      state.activeShield = el.dataset.shield;
      renderActiveTab();
    };
  });
}

/* ════════════════════════════════════════════════════════════════
   CALC_DEFS — Structured registry for the Calculations tab
   Each entry has: key, label, fn(w,q,ctx), formula, desc
   ctx = { hp, shieldHP, mitigation, accuracy, formulaVariants }
   ════════════════════════════════════════════════════════════════ */
const CALC_DEFS = [
  { group: 'DPS & Damage Output', calcs: [
    { key: 'dps',          label: 'DPS',                fn: (w,q,ctx) => calcDPS(w,q),                           formula: 'DMG × Proj × RPM ÷ 60', desc: 'Instantaneous damage rate while firing continuously. Full-auto: damage × RPM ÷ 60. Burst/bolt: burst damage ÷ burst window.' },
    { key: 'sustainedDps', label: 'Sustained DPS',      fn: (w,q,ctx) => calcSustainedDPS(w,q),                  formula: 'DmgPerMag ÷ (MagDur + ReloadTime)', desc: 'Average DPS across infinite magazine cycles, including reload downtime.' },
    { key: 'headshotDps',  label: 'Headshot DPS',       fn: (w,q,ctx) => calcHeadshotDPS(w,q),                   formula: 'DMG × Proj × CritMult × RPM ÷ 60', desc: 'DPS when all shots land as headshots.' },
    { key: 'hsSDPS',       label: 'HS Sustained DPS',   fn: (w,q,ctx) => calcHeadshotSustainedDPS(w,q),          formula: 'HSDmgPerMag ÷ (MagDur + ReloadTime)', desc: 'Sustained DPS with all headshots, across reload cycles.' },
    { key: 'burstDmg',     label: 'Burst Damage',       fn: (w,q,ctx) => calcBurstDmg(w,q),                     formula: 'DMG × Proj × BurstSize', desc: 'Damage per burst or volley. For full-auto, equals a single shot.' },
    { key: 'dmgPerMag',    label: 'Dmg / Magazine',     fn: (w,q,ctx) => calcDmgPerMag(w,q),                    formula: 'DMG × Proj × ClipSize', desc: 'Total damage output from one full magazine.' },
    { key: 'magDur',       label: 'Mag Duration',       fn: (w,q,ctx) => calcMagDur(w,q),                       formula: '(ClipSize − 1) ÷ (RPM ÷ 60)', desc: 'Time to empty one magazine from first to last shot.' },
  ]},
  { group: 'Time to Kill', calcs: [
    { key: 'ttk',          label: 'TTK (Body)',         fn: (w,q,ctx) => calcTTK(w, ctx.hp, q),                 formula: '(STK − 1) ÷ (RPM ÷ 60)', desc: 'Time from first shot to kill, all body shots, no shield.' },
    { key: 'hsTTK',        label: 'TTK (Headshot)',     fn: (w,q,ctx) => calcHeadshotTTK(w, ctx.hp, q),         formula: '(HSSTK − 1) ÷ (RPM ÷ 60)', desc: 'Time to kill with all headshots, no shield.' },
    { key: 'ettk',         label: 'Engagement TTK',     fn: (w,q,ctx) => ctx.hp > 0 ? getStats(w,q).equipTime + calcTTK(w,ctx.hp,q) : Infinity, formula: 'EquipTime + TTK', desc: 'Total time from firearm equip to kill. Includes holster draw time.' },
    { key: 'sTTK',         label: 'Sustained TTK (Body)', fn: (w,q,ctx) => calcSustainedTTK(w, ctx.hp, ctx.shieldHP, ctx.mitigation, q), formula: 'TotalDmgToKill ÷ SustainedDPS', desc: 'TTK amortized across reload cycles. Shows realistic kill time when one magazine may not be enough.' },
    { key: 'hsSTTK',       label: 'Sustained TTK (HS)', fn: (w,q,ctx) => calcHeadshotSustainedTTK(w, ctx.hp, ctx.shieldHP, ctx.mitigation, q), formula: 'ShieldPhase÷BodyDPS + HPPhase÷HSDPS', desc: 'Sustained headshot TTK. Shield phase uses body DPS; HP phase uses headshot DPS.' },
  ]},
  { group: 'Shielded Time to Kill', tooltip: 'Each shot is simulated individually against the shield, then the player\'s HP.<br><br><b>Shield phase:</b> Each shot deals <code>BaseDamage × Projectiles × (1 − Mitigation)</code> to the shield\'s HP pool.<br><b>No spillover:</b> The shot that breaks the shield is consumed — the next shot begins the HP phase at full per-shot damage.<br><br><b>HP phase (body):</b> Each shot deals <code>BaseDamage × Projectiles</code>.<br><b>HP phase (headshot):</b> The crit multiplier only applies after the shield breaks — shield hits always use base damage.<br><br><b>TTK:</b> Counted from first shot impact to the lethal shot. Inter-shot time is determined by fire rate (and burst cooldown for burst/bolt-action weapons).', calcs: [] },  // Dynamically populated per shield
  { group: 'Kill Efficiency', calcs: [
    { key: 'stk',          label: 'Shots to Kill (Body)', fn: (w,q,ctx) => calcBodySTK(w, ctx.hp, q),           formula: '⌈HP ÷ (DMG × Proj)⌉', desc: 'Minimum body shots to kill at full accuracy, no shield.' },
    { key: 'hsSTK',        label: 'Shots to Kill (HS)', fn: (w,q,ctx) => calcHeadshotBodySTK(w, ctx.hp, q),     formula: '⌈HP ÷ (DMG × Proj × CritMult)⌉', desc: 'Minimum headshot shots to kill, no shield.' },
    { key: 'magForg',      label: 'Mag Forgiveness',     fn: (w,q,ctx) => { const stk = calcBodySTK(w,ctx.hp,q); return stk > 0 && stk < Infinity ? getStats(w,q).clipSize / stk : 0; }, formula: 'ClipSize ÷ STK', desc: 'How many times over you can fill the kill requirement. >1 means you can miss shots and still get the kill.' },
    { key: 'killsPerMag',  label: 'Kills / Magazine',    fn: (w,q,ctx) => { const stk = calcBodySTK(w,ctx.hp,q); return stk > 0 && stk < Infinity ? Math.floor(getStats(w,q).clipSize / stk) : 0; }, formula: '⌊ClipSize ÷ STK⌋', desc: 'How many full kills possible before needing to reload.' },
    { key: 'ammoEcon',     label: 'Ammo Economy',        fn: (w,q,ctx) => { const stk = calcBodySTK(w,ctx.hp,q); const life = w.BaseBurnRate > 0 ? 1/w.BaseBurnRate : Infinity; return stk > 0 && stk < Infinity && life < Infinity ? stk / life : 0; }, formula: 'STK ÷ WeaponLifetime', desc: 'Fraction of total ammo consumed per kill. Lower = more efficient.' },
  ]},
  { group: 'Survivability (per shield)', calcs: [] },  // Dynamically populated per shield
  { group: 'Responsiveness & Handling', calcs: [
    { key: 'responsiveness',label: 'Responsiveness',     fn: (w,q,ctx) => calcResponsiveness(w,q),               formula: '1 ÷ (EquipTime + TimeToFirstShot)', desc: 'Inverse readiness time. Higher = faster to fight.' },
    { key: 'recoilMag',    label: 'Recoil Magnitude',    fn: (w,q,ctx) => Math.sqrt((w.HorizRecoil||0)**2 + (w.VertRecoil||0)**2), formula: '√(H² + V²)', desc: 'Combined horizontal + vertical recoil vector length.' },
    { key: 'recoilRecov',  label: 'Recoil Recovery',     fn: (w,q,ctx) => w.RecoilRecov || 0,                    formula: 'RecoilRecov', desc: 'Recoil recovery speed stat.' },
    { key: 'hsAdvantage',  label: 'Headshot Advantage %', fn: (w,q,ctx) => calcHeadshotAdvantage(w, q, ctx.shieldHP, ctx.mitigation), formula: '(BodyTTK − HSTTK) ÷ BodyTTK × 100', desc: 'Percentage TTK reduction from headshots vs body shots.' },
  ]},
];

/** Populate CALC_DEFS shield groups dynamically after shields load */
function injectCalcDefShields() {
  const shieldedTTKGroup = CALC_DEFS.find(g => g.group === 'Shielded Time to Kill');
  const survivGroup = CALC_DEFS.find(g => g.group === 'Survivability (per shield)');
  if (shieldedTTKGroup) shieldedTTKGroup.calcs = [];
  if (survivGroup) survivGroup.calcs = [];
  if (!state.shields.length) return;
  const SHIELD_ORDER = { Light: 1, Medium: 2, Heavy: 3 };
  const sorted = [...state.shields].sort((a, b) => (SHIELD_ORDER[a.ArmorType] || 99) - (SHIELD_ORDER[b.ArmorType] || 99));
  sorted.forEach(sh => {
    const name = sh.DisplayName || sh.ArmorType;
    if (shieldedTTKGroup) {
      shieldedTTKGroup.calcs.push(
        { key: 'shTTK_'+sh.ArmorType, label: `TTK vs ${name}`, fn: (w,q,ctx) => { const ss = getShieldStats(sh,q); return calcShieldedTTK(w, ctx.hp, ss.totalHP, ss.mitigation, q); }, formula: 'Shot-by-shot sim: shield→HP', desc: `Body-shot TTK through ${name}.` },
        { key: 'shHSTTK_'+sh.ArmorType, label: `HS TTK vs ${name}`, fn: (w,q,ctx) => { const ss = getShieldStats(sh,q); return calcHeadshotShieldedTTK(w, ctx.hp, ss.totalHP, ss.mitigation, q); }, formula: 'Shield: body dmg, HP: crit dmg', desc: `Headshot TTK through ${name}. Crit only applies after shield breaks.` },
        { key: 'shSTK_'+sh.ArmorType, label: `STK vs ${name}`, fn: (w,q,ctx) => { const ss = getShieldStats(sh,q); return calcShotsToKill(w, ctx.hp, ss.totalHP, ss.mitigation, q); }, formula: '⌈ShieldHP÷MitDmg⌉ + ⌈HP÷Dmg⌉', desc: `Body shots to kill through ${name}.` },
      );
    }
    if (survivGroup) {
      survivGroup.calcs.push(
        { key: 'shPen_'+sh.ArmorType, label: `Shield Penalty (${sh.ArmorType})`, fn: (w,q,ctx) => calcShieldPenalty(w, sh, q), formula: '(ShieldedTTK − TTK) ÷ TTK × 100', desc: `% TTK increase caused by ${name}.` },
        { key: 'shSustTTK_'+sh.ArmorType, label: `Sustained TTK vs ${name}`, fn: (w,q,ctx) => { const ss = getShieldStats(sh,q); return calcSustainedTTK(w, ctx.hp, ss.totalHP, ss.mitigation, q); }, formula: 'TotalDmgToKill ÷ SustainedDPS', desc: `Sustained body TTK through ${name}, including reloads.` },
      );
    }
  });
}

/* ════════════════════════════════════════════════════════════════
   HELPERS
   ════════════════════════════════════════════════════════════════ */
function getColor(w) { return WEAPON_COLORS[w.WeaponType] || WEAPON_COLORS.None; }
function getCmpColor(selData, idx) {
  return CMP_SLOT_COLORS[idx % CMP_SLOT_COLORS.length];
}

/** Get the shield object for the comparison tab's local shield selector */
function getCmpShield() {
  const key = state.comparison.shield;
  if (!key || key === 'none') return null;
  return state.shields.find(s => s.Name === key) || null;
}
function getCmpShieldStats(q) {
  const shield = getCmpShield();
  return shield ? getShieldStats(shield, q) : null;
}

/* ── Live Data Helpers ── */
function matchLiveWeapon(w) {
  const dn = displayName(w);
  // Try pvpTTK weapon keys first
  if (state.liveData.pvpTTK) {
    if (state.liveData.pvpTTK.weapons[dn]) return dn;
    for (const k of Object.keys(state.liveData.pvpTTK.weapons)) {
      if (k.toLowerCase() === dn.toLowerCase()) return k;
    }
  }
  // Try hitShare keys
  if (state.liveData.hitShare) {
    if (state.liveData.hitShare[dn] !== undefined) return dn;
    for (const k of Object.keys(state.liveData.hitShare)) {
      if (k.toLowerCase() === dn.toLowerCase()) return k;
    }
  }
  return null;
}

function getEncounterMatchup(aName, bName) {
  const enc = state.liveData.encounters;
  if (!enc || !enc.matchups) return null;
  const al = aName.toLowerCase(), bl = bName.toLowerCase();
  const aKey = Object.keys(enc.matchups).find(k => k.toLowerCase() === al);
  if (!aKey || !enc.matchups[aKey]) return null;
  const bKey = Object.keys(enc.matchups[aKey]).find(k => k.toLowerCase() === bl);
  return bKey ? enc.matchups[aKey][bKey] : null;
}

function getEncounterSummary(weaponName) {
  const enc = state.liveData.encounters;
  if (!enc || !enc.summary) return null;
  const wl = weaponName.toLowerCase();
  const key = Object.keys(enc.summary).find(k => k.toLowerCase() === wl);
  return key ? enc.summary[key] : null;
}

function renderChart(id, type, data, opts = {}, chartPlugins = []) {
  if (state.charts[id]) { state.charts[id].destroy(); delete state.charts[id]; }
  const el = document.getElementById(id);
  if (!el) return null;
  const merged = JSON.parse(JSON.stringify(CHART_DEFAULTS));
  for (const k of Object.keys(opts)) {
    if (k === 'scales') { for (const sk of Object.keys(opts.scales)) merged.scales[sk] = { ...chartScaleColor(), ...opts.scales[sk] }; }
    else if (k === 'plugins') { merged.plugins = { ...merged.plugins, ...opts[k] }; }
    else merged[k] = opts[k];
  }
  state.charts[id] = new Chart(el, { type, data, options: merged, plugins: chartPlugins });
  return state.charts[id];
}

/* ════════════════════════════════════════════════════════════════
   FILTERS
   ════════════════════════════════════════════════════════════════ */
/** Rebuild state.filtered from state.weapons using current filter settings (dev, type, mode, rarity). */
function rebuildFiltered() {
  state.filtered = state.weapons.filter(w => {
    // Global dev filter — applies to all non-Tuning tabs (Tuning tab has its own independent toggle)
    if (!state.settings.includeDeveloperOnly && w._isDev) return false;
    if (!state.filters.types.has(w.WeaponType)) return false;
    if (!state.filters.modes.has(w.FiringMode)) return false;
    if (state.filters.rarities.size > 0 && !state.filters.rarities.has(w.Rarity || '')) return false;
    return true;
  });
  // Mirror the dev filter for shields and mods so every non-Tuning consumer can use the
  // filtered array directly instead of repeating the includeDeveloperOnly ? ... : .filter()
  // dance at each call site. Tuning tab still iterates state.shields / state.mods directly
  // because it has its own per-tab show-dev toggle.
  state.filteredShields = state.settings.includeDeveloperOnly
    ? state.shields.slice()
    : state.shields.filter(s => !s._isDev);
  state.filteredMods = state.settings.includeDeveloperOnly
    ? state.mods.slice()
    : state.mods.filter(m => !m._isDev);
}
function applyFilters() {
  rebuildFiltered();
  renderActiveTab();
}

/* ── Sidebar: Data Source Checklist + Context Nav ── */
const DATA_SOURCES = [
  { group: 'Game Data', items: [
    { label: 'Firearms',  loaded: () => state.weapons.length > 0, count: () => state.weapons.length },
    { label: 'Armor',     loaded: () => state.shields.length > 0, count: () => state.shields.length },
    { label: 'Mods',      loaded: () => state.mods.length > 0,    count: () => state.mods.length },
  ]},
  { group: 'Economy', items: [
    { label: 'Firearms',  loaded: () => state.economy.weapons.size > 0, count: () => state.economy.weapons.size },
    { label: 'Equipment', loaded: () => state.economy.mods.size > 0 || state.economy.armor.size > 0, count: () => state.economy.mods.size + state.economy.armor.size },
  ]},
  { group: 'Live Telemetry', items: [
    { label: 'PvP TTK',       loaded: () => state.liveData.pvpTTK != null,         count: () => state.liveData.pvpTTK ? state.liveData.pvpTTK.dayCount + 'd' : '' },
    { label: 'Hit Rate',      loaded: () => state.liveData.hitShare != null },
    { label: 'Range Dist.',   loaded: () => state.liveData.bulletHits != null },
    { label: 'Damage/Round',  loaded: () => state.liveData.damagePerRound != null },
    { label: 'Dispersion',    loaded: () => state.liveData.dispersion != null },
    { label: 'Encounters',    loaded: () => state.liveData.encounters != null },
  ]},
  { group: 'Ballistics', items: [
    { label: 'Falloff Curves', loaded: () => state.falloff.loaded === true, count: () => Object.keys(state.falloff.curves).length },
    { label: 'Recoil Curves', loaded: () => state.recoil.loaded === true, count: () => Object.keys(state.recoil.profiles).length },
  ]},
];

function updateSidebar() {
  // ── Data Source Checklist ──
  const el = document.getElementById('sidebar-checklist');
  if (el) {
    let html = '<div class="ds-checklist">';
    for (const group of DATA_SOURCES) {
      html += `<div class="ds-group"><div class="ds-group-title">${group.group}</div>`;
      for (const src of group.items) {
        const ok = src.loaded();
        const icon = ok ? '' : '⬜';
        const cls = ok ? '' : ' missing';
        let extra = '';
        if (ok && src.count) { const c = src.count(); if (c) extra = ` <span class="ds-count">(${c})</span>`; }
        html += `<div class="ds-item${cls}"><span class="ds-icon">${icon}</span>${src.label}${extra}</div>`;
      }
      html += '</div>';
    }
    html += '</div>';
    el.innerHTML = html;
  }

  // Update drop zone loaded state
  const anyLoaded = state.weapons.length > 0 || state.shields.length > 0 || state.mods.length > 0 ||
    state.economy.weapons.size > 0 || state.liveData.loaded || state.falloff.loaded;
  const dz = document.getElementById('drop-zone');
  if (dz) { if (anyLoaded) dz.classList.add('loaded'); else dz.classList.remove('loaded'); }
}

function renderContextNav() {
  const el = document.getElementById('sidebar-context');
  if (!el) return;

  const tab = state.activeTab;
  let sections = [];
  if (tab === 'balance') sections = getBalanceSections();
  else if (tab === 'livedata') sections = getLiveDataSections();
  else if (tab === 'simulation') sections = getSimulationSections();

  if (!sections.length) { el.innerHTML = ''; return; }

  const tabLabels = { balance: 'Balance', livedata: 'Live Data', simulation: 'Simulation' };
  let html = '<div class="ctx-nav">';
  html += `<div class="ctx-nav-title">${tabLabels[tab] || 'Sections'}</div>`;
  for (const s of sections) html += `<a class="ctx-link" data-scroll-to="${s.id}">${s.label}</a>`;
  html += '</div>';
  el.innerHTML = html;

  el.querySelectorAll('.ctx-link').forEach(link => {
    link.onclick = e => {
      e.preventDefault();
      const target = document.getElementById(link.dataset.scrollTo);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });
}

function getBalanceSections() {
  const s = [];
  const check = (id, label) => { const el = document.getElementById(id); if (el && el.style.display !== 'none') s.push({ id, label }); };
  check('bal-health-section', 'Health Check');
  s.push({ id: 'chart-bal-scatter', label: 'Custom Scatter' });
  s.push({ id: 'pvp-matrix-wrap', label: 'PvP Kill Speed Matrix' });
  check('headshot-advantage-row', 'Headshot Advantage');
  s.push({ id: 'bal-metric-row', label: 'Metric by Firearm' });
  s.push({ id: 'bal-type-overview-section', label: 'Type Overview' });
  check('shield-analysis-row', 'Shield Impact & Forgiveness');
  s.push({ id: 'bal-upgrade-section', label: 'Upgrade Tier Scaling' });
  check('bal-rarity-section', 'Rarity vs Efficacy');
  check('bal-value-section', 'Value Efficiency');
  check('bal-costeff-section', 'Cost-Effectiveness');
  check('bal-falloff-section', 'Damage Falloff');
  return s;
}

function getLiveDataSections() {
  const s = [];
  const check = (id, label) => { const el = document.getElementById(id); if (el && el.style.display !== 'none') s.push({ id, label }); };
  check('ld-summary', 'Comparison Overview');
  check('ld-ttk-section', 'TTK Comparison');
  check('ld-hitrate-section', 'Accuracy Analysis');
  check('ld-range-section', 'Range Distribution');
  check('ld-dmg-section', 'Damage/Round');
  check('ld-disp-section', 'Dispersion');
  check('ld-encounters-section', 'Encounters');
  check('ld-table-section', 'Data Table');
  return s;
}

function getSimulationSections() {
  const s = [];
  const check = (id, label) => { const el = document.getElementById(id); if (el && el.style.display !== 'none') s.push({ id, label }); };
  s.push({ id: 'sim-setup-section', label: 'Firearm Setup' });
  check('sim-mag-util', 'Magazine Utilization');
  check('sim-mod-impact', 'Mod Impact');
  check('sim-pvp-scenarios', 'PvP Scenarios');
  check('sim-live-comparison', 'Live Comparison');
  check('sim-encounter-record', 'Encounter Record');
  s.push({ id: 'sim-comparison-row', label: 'Firearm Comparison' });
  s.push({ id: 'sim-lifetime-row', label: 'Firearm Lifetime' });
  return s;
}

/* ════════════════════════════════════════════════════════════════
   SETTINGS — Persistence
   ════════════════════════════════════════════════════════════════ */
const SETTINGS_STORAGE_KEY = 'firearm-settings';

function saveSettings() {
  try { localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(state.settings)); } catch (e) { /* quota exceeded */ }
}

const DT_LAYOUT_KEY = 'firearm-dt-layout';
function saveDtLayout() {
  try {
    const layout = {};
    if (state.dt.colOrder) layout.colOrder = state.dt.colOrder;
    if (state.dt.derivedColOrder) layout.derivedColOrder = state.dt.derivedColOrder;
    if (state.dt.hiddenCols && state.dt.hiddenCols.size > 0) layout.hiddenCols = [...state.dt.hiddenCols];
    if (state.dt.derivedHiddenCols && state.dt.derivedHiddenCols.size > 0) layout.derivedHiddenCols = [...state.dt.derivedHiddenCols];
    localStorage.setItem(DT_LAYOUT_KEY, JSON.stringify(layout));
  } catch (e) { /* quota exceeded */ }
}

function loadDtLayout() {
  try {
    const raw = localStorage.getItem(DT_LAYOUT_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.colOrder && Array.isArray(data.colOrder)) state.dt.colOrder = data.colOrder;
    if (data.derivedColOrder && Array.isArray(data.derivedColOrder)) state.dt.derivedColOrder = data.derivedColOrder;
    if (data.hiddenCols && Array.isArray(data.hiddenCols)) state.dt.hiddenCols = new Set(data.hiddenCols);
    if (data.derivedHiddenCols && Array.isArray(data.derivedHiddenCols)) state.dt.derivedHiddenCols = new Set(data.derivedHiddenCols);
  } catch (e) { /* corrupt data — ignore */ }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    // Merge saved settings into state, preserving any new defaults.
    // includeDeveloperOnly is always off by default — never restore from saved settings.
    Object.keys(data).forEach(k => {
      if (k === 'includeDeveloperOnly') return;
      if (k in state.settings) state.settings[k] = data[k];
    });
  } catch (e) { /* corrupt data — ignore */ }
}

// Load settings and layout early, before any CSV processing
loadSettings();
loadDtLayout();
