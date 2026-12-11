/* ════════════════════════════════════════════════════════════════
   firearm-core.js — Pure calculation functions & data constants
   Extracted from firearm-analysis.html.  NO DOM dependencies.
   ════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════
   CONSTANTS
   ════════════════════════════════════════════════════════════════ */
const WEAPON_COLORS = {
  AssaultRifle: 'rgba(255,200,8,0.85)',
  SMG:          'rgba(84,200,232,0.85)',
  LMG:          'rgba(0,206,124,0.85)',
  Shotgun:      'rgba(229,62,65,0.85)',
  Sniper:       'rgba(180,127,224,0.85)',
  BattleRifle:  'rgba(240,160,64,0.85)',
  Launcher:     'rgba(243,80,80,0.85)',
  HandCannon:   'rgba(84,150,175,0.85)',
  Pistol:       'rgba(185,184,189,0.85)',
  Special:      'rgba(125,124,129,0.85)',
  None:         'rgba(80,80,80,0.5)',
};
const MODE_COLORS = { Single:'#FFC808', Burst:'#54C8E8', Auto:'#00CE7C', Charged:'#b47fe0', SingleHold:'#F0A040', BoltAction:'#E53E41' };
const SHIELD_COLORS = { Light: '#54C8E8', Medium: '#F0A040', Heavy: '#E53E41' };

/* ── Accuracy Presets & Live Calibration ── */
const HEADSHOT_PRESETS = [
  { label: 'None',       value: 0,   tip: 'Pure body shots — no headshot damage blending' },
  { label: 'Realistic',  value: 10,  tip: 'Typical PvP headshot rate — most shots hit body, occasional headshots' },
  { label: 'Skilled',    value: 25,  tip: 'Above-average player who consistently aims for the head' },
  { label: 'Marksman',   value: 50,  tip: 'Half of all shots land as headshots — very high precision' },
  { label: 'All Headshots', value: 100, tip: 'Every shot is a headshot — theoretical maximum crit output' },
];
const ACCURACY_PRESETS = [
  { label: 'Realistic PvP', value: 20, tip: 'Median hit rate across all firearms from live data (~17-22M rounds/day)' },
  { label: 'Skilled PvP',   value: 35, tip: 'Top ~10% player accuracy estimate' },
  { label: 'Theoretical',   value: 75, tip: 'High accuracy for comparing firearm potential on paper' },
  { label: 'Perfect',       value: 100, tip: '100% accuracy — pure mechanical TTK from firearm stats' },
];
const CLASS_ACCURACY = {
  Shotgun: 25, SMG: 28, LMG: 20, AssaultRifle: 19,
  BattleRifle: 7, Sniper: 10, HandCannon: 6, Pistol: 16,
  Launcher: 5, Special: 5,
};
const LIVE_CALIBRATION = {
  _hitRates: {
    'Bobcat': 0.321, 'Il Toro': 0.272, 'Stitcher': 0.242, 'Vulcano': 0.22,
    'Kettle': 0.216, 'Burletta': 0.215, 'Torrente': 0.20, 'Rattler': 0.197,
    'Tempest': 0.191, 'Venator': 0.161, 'Osprey': 0.155, 'Ferro': 0.115,
    'Hairpin': 0.099, 'Arpeggio': 0.095, 'Renegade': 0.072, 'Bettina': 0.06,
    'Anvil': 0.058, 'Aphelion': 0.02, 'Equalizer': 0.006, 'Hullcracker': 0.003,
  },
  _classRates: {
    Shotgun: 0.25, SMG: 0.28, LMG: 0.20, AssaultRifle: 0.19,
    BattleRifle: 0.07, Sniper: 0.10, HandCannon: 0.06, Pistol: 0.16,
    Launcher: 0.05, Special: 0.05,
  },
  _analysisDate: '2026-03-18',
  _sampleSize: '~17-22M rounds/day, 27 days',
};

const ROMAN = ['I','II','III','IV','V','VI','VII','VIII'];
function toRoman(q) { return ROMAN[q] || String(q); }
const RARITY_MAP = {
  '01Common':    { name: 'Common',    color: '#b0b0b0', order: 1 },
  '02Uncommon':  { name: 'Uncommon',  color: '#4caf50', order: 2 },
  '03Rare':      { name: 'Rare',      color: '#4fc3f7', order: 3 },
  '04Epic':      { name: 'Epic',      color: '#ba68c8', order: 4 },
  '05Legendary': { name: 'Legendary', color: '#ffd740', order: 5 },
};
function rarityInfo(tag) { return RARITY_MAP[tag] || { name: tag || 'Unknown', color: 'var(--muted)', order: 0 }; }
function rarityBadge(tag) { if (!tag) return ''; const r = rarityInfo(tag); return `<span class="badge" style="background:${r.color}22;border:1px solid ${r.color};color:${r.color}">${r.name}</span>`; }
function coinBadge(val) { if (val == null) return ''; return `<span class="badge" style="background:rgba(255,215,0,.12);border:1px solid rgba(255,215,0,.4);color:#ffd700"> ${val.toLocaleString()}</span>`; }
/* Get coin value for an item at a given quality level.
   Weapons have _coinValues[] (per-quality). Mods/shields have flat _coinValue. */
function getCoinValue(item, q) {
  if (item._coinValues) return item._coinValues[q] ?? item._coinValues.find(v => v != null) ?? null;
  return item._coinValue ?? null;
}

/* ── Shared filter-row helpers ── */
function buildFilterRow(label, actions, contentHTML) {
  let h = `<div class="filter-group"><span class="filter-group-label">${label}</span>`;
  h += '<div class="filter-actions">';
  for (const a of actions) {
    if (a.hidden) { h += `<button class="filter-action" style="visibility:hidden">${a.text || 'All'}</button>`; continue; }
    let attrs = a.action ? ` data-action="${a.action}"` : '';
    if (a.dataAttrs) for (const [k, v] of Object.entries(a.dataAttrs)) attrs += ` data-${k}="${v}"`;
    h += `<button class="filter-action"${attrs}>${a.text}</button>`;
  }
  h += '</div>';
  h += contentHTML;
  h += '</div>';
  return h;
}
function buildPillHTML(text, { active, dataAttrs, dotColor } = {}) {
  let attrs = '';
  if (dataAttrs) for (const [k, v] of Object.entries(dataAttrs)) attrs += ` data-${k}="${v}"`;
  const dot = dotColor ? `<span class="pill-dot" style="background:${dotColor}"></span>` : '';
  return `<div class="filter-pill${active ? ' active' : ''}"${attrs}>${dot}${text}</div>`;
}

/* ════════════════════════════════════════════════════════════════
   SHIELD HELPERS
   ════════════════════════════════════════════════════════════════ */
function getActiveShield() {
  if (state.activeShield === 'none') return null;
  return state.shields.find(s => s.Name === state.activeShield) || null;
}

function getShieldStats(shield, q) {
  if (!shield) return { totalHP: 0, mitigation: 0 };
  q = Math.min(q || 0, (shield.qualityTiers || []).length - 1);
  const tier = shield.qualityTiers[q] || { armorPerPlate: shield.BaseArmorPerPlate, damageMitigation: shield.BaseDamageMitigation };
  return {
    totalHP: tier.armorPerPlate * shield.MaxArmorPlates,
    mitigation: tier.damageMitigation,
  };
}

/* ════════════════════════════════════════════════════════════════
   MOD HELPERS
   ════════════════════════════════════════════════════════════════ */

/** Formula from PioneerStatModifier.cpp: (Base + Add) * max(AddMult, 0) * Mult */
function applyModStat(base, add, addMult, mult) {
  return (base + add) * Math.max(addMult, 0) * mult;
}

/** Resolve a map of { slotType: modName } to active mod objects */
function resolveActiveMods(slotSelections) {
  if (!state.mods.length || !slotSelections) return [];
  const active = [];
  for (const modName of Object.values(slotSelections)) {
    if (!modName) continue;
    const mod = state.mods.find(m => m.Name === modName);
    if (mod) active.push(mod);
  }
  return active;
}

/**
 * Build a virtual weapon with all active mod deltas pre-applied to every quality tier.
 * Uses CombineWith semantics (matching the game's mod stacking):
 *   Add values sum, AddMult values add (shifted by -1 from default), Mult values multiply.
 * Returns the original weapon unchanged when no mods are active.
 */
/* [Tencent] WumingHan -BEGIN: Monthly pass broken-usable weapon variant
   The UE export writes BU_* = quality 0 stats with the broken-usable debuff applied
   (DA_MonthlyPassBrokenUsable_Entrophy). The debuff is a pure multiplier in game
   (FWeaponStatModifier.ModifierMultiply), so BU / Q0 is applied to every tier and on top of mods. */
const BROKEN_USABLE_STAT_DEFS = [
  { tierKey: 'damage',         suffix: 'Damage',         base: 'BaseDamage',        bu: 'BU_Damage' },
  { tierKey: 'fireRate',       suffix: 'FireRate_RPM',   base: 'BaseFireRate_RPM',  bu: 'BU_FireRate_RPM' },
  { tierKey: 'reloadTime',     suffix: 'ReloadTime_s',   base: 'BaseReloadTime_s',  bu: 'BU_ReloadTime_s' },
  { tierKey: 'clipSize',       suffix: 'ClipSize',       base: 'BaseClipSize',      bu: 'BU_ClipSize' },
  { tierKey: 'horizRecoil',    suffix: 'HorizRecoil',    base: 'HorizRecoil',       bu: 'BU_HorizRecoil' },
  { tierKey: 'vertRecoil',     suffix: 'VertRecoil',     base: 'VertRecoil',        bu: 'BU_VertRecoil' },
  { tierKey: 'baseDisp',       suffix: 'BaseDisp',       base: 'BaseDisp',          bu: 'BU_BaseDisp' },
  { tierKey: 'dispGain',       suffix: 'DispGain',       base: 'DispGain',          bu: 'BU_DispGain' },
  { tierKey: 'dispMax',        suffix: 'DispMax',        base: 'DispMax',           bu: 'BU_DispMax' },
  { tierKey: 'dispRecovSpeed', suffix: 'DispRecovSpeed', base: 'DispRecovSpeed',    bu: 'BU_DispRecovSpeed' },
  { tierKey: 'zoomSpeed',      suffix: 'ZoomSpeed',      base: 'ZoomSpeed',         bu: 'BU_ZoomSpeed' },
];

/** Multiplier BU / Q0 for one stat (1 when either side is missing or zero). */
function getBrokenUsableRatio(w, def) {
  const q0 = w['Q0_' + def.suffix] > 0 ? w['Q0_' + def.suffix] : w[def.base];
  const bu = w[def.bu];
  if (!(q0 > 0) || !(bu > 0)) return 1;
  return bu / q0;
}

/** Returns a new weapon object that behaves like the weapon while broken-usable (never mutates w).
 *  Works on base or modded weapons; returns w unchanged when the CSV has no broken-usable data. */
function makeBrokenUsableWeapon(w) {
  if (!w || !w._hasBrokenUsable || w._brokenUsable) return w;
  const ratios = {};
  for (const def of BROKEN_USABLE_STAT_DEFS) ratios[def.tierKey] = getBrokenUsableRatio(w, def);
  const variant = { ...w };
  variant._brokenUsable = true;
  variant._breakJamS = w.BU_BreakJam_s || 0;
  variant.DisplayName = displayName(w) + ' (Broken-usable)';
  for (const def of BROKEN_USABLE_STAT_DEFS) {
    if (variant[def.base] != null && ratios[def.tierKey] !== 1) {
      variant[def.base] = def.tierKey === 'clipSize' ? Math.ceil(variant[def.base] * ratios[def.tierKey]) : variant[def.base] * ratios[def.tierKey];
    }
  }
  if (w.BU_ARCArmorDmgMult > 0) variant.AIArmorDmgMult = w.BU_ARCArmorDmgMult;
  variant.qualityTiers = (w.qualityTiers || []).map(tier => {
    const t = { ...tier };
    for (const def of BROKEN_USABLE_STAT_DEFS) {
      const r = ratios[def.tierKey];
      if (r === 1 || t[def.tierKey] == null) continue;
      t[def.tierKey] = def.tierKey === 'clipSize' ? Math.ceil(t[def.tierKey] * r) : t[def.tierKey] * r;
    }
    return t;
  });
  return variant;
}
/* [Tencent] WumingHan -END: */

function buildModdedWeapon(w, activeMods) {
  if (!activeMods || activeMods.length === 0) return w;
  // Shallow copy: only the top-level weapon object is cloned. Nested objects like
  // `_falloff`, `_multiShotRings`, and `qualityTiers` (when not overwritten below)
  // are shared by reference with the original in state.weapons. Mutating these on
  // a modded result would silently mutate the base weapon — callers must not.
  const modded = { ...w };

  // Accumulate combined deltas across all active mods
  // Helper: accumulate Add/AddMult/Mult for a stat across all mods
  const acc = (prefix) => {
    let add = 0, am = 1, m = 1;
    for (const mod of activeMods) {
      add += (mod[prefix+'_Add']||0);
      am  += (mod[prefix+'_AddMult']||1) - 1;
      m   *= (mod[prefix+'_Mult']||1);
    }
    return { add, am, m };
  };
  const c = {
    Dmg: acc('Dmg'), FR: acc('FireRate'), CS: acc('ClipSize'), RL: acc('ReloadTime'),
    CD: acc('CooldownTime'), BR: acc('BurnRate'), ET: acc('EquipTime'), UT: acc('UnequipTime'), ZS: acc('ZoomSpeed'),
    // Recoil
    HR: acc('HorizRecoil'), VR: acc('VertRecoil'), RR: acc('RecoilRecov'),
    ZRG: acc('ZoomRecoilGain'), ZRRS: acc('ZoomRecoilRecovScale'), RRD: acc('RecoilRecovDelay'),
    // Dispersion
    BD: acc('BaseDisp'), DG: acc('DispGain'), DM: acc('DispMax'), DRS: acc('DispRecovSpeed'),
    VD: acc('VelocDisp'), VDR: acc('VelocDispRecov'), ZDS: acc('ZoomDispScale'), ZDRS: acc('ZoomDispRecovScale'),
    // Misc
    CDM: acc('CritDmgMult'),
  };
  const a = (stat, base) => applyModStat(base, stat.add, stat.am, stat.m);

  // Apply to each quality tier
  modded.qualityTiers = (w.qualityTiers || []).map(tier => ({
    ...tier,
    damage:      a(c.Dmg, tier.damage),
    fireRate:    a(c.FR,  tier.fireRate),
    clipSize:    Math.ceil(a(c.CS, tier.clipSize)),
    reloadTime:  a(c.RL,  tier.reloadTime),
    cooldownTime:a(c.CD,  tier.cooldownTime),
    equipTime:   a(c.ET,  tier.equipTime),
    unequipTime: a(c.UT,  tier.unequipTime),
    // Recoil
    horizRecoil:          a(c.HR,   tier.horizRecoil          || w.HorizRecoil          || 1),
    vertRecoil:           a(c.VR,   tier.vertRecoil           || w.VertRecoil           || 1),
    recoilRecov:          a(c.RR,   tier.recoilRecov          || w.RecoilRecov          || 0),
    zoomRecoilGain:       a(c.ZRG,  tier.zoomRecoilGain       || w.ZoomRecoilGain       || 0),
    zoomRecoilRecovScale: a(c.ZRRS, tier.zoomRecoilRecovScale || w.ZoomRecoilRecovScale || 0),
    recoilRecovDelay:     a(c.RRD,  tier.recoilRecovDelay     || w.RecoilRecovDelay     || 0),
    // Dispersion
    baseDisp:             a(c.BD,   tier.baseDisp             || w.BaseDisp             || 0),
    dispGain:             a(c.DG,   tier.dispGain             || w.DispGain             || 0),
    dispMax:              a(c.DM,   tier.dispMax              || w.DispMax              || 0),
    dispRecovSpeed:       a(c.DRS,  tier.dispRecovSpeed       || w.DispRecovSpeed       || 0),
    velocDisp:            a(c.VD,   tier.velocDisp            || w.VelocDisp            || 0),
    velocDispRecov:       a(c.VDR,  tier.velocDispRecov       || w.VelocDispRecov       || 0),
    zoomDispScale:        a(c.ZDS,  tier.zoomDispScale        || w.ZoomDispScale        || 0),
    zoomDispRecovScale:   a(c.ZDRS, tier.zoomDispRecovScale   || w.ZoomDispRecovScale   || 0),
  }));

  // Also update base stat fields (used by getStats fallback path)
  modded.BaseDamage       = a(c.Dmg, w.BaseDamage);
  modded.BaseFireRate_RPM = a(c.FR,  w.BaseFireRate_RPM);
  modded.BaseClipSize     = Math.ceil(a(c.CS, w.BaseClipSize));
  modded.BaseReloadTime_s = a(c.RL,  w.BaseReloadTime_s);
  modded.BaseBurnRate     = a(c.BR,  w.BaseBurnRate);
  modded.EquipTime_s      = a(c.ET,  w.EquipTime_s);
  modded.UnequipTime_s    = a(c.UT,  w.UnequipTime_s);

  // Recoil properties
  modded.HorizRecoil           = a(c.HR,   w.HorizRecoil || 0);
  modded.VertRecoil            = a(c.VR,   w.VertRecoil || 0);
  modded.RecoilRecov           = a(c.RR,   w.RecoilRecov || 0);
  modded.ZoomRecoilGain        = a(c.ZRG,  w.ZoomRecoilGain || 0);
  modded.ZoomRecoilRecovScale  = a(c.ZRRS, w.ZoomRecoilRecovScale || 0);
  modded.RecoilRecovDelay      = a(c.RRD,  w.RecoilRecovDelay || 0);

  // Dispersion properties
  modded.BaseDisp              = a(c.BD,   w.BaseDisp || 0);
  modded.DispGain              = a(c.DG,   w.DispGain || 0);
  modded.DispMax               = a(c.DM,   w.DispMax || 0);
  modded.DispRecovSpeed        = a(c.DRS,  w.DispRecovSpeed || 0);
  modded.VelocDisp             = a(c.VD,   w.VelocDisp || 0);
  modded.VelocDispRecov        = a(c.VDR,  w.VelocDispRecov || 0);
  modded.ZoomDispScale         = a(c.ZDS,  w.ZoomDispScale || 0);
  modded.ZoomDispRecovScale    = a(c.ZDRS, w.ZoomDispRecovScale || 0);

  // Crit multiplier
  modded.CriticalDamageMultiplier = a(c.CDM, w.CriticalDamageMultiplier || 1);

  return modded;
}

/* ════════════════════════════════════════════════════════════════
   MOD SCENARIO HELPERS
   ════════════════════════════════════════════════════════════════ */

/**
 * Returns an estimated accuracy bonus (%) from equipped mods, relative to the user's base slider.
 * Based on compound recoil and spread reduction factors from the mod stats.
 * Positive = accuracy improvement, negative = penalty.
 * @param {object[]} activeMods - resolved mod objects
 * @param {object} opts
 * @param {boolean} [opts.ads=false] - whether ADS multipliers should be included
 */
function computeModAccuracyBonus(activeMods, { ads = false, breakdown = false } = {}) {
  if (!activeMods.length) return breakdown ? { bonus: 0, recoilFactor: 1, spreadFactor: 1, combined: 1, hRecoil: 1, vRecoil: 1, bDisp: 1, dGain: 1, dMax: 1 } : 0;
  let hRecoil = 1, vRecoil = 1, bDisp = 1, dGain = 1, dMax = 1;
  for (const mod of activeMods) {
    hRecoil *= (mod.HorizRecoil_AddMult ?? 1) * (mod.HorizRecoil_Mult ?? 1);
    vRecoil *= (mod.VertRecoil_AddMult  ?? 1) * (mod.VertRecoil_Mult  ?? 1);
    bDisp   *= (mod.BaseDisp_AddMult    ?? 1) * (mod.BaseDisp_Mult    ?? 1);
    dGain   *= (mod.DispGain_AddMult    ?? 1) * (mod.DispGain_Mult    ?? 1);
    dMax    *= (mod.DispMax_AddMult     ?? 1) * (mod.DispMax_Mult     ?? 1);
    if (ads) {
      // ADS zoom reduces both recoil and dispersion on top of hipfire mods
      hRecoil *= (mod.ZoomRecoilGain_AddMult ?? 1) * (mod.ZoomRecoilGain_Mult ?? 1);
      vRecoil *= (mod.ZoomRecoilGain_AddMult ?? 1) * (mod.ZoomRecoilGain_Mult ?? 1);
      bDisp   *= (mod.ZoomDispScale_AddMult  ?? 1) * (mod.ZoomDispScale_Mult  ?? 1);
      dGain   *= (mod.ZoomDispScale_AddMult  ?? 1) * (mod.ZoomDispScale_Mult  ?? 1);
    }
  }
  // Recoil dimension: average of H and V (factor < 1 = less recoil = better accuracy)
  const recoilFactor = (hRecoil + vRecoil) / 2;
  // Spread dimension: weighted — gain dominates sustained fire accuracy
  const spreadFactor = bDisp * 0.25 + dGain * 0.45 + dMax * 0.30;
  // Geometric mean of the two dimensions
  const combined = Math.sqrt(recoilFactor * spreadFactor);
  // combined < 1 → accuracy improved; convert to a +% bonus on the slider
  if (combined <= 0) return breakdown ? { bonus: 0, recoilFactor, spreadFactor, combined, hRecoil, vRecoil, bDisp, dGain, dMax } : 0;
  const bonus = (1 / combined - 1) * 100;
  if (breakdown) return { bonus, recoilFactor, spreadFactor, combined, hRecoil, vRecoil, bDisp, dGain, dMax };
  return bonus;
}

/**
 * Builds a pipeline array for the stat card progression chain.
 * Stages: Base (Q0, no mods) → Quality Qn (no mods) → Final (Qn + mods + scenario)
 * Returns null when fewer than 2 stages have a meaningful delta (< 0.5% threshold).
 * opts: { higherBetter:bool, fmtFn:function, modCount:int, qLabel:string }
 */
function buildPipeline(baseVal, qVal, finalVal, { higherBetter=true, fmtFn=null, modCount=0, qLabel='Tier I' }={}) {
  if (fmtFn === null) fmtFn = v => fmt(v, 0);
  const THRESH = 0.005; // suppress stage if relative delta < 0.5%
  const stages = [];
  stages.push({ label: 'Base', val: baseVal });
  // Stage 1: Quality tier (only if meaningfully different from base)
  const qDelta = baseVal !== 0 ? Math.abs(qVal - baseVal) / Math.abs(baseVal) : 0;
  if (qDelta >= THRESH) {
    const better = higherBetter ? (qVal > baseVal) : (qVal < baseVal);
    stages.push({ label: qLabel, val: qVal, color: better ? 'var(--green)' : '#f87171' });
  }
  // Stage 2: Final (mods + range), compared against quality tier (or base if quality was suppressed)
  const refForFinal = stages.length > 1 ? qVal : baseVal;
  const fDelta = refForFinal !== 0 ? Math.abs(finalVal - refForFinal) / Math.abs(refForFinal) : 0;
  if (fDelta >= THRESH) {
    const better = higherBetter ? (finalVal > refForFinal) : (finalVal < refForFinal);
    const modStr = modCount > 0 ? `♦${modCount}` : 'Scen.';
    stages.push({ label: modStr, val: finalVal, color: better ? 'var(--green)' : '#f87171' });
  }
  if (stages.length < 2) return null;
  return stages.map(s => ({ ...s, fmtVal: fmtFn(s.val) }));
}

/**
 * Renders a pipeline array as a compact single-line delta annotation.
 * Each stage after Base contributes one "+21.5% QIII" part; parts are joined with " · ".
 * Example: "+21.5% QIII · +14.2% ♦2"
 */
function renderPipeline(stages) {
  if (!stages || stages.length < 2) return '';
  const parts = [];
  for (let i = 1; i < stages.length; i++) {
    const prev = stages[i - 1].val;
    const curr = stages[i].val;
    const color = stages[i].color || 'var(--text)';
    const pct = (prev !== 0 && isFinite(prev) && isFinite(curr))
      ? ((curr - prev) / Math.abs(prev)) * 100 : 0;
    const sign = pct > 0 ? '+' : '';
    parts.push(`<span style="color:${color}">${sign}${fmt(pct, 1)}% ${stages[i].label}</span>`);
  }
  return `<div class="pip-ann">${parts.join('<span style="color:var(--muted)"> · </span>')}</div>`;
}

/* ════════════════════════════════════════════════════════════════
   DERIVED METRICS
   ════════════════════════════════════════════════════════════════ */
function getStats(w, q) {
  q = Math.min(q || 0, (w.qualityTiers || []).length - 1);
  if (w.qualityTiers && w.qualityTiers[q]) return w.qualityTiers[q];
  return { damage: w.BaseDamage, fireRate: w.BaseFireRate_RPM, clipSize: w.BaseClipSize, reloadTime: w.BaseReloadTime_s, cooldownTime: w.BaseCooldownTime_s, equipTime: w.EquipTime_s, unequipTime: w.UnequipTime_s };
}

/**
 * Effective reload time accounting for looping reloads.
 * Standard weapons:  returns s.reloadTime (BaseReloadTime_s at tier)
 * Looping weapons:   EntryTime + ceil(clipSize / amtPerLoop) * LoopTime + ExitTime
 *
 * @param {object}  w - weapon object
 * @param {number}  q - quality tier
 * @param {number} [roundsToLoad] - how many rounds to load; defaults to full clip (empty-to-full)
 * @returns {number} reload time in seconds
 */
function getEffectiveReloadTime(w, q, roundsToLoad) {
  if (!w.LoopingReloads) {
    const s = getStats(w, q);
    return s.reloadTime;
  }
  const s = getStats(w, q);
  const entry = w.LoopingReloadEntryTime || 0;
  const loop  = w.LoopingReloadLoopTime  || 0;
  const exit  = w.LoopingReloadExitTime  || 0;
  // Quality tier can modify the amount loaded per loop
  const amtPerLoop = Math.max((s.loopReloadAmt != null ? s.loopReloadAmt : w.LoopingReloadBaseAmount) || 1, 1);
  const rounds = roundsToLoad != null ? roundsToLoad : s.clipSize;
  const loops  = Math.ceil(rounds / amtPerLoop);
  return entry + loops * loop + exit;
}

/** Falloff curve summary: returns { startCm, endCm, retention } or null if no curve.
 *  startCm = distance where multiplier first drops below 1.0
 *  endCm = distance where multiplier reaches its minimum/plateau
 *  retention = final multiplier (0-1) */
function getFalloffSummary(w) {
  if (!w._falloff || !w._falloff.hasCurve) return null;
  const { distances, multipliers } = w._falloff;
  if (!distances.length) return null;
  let startCm = null, endCm = distances[distances.length - 1], retention = multipliers[multipliers.length - 1];
  // Find where multiplier first drops below ~1.0
  for (let i = 0; i < multipliers.length; i++) {
    if (multipliers[i] < 0.999) { startCm = distances[i]; break; }
    if (i < multipliers.length - 1 && multipliers[i + 1] < multipliers[i]) { startCm = distances[i]; break; }
  }
  if (startCm == null) return null; // flat curve, no falloff
  // Find where multiplier plateaus (stops decreasing meaningfully)
  for (let i = multipliers.length - 1; i > 0; i--) {
    if (Math.abs(multipliers[i] - multipliers[i - 1]) > 0.005) { endCm = distances[i]; retention = multipliers[i]; break; }
  }
  return { startCm, endCm, retention };
}

/** Get damage falloff multiplier at a given distance (cm). Linear interpolation between sampled curve points. */
function getFalloffMultiplier(w, distanceCm) {
  if (!w._falloff || !w._falloff.hasCurve) return 1.0;
  const { distances, multipliers } = w._falloff;
  if (!distances.length) return 1.0;
  if (distanceCm <= distances[0]) return multipliers[0];
  if (distanceCm >= distances[distances.length - 1]) return multipliers[multipliers.length - 1];
  for (let i = 0; i < distances.length - 1; i++) {
    if (distanceCm >= distances[i] && distanceCm <= distances[i + 1]) {
      const t = (distanceCm - distances[i]) / (distances[i + 1] - distances[i]);
      return multipliers[i] + t * (multipliers[i + 1] - multipliers[i]);
    }
  }
  return 1.0;
}
function calcDPS(w, q) {
  const s = getStats(w, q), dmgShot = getBlendedDamagePerShot(w, q);
  if (s.fireRate <= 0) return 0;
  if (w.FiringMode === 'Burst' || w.FiringMode === 'BoltAction') {
    const bs = w.BurstSize || 1, burstDmg = dmgShot * bs;
    const burstTime = (bs - 1) * (60 / s.fireRate) + (s.cooldownTime || 0.001);
    return burstTime > 0 ? burstDmg / burstTime : 0;
  }
  return (dmgShot * s.fireRate) / 60;
}
function calcSustainedDPS(w, q) {
  const dmgMag = calcDmgPerMag(w, q), magDur = calcMagDur(w, q);
  const reload = getEffectiveReloadTime(w, q);
  return (magDur + reload) > 0 ? dmgMag / (magDur + reload) : 0;
}
function calcTTK(w, hp, q) {
  const s = getStats(w, q), dmgShot = getBlendedDamagePerShot(w, q);
  if (dmgShot <= 0) return Infinity;
  if (hp <= 0) return 0;
  if (s.fireRate <= 0) return Infinity;
  const shots = Math.ceil(hp / dmgShot), tps = 60 / s.fireRate;
  if (w.FiringMode === 'Burst' || w.FiringMode === 'BoltAction') {
    const bs = w.BurstSize || 1;
    const fullBursts = Math.floor((shots - 1) / bs); // completed bursts before the killing shot
    const shotsInLastBurst = shots - fullBursts * bs; // shots fired in the final (possibly partial) burst
    // Full bursts: each is (bs-1)*tps internal + cooldown gap. Final burst: (shotsInLastBurst-1)*tps internal, no trailing cooldown.
    return fullBursts * ((bs - 1) * tps + (s.cooldownTime || 0)) + (shotsInLastBurst - 1) * tps;
  }
  return (shots - 1) * tps;
}
function calcBurstDmg(w, q) { return getBlendedDamagePerShot(w, q) * (w.BurstSize || 1); }
function calcDmgPerMag(w, q) { const s = getStats(w, q); return getBlendedDamagePerShot(w, q) * s.clipSize; }
function calcMagDur(w, q) {
  const s = getStats(w, q);
  if (s.fireRate <= 0) return 0;
  const bs = w.BurstSize || 1;
  if ((w.FiringMode === 'Burst' || w.FiringMode === 'BoltAction') && bs > 1 && s.cooldownTime > 0) {
    // Burst weapons: each burst is (bs-1) inter-shot gaps + cooldown, for ceil(clipSize/bs) bursts
    // Last burst has no trailing cooldown
    const tps = 60 / s.fireRate;
    const numBursts = Math.ceil(s.clipSize / bs);
    const burstInternalTime = (bs - 1) * tps;
    return numBursts * burstInternalTime + (numBursts - 1) * s.cooldownTime;
  }
  return (s.clipSize - 1) / (s.fireRate / 60);
}
function calcResponsiveness(w, q) { const s = getStats(w, q), d = s.equipTime + (s.fireRate > 0 ? 60/s.fireRate : 1); return d > 0 ? 1/d : 0; }

/**
 * Unified shield-aware TTK simulation with no spillover.
 * When shield breaks, excess mitigated damage is lost -- next shot hits HP at full damage.
 * @param {object} w - weapon object
 * @param {number} playerHP - target health (Infinity = shield-break-only)
 * @param {number} shieldHP - shield health
 * @param {number} mitigation - shield damage mitigation (0-1)
 * @param {number} q - quality level
 * @param {object} [opts] - options
 * @param {boolean} [opts.headshot=false] - if true, use crit damage for HP phase
 * @returns {number} time to kill in seconds
 */
// Track once-per-session that the safety cap fired. Per-function flags so a TTK cap warn
// doesn't suppress an STK cap warn (different code paths, different diagnostics).
let _shieldedSimTTKCapWarned = false;
let _shieldedSimSTKCapWarned = false;
function _simulateShieldedTTK(w, playerHP, shieldHP, mitigation, q, { headshot = false } = {}) {
  if (shieldHP <= 0 && mitigation <= 0) {
    if (playerHP === Infinity) return Infinity;
    return headshot ? calcHeadshotTTK(w, playerHP, q) : calcTTK(w, playerHP, q);
  }
  const s = getStats(w, q), proj = w.ProjectilesPerShot || 1;
  const bodyDmgShot = s.damage * proj;       // always body for shield phase
  const hpDmgShot = headshot ? bodyDmgShot * getCritMult(w) : getBlendedDamagePerShot(w, q);
  if (bodyDmgShot <= 0) return Infinity;
  const tps = s.fireRate > 0 ? 60 / s.fireRate : 1;
  const bs = w.BurstSize || 1;
  const isBurst = w.FiringMode === 'Burst' || w.FiringMode === 'BoltAction';

  let remainShield = shieldHP, remainHP = playerHP === Infinity ? 1 : playerHP, shots = 0, time = 0;
  let shotsInBurst = 0;
  const shieldOnly = (playerHP === Infinity); // only breaking shield

  if (mitigation >= 1 && shieldHP > 0) return Infinity; // shield is immune

  while (shieldOnly ? remainShield > 0 : remainHP > 0) {
    if (remainShield > 0) {
      const mitigatedDmg = bodyDmgShot * (1 - mitigation);
      remainShield = Math.max(0, remainShield - mitigatedDmg);
      // No spillover: if shield breaks, excess is lost
    } else {
      remainHP -= hpDmgShot;
    }
    shots++;
    if (shots > 1) {
      if (isBurst) {
        shotsInBurst++;
        if (shotsInBurst >= bs) { time += s.cooldownTime || 0; shotsInBurst = 0; }
        else { time += tps; }
      } else {
        time += tps;
      }
    }
    if (shots > 10000) {
      if (!_shieldedSimTTKCapWarned) {
        _shieldedSimTTKCapWarned = true;
        console.warn('_simulateShieldedTTK: 10k-shot safety cap fired (weapon=' + (w.Name || '?')
          + ' mitigation=' + mitigation + ' bodyDmgShot=' + bodyDmgShot + '); returning Infinity');
      }
      return Infinity;
    }
  }
  return time;
}
function calcShieldedTTK(w, playerHP, shieldHP, mitigation, q) { return _simulateShieldedTTK(w, playerHP, shieldHP, mitigation, q); }
function calcHeadshotShieldedTTK(w, playerHP, shieldHP, mitigation, q) { return _simulateShieldedTTK(w, playerHP, shieldHP, mitigation, q, { headshot: true }); }

/**
 * Unified shield-aware shots-to-kill simulation.
 * @param {object} w - weapon object
 * @param {number} playerHP - target health (Infinity = shield-break-only)
 * @param {number} shieldHP - shield health
 * @param {number} mitigation - shield damage mitigation (0-1)
 * @param {number} q - quality level
 * @param {object} [opts] - options
 * @param {boolean} [opts.headshot=false] - if true, use crit damage for HP phase
 * @returns {number} shots to kill
 */
function _simulateShieldedSTK(w, playerHP, shieldHP, mitigation, q, { headshot = false } = {}) {
  const s = getStats(w, q), proj = w.ProjectilesPerShot || 1;
  const bodyDmgShot = s.damage * proj;       // body for shield phase
  const hpDmgShot = headshot ? bodyDmgShot * getCritMult(w) : getBlendedDamagePerShot(w, q);
  if (shieldHP <= 0 && mitigation <= 0) {
    if (playerHP === Infinity) return Infinity;
    return hpDmgShot > 0 ? Math.ceil(playerHP / hpDmgShot) : Infinity;
  }
  if (bodyDmgShot <= 0) return Infinity;
  if (mitigation >= 1 && shieldHP > 0) return Infinity; // shield is immune (mirrors _simulateShieldedTTK)
  // Shield-break-only mode: if playerHP is Infinity, just count shots to break shield
  if (playerHP === Infinity) {
    const mitigatedDmg = bodyDmgShot * (1 - mitigation);
    if (mitigatedDmg <= 0) return Infinity;
    return Math.ceil(shieldHP / mitigatedDmg);
  }
  let remainShield = shieldHP, remainHP = playerHP, shots = 0;
  while (remainHP > 0) {
    if (remainShield > 0) {
      const mitigatedDmg = bodyDmgShot * (1 - mitigation);
      remainShield = Math.max(0, remainShield - mitigatedDmg);
    } else {
      remainHP -= hpDmgShot;
    }
    shots++;
    if (shots > 10000) {
      if (!_shieldedSimSTKCapWarned) {
        _shieldedSimSTKCapWarned = true;
        console.warn('_simulateShieldedSTK: 10k-shot safety cap fired (weapon=' + (w.Name || '?')
          + ' mitigation=' + mitigation + ' bodyDmgShot=' + bodyDmgShot + '); returning Infinity');
      }
      return Infinity;
    }
  }
  return shots;
}
function calcShotsToKill(w, playerHP, shieldHP, mitigation, q) { return _simulateShieldedSTK(w, playerHP, shieldHP, mitigation, q); }
function calcHeadshotSTK(w, playerHP, shieldHP, mitigation, q) { return _simulateShieldedSTK(w, playerHP, shieldHP, mitigation, q, { headshot: true }); }

function calcEffectiveDPS(w, playerHP, shieldHP, mitigation, q) {
  const ttk = calcShieldedTTK(w, playerHP, shieldHP, mitigation, q);
  if (ttk <= 0 || ttk === Infinity) return ttk === 0 ? Infinity : 0;
  return (playerHP + shieldHP) / ttk;
}

/** Player Max HP from settings */
function getPlayerHP() { return state.settings.playerMaxHP; }

/** Get TTK using active shield state */
function calcActiveTTK(w, hp, q) {
  const shield = getActiveShield();
  if (!shield) return calcTTK(w, hp, q);
  const ss = getShieldStats(shield, q);
  return calcShieldedTTK(w, hp, ss.totalHP, ss.mitigation, q);
}

function calcActiveSTK(w, hp, q) {
  const shield = getActiveShield();
  if (!shield) {
    const s = getStats(w, q), proj = w.ProjectilesPerShot || 1, dmgShot = s.damage * proj;
    return dmgShot > 0 ? Math.ceil(hp / dmgShot) : Infinity;
  }
  const ss = getShieldStats(shield, q);
  return calcShotsToKill(w, hp, ss.totalHP, ss.mitigation, q);
}

/** Engagement TTK: equip time + TTK (shield-aware) */
function calcETTK(w, hp, q) {
  const s = getStats(w, q);
  return s.equipTime + calcActiveTTK(w, hp, q);
}

/**
 * Weapon Accuracy Estimate — estimates a per-weapon hit rate from recoil & dispersion stats.
 * When passed a modded weapon (from buildModdedWeapon), includes mod effects on recoil/dispersion.
 * Uses the same weighted model as the mod accuracy bonus, normalized against the arsenal median.
 * Returns a value 0–1 representing estimated hit rate.
 *
 * Factors: HorizRecoil, VertRecoil (recoil magnitude), BaseDisp (first-shot cone),
 *          DispGain (cone growth per shot — weighted highest), DispMax (worst-case cone).
 * Higher recoil/dispersion → lower accuracy → longer theoretical TTK.
 * Includes equipped mod effects when a modded weapon object is provided.
 */
function calcWeaponInherentAccuracy(w, { ads = false } = {}) {
  // Collect stats, defaulting to 0 (perfectly accurate if no data)
  let hRecoil = w.HorizRecoil || 0;
  let vRecoil = w.VertRecoil || 0;
  let bDisp   = w.BaseDisp   || 0;
  let dGain   = w.DispGain   || 0;
  let dMax    = w.DispMax    || 0;

  // ADS: apply zoom multipliers to recoil and dispersion (tighter cone when aiming down sights)
  if (ads) {
    const zoomRecoilScale = w.ZoomRecoilGain || 1;  // multiplier on recoil when ADS
    const zoomDispScale   = w.ZoomDispScale  || 1;  // multiplier on dispersion when ADS
    hRecoil *= zoomRecoilScale;
    vRecoil *= zoomRecoilScale;
    bDisp   *= zoomDispScale;
    dGain   *= zoomDispScale;
    dMax    *= zoomDispScale;
  }

  // If the weapon has no recoil/dispersion data at all, return 1.0 (perfect)
  if (hRecoil === 0 && vRecoil === 0 && bDisp === 0 && dGain === 0 && dMax === 0) return 1.0;

  // Compute median values across the arsenal for normalization.
  // Separate caches for hipfire and ADS — ADS medians use ZoomDispScale/ZoomRecoilGain adjusted stats
  // so that ADS accuracy is relative to what other weapons achieve in ADS, not compared against hipfire.
  const cacheKey = ads ? '_cacheADS' : '_cacheHip';
  const cacheLenKey = ads ? '_cacheLenADS' : '_cacheLenHip';
  if (!calcWeaponInherentAccuracy[cacheKey] || calcWeaponInherentAccuracy[cacheLenKey] !== state.weapons.length) {
    const weps = state.weapons.filter(x => (x.HorizRecoil || 0) + (x.VertRecoil || 0) + (x.BaseDisp || 0) > 0);
    const med = arr => { const s = [...arr].sort((a,b) => a-b); return s.length ? s[Math.floor(s.length/2)] : 1; };
    if (ads) {
      // ADS medians: apply each weapon's own zoom scales before computing median
      calcWeaponInherentAccuracy[cacheKey] = {
        hRecoil: med(weps.map(x => (x.HorizRecoil || 0) * (x.ZoomRecoilGain || 1))),
        vRecoil: med(weps.map(x => (x.VertRecoil || 0) * (x.ZoomRecoilGain || 1))),
        bDisp:   med(weps.map(x => (x.BaseDisp || 0) * (x.ZoomDispScale || 1))),
        dGain:   med(weps.map(x => (x.DispGain || 0) * (x.ZoomDispScale || 1))),
        dMax:    med(weps.map(x => (x.DispMax || 0) * (x.ZoomDispScale || 1))),
      };
    } else {
      calcWeaponInherentAccuracy[cacheKey] = {
        hRecoil: med(weps.map(x => x.HorizRecoil || 0)),
        vRecoil: med(weps.map(x => x.VertRecoil || 0)),
        bDisp:   med(weps.map(x => x.BaseDisp || 0)),
        dGain:   med(weps.map(x => x.DispGain || 0)),
        dMax:    med(weps.map(x => x.DispMax || 0)),
      };
    }
    calcWeaponInherentAccuracy[cacheLenKey] = state.weapons.length;
  }
  const m = calcWeaponInherentAccuracy[cacheKey];

  // Normalize each stat against the median (1.0 = median weapon)
  const normH = m.hRecoil > 0 ? hRecoil / m.hRecoil : 1;
  const normV = m.vRecoil > 0 ? vRecoil / m.vRecoil : 1;
  const normBD = m.bDisp > 0 ? bDisp / m.bDisp : 1;
  const normDG = m.dGain > 0 ? dGain / m.dGain : 1;
  const normDM = m.dMax > 0 ? dMax / m.dMax : 1;

  // Recoil dimension: average of H and V (same model as mod accuracy)
  const recoilFactor = (normH + normV) / 2;
  // Spread dimension: weighted — DispGain dominates sustained fire accuracy
  const spreadFactor = normBD * 0.25 + normDG * 0.45 + normDM * 0.30;
  // Combined: geometric mean
  const combined = Math.sqrt(recoilFactor * spreadFactor);

  // Convert to a hit-rate estimate: median weapon gets ~0.5, better weapons get higher, worse get lower.
  // Clamp to [0.05, 1.0] to avoid division-by-zero downstream.
  // Formula: accuracy = 1 / (1 + (combined - 1) * 1.5)  — sigmoid-like scaling
  // At combined=1.0 (median): accuracy = 1/(1+0) = 1.0 → scaled to 0.5
  // At combined=0.5 (very accurate): accuracy = 1/(1-0.75) = 4.0 → clamped
  // At combined=2.0 (very inaccurate): accuracy = 1/(1+1.5) = 0.4 → scaled to 0.2
  const rawAcc = combined > 0 ? 1 / combined : 1;
  // Scale so median weapon ≈ 50% hit rate, with a floor and ceiling
  const accuracy = Math.min(1.0, Math.max(0.05, rawAcc * 0.5));
  return accuracy;
}

/** Theoretical TTK: accuracy-adjusted time to kill accounting for missed shots and reloads.
 *  Lower accuracy → more shots needed → may exceed magazine → reload cycles add time.
 *  Shield-aware: uses active shield selection for shots-to-kill calculation. */
function calcTheoreticalTTK(w, hp, q, { ads = false } = {}) {
  const s = getStats(w, q);
  if (s.fireRate <= 0 || s.damage <= 0) return Infinity;
  const acc = calcWeaponInherentAccuracy(w, { ads });
  if (acc <= 0) return Infinity;
  // Shots to kill at 100% accuracy (shield-aware)
  const stk = calcActiveSTK(w, hp, q);
  if (stk <= 0 || stk === Infinity) return stk === 0 ? 0 : Infinity;
  // Effective shots needed accounting for accuracy (more misses = more shots)
  const effShots = Math.ceil(stk / acc);
  // Time per shot (accounting for burst mechanics)
  const tps = 60 / s.fireRate;
  const bs = w.BurstSize || 1;
  const isBurst = w.FiringMode === 'Burst' || w.FiringMode === 'BoltAction';
  // Calculate firing time for N shots (may span multiple magazines)
  const reload = getEffectiveReloadTime(w, q);
  const clipSize = s.clipSize;
  if (effShots <= clipSize) {
    // Fits in one magazine — pure firing time
    if (isBurst && bs > 1) {
      const burstsNeeded = Math.ceil(effShots / bs);
      return (bs - 1) * tps + (burstsNeeded - 1) * ((bs - 1) * tps + (s.cooldownTime || 0));
    }
    return (effShots - 1) * tps;
  }
  // Spans multiple magazines — add reload cycles
  const fullMags = Math.floor(effShots / clipSize);
  const remainder = effShots - fullMags * clipSize;
  const magDur = calcMagDur(w, q);
  // Full mag firing + reload for each full magazine, plus partial final mag
  let time = fullMags * (magDur + reload);
  if (remainder > 0) {
    if (isBurst && bs > 1) {
      const burstsRem = Math.ceil(remainder / bs);
      time += (bs - 1) * tps + (burstsRem - 1) * ((bs - 1) * tps + (s.cooldownTime || 0));
    } else {
      time += (remainder - 1) * tps;
    }
  } else {
    // Exactly fills magazines — subtract the last reload (kill happens on last shot of last mag)
    time -= reload;
  }
  return time;
}

/** Magazine Forgiveness: clipSize / shots-to-kill (>1 = can miss shots) */
function calcMagForgiveness(w, hp, q) {
  const s = getStats(w, q);
  const stk = calcActiveSTK(w, hp, q);
  return stk > 0 && stk < Infinity ? s.clipSize / stk : 0;
}

/** Shield Penalty: % TTK increase from a specific shield */
function calcShieldPenalty(w, shield, q) {
  const baseTTK = calcTTK(w, getPlayerHP(), q);
  if (baseTTK <= 0 || baseTTK === Infinity) return 0;
  const ss = getShieldStats(shield, q);
  const shTTK = calcShieldedTTK(w, getPlayerHP(), ss.totalHP, ss.mitigation, q);
  return shTTK < Infinity ? ((shTTK - baseTTK) / baseTTK) * 100 : Infinity;
}

/** Kills Per Magazine using active shield */
function calcKillsPerMag(w, hp, q) {
  const stk = calcActiveSTK(w, hp, q);
  const s = getStats(w, q);
  return stk > 0 && stk < Infinity ? Math.floor(s.clipSize / stk) : 0;
}

/** Ammo Economy: fraction of weapon lifetime consumed per kill */
function calcAmmoEconomy(w, hp, q) {
  const stk = calcActiveSTK(w, hp, q);
  const lifetime = w.BaseBurnRate > 0 ? 1 / w.BaseBurnRate : Infinity;
  return stk > 0 && stk < Infinity && lifetime < Infinity ? stk / lifetime : 0;
}

/* ════════════════════════════════════════════════════════════════
   CENTRALIZED HELPER CALCULATIONS
   Reduce inline duplication across tabs. Each function wraps a
   common calculation pattern that was previously copy-pasted.
   ════════════════════════════════════════════════════════════════ */

/** Body STK (no shield): simple ceil(HP / dmgPerShot) */
function calcBodySTK(w, hp, q) {
  const s = getStats(w, q), proj = w.ProjectilesPerShot || 1;
  const dmg = s.damage * proj;
  return dmg > 0 ? Math.ceil(hp / dmg) : Infinity;
}

/** Headshot STK (no shield): ceil(HP / (dmgPerShot × critMult)) */
function calcHeadshotBodySTK(w, hp, q) {
  const s = getStats(w, q), proj = w.ProjectilesPerShot || 1;
  const dmg = s.damage * proj * getCritMult(w);
  return dmg > 0 ? Math.ceil(hp / dmg) : Infinity;
}

/** Total raw damage needed to kill through a shield */
function calcTotalDmgToKill(playerHP, shieldHP, mitigation) {
  if (shieldHP <= 0) return playerHP;
  return shieldHP / (1 - mitigation) + playerHP;
}

/** Headshot sustained DPS: all-headshot damage per magazine ÷ cycle time */
function calcHeadshotSustainedDPS(w, q) {
  const s = getStats(w, q), proj = w.ProjectilesPerShot || 1;
  const cm = getCritMult(w);
  const hsDmgPerMag = s.damage * proj * cm * s.clipSize;
  const magDur = calcMagDur(w, q);
  const reload = getEffectiveReloadTime(w, q);
  const cycleDur = magDur + reload;
  return cm > 1 && cycleDur > 0 ? hsDmgPerMag / cycleDur : calcSustainedDPS(w, q);
}

/** Sustained TTK (body, with optional shield): totalDmgToKill ÷ sustainedDPS */
function calcSustainedTTK(w, hp, shieldHP, mitigation, q) {
  const sdps = calcSustainedDPS(w, q);
  if (sdps <= 0) return Infinity;
  const totalDmg = calcTotalDmgToKill(hp, shieldHP, mitigation);
  return totalDmg / sdps;
}

/** Headshot sustained TTK: shield phase body DPS, HP phase headshot DPS */
function calcHeadshotSustainedTTK(w, hp, shieldHP, mitigation, q) {
  const cm = getCritMult(w);
  if (cm <= 1) return calcSustainedTTK(w, hp, shieldHP, mitigation, q);
  const sdps = calcSustainedDPS(w, q);
  const hsSDPS = calcHeadshotSustainedDPS(w, q);
  if (hsSDPS <= 0) return Infinity;
  if (shieldHP > 0 && sdps > 0) {
    return shieldHP / ((1 - mitigation) * sdps) + hp / hsSDPS;
  }
  return hp / hsSDPS;
}

/* ════════════════════════════════════════════════════════════════
   HEADSHOT CALCULATIONS
   Headshot multiplier applies ONLY to HP damage (after shield breaks).
   Shield hits always use base damage with mitigation.
   ════════════════════════════════════════════════════════════════ */
function getCritMult(w) { return w.CriticalDamageMultiplier || 1; }

/** Blended damage per shot: body × (1 - hsRate) + headshot × hsRate.
 *  Returns bodyDmg when headshotHitRate is 0 (default). */
function getBlendedDamagePerShot(w, q) {
  const s = getStats(w, q), proj = w.ProjectilesPerShot || 1;
  const bodyDmg = s.damage * proj;
  const hsRate = state.settings.headshotHitRate / 100;
  if (hsRate <= 0) return bodyDmg;
  const hsDmg = bodyDmg * getCritMult(w);
  return bodyDmg * (1 - hsRate) + hsDmg * hsRate;
}

/** Headshot TTK (no shield): all shots hit head */
function calcHeadshotTTK(w, hp, q) {
  const s = getStats(w, q), proj = w.ProjectilesPerShot || 1;
  const dmgShot = s.damage * proj * getCritMult(w);
  if (dmgShot <= 0) return Infinity;
  if (hp <= 0) return 0;
  if (s.fireRate <= 0) return Infinity;
  const shots = Math.ceil(hp / dmgShot), tps = 60 / s.fireRate;
  if (w.FiringMode === 'Burst' || w.FiringMode === 'BoltAction') {
    const bs = w.BurstSize || 1;
    const fullBursts = Math.floor((shots - 1) / bs);
    const shotsInLastBurst = shots - fullBursts * bs;
    return fullBursts * ((bs - 1) * tps + (s.cooldownTime || 0)) + (shotsInLastBurst - 1) * tps;
  }
  return (shots - 1) * tps;
}

/** Headshot DPS: damage * critMult per shot */
function calcHeadshotDPS(w, q) {
  const s = getStats(w, q), proj = w.ProjectilesPerShot || 1, cm = getCritMult(w);
  if (w.FiringMode === 'Burst' || w.FiringMode === 'BoltAction') {
    const bs = w.BurstSize || 1, burstDmg = s.damage * proj * cm * bs;
    const burstTime = (bs - 1) * (60 / s.fireRate) + (s.cooldownTime || 0.001);
    return burstTime > 0 ? burstDmg / burstTime : 0;
  }
  return (s.damage * proj * cm * s.fireRate) / 60;
}

/* calcHeadshotShieldedTTK and calcHeadshotSTK are now thin wrappers
   defined above via _simulateShieldedTTK and _simulateShieldedSTK. */

/** Get headshot TTK using active shield state */
function calcActiveHeadshotTTK(w, hp, q) {
  const shield = getActiveShield();
  if (!shield) return calcHeadshotTTK(w, hp, q);
  const ss = getShieldStats(shield, q);
  return calcHeadshotShieldedTTK(w, hp, ss.totalHP, ss.mitigation, q);
}

/** Get headshot STK using active shield state */
function calcActiveHeadshotSTK(w, hp, q) {
  const shield = getActiveShield();
  if (!shield) {
    const s = getStats(w, q), proj = w.ProjectilesPerShot || 1;
    const critDmgShot = s.damage * proj * getCritMult(w);
    return critDmgShot > 0 ? Math.ceil(hp / critDmgShot) : Infinity;
  }
  const ss = getShieldStats(shield, q);
  return calcHeadshotSTK(w, hp, ss.totalHP, ss.mitigation, q);
}

/** Headshot Advantage: % TTK reduction when landing headshots (shield-aware) */
function calcHeadshotAdvantage(w, q, shieldHP, mitigation) {
  const bodyTTK = shieldHP > 0 ? calcShieldedTTK(w, getPlayerHP(), shieldHP, mitigation, q) : calcTTK(w, getPlayerHP(), q);
  const hsTTK = shieldHP > 0 ? calcHeadshotShieldedTTK(w, getPlayerHP(), shieldHP, mitigation, q) : calcHeadshotTTK(w, getPlayerHP(), q);
  if (bodyTTK <= 0 || bodyTTK === Infinity || hsTTK === Infinity) return 0;
  return ((bodyTTK - hsTTK) / bodyTTK) * 100;
}

const METRIC_DEFS = {
  // ── Damage Output ──
  dps:            { label: 'DPS', group: 'Damage Output', tip: 'Damage per second during sustained fire. For burst/bolt-action firearms: (damage \u00d7 burstSize) / burstCycleTime. For auto/single: (damage \u00d7 fireRate) / 60. Factors projectiles per shot and configurable headshot hit rate.', fn: (w,q) => calcDPS(w,q), higher: true },
  sustainedDps:   { label: 'Sustained DPS', group: 'Damage Output', tip: 'DPS averaged over full magazine + reload cycle: totalMagDamage / (magDuration + reloadTime). Represents realistic sustained output including downtime.', fn: (w,q) => calcSustainedDPS(w,q), higher: true },
  headshotDps:    { label: 'Headshot DPS', group: 'Damage Output', tip: 'DPS assuming every shot is a headshot (100% headshot rate \u00d7 crit multiplier).', fn: (w,q) => calcHeadshotDPS(w, q), higher: true },
  burstDmg:       { label: 'Burst Damage', group: 'Damage Output', tip: 'Damage from a single burst (burst weapons) or single shot (auto/single). burstSize \u00d7 damage \u00d7 projectilesPerShot.', fn: (w,q) => calcBurstDmg(w,q), higher: true },
  dmgPerMag:      { label: 'Dmg/Mag', group: 'Damage Output', tip: 'Total damage from one full magazine: damage \u00d7 projectilesPerShot \u00d7 clipSize.', fn: (w,q) => calcDmgPerMag(w,q), higher: true },
  // ── Time to Kill ──
  ttkPvP:         { label: 'TTK @Full HP', group: 'Time to Kill', tip: 'Time to kill a 100HP target from first shot to lethal shot. Assumes all shots hit (no misses). Uses blended body/headshot damage based on headshot rate setting. Does NOT factor magazine depletion \u2014 see Sustained TTK for that.', fn: (w,q) => calcTTK(w, getPlayerHP(), q), higher: false },
  sustainedTtk:   { label: 'Sustained TTK @Full HP', group: 'Time to Kill', tip: 'Time to kill including reload cycles if magazine empties before the kill. More realistic than burst TTK for weapons with small magazines.', fn: (w,q) => calcSustainedTTK(w, getPlayerHP(), 0, 0, q), higher: false },
  ettk:           { label: 'Engagement TTK', group: 'Time to Kill', fn: (w,q) => calcETTK(w, getPlayerHP(), q), higher: false },
  theoreticalTtk: { label: 'Theoretical TTK', group: 'Time to Kill', tip: 'Mechanical TTK adjusted by the weapon\'s estimated accuracy — accounts for recoil magnitude, dispersion (cone size, growth rate, max spread), and equipped mod effects on those stats. Normalized against the arsenal median. Does NOT factor player skill, movement, or range.', fn: (w,q) => calcTheoreticalTTK(w, getPlayerHP(), q), shieldAware: true, higher: false },
  // theoreticalSustainedTtk removed — conceptually redundant with theoreticalTtk
  headshotTtk:    { label: 'Headshot TTK @Full HP', group: 'Time to Kill', fn: (w,q) => calcActiveHeadshotTTK(w, getPlayerHP(), q), shieldAware: true, higher: false },
  shotsToKill:    { label: 'Shots to Kill', group: 'Time to Kill', fn: (w,q) => calcActiveSTK(w, getPlayerHP(), q), shieldAware: true, higher: false },
  headshotStk:    { label: 'Headshot STK @Full HP', group: 'Time to Kill', fn: (w,q) => calcActiveHeadshotSTK(w, getPlayerHP(), q), shieldAware: true, higher: false },
  // ── Headshot ──
  headshotAdvantage: { label: 'Headshot Advantage %', group: 'Headshot', fn: (w,q) => { const sh = getActiveShield(); const ss = sh ? getShieldStats(sh, q) : null; return calcHeadshotAdvantage(w, q, ss ? ss.totalHP : 0, ss ? ss.mitigation : 0); }, shieldAware: true, higher: true },
  // ── Magazine & Economy ──
  magDur:         { label: 'Mag Duration', group: 'Magazine & Economy', tip: 'Time to empty a full magazine: clipSize / (fireRate / 60) seconds.', fn: (w,q) => calcMagDur(w,q), higher: true },
  magForgiveness: { label: 'Mag Forgiveness', group: 'Magazine & Economy', fn: (w,q) => calcMagForgiveness(w, getPlayerHP(), q), shieldAware: true, higher: true },
  killsPerMag:    { label: 'Kills/Magazine', group: 'Magazine & Economy', fn: (w,q) => calcKillsPerMag(w, getPlayerHP(), q), shieldAware: true, higher: true },
  ammoEconomy:    { label: 'Ammo Economy', group: 'Magazine & Economy', fn: (w,q) => calcAmmoEconomy(w, getPlayerHP(), q), higher: true },
  // ── Handling ──
  responsiveness: { label: 'Responsiveness', group: 'Handling', fn: (w,q) => calcResponsiveness(w,q), higher: true },
  EquipTime_s:    { label: 'Equip Time', group: 'Handling', fn: w => w.EquipTime_s, higher: false },
  UnequipTime_s:  { label: 'Unequip Time', group: 'Handling', fn: w => w.UnequipTime_s, higher: false },
  // ── Base Stats ──
  BaseDamage:            { label: 'Base Damage', group: 'Base Stats', fn: w => w.BaseDamage, higher: true },
  BaseFireRate_RPM:      { label: 'Fire Rate', group: 'Base Stats', fn: w => w.BaseFireRate_RPM, higher: true },
  BaseClipSize:          { label: 'Mag Size', group: 'Base Stats', fn: w => w.BaseClipSize, higher: true },
  BaseReloadTime_s:      { label: 'Reload Time (raw)', group: 'Base Stats', fn: w => w.BaseReloadTime_s, higher: false },
  effectiveReload:       { label: 'Reload Time (eff.)', group: 'Base Stats', tip: 'Effective reload time. For standard weapons this equals ReloadTime. For looping-reload weapons: EntryTime + ceil(clipSize / amtPerLoop) × LoopTime + ExitTime.', fn: (w,q) => getEffectiveReloadTime(w,q), higher: false },
  BaseCooldownTime_s:    { label: 'Cooldown', group: 'Base Stats', fn: w => w.BaseCooldownTime_s, higher: false },
  BurstSize:             { label: 'Burst Size', group: 'Base Stats', fn: w => w.BurstSize, higher: true },
  ProjectilesPerShot:    { label: 'Proj/Shot', group: 'Base Stats', fn: w => w.ProjectilesPerShot, higher: true },
  CriticalDamageMultiplier: { label: 'Crit Mult', group: 'Base Stats', fn: w => w.CriticalDamageMultiplier, higher: true },
  NumModSlots:           { label: 'Mod Slots', group: 'Base Stats', fn: w => w.NumModSlots, higher: true },
  // ── Durability & Projectile ──
  BaseBurnRate:   { label: 'Burn Rate', group: 'Durability & Projectile', fn: w => w.BaseBurnRate, higher: true },
  BaseFirePower:  { label: 'Proj. Speed', group: 'Durability & Projectile', fn: w => w.BaseFirePower, higher: true },
  // ── Recoil & Dispersion ──
  recoilMagnitude: { label: 'Recoil Magnitude', group: 'Recoil & Dispersion', fn: w => Math.sqrt((w.HorizRecoil||0)**2 + (w.VertRecoil||0)**2), higher: false },
  recoilRecovery:  { label: 'Recoil Recovery', group: 'Recoil & Dispersion', fn: w => w.RecoilRecov || 0, higher: true },
  baseDispersion:  { label: 'Base Dispersion', group: 'Recoil & Dispersion', fn: w => w.BaseDisp || 0, higher: false },
  maxDispersion:   { label: 'Max Dispersion', group: 'Recoil & Dispersion', fn: w => w.DispMax || 0, higher: false },
  dispRecovSpeed:  { label: 'Disp Recovery Speed', group: 'Recoil & Dispersion', fn: w => w.DispRecovSpeed || 0, higher: true },
  // Per-shield TTK metrics are injected dynamically by injectPerShieldMetrics() after shield CSV loads
};

/** Build grouped <optgroup> HTML for a metric dropdown from METRIC_DEFS.
 *  Dynamically-injected per-shield metrics get their own "Shield TTK" group. */
function buildMetricOptions(selectedKey) {
  // Collect groups from METRIC_DEFS, then sort into a fixed display order.
  // "Shield TTK" (dynamically injected) is placed right after "Time to Kill".
  const GROUP_ORDER = [
    'Damage Output', 'Time to Kill', 'Shield TTK', 'Headshot',
    'Magazine & Economy', 'Handling', 'Base Stats',
    'Durability & Projectile', 'Recoil & Dispersion',
  ];
  const groups = {};
  for (const [k, v] of Object.entries(METRIC_DEFS)) {
    const g = v.group || 'Other';
    if (!groups[g]) groups[g] = [];
    groups[g].push({ key: k, label: v.label });
  }
  // Build ordered list: known groups first in fixed order, then any unknown groups
  const orderedGroups = [...GROUP_ORDER.filter(g => groups[g]), ...Object.keys(groups).filter(g => !GROUP_ORDER.includes(g))];
  let html = '';
  for (const g of orderedGroups) {
    html += `<optgroup label="${g}">`;
    for (const m of groups[g]) {
      html += `<option value="${m.key}"${m.key === selectedKey ? ' selected' : ''}>${m.label}</option>`;
    }
    html += '</optgroup>';
  }
  return html;
}

const SCATTER_PRESETS = [
  { label: 'Burst Dmg vs TTK', x: 'burstDmg', y: 'ttkPvP',
    tip: 'Alpha-strike potential. High burst + low TTK firearms dominate peek fights.',
    desc: 'Evaluates peek-fight and alpha-strike potential. Burst damage represents how much damage lands in a single trigger pull or volley.',
    watchFor: [
      'The <b>bottom-right</b> (high burst + low TTK) firearms dominate peek-and-cover gameplay — they deal massive chunks and kill fast. These excel in cover-heavy maps.',
      'The <b>top-left</b> (low burst + slow TTK) firearms struggle in peek fights and need sustained exposure.',
      'If many firearms cluster in the bottom-right, <b>peek-shooting</b> may be the dominant meta.',
      'Shotguns and burst-fire firearms naturally appear rightward.',
    ] },
  { label: 'DPS vs Equip Time', x: 'dps', y: 'EquipTime_s',
    tip: 'Swap-firearm viability. Fast equip + high DPS = dangerous weapon-swap play.',
    desc: 'Evaluates weapon-swap viability and secondary firearm effectiveness.',
    watchFor: [
      'The <b>bottom-right</b> (high DPS + fast equip) firearms are ideal swap targets — players can switch to them mid-fight for a quick finisher.',
      'The <b>top-right</b> (high DPS + slow equip) firearms are powerful but committed — once drawn, you\'re locked in.',
      'If fast-equip firearms also have high DPS, <b>weapon-swapping becomes a dominant strategy</b>.',
      'Ideally, the most powerful firearms should take longer to draw as a balancing factor.',
    ] },
  { label: 'DPS vs Sustained DPS', x: 'dps', y: 'sustainedDps',
    tip: 'Which firearms suffer most from reloads? Points far below the diagonal have heavy reload penalties.',
    desc: 'Shows how much each firearm\'s damage output degrades once reloads are factored in. The diagonal represents zero reload penalty.',
    watchFor: [
      'Firearms <b>far below the diagonal</b> lose the most to reload downtime — they have high burst-fire DPS but poor sustained output. This is common for small magazines or slow reloads.',
      'Firearms <b>near the diagonal</b> maintain output well (large mags, fast reloads, or heat-based).',
      'The <b>ratio</b> of sustained-to-raw DPS tells you the effective uptime. If a firearm cluster sits at 50% of diagonal, half their time is spent reloading.',
    ],
    refLine: { type: 'diagonal', label: 'No reload penalty (DPS = Sustained)', color: 'rgba(229,62,65,0.4)' } },
  { label: 'DPS vs Theoretical TTK', x: 'dps', y: 'theoreticalTtk',
    tip: 'The realistic version of DPS vs TTK. High DPS doesn\'t help if you can\'t land shots.',
    desc: 'The accuracy-adjusted version of the "DPS vs TTK" preset. Raw DPS on X, but Theoretical TTK on Y — which includes the weapon\'s controllability penalty. Reveals which firearms convert paper-DPS into actual kills effectively.',
    watchFor: [
      'Firearms in the <b>top-right</b> (high DPS yet slow theoretical TTK) have high output on paper but poor controllability eats their advantage — they\'re "stat sheet warriors."',
      'Firearms in the <b>bottom-right</b> (high DPS + fast theoretical TTK) are genuinely powerful: high damage AND controllable. Flag these for balance review.',
      'Firearms in the <b>bottom-left</b> (low DPS + fast theoretical TTK) are the efficient underdogs — low raw output but very accurate, so they convert a high percentage of shots.',
      'Compare against the raw "DPS vs TTK" preset — firearms that shift position dramatically between the two presets have a large accuracy gap.',
    ] },
  { label: 'DPS vs TTK', x: 'dps', y: 'ttkPvP',
    tip: 'Do high-DPS firearms actually kill fastest? Outliers off the trend may have low per-shot damage or bad burst timing.',
    desc: 'This plot reveals whether raw damage output translates to actual kill speed. Expect a roughly inverse relationship — higher DPS should mean lower TTK.',
    watchFor: [
      'Firearms in the <b>top-right</b> (high DPS yet slow TTK) are inefficient killers despite high paper-DPS — they likely suffer from burst timing, low per-shot damage requiring many hits, or overkill waste.',
      'Firearms in the <b>bottom-left</b> (low DPS but fast TTK) punch above their weight — their per-shot damage or burst profile lets them secure kills quickly with less total output.',
      'A <b>tight cluster</b> means DPS is a good predictor of lethality; a <b>scattered cloud</b> suggests other factors (fire rate, damage per shot) matter more.',
    ] },
  { label: 'Fire Rate vs Damage', x: 'BaseFireRate_RPM', y: 'BaseDamage',
    tip: 'Classic spray-vs-snipe tradeoff. The hyperbolic curve shows the RPM × Damage balance.',
    desc: 'The fundamental spray-vs-precision tradeoff. In a balanced arsenal, points should follow a hyperbolic curve (RPM × Damage ≈ constant DPS).',
    watchFor: [
      'Firearms <b>above the curve</b> (high damage AND high fire rate) are potential outliers with outsized DPS.',
      'Firearms <b>below the curve</b> underperform on raw output.',
      'Clusters reveal design archetypes: <b>top-left</b> = snipers/marksman (slow, hard-hitting), <b>bottom-right</b> = SMGs/spray firearms (fast, low damage).',
      'Gaps in the curve may indicate <b>missing firearm archetypes</b>.',
    ],
    refLine: { type: 'isoDPS', label: 'Median DPS iso-curve', color: 'rgba(255,200,8,0.35)' } },
  { label: 'Headshot DPS vs Body DPS', x: 'dps', y: 'headshotDps',
    tip: 'Headshot reward scaling. Points further above the diagonal benefit more from landing headshots.',
    desc: 'Shows how much each firearm rewards precision aiming. The diagonal represents no headshot benefit (crit mult = 1×). Distance above the diagonal = headshot payoff.',
    watchFor: [
      'Firearms with <b>high separation from the diagonal</b> have strong skill ceilings — skilled players extract much more damage.',
      'Firearms <b>on the diagonal</b> have no crit multiplier and reward spray over precision.',
      'If all firearms cluster near the diagonal, headshots aren\'t impactful enough.',
      'Large spread above diagonal indicates <b>high skill differentiation</b> in the sandbox.',
      'Compare within firearm types: do snipers reward headshots more than SMGs?',
    ],
    refLine: { type: 'diagonal', label: 'No crit benefit (1× multiplier)', color: 'rgba(229,62,65,0.4)' } },
  { label: 'Mag Size vs Kills/Mag', x: 'BaseClipSize', y: 'killsPerMag',
    tip: 'Magazine efficiency. Do large magazines translate to multi-kill potential?',
    desc: 'Measures magazine efficiency — whether more ammo actually translates to more kills before reloading.',
    watchFor: [
      'A <b>positive trend</b> is expected (bigger mags = more kills), but the slope matters.',
      'Firearms with <b>high mag size but low kills/mag</b> are wasteful — they need too many shots per kill.',
      'Firearms with <b>low mag size but high kills/mag</b> are efficient (high per-shot damage).',
      'If kills/mag = 1 for most firearms, magazine management becomes critical and multi-kill potential is rare.',
      'Firearms with <b>kills/mag ≥ 3</b> can squad-wipe without reloading.',
    ] },
  { label: 'Sustained DPS vs Sustained TTK', x: 'sustainedDps', y: 'sustainedTtk',
    tip: 'Real-world lethality — does sustained damage output translate to faster kills when reloads are included?',
    desc: 'The most realistic view of firearm lethality. Both axes account for reload time: Sustained DPS factors in magazine cycles, and Sustained TTK measures how long it actually takes to kill at full HP including any reloads needed.',
    watchFor: [
      'Expect an <b>inverse relationship</b> — higher sustained DPS should mean lower sustained TTK.',
      'Firearms in the <b>top-left</b> (low sustained DPS, slow sustained TTK) are the weakest performers in real engagements.',
      'Firearms in the <b>bottom-right</b> (high sustained DPS, fast sustained TTK) dominate extended fights.',
      'Unlike the burst DPS vs TTK preset, this view penalizes firearms with small magazines and slow reloads, revealing which firearms are truly lethal when fights go beyond the first magazine.',
      'A <b>tight cluster</b> means the arsenal is well-balanced for sustained combat; a <b>wide spread</b> means some firearms drastically outperform others in real-world scenarios.',
    ] },
  { label: 'Theoretical TTK vs Dispersion', x: 'theoreticalTtk', y: 'baseDispersion',
    tip: 'Does base dispersion meaningfully slow down accuracy-adjusted kills?',
    desc: 'Explores whether firearms with wide base dispersion (hip-fire cone size) are appropriately penalized in the Theoretical TTK model. Base dispersion is one of the key inputs to the inherent accuracy calculation.',
    watchFor: [
      'A <b>positive correlation</b> (wider spread → slower theo TTK) means dispersion is working as a balancing lever.',
      'Firearms with <b>high dispersion but fast theoretical TTK</b> may have other stats (high damage, fast fire rate) overcoming their spread penalty — potential outliers.',
      'Firearms with <b>low dispersion but slow theoretical TTK</b> are accurate but weak — they may need a damage or fire rate bump.',
      'Shotguns and other spread-pattern firearms may appear as outliers because their multi-projectile design interacts differently with the accuracy model.',
    ] },
  { label: 'Theoretical TTK vs Recoil', x: 'theoreticalTtk', y: 'recoilMagnitude',
    tip: 'Are high-recoil firearms already penalized enough by their accuracy? Or do they still kill fast despite poor control?',
    desc: 'Unlike "TTK vs Recoil" which uses raw mechanical TTK, this preset uses Theoretical TTK — which already includes an accuracy penalty from recoil and dispersion. If the accuracy model is working correctly, this plot should show a weaker correlation than the raw version, because recoil is already baked into the X axis.',
    watchFor: [
      'A <b>positive correlation</b> here means recoil is double-penalizing — the accuracy model penalizes it AND the firearm is still slow. These firearms may need a buff.',
      '<b>No correlation</b> or a slight negative trend is the ideal — it means the accuracy model successfully accounts for recoil, and high-recoil firearms aren\'t being unfairly punished beyond their controllability cost.',
      'Firearms in the <b>bottom-left</b> (fast theo TTK + low recoil) are the easiest-to-use, fastest-killing firearms in practice — watch these for being overpowered.',
      'Compare against the "TTK vs Recoil" preset to see whether the accuracy adjustment changes the balance picture.',
    ] },
  { label: 'TTK vs Recoil', x: 'ttkPvP', y: 'recoilMagnitude',
    tip: 'Is kill speed balanced by control difficulty? Fast killers with low recoil may be overpowered.',
    desc: 'Checks whether fast-killing firearms are balanced by control difficulty. Ideally, firearms with low TTK should have high recoil as a tradeoff.',
    watchFor: [
      'The <b>bottom-left</b> quadrant (fast TTK + low recoil) contains potentially overpowered firearms — they kill quickly AND are easy to control.',
      'The <b>top-right</b> (slow TTK + high recoil) contains underperformers that are both weak and hard to use.',
      'A <b>positive correlation</b> (fast killers have more recoil) indicates healthy balance.',
      '<b>No correlation</b> suggests recoil isn\'t being used as a balancing lever.',
    ] },
  { label: 'TTK vs Sustained TTK', x: 'ttkPvP', y: 'sustainedTtk',
    tip: 'Does reload time change the kill-speed ranking? Firearms far above the diagonal suffer the most from reloads.',
    desc: 'Compares first-magazine kill speed against the long-fight average that includes reloads. Points should lie on or above the diagonal (sustained is always ≥ first-mag TTK).',
    watchFor: [
      'Firearms <b>far above the diagonal</b> suffer heavily from reloads — they kill fast initially but lose sustained fights or multi-kill scenarios. These often have small magazines or long reload times.',
      'Firearms <b>near the diagonal</b> maintain their kill speed across extended engagements — usually large magazines with fast reloads.',
      'If two firearms have similar TTK but very different sustained TTK, the one closer to the diagonal is better in drawn-out fights.',
    ],
    refLine: { type: 'diagonal', label: 'No reload penalty (TTK = Sustained TTK)', color: 'rgba(229,62,65,0.4)' } },
  { label: 'TTK vs Theoretical TTK', x: 'ttkPvP', y: 'theoreticalTtk',
    tip: 'How much does controllability inflate kill time? Distance above the diagonal = accuracy tax.',
    desc: 'Compares raw mechanical TTK (perfect aim) against Theoretical TTK which factors in each firearm\'s inherent accuracy — recoil magnitude, base dispersion, dispersion growth, and equipped mod effects. The gap reveals how much each firearm\'s controllability costs in real kill speed.',
    watchFor: [
      'Firearms <b>near the diagonal</b> are easy to control — their real-world TTK is close to the mechanical ideal. These tend to have low recoil and tight dispersion.',
      'Firearms <b>far above the diagonal</b> pay a heavy accuracy tax — despite fast on-paper TTK, their poor controllability makes them much slower to kill in practice.',
      'If a firearm has <b>fast mechanical TTK but slow theoretical TTK</b>, it\'s a high-skill-ceiling weapon: rewarding when mastered, punishing when sprayed.',
      'Clusters far from the diagonal by weapon type may indicate that an entire archetype is harder to use than intended.',
    ],
    refLine: { type: 'diagonal', label: 'Perfect accuracy (Theo = Mechanical)', color: 'rgba(229,62,65,0.4)' } },
];

/**
 * Maps base weapon fields → tier suffix and qualityTiers key.
 * Used by rebuildWeaponTiers to propagate base stat changes to tiers.
 */
const TIER_FIELD_DEFS = [
  // Ordered by FWeaponModifiers bitmask index in GenerateBitMask() (Weapon.as:155)
  { base: 'BaseDamage',               suffix: 'Damage',               tierKey: 'damage' },
  { base: 'CriticalDamageMultiplier', suffix: 'CritDmgMult',          tierKey: 'critDmgMult' },
  { base: 'BaseFireRate_RPM',         suffix: 'FireRate_RPM',         tierKey: 'fireRate' },
  { base: 'BaseReloadTime_s',         suffix: 'ReloadTime_s',         tierKey: 'reloadTime' },
  { base: 'BaseClipSize',             suffix: 'ClipSize',             tierKey: 'clipSize' },
  { base: 'BaseCooldownTime_s',       suffix: 'CooldownTime_s',       tierKey: 'cooldownTime' },
  { base: 'BaseBurnRate',             suffix: 'BurnRate',             tierKey: 'burnRate' },
  { base: 'HorizRecoil',              suffix: 'HorizRecoil',          tierKey: 'horizRecoil' },
  { base: 'VertRecoil',               suffix: 'VertRecoil',           tierKey: 'vertRecoil' },
  { base: 'RecoilRecov',              suffix: 'RecoilRecov',          tierKey: 'recoilRecov' },
  { base: 'ZoomRecoilGain',           suffix: 'ZoomRecoilGain',       tierKey: 'zoomRecoilGain' },
  { base: 'DispRecovSpeed',           suffix: 'DispRecovSpeed',       tierKey: 'dispRecovSpeed' },
  { base: 'DispMax',                  suffix: 'DispMax',              tierKey: 'dispMax' },
  { base: 'DispGain',                 suffix: 'DispGain',             tierKey: 'dispGain' },
  { base: 'BaseDisp',                 suffix: 'BaseDisp',             tierKey: 'baseDisp' },
  { base: 'ZoomDispScale',            suffix: 'ZoomDispScale',        tierKey: 'zoomDispScale' },
  { base: 'ZoomSpeed',                suffix: 'ZoomSpeed',            tierKey: 'zoomSpeed' },
  { base: 'LaunchSpeed',              suffix: 'LaunchSpeed',          tierKey: 'launchSpeed' },
  { base: 'FalloffDist',              suffix: 'FalloffDist',          tierKey: 'falloffDist' },
  { base: 'EquipTime_s',              suffix: 'EquipTime_s',          tierKey: 'equipTime' },
  { base: 'UnequipTime_s',            suffix: 'UnequipTime_s',        tierKey: 'unequipTime' },
  { base: 'LoopingReloadBaseAmount',  suffix: 'LoopReloadAmt',        tierKey: 'loopReloadAmt' },
  { base: 'VelocDisp',                suffix: 'VelocDisp',            tierKey: 'velocDisp' },
  { base: 'VelocDispRecov',           suffix: 'VelocDispRecov',       tierKey: 'velocDispRecov' },
  { base: 'ZoomRecoilRecovScale',     suffix: 'ZoomRecoilRecovScale', tierKey: 'zoomRecoilRecovScale' },
  { base: 'ZoomDispRecovScale',       suffix: 'ZoomDispRecovScale',   tierKey: 'zoomDispRecovScale' },
  { base: 'RecoilRecovDelay',         suffix: 'RecoilRecovDelay',     tierKey: 'recoilRecovDelay' },
];

/* ════════════════════════════════════════════════════════════════
   HELPERS
   ════════════════════════════════════════════════════════════════ */
function fmt(v, d=1) { if (v === Infinity) return '∞'; const n = Number(v); return isNaN(n) ? '—' : n.toFixed(d); }
/** Smart format: up to maxDp decimals, but strips trailing zeros. fmtSmart(4.000,3)→"4", fmtSmart(2.375,3)→"2.375" */
function fmtSmart(v, maxDp=2) { if (v === Infinity || v === -Infinity) return '∞'; if (v == null || isNaN(v)) return '—'; return parseFloat(Number(v).toFixed(maxDp)).toString(); }

// Distinct colors for comparison slots — always use unique per-slot hues so weapons
// of the same type are easily distinguishable on every chart.
const CMP_SLOT_COLORS = [
  'rgba(255,200,8,0.85)',   // gold
  'rgba(84,200,232,0.85)',  // cyan
  'rgba(229,62,65,0.85)',   // red
  'rgba(180,127,224,0.85)', // purple
];
function displayName(w) { return w.DisplayName || w.Name; }

/** User-facing mod slot label from raw ModSlotAsset string.
 *  Consolidates engine-level slot variants into user-facing categories for display and filtering.
 *  Used everywhere a mod slot name is shown (filters, tables, dropdowns, details, search).
 *
 *  CONSOLIDATION RULES (update here if new slot variants are added):
 *    MagazineLight, MagazineMedium, MagazineHeavy, MagazineShotgun → "Magazine"
 *    Muzzle, ShotgunMuzzle                                         → "Muzzle"
 *    Tech_Handcannon (and any future Tech_* variants)               → "Tech Mod"
 *
 *  If a new ModSlotAsset doesn't appear in filters/tables, check whether it needs
 *  a consolidation rule added here. The raw asset name is DA_ModSlot_Firearm_<SlotName>. */
function modSlotLabel(raw) {
  if (!raw) return 'Unknown';
  const short = raw.replace('DA_ModSlot_Firearm_', '').replace('DA_ModSlot_', '');
  if (/^Magazine/i.test(short)) return 'Magazine';       // MagazineLight, MagazineMedium, MagazineHeavy, MagazineShotgun
  if (/^(Shotgun)?Muzzle/i.test(short)) return 'Muzzle'; // Muzzle, ShotgunMuzzle
  if (/^Tech_/i.test(short)) return 'Tech Mod';          // Tech_Handcannon (and future Tech_* variants)
  return short;
}

/**
 * Build grouped <option>/<optgroup> HTML for a mod slot dropdown.
 * Mods with tier variants (e.g. "Barrel Mod I", "Barrel Mod II") are grouped under
 * the base name. Mods without tiers appear as standalone options.
 * @param {object[]} mods - array of mod objects for one slot
 * @param {string} selectedName - currently selected mod Name (or '')
 * @returns {string} HTML string starting with <option value="">None</option>
 */
function buildModOptions(mods, selectedName) {
  if (!mods.length) return '<option value="">None</option>';

  // Extract base name by stripping trailing roman numerals or digits (e.g. "Barrel Mod III" → "Barrel Mod")
  const TIER_SUFFIX = /\s+(I{1,3}V?|IV|V|VI{0,3}|\d+)\s*$/;
  const ROMAN_VAL = { 'I':1, 'II':2, 'III':3, 'IV':4, 'V':5, 'VI':6, 'VII':7, 'VIII':8 };
  function baseName(m) {
    const dn = m.DisplayName || m.Name || '';
    return dn.replace(TIER_SUFFIX, '').trim();
  }
  function tierOrder(m) {
    const dn = m.DisplayName || m.Name || '';
    const match = dn.match(TIER_SUFFIX);
    if (!match) return 0;
    const suffix = match[1];
    return ROMAN_VAL[suffix] || parseInt(suffix, 10) || 0;
  }

  // Group mods by base name, preserving order, then sort each group by tier (I → II → III etc.)
  const groupOrder = [];
  const groups = {};
  for (const m of mods) {
    const bn = baseName(m);
    if (!groups[bn]) { groups[bn] = []; groupOrder.push(bn); }
    groups[bn].push(m);
  }
  for (const bn of groupOrder) {
    groups[bn].sort((a, b) => tierOrder(a) - tierOrder(b));
  }

  let html = '<option value="">None</option>';
  let first = true;
  for (const bn of groupOrder) {
    const items = groups[bn];
    // Add a visual separator between groups (skip before the first group)
    if (!first && items.length > 0) {
      html += '<option disabled>────────────</option>';
    }
    first = false;
    for (const m of items) {
      const dn = m.DisplayName || m.Name;
      html += `<option value="${m.Name}"${m.Name === selectedName ? ' selected' : ''}>${dn}</option>`;
    }
  }
  return html;
}

/* ── Live Data Helpers ── */
function getLiveTTK(w) {
  if (!state.liveData.pvpTTK) return null;
  const dn = displayName(w);
  let key = null;
  if (state.liveData.pvpTTK.weapons[dn]) key = dn;
  else {
    for (const k of Object.keys(state.liveData.pvpTTK.weapons)) {
      if (k.toLowerCase() === dn.toLowerCase()) { key = k; break; }
    }
  }
  if (!key) return null;
  const vals = state.liveData.pvpTTK.weapons[key];
  if (!vals || !vals.length) return null;
  const latest = vals[vals.length - 1];
  const avg = vals.reduce((a,b)=>a+b,0) / vals.length;
  return { latest, avg, series: vals, dates: state.liveData.pvpTTK.dates };
}

function getLiveHitShare(w) {
  if (!state.liveData.hitShare) return null;
  const dn = displayName(w);
  if (state.liveData.hitShare[dn] !== undefined) return state.liveData.hitShare[dn];
  for (const k of Object.keys(state.liveData.hitShare)) {
    if (k.toLowerCase() === dn.toLowerCase()) return state.liveData.hitShare[k];
  }
  return null;
}

function sparkSVG(values, w=60, h=16) {
  if (!values || values.length < 2) return '';
  const mn = Math.min(...values), mx = Math.max(...values), rng = mx - mn || 1;
  const pts = values.map((v,i) => `${(i/(values.length-1)*w).toFixed(1)},${(h - (v-mn)/rng*(h-2) - 1).toFixed(1)}`).join(' ');
  return `<svg class="live-spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline points="${pts}" fill="none" stroke="var(--cyan)" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}

function estimateLiveTTK(w, theoTTK) {
  // Prefer loaded live data
  if (state.liveData.loaded && state.liveData.pvpTTK) {
    const info = getLiveTTK(w);
    if (info) return { value: info.latest, source: 'measured', confidence: 'high' };
  }
  // Prefer loaded hit share
  if (state.liveData.hitShare) {
    const hs = getLiveHitShare(w);
    if (hs > 0) return { value: theoTTK / hs, source: 'hit_share', confidence: 'high' };
  }
  // Per-weapon calibration
  const dn = displayName(w);
  const hr = LIVE_CALIBRATION._hitRates[dn];
  if (hr > 0) return { value: theoTTK / hr, source: 'calibration', confidence: 'medium' };
  // Class fallback
  const cr = LIVE_CALIBRATION._classRates[w.WeaponType];
  if (cr > 0) return { value: theoTTK / cr, source: 'class_estimate', confidence: 'low' };
  return null;
}

function mean(arr) { return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0; }
function stddev(arr) { const m = mean(arr); return Math.sqrt(arr.reduce((s,v)=>s+(v-m)**2,0)/arr.length); }

function linearRegression(points) {
  const n = points.length;
  if (n < 2) return { slope: 0, intercept: 0, r2: 0 };
  const sx = points.reduce((s,p) => s + p.x, 0), sy = points.reduce((s,p) => s + p.y, 0);
  const sxy = points.reduce((s,p) => s + p.x * p.y, 0), sx2 = points.reduce((s,p) => s + p.x * p.x, 0);
  const denom = n * sx2 - sx * sx;
  const slope = denom !== 0 ? (n * sxy - sx * sy) / denom : 0;
  const intercept = (sy - slope * sx) / n;
  const sMean = sy / n;
  const ssTot = points.reduce((s,p) => s + (p.y - sMean)**2, 0);
  const ssRes = points.reduce((s,p) => s + (p.y - (slope * p.x + intercept))**2, 0);
  return { slope, intercept, r2: ssTot > 0 ? 1 - ssRes / ssTot : 0 };
}

const STAT_TAG_COLORS = { DPS: '#F0A040', TTK: '#4DB8FF', Mechanical: '#4DB8FF', Theoretical: '#54C8E8', Durability: '#00CE7C', Shield: '#B07AFF' };

/** Look up the original (pre-override) weapon by name. Returns null if no overrides or not found. */
function getOriginalWeapon(name) {
  if (!state._originals || !state._originals.weapons) return null;
  return state._originals.weapons.find(w => w.Name === name) || null;
}

/** Check whether a weapon has any active tuning overrides */
function hasWeaponOverrides(name) {
  return state.overrides && state.overrides.weapons && state.overrides.weapons[name] && Object.keys(state.overrides.weapons[name]).length > 0;
}

/** Format a delta between current and original numeric values.
 *  Returns HTML string showing raw difference and percentage, or '' if no meaningful delta.
 *  higherBetter controls color: true = green when higher, false = green when lower. */
function fmtDelta(current, original, { higherBetter = true, dp = 1, suffix = '' } = {}) {
  if (original == null || original === current || !isFinite(original) || !isFinite(current) || original === 0) return '';
  const diff = current - original;
  const pct = (diff / Math.abs(original)) * 100;
  if (Math.abs(pct) < 0.05) return '';
  const better = higherBetter ? current > original : current < original;
  const color = better ? 'var(--green)' : 'var(--red)';
  const sign = diff > 0 ? '+' : '';
  const arrow = better ? '▲' : '▼';
  return `<div class="stat-delta" style="color:${color}">${arrow} ${sign}${fmt(diff, dp)}${suffix} (${sign}${fmt(pct, 1)}%)</div>`;
}

function statCard(label, value, sub='', tooltip='', tag='', pipeline=null, liveAnnotation=null, delta=null) {
  const tagEl = ''; // Tags removed for cleaner stat cards
  // Strip trailing tags like "(HS)" for glossary lookup
  const cleanLabel = label.replace(/\s*\(HS\)\s*$/i, '').replace(/\s*☠?\s*$/,'').trim().toLowerCase();
  const glossaryTerm = GLOSSARY_MAP[cleanLabel] || cleanLabel;
  const lbl = `<div class="label" style="cursor:pointer" onclick="openGlossary('${glossaryTerm.replace(/'/g,"\\'")}')" title="Click to open glossary entry">${label}</div>`;
  const pipeHtml = pipeline ? renderPipeline(pipeline) : '';
  let liveHtml = '';
  if (liveAnnotation) {
    const { liveValue, liveLabel, ratio, sparkHtml } = liveAnnotation;
    const rc = ratio > 5 ? '#f87171' : ratio > 2 ? '#F0A040' : 'var(--green)';
    liveHtml = `<div class="live-ann"><span class="live-ann-lbl">${liveLabel}</span><span class="live-ann-val">${liveValue}</span><span class="live-ann-ratio" style="color:${rc}">${fmt(ratio,1)}×</span>${sparkHtml||''}</div>`;
  }
  const deltaHtml = delta || '';
  return `<div class="stat-card">${tagEl}${lbl}<div class="value">${value}</div>${deltaHtml}${sub ? `<div class="sub">${sub}</div>` : ''}${pipeHtml}${liveHtml}</div>`;
}
