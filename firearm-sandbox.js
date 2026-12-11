/* ════════════════════════════════════════════════════════════════
   firearm-sandbox.js — Tuning tab: override layer, persistence,
   custom items, undo/redo, and sandbox table rendering
   Extracted from firearm-analysis.html
   ════════════════════════════════════════════════════════════════ */
/* ════════════════════════════════════════════════════════════════
   SANDBOX (= "Tuning" tab) — Override layer + persistence
   All "sandbox" / "sb-" references = the Tuning tab UI & state.
   ════════════════════════════════════════════════════════════════ */
const SANDBOX_STORAGE_KEY = 'firearm-sandbox';

/** Deep-clone an array of plain objects (handles nested arrays/objects but not Maps/Sets) */
function deepCloneArray(arr) { return JSON.parse(JSON.stringify(arr)); }

/**
 * Rebuild a weapon's qualityTiers from its (possibly overridden) Q*_ fields.
 * When a base field is overridden but the corresponding tier field is NOT,
 * applies proportional scaling: newTier = origTier * (newBase / origBase).
 * @param {object} w - the weapon with overrides applied
 * @param {object} [orig] - the original (unmodified) weapon for ratio calculation
 * @param {object} [ov] - the override map { fieldKey: value } for this weapon
 */
function rebuildWeaponTiers(w, orig, ov) {
  const maxQ = w.NumQualityLevels || (w.qualityTiers ? w.qualityTiers.length : 0);
  w.qualityTiers = [];
  for (let q = 0; q < maxQ; q++) {
    const tier = {};
    for (const def of TIER_FIELD_DEFS) {
      const qField = `Q${q}_${def.suffix}`;
      const hasQField = w[qField] != null && w[qField] !== '';

      if (hasQField) {
        // Tier field exists in CSV. Check if base was overridden but tier was NOT.
        if (orig && ov && ov[def.base] !== undefined && ov[qField] === undefined) {
          const origBase = orig[def.base];
          if (origBase > 0) {
            const ratio = w[def.base] / origBase;
            tier[def.tierKey] = orig[qField] * ratio;
          } else {
            tier[def.tierKey] = w[qField];
          }
        } else {
          tier[def.tierKey] = w[qField];
        }
      } else {
        tier[def.tierKey] = w[def.base];
      }
    }
    w.qualityTiers.push(tier);
  }
}

/** Rebuild a shield's qualityTiers from its Q*_ fields (with proportional scaling) */
function rebuildShieldTiers(s, orig, ov) {
  const maxQ = s.NumQualityLevels || (s.qualityTiers ? s.qualityTiers.length : 0);
  s.qualityTiers = [];
  const SHIELD_TIER_DEFS = [
    { base: 'BaseArmorPerPlate',    suffix: 'ArmorPerPlate',    tierKey: 'armorPerPlate' },
    { base: 'BaseDamageMitigation', suffix: 'DamageMitigation', tierKey: 'damageMitigation' },
  ];
  for (let q = 0; q < maxQ; q++) {
    const tier = {};
    for (const def of SHIELD_TIER_DEFS) {
      const qField = `Q${q}_${def.suffix}`;
      const hasQField = s[qField] != null && s[qField] !== '';
      if (hasQField) {
        if (orig && ov && ov[def.base] !== undefined && ov[qField] === undefined) {
          const origBase = orig[def.base];
          tier[def.tierKey] = origBase > 0 ? orig[qField] * (s[def.base] / origBase) : s[qField];
        } else {
          tier[def.tierKey] = s[qField];
        }
      } else {
        tier[def.tierKey] = s[def.base];
      }
    }
    s.qualityTiers.push(tier);
  }
}

/**
 * Merge overrides + custom items into the working state arrays.
 * Call after CSV load or any sandbox edit.
 */
function applyOverrides() {
  // Invalidate cached arsenal medians (calcWeaponInherentAccuracy keys them on
  // state.weapons.length, which doesn't change on a same-count CSV reload — stale
  // medians would then produce wrong accuracy numbers across the tool).
  if (typeof calcWeaponInherentAccuracy === 'function') {
    delete calcWeaponInherentAccuracy._cacheHip;
    delete calcWeaponInherentAccuracy._cacheLenHip;
    delete calcWeaponInherentAccuracy._cacheADS;
    delete calcWeaponInherentAccuracy._cacheLenADS;
  }
  // Weapons
  const weapons = deepCloneArray(state._originals.weapons);
  for (const w of weapons) {
    const ov = state.overrides.weapons[w.Name];
    if (ov) {
      const orig = state._originals.weapons.find(o => o.Name === w.Name);
      for (const [k, v] of Object.entries(ov)) w[k] = v;
      rebuildWeaponTiers(w, orig, ov);
    }
  }
  for (const cw of state.customItems.weapons) {
    const clone = JSON.parse(JSON.stringify(cw));
    rebuildWeaponTiers(clone, null, null);
    weapons.push(clone);
  }
  state.weapons = weapons;

  // Shields
  const shields = deepCloneArray(state._originals.shields);
  for (const s of shields) {
    const ov = state.overrides.shields[s.Name];
    if (ov) {
      const orig = state._originals.shields.find(o => o.Name === s.Name);
      for (const [k, v] of Object.entries(ov)) s[k] = v;
      rebuildShieldTiers(s, orig, ov);
    }
  }
  for (const cs of state.customItems.shields) {
    const clone = JSON.parse(JSON.stringify(cs));
    rebuildShieldTiers(clone, null, null);
    shields.push(clone);
  }
  state.shields = shields;
  injectPerShieldMetrics();

  // Mods
  const mods = deepCloneArray(state._originals.mods);
  for (const m of mods) {
    const ov = state.overrides.mods[m.Name];
    if (ov) { for (const [k, v] of Object.entries(ov)) m[k] = v; }
  }
  for (const cm of state.customItems.mods) mods.push(JSON.parse(JSON.stringify(cm)));
  state.mods = mods;

  // Rebuild filtered weapons so other tabs reflect overrides (respects dev filter + type/mode/rarity)
  rebuildFiltered();

  // Re-attach falloff curves and recoil profiles after override rebuild (deepClone doesn't copy _falloff/_recoil)
  attachFalloffToWeapons();
  if (typeof attachRecoilToWeapons === 'function') attachRecoilToWeapons();
}

/** Attach loaded falloff curve data to weapon objects (both originals and active).
 *  Curves are Object.frozen so buildModdedWeapon's shallow-copy-then-shared-ref pattern
 *  can't accidentally mutate the base falloff data from a modded copy. */
function attachFalloffToWeapons() {
  if (!state.falloff.loaded) return;
  for (const w of state._originals.weapons) {
    const curve = state.falloff.curves[w.Name];
    if (curve) w._falloff = curve;
  }
  for (const w of state.weapons) {
    const curve = state.falloff.curves[w.Name];
    if (curve) w._falloff = curve;
  }
  for (const w of state.filtered) {
    const curve = state.falloff.curves[w.Name];
    if (curve) w._falloff = curve;
  }
  // Freeze each curve once. Repeated calls are no-ops because Object.freeze is idempotent.
  for (const name in state.falloff.curves) {
    const c = state.falloff.curves[name];
    if (c && !Object.isFrozen(c)) {
      if (Array.isArray(c.distances)) Object.freeze(c.distances);
      if (Array.isArray(c.multipliers)) Object.freeze(c.multipliers);
      Object.freeze(c);
    }
  }
  // Also freeze multishot ring arrays already parsed onto weapons during CSV parse.
  for (const w of state._originals.weapons) {
    if (w._multiShotRings && !Object.isFrozen(w._multiShotRings)) {
      for (const r of w._multiShotRings) Object.freeze(r);
      Object.freeze(w._multiShotRings);
    }
  }
}

/** Persist sandbox state to localStorage */
function saveSandbox() {
  try {
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify({
      overrides: state.overrides,
      customItems: state.customItems,
    }));
  } catch (e) { /* quota exceeded — silently ignore */ }
  // Update the UE export preview log
  if (typeof updateUEExportLog === 'function') updateUEExportLog();
}

/** Load sandbox state from localStorage (call after CSV parse) */
function loadSandbox() {
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.overrides) state.overrides = data.overrides;
    if (data.customItems) state.customItems = data.customItems;
  } catch (e) { /* corrupt data — ignore */ }
}

/** Count total active overrides */
function countOverrides() {
  let n = 0;
  for (const ov of Object.values(state.overrides.weapons)) n += Object.keys(ov).length;
  for (const ov of Object.values(state.overrides.shields)) n += Object.keys(ov).length;
  for (const ov of Object.values(state.overrides.mods))    n += Object.keys(ov).length;
  n += state.customItems.weapons.length + state.customItems.shields.length + state.customItems.mods.length;
  return n;
}

/* ════════════════════════════════════════════════════════════════
   SANDBOX — Tab rendering
   ════════════════════════════════════════════════════════════════ */

/**
 * Weapon columns organized into category groups for the sandbox editing table.
 * Each group has a name and an array of columns. Columns with a `tier` suffix
 * are also available per-tier in the expansion sub-table.
 */
const SB_WEAPON_GROUPS = [
  { name: 'Combat', cols: [
    { key: 'BaseDamage',               label: 'Dmg',       step: 1,    tier: 'Damage',        desc: 'Base physical damage per projectile' },
    { key: 'BaseFireRate_RPM',         label: 'RPM',       step: 1,    tier: 'FireRate_RPM',  desc: 'Rounds per minute fire rate' },
    { key: 'BaseClipSize',             label: 'Mag',       step: 1,    tier: 'ClipSize',      desc: 'Magazine capacity (rounds before reload)' },
    { key: 'BaseReloadTime_s',         label: 'Reload',    step: 0.1,  tier: 'ReloadTime_s',  desc: 'Time in seconds to reload an empty magazine' },
    { key: 'BaseCooldownTime_s',       label: 'Cooldown',  step: 0.1,  tier: 'CooldownTime_s', desc: 'Cooldown between bursts (burst-fire weapons)' },
    { key: 'CriticalDamageMultiplier', label: 'CritMult',  step: 0.01, tier: 'CritDmgMult',   desc: 'Damage multiplier for critical/headshot hits' },
    { key: 'ProjectilesPerShot',       label: 'Proj',      step: 1,    desc: 'Number of projectiles fired per trigger pull (e.g. shotgun pellets)' },
    { key: 'BurstSize',                label: 'Burst',     step: 1,    desc: 'Rounds fired per burst (burst-fire weapons only)' },
  ]},
  { name: 'Handling', cols: [
    { key: 'EquipTime_s',    label: 'Equip',    step: 0.01, tier: 'EquipTime_s',   desc: 'Time in seconds to equip/draw the weapon' },
    { key: 'UnequipTime_s',  label: 'Unequip',  step: 0.01, tier: 'UnequipTime_s', desc: 'Time in seconds to holster the weapon' },
    { key: 'BaseBurnRate',   label: 'BurnRate',  step: 0.001, tier: 'BurnRate',     desc: 'Durability loss per shot fired' },
    { key: 'ZoomSpeed',      label: 'ADSSpd',    step: 0.01, tier: 'ZoomSpeed',     desc: 'Time in seconds to enter ADS (aim down sights)' },
  ]},
  { name: 'Recoil', cols: [
    { key: 'HorizRecoil',          label: 'H-Recoil',    step: 0.01, tier: 'HorizRecoil',          desc: 'Horizontal recoil intensity (from curve)' },
    { key: 'VertRecoil',           label: 'V-Recoil',    step: 0.01, tier: 'VertRecoil',           desc: 'Vertical recoil intensity (from curve)' },
    { key: 'RecoilRecov',          label: 'Recov',       step: 0.01, tier: 'RecoilRecov',          desc: 'Recoil recovery speed — how fast crosshair settles after firing' },
    { key: 'RecoilRecovDelay',     label: 'RecovDly',    step: 0.01, tier: 'RecoilRecovDelay',     desc: 'Delay in seconds before recoil recovery starts' },
    { key: 'ZoomRecoilGain',       label: 'ADSRecoil',   step: 0.01, tier: 'ZoomRecoilGain',       desc: 'Recoil gain multiplier when aiming down sights' },
    { key: 'ZoomRecoilRecovScale', label: 'ADSRecov',    step: 0.01, tier: 'ZoomRecoilRecovScale', desc: 'Recoil recovery speed multiplier when ADS' },
  ]},
  { name: 'Dispersion', cols: [
    { key: 'BaseDisp',            label: 'BaseDisp',   step: 0.01, tier: 'BaseDisp',          desc: 'Base standing dispersion (crosshair spread at rest)' },
    { key: 'DispGain',            label: 'DispGain',   step: 0.001, tier: 'DispGain',          desc: 'Dispersion added per shot (from curve)' },
    { key: 'DispMax',             label: 'DispMax',    step: 0.01, tier: 'DispMax',            desc: 'Maximum dispersion from sustained fire' },
    { key: 'DispRecovSpeed',      label: 'DispRecov',  step: 0.01, tier: 'DispRecovSpeed',    desc: 'Speed at which dispersion recovers after firing stops' },
    { key: 'VelocDisp',           label: 'VeloDisp',   step: 0.01, tier: 'VelocDisp',          desc: 'Maximum dispersion added from player movement' },
    { key: 'VelocDispRecov',      label: 'VeloRecov',  step: 0.01, tier: 'VelocDispRecov',    desc: 'Speed at which movement dispersion recovers when standing still' },
    { key: 'ZoomDispScale',       label: 'ADSDisp',    step: 0.01, tier: 'ZoomDispScale',      desc: 'Dispersion multiplier when aiming down sights (lower = tighter)' },
    { key: 'ZoomDispRecovScale',  label: 'ADSDispR',   step: 0.01, tier: 'ZoomDispRecovScale', desc: 'Dispersion recovery speed multiplier when ADS' },
  ]},
  { name: 'AI', cols: [
    { key: 'AIArmorDmgMult',          label: 'AI Armor',   step: 0.1, desc: 'Damage multiplier against AI armor' },
    { key: 'AIArmorPropagationMult',  label: 'AI Prop',    step: 0.1, desc: 'How much damage propagates through AI armor to health' },
    { key: 'AIWeakSpotDmgMult',       label: 'AI Weak',    step: 0.1, desc: 'Damage multiplier for AI weak spot hits' },
  ]},
  { name: 'Projectile', cols: [
    { key: 'LaunchSpeed',    label: 'Proj Speed',  step: 100, tier: 'LaunchSpeed', desc: 'Projectile velocity (energy applied to projectile)' },
    { key: 'FalloffDist',    label: 'Falloff',    step: 100, tier: 'FalloffDist',  desc: 'Distance modifier for damage falloff curve' },
  ]},
];

/** Flat list of all weapon columns (derived from groups) */
const SB_WEAPON_COLS = SB_WEAPON_GROUPS.flatMap(g => g.cols);

/** Tier suffix map built from column definitions that have a `tier` property */
const SB_TIER_MAP = {};
for (const col of SB_WEAPON_COLS) { if (col.tier) SB_TIER_MAP[col.key] = col.tier; }

/**
 * Fields that can be written back to UE assets (direct CDO properties).
 * Everything else (recoil, dispersion, visual, looping reload, quality tiers, etc.)
 * is read-only in the UE writeback pipeline.
 */
const SB_SAVEABLE_FIELDS = new Set([
  'BaseDamage','BaseFireRate_RPM','BaseClipSize','BaseReloadTime_s','BaseCooldownTime_s',
  'BaseBurnRate','BaseFirePower','LaunchSpeed','BurstSize','ProjectilesPerShot',
  'CriticalDamageMultiplier',
  'EquipTime_s','UnequipTime_s',
  'AIArmorDmgMult','AIArmorPropagationMult','AIWeakSpotDmgMult',
  'BaseDisp','DispMax','VelocDisp','VelocDispRecov',
  'ZoomDispScale','ZoomDispRecovScale','ZoomSpeed',
]);

/** Check whether a sandbox field key can be saved back to UE */
function isSandboxFieldSaveable(fieldKey) {
  // Tier-qualified keys (e.g. Q1_Damage) are never directly saveable
  if (/^Q\d+_/.test(fieldKey)) return false;
  return SB_SAVEABLE_FIELDS.has(fieldKey);
}

/** Rebuilds the UE Export Preview log showing what would be saved to Unreal assets. */
function updateUEExportLog() {
  const logEl = document.getElementById('sb-ue-export-log');
  const bodyEl = document.getElementById('sb-ue-log-body');
  const summaryEl = document.getElementById('sb-ue-log-summary');
  if (!logEl || !bodyEl || !summaryEl) return;

  if (!state || !state.overrides || !state.overrides.weapons) {
    logEl.style.display = 'none';
    return;
  }

  const weapons = state.overrides.weapons;
  const entries = [];

  for (const wName in weapons) {
    const ov = weapons[wName];
    if (!ov || typeof ov !== 'object') continue;
    const orig = state._originals.weapons.find(o => o.Name === wName);
    for (const field of SB_SAVEABLE_FIELDS) {
      if (ov[field] !== undefined && ov[field] !== null && ov[field] !== '') {
        const origVal = orig ? orig[field] : '?';
        const displayName = orig && orig.DisplayName ? orig.DisplayName : wName;
        entries.push({ weapon: displayName, daName: wName, field, origVal, newVal: ov[field] });
      }
    }
  }

  // Only show the UE export log when running inside Unreal Editor
  const isInUE = typeof window.__ue_receive === 'function';

  if (entries.length === 0 || !isInUE) {
    logEl.style.display = 'none';
    return;
  }

  logEl.style.display = '';
  const weaponCount = new Set(entries.map(e => e.daName)).size;
  summaryEl.textContent = `${entries.length} change${entries.length !== 1 ? 's' : ''} · ${weaponCount} weapon${weaponCount !== 1 ? 's' : ''}`;

  // Group entries by weapon
  let html = '';
  let lastWeapon = '';
  for (const e of entries) {
    if (e.weapon !== lastWeapon) {
      lastWeapon = e.weapon;
      html += `<div class="sb-ue-log-weapon">${e.weapon}</div>`;
    }
    let deltaStr = '';
    const numOrig = parseFloat(e.origVal), numNew = parseFloat(e.newVal);
    if (!isNaN(numOrig) && !isNaN(numNew) && numOrig !== 0) {
      const pct = ((numNew - numOrig) / Math.abs(numOrig)) * 100;
      const color = pct > 0.05 ? 'var(--green)' : pct < -0.05 ? 'var(--red)' : 'var(--muted)';
      deltaStr = ` <span style="color:${color};font-size:10px;font-weight:600">(${pct > 0 ? '+' : ''}${pct.toFixed(1)}%)</span>`;
    }
    html += '<div class="sb-ue-log-change">';
    html += `<span class="sb-ue-log-field">${e.field}</span>`;
    html += `<span class="sb-ue-log-orig">${typeof e.origVal === 'number' ? e.origVal.toFixed(2) : e.origVal}</span>`;
    html += `<span class="sb-ue-log-arrow">→</span>`;
    html += `<span class="sb-ue-log-value">${typeof e.newVal === 'number' ? e.newVal.toFixed(2) : e.newVal}</span>`;
    html += deltaStr;
    html += '</div>';
  }
  bodyEl.innerHTML = html;
}

/** Shield columns for sandbox editing */
const SB_SHIELD_GROUPS = [
  { name: 'Armor', cols: [
    { key: 'BaseArmorPerPlate',    label: 'Armor/Plate', step: 1,    desc: 'Armor points per shield plate (protected — read-only in UE)' },
    { key: 'BaseDamageMitigation', label: 'Mitigation',  step: 0.01, desc: 'Damage mitigation per plate (protected — read-only in UE)' },
    { key: 'MaxArmorPlates',       label: 'MaxPlates',   step: 1,    desc: 'Maximum number of armor plates' },
    { key: 'BaseArmorValue',       label: 'ArmorValue',  step: 1,    desc: 'Total base armor value' },
  ]},
  { name: 'Durability', cols: [
    { key: 'DurabilityLossFromArmorDamage', label: 'DuraLoss', step: 0.01, desc: 'Durability lost per point of armor damage' },
  ]},
];
const SB_SHIELD_COLS = SB_SHIELD_GROUPS.flatMap(g => g.cols);
const SB_SHIELD_SAVEABLE = new Set(['MaxArmorPlates', 'BaseArmorValue', 'DurabilityLossFromArmorDamage']);
function isShieldFieldSaveable(key) { return SB_SHIELD_SAVEABLE.has(key); }

/** Shield tier suffix map */
const SB_SHIELD_TIER_MAP = {
  'BaseArmorPerPlate':    'ArmorPerPlate',
  'BaseDamageMitigation': 'DamageMitigation',
};

/** Update the override badge count in toolbar + tab button */
function updateSandboxBadge() {
  const n = countOverrides();
  const el = document.getElementById('sb-badge');
  if (el) {
    el.textContent = n === 0 ? '0 overrides' : `${n} override${n !== 1 ? 's' : ''}`;
    el.classList.toggle('empty', n === 0);
  }
  const resetBtn = document.getElementById('sb-reset-all');
  if (resetBtn) resetBtn.disabled = n === 0;
  const tabBtn = document.querySelector('#tabs-main .tab-btn[data-tab="sandbox"]');
  if (tabBtn) tabBtn.textContent = n > 0 ? `Tuning (${n})` : 'Tuning';

  // Update per-sub-tab counts
  const wCount = Object.keys(state.overrides.weapons || {}).length;
  const sCount = Object.keys(state.overrides.shields || {}).length;
  const mCount = Object.keys(state.overrides.mods || {}).length;
  document.querySelectorAll('#sb-subtabs .sb-subtab').forEach(btn => {
    const tab = btn.dataset.sb;
    if (tab === 'weapons') btn.textContent = wCount > 0 ? 'Firearms (' + wCount + ')' : 'Firearms';
    else if (tab === 'shields') btn.textContent = sCount > 0 ? 'Shields (' + sCount + ')' : 'Shields';
    else if (tab === 'mods') btn.textContent = mCount > 0 ? 'Mods (' + mCount + ')' : 'Mods';
  });
}

/** Apply a single field override for a weapon, shield, or mod */
function setSandboxOverride(category, itemName, fieldKey, newValue) {
  const numNew = parseFloat(newValue);

  // Check if this is a custom item — edit it directly instead of using overrides
  const customItem = state.customItems[category].find(c => c.Name === itemName);
  if (customItem) {
    customItem[fieldKey] = isNaN(numNew) ? newValue : numNew;
    applyOverrides();
    saveSandbox();
    updateSandboxBadge();
    renderSandboxAnalysis();
    return;
  }

  // Original item — use override layer
  const originals = state._originals[category];
  const orig = originals.find(o => o.Name === itemName);
  if (!orig) return;

  const prevVal = state.overrides[category][itemName] ? state.overrides[category][itemName][fieldKey] : orig[fieldKey];
  const displayPrev = (prevVal !== undefined && prevVal !== null) ? (typeof prevVal === 'number' ? prevVal.toFixed(2) : prevVal) : orig[fieldKey];
  const displayNew = isNaN(numNew) ? newValue : numNew.toFixed(2);
  pushSandboxUndo(category, itemName, fieldKey + ': ' + displayPrev + ' → ' + displayNew);

  const origVal = orig[fieldKey];
  const numOrig = parseFloat(origVal);

  if (!state.overrides[category][itemName]) state.overrides[category][itemName] = {};

  // If value matches original, remove the override; otherwise set it
  if (!isNaN(numNew) && !isNaN(numOrig) && Math.abs(numNew - numOrig) < 1e-9) {
    delete state.overrides[category][itemName][fieldKey];
    if (Object.keys(state.overrides[category][itemName]).length === 0) {
      delete state.overrides[category][itemName];
    }
  } else {
    state.overrides[category][itemName][fieldKey] = isNaN(numNew) ? newValue : numNew;
  }

  applyOverrides();
  saveSandbox();
  updateSandboxBadge();
  renderSandboxAnalysis();
}

/** Reset all overrides for a single item */
function resetSandboxItem(category, itemName) {
  const ov = state.overrides[category][itemName];
  const numFields = ov ? Object.keys(ov).length : 0;
  pushSandboxUndo(category, itemName, 'Reset all (' + numFields + ' field' + (numFields !== 1 ? 's' : '') + ')');
  delete state.overrides[category][itemName];
  applyOverrides();
  saveSandbox();
  updateSandboxBadge();
}

/* ── Global Undo / Redo ── */
const _globalUndoStack = [];
const _globalRedoStack = [];
const _GLOBAL_UNDO_LIMIT = 100;

/** Snapshot the entire overrides state for global undo */
function _pushGlobalUndo(actionDesc) {
  _globalUndoStack.push({
    overrides: JSON.parse(JSON.stringify(state.overrides)),
    customItems: JSON.parse(JSON.stringify(state.customItems)),
    desc: actionDesc || 'change',
  });
  if (_globalUndoStack.length > _GLOBAL_UNDO_LIMIT) _globalUndoStack.shift();
  // Any new action clears the redo stack
  _globalRedoStack.length = 0;
  _updateGlobalUndoRedoButtons();
}

function globalUndo() {
  if (_globalUndoStack.length === 0) return;
  // Save current state to redo stack
  _globalRedoStack.push({
    overrides: JSON.parse(JSON.stringify(state.overrides)),
    customItems: JSON.parse(JSON.stringify(state.customItems)),
    desc: 'redo',
  });
  const entry = _globalUndoStack.pop();
  state.overrides = entry.overrides;
  state.customItems = entry.customItems;
  applyOverrides();
  saveSandbox();
  updateSandboxBadge();
  renderSandbox();
  _updateGlobalUndoRedoButtons();
}

function globalRedo() {
  if (_globalRedoStack.length === 0) return;
  // Save current state to undo stack (without clearing redo)
  _globalUndoStack.push({
    overrides: JSON.parse(JSON.stringify(state.overrides)),
    customItems: JSON.parse(JSON.stringify(state.customItems)),
    desc: 'undo',
  });
  const entry = _globalRedoStack.pop();
  state.overrides = entry.overrides;
  state.customItems = entry.customItems;
  applyOverrides();
  saveSandbox();
  updateSandboxBadge();
  renderSandbox();
  _updateGlobalUndoRedoButtons();
}

function _updateGlobalUndoRedoButtons() {
  const undoBtn = document.getElementById('sb-global-undo');
  const redoBtn = document.getElementById('sb-global-redo');
  if (undoBtn) {
    undoBtn.disabled = _globalUndoStack.length === 0;
    undoBtn.title = _globalUndoStack.length > 0
      ? `Undo: ${_globalUndoStack[_globalUndoStack.length - 1].desc} (${_globalUndoStack.length} in stack)\nCtrl+Z`
      : 'Nothing to undo (Ctrl+Z)';
  }
  if (redoBtn) {
    redoBtn.disabled = _globalRedoStack.length === 0;
    redoBtn.title = _globalRedoStack.length > 0
      ? `Redo (${_globalRedoStack.length} in stack)\nCtrl+Y / Ctrl+Shift+Z`
      : 'Nothing to redo (Ctrl+Y / Ctrl+Shift+Z)';
  }
}

/** Push the current overrides for an item onto the undo stack before modifying */
function pushSandboxUndo(category, itemName, actionDesc) {
  // Also push to global undo stack
  _pushGlobalUndo(category + '/' + itemName + ': ' + (actionDesc || 'change'));
  const key = category + ':' + itemName;
  if (!state.sandbox.undoStack[key]) state.sandbox.undoStack[key] = [];
  const current = state.overrides[category][itemName];
  state.sandbox.undoStack[key].push({
    overrides: current ? JSON.parse(JSON.stringify(current)) : null,
    desc: actionDesc || 'change'
  });
  // Limit per-item stack size
  if (state.sandbox.undoStack[key].length > 50) state.sandbox.undoStack[key].shift();
  // Enable undo button and update its tooltip
  updateUndoButtonState(itemName, category);
}

/** Updates the undo button's disabled state and tooltip for a specific item */
function updateUndoButtonState(itemName, category) {
  document.querySelectorAll(`.sb-undo-btn[data-sb-undo="${CSS.escape(itemName)}"]`).forEach(btn => {
    btn.disabled = !hasSandboxUndo(category, itemName);
    btn.title = getUndoTooltip(category, itemName);
  });
}

/** Check if an item has undo history */
function hasSandboxUndo(category, itemName) {
  const key = category + ':' + itemName;
  return state.sandbox.undoStack[key] && state.sandbox.undoStack[key].length > 0;
}

/** Build tooltip text for an undo button showing change history */
function getUndoTooltip(category, itemName) {
  const key = category + ':' + itemName;
  const stack = state.sandbox.undoStack[key] || [];
  if (stack.length === 0) return 'No changes to undo';
  const lines = ['Undo history (newest first):'];
  for (let i = stack.length - 1; i >= 0; i--) {
    lines.push((stack.length - i) + '. ' + stack[i].desc);
  }
  return lines.join('\n');
}

/** Undo the last change for a specific item */
function undoSandboxItem(category, itemName) {
  const key = category + ':' + itemName;
  if (!state.sandbox.undoStack[key] || state.sandbox.undoStack[key].length === 0) return;
  const entry = state.sandbox.undoStack[key].pop();
  if (entry.overrides === null) {
    delete state.overrides[category][itemName];
  } else {
    state.overrides[category][itemName] = entry.overrides;
  }
  applyOverrides();
  saveSandbox();
  updateSandboxBadge();
  renderSandbox();
}

/** Reset ALL sandbox overrides and custom items */
function resetSandboxAll() {
  _pushGlobalUndo('Reset All');
  state.overrides = { weapons: {}, shields: {}, mods: {} };
  state.customItems = { weapons: [], shields: [], mods: [] };
  state.sandbox.undoStack = {};
  applyOverrides();
  saveSandbox();
  updateSandboxBadge();
  renderSandbox();
  _updateGlobalUndoRedoButtons();
}

/** Export overrides + custom items as a downloadable JSON file */
function exportSandbox() {
  const data = {
    version: 1,
    date: new Date().toISOString().slice(0, 10),
    description: '',
    overrides: state.overrides,
    customItems: state.customItems,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `balance-patch-${data.date}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Import overrides from a JSON file */
function importSandbox(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      // Sanitize imported override field values to finite numbers — externally produced
      // JSON files could contain non-numeric strings that would later corrupt the AS pipe
      // protocol or display NaN in the sandbox table. Mirrors __ue_applySession behavior.
      const sanitizeBucket = (bucket) => {
        if (!bucket || typeof bucket !== 'object') return {};
        const cleaned = {};
        for (const [name, ov] of Object.entries(bucket)) {
          if (!ov || typeof ov !== 'object') continue;
          const safe = {};
          for (const [field, v] of Object.entries(ov)) {
            if (v === undefined || v === null || v === '') continue;
            const n = parseFloat(v);
            if (isFinite(n)) safe[field] = n;
            else console.warn('importSandbox: dropped non-numeric override ' + name + '.' + field);
          }
          if (Object.keys(safe).length > 0) cleaned[name] = safe;
        }
        return cleaned;
      };
      if (data.overrides) {
        // Merge sanitized imported overrides with existing
        for (const cat of ['weapons', 'shields', 'mods']) {
          const incoming = sanitizeBucket(data.overrides[cat]);
          for (const [name, ov] of Object.entries(incoming)) {
            state.overrides[cat][name] = { ...(state.overrides[cat][name] || {}), ...ov };
          }
        }
      }
      if (data.customItems) {
        for (const cat of ['weapons', 'shields', 'mods']) {
          if (data.customItems[cat]) {
            for (const item of data.customItems[cat]) {
              if (!state.customItems[cat].some(c => c.Name === item.Name)) {
                state.customItems[cat].push(item);
              }
            }
          }
        }
      }
      applyOverrides();
      saveSandbox();
      updateSandboxBadge();
      renderSandbox();
    } catch (err) {
      alert('Failed to import JSON: ' + err.message);
    }
  };
  reader.readAsText(file);
}

/** Main sandbox render entry point */
function renderSandbox() {
  wireSandboxGlobalEvents();
  updateSandboxBadge();

  // Update sub-tab active state
  document.querySelectorAll('#sb-subtabs .sb-subtab').forEach(b => {
    b.classList.toggle('active', b.dataset.sb === state.sandbox.subTab);
  });

  // Update modified-only checkbox
  const modCheck = document.getElementById('sb-modified-only');
  if (modCheck) modCheck.checked = state.sandbox.modifiedOnly;

  const devCheck = document.getElementById('sb-show-dev');
  if (devCheck) devCheck.checked = state.sandbox.showDev;

  // Render the appropriate sub-tab content
  if (state.sandbox.subTab === 'weapons') renderSandboxWeapons();
  else if (state.sandbox.subTab === 'shields') renderSandboxShields();
  else if (state.sandbox.subTab === 'mods') renderSandboxMods();

  // Update the UE export preview log
  updateUEExportLog();
}

/** Render the weapon editing table */
function renderSandboxWeapons() {
  const wrap = document.getElementById('sb-table-wrap');
  if (!wrap) return;

  if (!state.weapons.length) {
    wrap.innerHTML = '<div class="sb-empty"><div class="sb-empty-icon"></div>No firearms loaded. Import a Firearm CSV to begin.</div>';
    document.getElementById('sb-type-pills').innerHTML = '';
    document.getElementById('sb-rarity-pills').innerHTML = '';
    return;
  }

  // Build type pills
  const types = [...new Set(state.weapons.map(w => w.WeaponType))].sort();
  const pillWrap = document.getElementById('sb-type-pills');
  if (pillWrap) {
    const tf = state.sandbox.typeFilter;
    let ph = buildPillHTML('All', { active: !tf || tf === 'all', dataAttrs: { sbtype: 'all' } });
    for (const t of types) {
      const c = WEAPON_COLORS[t] ? WEAPON_COLORS[t].replace('0.85', '1') : undefined;
      ph += buildPillHTML(t, { active: tf === t, dataAttrs: { sbtype: t }, dotColor: c });
    }
    pillWrap.innerHTML = ph;
    pillWrap.querySelectorAll('.filter-pill').forEach(p => {
      p.onclick = () => { state.sandbox.typeFilter = p.dataset.sbtype; renderSandboxWeapons(); };
    });
  }

  // Build rarity pills
  const rarities = [...new Set(state.weapons.map(w => w.Rarity).filter(Boolean))].sort();
  const rarityWrap = document.getElementById('sb-rarity-pills');
  if (rarityWrap && rarities.length > 0) {
    const rf = state.sandbox.rarityFilter;
    let rh = buildPillHTML('All', { active: !rf || rf === 'all', dataAttrs: { sbrarity: 'all' } });
    for (const r of rarities) {
      const rm = RARITY_MAP[r];
      rh += buildPillHTML(rm ? rm.name : r, { active: rf === r, dataAttrs: { sbrarity: r }, dotColor: rm ? rm.color : undefined });
    }
    rarityWrap.innerHTML = rh;
    rarityWrap.querySelectorAll('.filter-pill').forEach(p => {
      p.onclick = () => { state.sandbox.rarityFilter = p.dataset.sbrarity; renderSandboxWeapons(); };
    });
  } else if (rarityWrap) {
    rarityWrap.innerHTML = '';
  }

  // Filter weapons
  let weapons = [...state.weapons];
  const tf = state.sandbox.typeFilter;
  if (tf && tf !== 'all') weapons = weapons.filter(w => w.WeaponType === tf);
  const rf = state.sandbox.rarityFilter;
  if (rf && rf !== 'all') weapons = weapons.filter(w => w.Rarity === rf);
  if (!state.sandbox.showDev) {
    weapons = weapons.filter(w => !w._isDev);
  }
  if (state.sandbox.modifiedOnly) {
    weapons = weapons.filter(w =>
      state.overrides.weapons[w.Name] || state.customItems.weapons.some(cw => cw.Name === w.Name)
    );
  }

  if (!weapons.length) {
    wrap.innerHTML = '<div class="sb-empty">No matching firearms.</div>';
    return;
  }

  // Sort weapons
  const sCol = state.sandbox.sort.col;
  const sAsc = state.sandbox.sort.asc;
  weapons.sort((a, b) => {
    let va = sCol === 'Name' ? displayName(a) : a[sCol];
    let vb = sCol === 'Name' ? displayName(b) : b[sCol];
    if (va === undefined || va === null) va = '';
    if (vb === undefined || vb === null) vb = '';
    if (typeof va === 'number' && typeof vb === 'number') return sAsc ? va - vb : vb - va;
    va = String(va).toLowerCase(); vb = String(vb).toLowerCase();
    return sAsc ? va.localeCompare(vb) : vb.localeCompare(va);
  });

  // Build table with category group headers
  const idCols = 4; // expand, name, type, mode
  let h = '<table class="sb-table"><thead>';
  // Row 1: category group headers
  h += '<tr class="sb-group-row">';
  h += '<th></th><th class="sb-sep"></th><th class="sb-sticky-0"></th><th class="sb-sticky-1"></th><th colspan="2"></th>';
  for (const g of SB_WEAPON_GROUPS) h += `<th colspan="${g.cols.length}" class="sb-group-hdr">${g.name}</th>`;
  h += '</tr>';
  // Row 2: individual column headers (clickable for sorting)
  const sortCol = state.sandbox.sort.col;
  const sortAsc = state.sandbox.sort.asc;
  const sortArrow = (key) => sortCol === key ? (sortAsc ? ' ▲' : ' ▼') : '';
  h += '<tr>';
  h += '<th style="width:90px"></th>';
  h += '<th class="sb-sep"></th>';
  h += '<th class="sb-sticky-0" style="width:20px"></th>';
  h += `<th class="sb-sticky-1 sb-sortable" data-sb-sort="Name">Name${sortArrow('Name')}</th>`;
  h += `<th class="sb-sortable" data-sb-sort="WeaponType">Type${sortArrow('WeaponType')}</th>`;
  h += `<th class="sb-sortable" data-sb-sort="FiringMode">Mode${sortArrow('FiringMode')}</th>`;
  for (const col of SB_WEAPON_COLS) {
    const rdonly = !isSandboxFieldSaveable(col.key);
    const tooltip = (col.desc || col.key) + (rdonly ? '\n⚠ Editable here for testing, but cannot be saved to UE assets' : '') + '\n[' + col.key + ']';
    h += `<th class="sb-sortable${rdonly ? ' sb-field-readonly-hdr' : ''}" data-sb-sort="${col.key}" title="${tooltip}">${col.label}${sortArrow(col.key)}</th>`;
  }
  h += '</tr></thead><tbody>';

  // Compute per-weapon delta indicators — warn when overrides shift a weapon's DPS/TTK significantly
  // compared to its ORIGINAL (unmodified) values. This is self-relative, not cross-weapon.
  function getDeltaBadge(w) {
    const ov = state.overrides.weapons[w.Name];
    if (!ov || Object.keys(ov).length === 0) return ''; // no overrides = no warning

    if (typeof calcDPS !== 'function' || typeof calcSustainedDPS !== 'function') return '';

    try {
      const orig = state._originals.weapons.find(o => o.Name === w.Name);
      if (!orig) return '';

      const q = 0;
      const hp = typeof getPlayerHP === 'function' ? getPlayerHP() : 100;

      // Current (with overrides applied)
      const curDPS = calcDPS(w, q);
      const curSDPS = calcSustainedDPS(w, q);
      const curTTK = curSDPS > 0 ? hp / curSDPS : Infinity;

      // Original (before overrides) — compute from original data
      const origDPS = calcDPS(orig, q);
      const origSDPS = calcSustainedDPS(orig, q);
      const origTTK = origSDPS > 0 ? hp / origSDPS : Infinity;

      // Percentage changes
      const dpsPct = origDPS > 0 ? ((curDPS - origDPS) / origDPS * 100) : 0;
      const sdpsPct = origSDPS > 0 ? ((curSDPS - origSDPS) / origSDPS * 100) : 0;
      const ttkPct = origTTK > 0 && origTTK < Infinity ? ((curTTK - origTTK) / origTTK * 100) : 0;
      const maxPct = Math.max(Math.abs(dpsPct), Math.abs(sdpsPct), Math.abs(ttkPct));

      if (maxPct < 10) return ''; // <10% change = no indicator

      const details = 'DPS: ' + (dpsPct >= 0 ? '+' : '') + dpsPct.toFixed(0) + '%'
        + ' | Sust.DPS: ' + (sdpsPct >= 0 ? '+' : '') + sdpsPct.toFixed(0) + '%'
        + ' | TTK: ' + (ttkPct >= 0 ? '+' : '') + ttkPct.toFixed(0) + '%';

      if (maxPct < 25) {
        return ` <span class="sb-balance-badge" style="font-size:9px;padding:1px 4px;border-radius:3px;background:rgba(255,200,8,.15);color:#f0ad4e" title="Moderate change from original\n${details}">~${Math.round(maxPct)}%</span>`;
      } else if (maxPct < 50) {
        return ` <span class="sb-balance-badge" style="font-size:9px;padding:1px 4px;border-radius:3px;background:rgba(255,140,0,.2);color:#ff8c00" title="Large change from original\n${details}">⚠ ${Math.round(maxPct)}%</span>`;
      } else {
        return ` <span class="sb-balance-badge" style="font-size:9px;padding:1px 4px;border-radius:3px;background:rgba(229,62,65,.15);color:var(--red)" title="Very large change from original — review before saving\n${details}">⚠ ${Math.round(maxPct)}%</span>`;
      }
    } catch(e) { return ''; }
  }

  for (const w of weapons) {
    const isCustom = state.customItems.weapons.some(cw => cw.Name === w.Name);
    const ov = state.overrides.weapons[w.Name] || {};
    const hasOv = Object.keys(ov).length > 0;
    const isExpanded = state.sandbox.expanded.has(w.Name);
    const numTiers = w.NumQualityLevels || 0;

    h += `<tr class="${isCustom ? 'sb-custom-row' : ''}" data-sb-weapon="${w.Name}">`;
    h += '<td class="sb-row-actions">';
    if (isCustom) {
      h += `<button class="sb-delete-row" data-sb-cat="weapons" data-sb-delete="${w.Name}" title="Delete custom firearm">✕</button>`;
    } else {
      h += `<button class="sb-reset-row" data-sb-cat="weapons" data-sb-reset="${w.Name}"${hasOv ? '' : ' disabled'} title="Reset all changes for this firearm">Reset</button>`;
    }
    h += `<button class="sb-undo-btn" data-sb-undo="${w.Name}" title="${getUndoTooltip('weapons', w.Name)}" onclick="undoSandboxItem('weapons','${w.Name}')"${hasSandboxUndo('weapons', w.Name) ? '' : ' disabled'}>Undo</button>`;
    h += '</td>';
    h += '<td class="sb-sep"></td>';
    h += `<td class="sb-sticky-0">${numTiers > 1 ? `<button class="sb-expand" data-sb-expand="${w.Name}" title="${isExpanded ? 'Collapse' : 'Show'} quality tiers (${numTiers} levels)">${isExpanded ? '▾ Tiers' : '▸ Tiers'}</button>` : ''}</td>`;
    h += `<td class="sb-name sb-sticky-1" title="${w.Name}\nClick row to open Quick Analysis">${displayName(w)}${isCustom ? '<span class="sb-custom-badge">Custom</span>' : ''}${getDeltaBadge(w)}</td>`;
    h += `<td class="sb-readonly">${w.WeaponType}</td>`;
    h += `<td class="sb-readonly">${w.FiringMode}</td>`;

    for (const col of SB_WEAPON_COLS) {
      const val = w[col.key];
      const isMod = ov[col.key] !== undefined;
      const isEmpty = (val === undefined || val === null || val === 0) && !isMod;
      const rdonly = !isSandboxFieldSaveable(col.key);
      // Compute % delta from original
      let deltaHtml = '';
      if (isMod) {
        const origItem = state._originals.weapons.find(o => o.Name === w.Name);
        const origVal = origItem ? parseFloat(origItem[col.key]) : NaN;
        const curVal = parseFloat(val);
        if (!isNaN(origVal) && !isNaN(curVal) && origVal !== 0) {
          const pct = ((curVal - origVal) / Math.abs(origVal)) * 100;
          const color = pct > 0.05 ? 'var(--green)' : pct < -0.05 ? 'var(--red)' : 'var(--muted)';
          deltaHtml = `<span class="sb-delta" style="color:${color}">${pct > 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
        }
      }
      h += `<td class="sb-cell${isMod ? ' modified' : ''}">`;
      h += `<input type="number" class="sb-input${isMod ? ' modified' : ''}${rdonly ? ' sb-field-readonly' : ''}" value="${isEmpty ? '' : val}" step="${col.step}" data-sb-cat="weapons" data-sb-name="${w.Name}" data-sb-field="${col.key}"${isEmpty ? ' placeholder="—"' : ''}${rdonly ? ' title="Editable here for testing, but cannot be saved to UE assets"' : ''}>`;
      h += deltaHtml;
      h += '</td>';
    }

    h += '</tr>';

    // Tier expansion sub-rows (start from Q1 — Q0/Tier I is always identical to base)
    if (isExpanded && numTiers > 1) {
      for (let q = 1; q < numTiers; q++) {
        h += `<tr class="sb-tier-row" data-sb-weapon="${w.Name}" data-sb-tier="${q}">`;
        h += '<td></td>';
        h += '<td class="sb-sep"></td>';
        h += '<td class="sb-sticky-0"></td>';
        h += `<td class="sb-tier-label sb-sticky-1" colspan="3">Tier ${toRoman(q)}</td>`;
        for (const col of SB_WEAPON_COLS) {
          const tierSuffix = SB_TIER_MAP[col.key];
          if (tierSuffix) {
            const qKey = `Q${q}_${tierSuffix}`;
            const val = w[qKey] ?? '';
            const isMod = ov[qKey] !== undefined;
            const rdonly = !isSandboxFieldSaveable(qKey);
            let tDeltaHtml = '';
            if (isMod) {
              const origItem = state._originals.weapons.find(o => o.Name === w.Name);
              const origVal = origItem ? parseFloat(origItem[qKey]) : NaN;
              const curVal = parseFloat(val);
              if (!isNaN(origVal) && !isNaN(curVal) && origVal !== 0) {
                const pct = ((curVal - origVal) / Math.abs(origVal)) * 100;
                const color = pct > 0.05 ? 'var(--green)' : pct < -0.05 ? 'var(--red)' : 'var(--muted)';
                tDeltaHtml = `<span class="sb-delta" style="color:${color}">${pct > 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
              }
            }
            h += `<td class="sb-cell${isMod ? ' modified' : ''}">`;
            h += `<input type="number" class="sb-input${isMod ? ' modified' : ''}${rdonly ? ' sb-field-readonly' : ''}" value="${val}" step="${col.step}" data-sb-cat="weapons" data-sb-name="${w.Name}" data-sb-field="${qKey}"${rdonly ? ' title="Editable here for testing, but cannot be saved to UE assets"' : ''}>`;
            h += tDeltaHtml;
            h += '</td>';
          } else {
            h += '<td></td>';
          }
        }
        h += '</tr>';
      }
    }
  }

  h += '</tbody></table>';
  wrap.innerHTML = h;
  wireSandboxTableEvents();
}

/** Render the shield editing table */
function renderSandboxShields() {
  const wrap = document.getElementById('sb-table-wrap');
  if (!wrap) return;

  if (!state.shields.length) {
    wrap.innerHTML = '<div class="sb-empty"><div class="sb-empty-icon"></div>No shields loaded. Import an Armor CSV to begin.</div>';
    document.getElementById('sb-type-pills').innerHTML = '';
    document.getElementById('sb-rarity-pills').innerHTML = '';
    return;
  }

  // Build armor type pills (Light / Medium / Heavy)
  const armorTypes = [...new Set(state.shields.map(s => s.ArmorType).filter(Boolean))];
  const ARMOR_ORDER = { Light: 1, Medium: 2, Heavy: 3 };
  armorTypes.sort((a, b) => (ARMOR_ORDER[a] || 99) - (ARMOR_ORDER[b] || 99));
  const typeWrap = document.getElementById('sb-type-pills');
  if (typeWrap && armorTypes.length > 0) {
    const stf = state.sandbox.shieldTypeFilter;
    let ph = buildPillHTML('All', { active: !stf || stf === 'all', dataAttrs: { sbshieldtype: 'all' } });
    for (const t of armorTypes) {
      ph += buildPillHTML(t, { active: stf === t, dataAttrs: { sbshieldtype: t }, dotColor: SHIELD_COLORS[t] || '#888' });
    }
    typeWrap.innerHTML = ph;
    typeWrap.querySelectorAll('.filter-pill').forEach(p => {
      p.onclick = () => { state.sandbox.shieldTypeFilter = p.dataset.sbshieldtype; renderSandboxShields(); };
    });
  } else if (typeWrap) { typeWrap.innerHTML = ''; }

  // Build rarity pills for shields
  const shieldRarities = [...new Set(state.shields.map(s => s.Rarity).filter(Boolean))].sort();
  const rarityWrap = document.getElementById('sb-rarity-pills');
  if (rarityWrap && shieldRarities.length > 0) {
    const rf = state.sandbox.rarityFilter;
    let rh = buildPillHTML('All', { active: !rf || rf === 'all', dataAttrs: { sbrarity: 'all' } });
    for (const r of shieldRarities) {
      const rm = RARITY_MAP[r];
      rh += buildPillHTML(rm ? rm.name : r, { active: rf === r, dataAttrs: { sbrarity: r }, dotColor: rm ? rm.color : undefined });
    }
    rarityWrap.innerHTML = rh;
    rarityWrap.querySelectorAll('.filter-pill').forEach(p => {
      p.onclick = () => { state.sandbox.rarityFilter = p.dataset.sbrarity; renderSandboxShields(); };
    });
  } else if (rarityWrap) { rarityWrap.innerHTML = ''; }

  let shields = [...state.shields];
  const stf = state.sandbox.shieldTypeFilter;
  if (stf && stf !== 'all') shields = shields.filter(s => s.ArmorType === stf);
  const rf = state.sandbox.rarityFilter;
  if (rf && rf !== 'all') shields = shields.filter(s => s.Rarity === rf);
  if (!state.sandbox.showDev) {
    shields = shields.filter(s => !s._isDev);
  }
  if (state.sandbox.modifiedOnly) {
    shields = shields.filter(s =>
      state.overrides.shields[s.Name] || state.customItems.shields.some(cs => cs.Name === s.Name)
    );
  }

  if (!shields.length) {
    wrap.innerHTML = '<div class="sb-empty">No matching shields.</div>';
    return;
  }

  // Sort shields
  const sCol = state.sandbox.sort.col;
  const sAsc = state.sandbox.sort.asc;
  shields.sort((a, b) => {
    let va = sCol === 'Name' ? (a.DisplayName || a.Name) : a[sCol];
    let vb = sCol === 'Name' ? (b.DisplayName || b.Name) : b[sCol];
    if (va === undefined || va === null) va = '';
    if (vb === undefined || vb === null) vb = '';
    if (typeof va === 'number' && typeof vb === 'number') return sAsc ? va - vb : vb - va;
    va = String(va).toLowerCase(); vb = String(vb).toLowerCase();
    return sAsc ? va.localeCompare(vb) : vb.localeCompare(va);
  });

  const sortCol = state.sandbox.sort.col;
  const sortAsc = state.sandbox.sort.asc;
  const sortArrow = (key) => sortCol === key ? (sortAsc ? ' ▲' : ' ▼') : '';

  // Build table — matching Firearms table structure
  let h = '<table class="sb-table"><thead>';
  // Row 1: category group headers
  h += '<tr class="sb-group-row">';
  h += '<th></th><th class="sb-sep"></th><th class="sb-sticky-0"></th><th class="sb-sticky-1"></th><th></th>';
  for (const g of SB_SHIELD_GROUPS) h += `<th colspan="${g.cols.length}" class="sb-group-hdr">${g.name}</th>`;
  h += '</tr>';
  // Row 2: individual column headers
  h += '<tr>';
  h += '<th style="width:90px"></th>';
  h += '<th class="sb-sep"></th>';
  h += '<th class="sb-sticky-0" style="width:20px"></th>';
  h += `<th class="sb-sticky-1 sb-sortable" data-sb-sort="Name">Name${sortArrow('Name')}</th>`;
  h += `<th class="sb-sortable" data-sb-sort="ArmorType">Type${sortArrow('ArmorType')}</th>`;
  for (const col of SB_SHIELD_COLS) {
    const rdonly = !isShieldFieldSaveable(col.key);
    const tooltip = (col.desc || col.key) + (rdonly ? '\n⚠ Editable here for testing, but cannot be saved to UE assets' : '') + '\n[' + col.key + ']';
    h += `<th class="sb-sortable${rdonly ? ' sb-field-readonly-hdr' : ''}" data-sb-sort="${col.key}" title="${tooltip}">${col.label}${sortArrow(col.key)}</th>`;
  }
  h += '</tr></thead><tbody>';

  for (const s of shields) {
    const isCustom = state.customItems.shields.some(cs => cs.Name === s.Name);
    const ov = state.overrides.shields[s.Name] || {};
    const hasOv = Object.keys(ov).length > 0;
    const isExpanded = state.sandbox.expanded.has(s.Name);
    const numTiers = s.NumQualityLevels || 0;

    h += `<tr class="${isCustom ? 'sb-custom-row' : ''}" data-sb-shield="${s.Name}">`;
    h += '<td class="sb-row-actions">';
    if (isCustom) {
      h += `<button class="sb-delete-row" data-sb-cat="shields" data-sb-delete="${s.Name}" title="Delete custom shield">✕</button>`;
    } else {
      h += `<button class="sb-reset-row" data-sb-cat="shields" data-sb-reset="${s.Name}"${hasOv ? '' : ' disabled'} title="Reset all changes for this shield">Reset</button>`;
    }
    h += `<button class="sb-undo-btn" data-sb-undo="${s.Name}" title="${getUndoTooltip('shields', s.Name)}" onclick="undoSandboxItem('shields','${s.Name}')"${hasSandboxUndo('shields', s.Name) ? '' : ' disabled'}>Undo</button>`;
    h += '</td>';
    h += '<td class="sb-sep"></td>';
    h += `<td class="sb-sticky-0">${numTiers > 1 ? `<button class="sb-expand" data-sb-expand="${s.Name}" title="${isExpanded ? 'Collapse' : 'Show'} quality tiers (${numTiers} levels)">${isExpanded ? '▾ Tiers' : '▸ Tiers'}</button>` : ''}</td>`;
    h += `<td class="sb-name sb-sticky-1">${s.DisplayName || s.Name}${isCustom ? '<span class="sb-custom-badge">Custom</span>' : ''}</td>`;
    h += `<td class="sb-readonly">${s.ArmorType || ''}</td>`;

    for (const col of SB_SHIELD_COLS) {
      const val = s[col.key];
      const isMod = ov[col.key] !== undefined;
      const isEmpty = (val === undefined || val === null || val === 0) && !isMod;
      const rdonly = !isShieldFieldSaveable(col.key);
      let sDeltaHtml = '';
      if (isMod) {
        const origItem = state._originals.shields.find(o => o.Name === s.Name);
        const origVal = origItem ? parseFloat(origItem[col.key]) : NaN;
        const curVal = parseFloat(val);
        if (!isNaN(origVal) && !isNaN(curVal) && origVal !== 0) {
          const pct = ((curVal - origVal) / Math.abs(origVal)) * 100;
          const color = pct > 0.05 ? 'var(--green)' : pct < -0.05 ? 'var(--red)' : 'var(--muted)';
          sDeltaHtml = `<span class="sb-delta" style="color:${color}">${pct > 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
        }
      }
      h += `<td class="sb-cell${isMod ? ' modified' : ''}">`;
      h += `<input type="number" class="sb-input${isMod ? ' modified' : ''}${rdonly ? ' sb-field-readonly' : ''}" value="${isEmpty ? '' : val}" step="${col.step}" data-sb-cat="shields" data-sb-name="${s.Name}" data-sb-field="${col.key}"${isEmpty ? ' placeholder="—"' : ''}${rdonly ? ' title="Editable here for testing, but cannot be saved to UE assets"' : ''}>`;
      h += sDeltaHtml;
      h += '</td>';
    }

    h += '</tr>';

    // Shield tier sub-rows (start from Q1 — Q0/Tier I is always identical to base)
    if (isExpanded && numTiers > 1) {
      for (let q = 1; q < numTiers; q++) {
        h += `<tr class="sb-tier-row" data-sb-shield="${s.Name}" data-sb-tier="${q}">`;
        h += '<td></td>';
        h += '<td class="sb-sep"></td>';
        h += '<td class="sb-sticky-0"></td>';
        h += `<td class="sb-tier-label sb-sticky-1" colspan="2">Tier ${toRoman(q)}</td>`;
        for (const col of SB_SHIELD_COLS) {
          const tierSuffix = SB_SHIELD_TIER_MAP[col.key];
          if (tierSuffix) {
            const qKey = `Q${q}_${tierSuffix}`;
            const val = s[qKey] ?? '';
            const isMod = ov[qKey] !== undefined;
            h += `<td class="sb-cell${isMod ? ' modified' : ''}">`;
            h += `<input type="number" class="sb-input${isMod ? ' modified' : ''} sb-field-readonly" value="${val}" step="${col.step}" data-sb-cat="shields" data-sb-name="${s.Name}" data-sb-field="${qKey}" title="Quality tier values — editable here for testing, but cannot be saved to UE">`;
            h += '</td>';
          } else {
            h += '<td></td>';
          }
        }
        h += '</tr>';
      }
    }
  }

  h += '</tbody></table>';
  wrap.innerHTML = h;
  wireSandboxTableEvents();
}

/** Render the mod editing table */
function renderSandboxMods() {
  const wrap = document.getElementById('sb-table-wrap');
  if (!wrap) return;

  if (!state.mods.length) {
    wrap.innerHTML = '<div class="sb-empty"><div class="sb-empty-icon"></div>No mods loaded. Import a Mod CSV to begin.</div>';
    document.getElementById('sb-type-pills').innerHTML = '';
    document.getElementById('sb-rarity-pills').innerHTML = '';
    return;
  }

  // Build mod slot type pills (uses modSlotLabel to consolidate variants)
  const slotGroups = [...new Set(state.mods.map(m => modSlotLabel(m.ModSlotAsset)).filter(s => s !== 'Unknown'))].sort();
  const typeWrap = document.getElementById('sb-type-pills');
  if (typeWrap && slotGroups.length > 0) {
    if (!state.sandbox.modSlotFilter) state.sandbox.modSlotFilter = 'all';
    const sf = state.sandbox.modSlotFilter;
    let ph = buildPillHTML('All', { active: !sf || sf === 'all', dataAttrs: { sbmodslot: 'all' } });
    for (const group of slotGroups) {
      ph += buildPillHTML(group, { active: sf === group, dataAttrs: { sbmodslot: group } });
    }
    typeWrap.innerHTML = ph;
    typeWrap.querySelectorAll('.filter-pill').forEach(p => {
      p.onclick = () => { state.sandbox.modSlotFilter = p.dataset.sbmodslot; renderSandboxMods(); };
    });
  } else if (typeWrap) { typeWrap.innerHTML = ''; }

  // Build rarity pills for mods
  const modRarities = [...new Set(state.mods.map(m => m.Rarity).filter(Boolean))].sort();
  const rarityWrap = document.getElementById('sb-rarity-pills');
  if (rarityWrap && modRarities.length > 0) {
    const rf = state.sandbox.rarityFilter;
    let rh = buildPillHTML('All', { active: !rf || rf === 'all', dataAttrs: { sbrarity: 'all' } });
    for (const r of modRarities) {
      const rm = RARITY_MAP[r];
      rh += buildPillHTML(rm ? rm.name : r, { active: rf === r, dataAttrs: { sbrarity: r }, dotColor: rm ? rm.color : undefined });
    }
    rarityWrap.innerHTML = rh;
    rarityWrap.querySelectorAll('.filter-pill').forEach(p => {
      p.onclick = () => { state.sandbox.rarityFilter = p.dataset.sbrarity; renderSandboxMods(); };
    });
  } else if (rarityWrap) { rarityWrap.innerHTML = ''; }

  let mods = [...state.mods];
  const msf = state.sandbox.modSlotFilter;
  if (msf && msf !== 'all') mods = mods.filter(m => modSlotLabel(m.ModSlotAsset) === msf);
  const rf = state.sandbox.rarityFilter;
  if (rf && rf !== 'all') mods = mods.filter(m => m.Rarity === rf);
  if (!state.sandbox.showDev) {
    mods = mods.filter(m => !m._isDev);
  }
  if (state.sandbox.modifiedOnly) {
    mods = mods.filter(m =>
      state.overrides.mods[m.Name] || state.customItems.mods.some(cm => cm.Name === m.Name)
    );
  }

  if (!mods.length) {
    wrap.innerHTML = '<div class="sb-empty">No matching mods.</div>';
    return;
  }

  // Collect mod fields that have at least one non-identity value across all mods.
  // Identity values: 0 for _Add fields, 1 for _AddMult and _Mult fields.
  const MOD_IDENTITY = new Set(['Name', 'DisplayName', 'SlotType', 'Rarity', 'Description', 'DevelopmentAvailability', 'ReleaseTag', 'ModSlotAsset']);
  const modFieldSet = new Set();
  function isModIdentity(key, val) {
    if (typeof val !== 'number') return true;
    if (key.endsWith('_Add')) return Math.abs(val) < 1e-6;       // identity = 0
    if (key.endsWith('_AddMult') || key.endsWith('_Mult')) return Math.abs(val - 1) < 1e-6;  // identity = 1
    return val === 0;  // fallback for non-standard fields
  }
  for (const m of state.mods) {
    for (const [k, v] of Object.entries(m)) {
      if (!MOD_IDENTITY.has(k) && typeof v === 'number' && !isModIdentity(k, v)) modFieldSet.add(k);
    }
  }

  // Group mod fields into categories (matching the CSV export grouping)
  const MOD_GROUP_ORDER = [
    { name: 'Combat',     prefixes: ['Dmg_', 'FireRate_', 'ClipSize_', 'ReloadTime_', 'CooldownTime_', 'BurnRate_'] },
    { name: 'Recoil',     prefixes: ['HorizRecoil_', 'VertRecoil_', 'RecoilRecov_', 'ZoomRecoilGain_', 'ZoomRecoilRecovScale_', 'RecoilRecovDelay_'] },
    { name: 'Dispersion', prefixes: ['BaseDisp_', 'DispGain_', 'DispMax_', 'DispRecovSpeed_', 'VelocDisp_', 'VelocDispRecov_', 'ZoomDispScale_', 'ZoomDispRecovScale_'] },
    { name: 'Handling',   prefixes: ['EquipTime_', 'UnequipTime_', 'ZoomSpeed_'] },
    { name: 'Projectile', prefixes: ['CritDmgMult_', 'LaunchSpeed_', 'FalloffDist_', 'LoopReloadAmt_'] },
    { name: 'Other',      prefixes: [] },  // catch-all
  ];

  const modGroups = MOD_GROUP_ORDER.map(g => ({ name: g.name, fields: [] }));
  const allModFields = [...modFieldSet];
  for (const f of allModFields) {
    let placed = false;
    for (let gi = 0; gi < MOD_GROUP_ORDER.length - 1; gi++) {
      if (MOD_GROUP_ORDER[gi].prefixes.some(p => f.startsWith(p))) {
        modGroups[gi].fields.push(f);
        placed = true;
        break;
      }
    }
    if (!placed) modGroups[modGroups.length - 1].fields.push(f);  // "Other"
  }
  // Sort fields within each group and remove empty groups
  for (const g of modGroups) g.fields.sort();
  const activeModGroups = modGroups.filter(g => g.fields.length > 0);
  const modFields = activeModGroups.flatMap(g => g.fields);

  // Sort mods
  const sCol = state.sandbox.sort.col;
  const sAsc = state.sandbox.sort.asc;
  mods.sort((a, b) => {
    let va = sCol === 'Name' ? (a.DisplayName || a.Name) : a[sCol];
    let vb = sCol === 'Name' ? (b.DisplayName || b.Name) : b[sCol];
    if (va === undefined || va === null) va = '';
    if (vb === undefined || vb === null) vb = '';
    if (typeof va === 'number' && typeof vb === 'number') return sAsc ? va - vb : vb - va;
    va = String(va).toLowerCase(); vb = String(vb).toLowerCase();
    return sAsc ? va.localeCompare(vb) : vb.localeCompare(va);
  });

  const sortCol = state.sandbox.sort.col;
  const sortAsc = state.sandbox.sort.asc;
  const sortArrow = (key) => sortCol === key ? (sortAsc ? ' ▲' : ' ▼') : '';

  // Build table — matching Firearms table structure
  let h = '<table class="sb-table"><thead>';
  // Row 1: category group headers
  h += '<tr class="sb-group-row">';
  h += '<th></th><th class="sb-sep"></th><th class="sb-sticky-0"></th><th class="sb-sticky-1"></th><th></th>';
  for (const g of activeModGroups) h += `<th colspan="${g.fields.length}" class="sb-group-hdr">${g.name}</th>`;
  h += '</tr>';
  // Row 2: individual column headers
  h += '<tr>';
  h += '<th style="width:90px"></th>';
  h += '<th class="sb-sep"></th>';
  h += '<th class="sb-sticky-0" style="width:20px"></th>';
  h += `<th class="sb-sticky-1 sb-sortable" data-sb-sort="Name">Name${sortArrow('Name')}</th>`;
  h += `<th class="sb-sortable" data-sb-sort="ModSlotAsset">Slot${sortArrow('ModSlotAsset')}</th>`;
  // Human-readable short labels for mod fields
  const MOD_LABELS = {
    'Dmg_Add':'+Dmg', 'Dmg_AddMult':'×Dmg%', 'Dmg_Mult':'×Dmg',
    'FireRate_Add':'+RPM', 'FireRate_AddMult':'×RPM%', 'FireRate_Mult':'×RPM',
    'ClipSize_Add':'+Mag', 'ClipSize_AddMult':'×Mag%', 'ClipSize_Mult':'×Mag',
    'ReloadTime_Add':'+Rld', 'ReloadTime_AddMult':'×Rld%', 'ReloadTime_Mult':'×Rld',
    'CooldownTime_Add':'+CD', 'CooldownTime_AddMult':'×CD%', 'CooldownTime_Mult':'×CD',
    'BurnRate_Add':'+Burn', 'BurnRate_AddMult':'×Burn%', 'BurnRate_Mult':'×Burn',
    'HorizRecoil_Add':'+HRec', 'HorizRecoil_AddMult':'×HRec%', 'HorizRecoil_Mult':'×HRec',
    'VertRecoil_Add':'+VRec', 'VertRecoil_AddMult':'×VRec%', 'VertRecoil_Mult':'×VRec',
    'RecoilRecov_Add':'+Recov', 'RecoilRecov_AddMult':'×Recov%', 'RecoilRecov_Mult':'×Recov',
    'ZoomRecoilGain_Add':'+ADSRec', 'ZoomRecoilGain_AddMult':'×ADSRec%', 'ZoomRecoilGain_Mult':'×ADSRec',
    'ZoomRecoilRecovScale_Add':'+ADSRcv', 'ZoomRecoilRecovScale_AddMult':'×ADSRcv%', 'ZoomRecoilRecovScale_Mult':'×ADSRcv',
    'RecoilRecovDelay_Add':'+RcvDly', 'RecoilRecovDelay_AddMult':'×RcvDly%', 'RecoilRecovDelay_Mult':'×RcvDly',
    'BaseDisp_Add':'+Disp', 'BaseDisp_AddMult':'×Disp%', 'BaseDisp_Mult':'×Disp',
    'DispGain_Add':'+DGain', 'DispGain_AddMult':'×DGain%', 'DispGain_Mult':'×DGain',
    'DispMax_Add':'+DMax', 'DispMax_AddMult':'×DMax%', 'DispMax_Mult':'×DMax',
    'DispRecovSpeed_Add':'+DRcv', 'DispRecovSpeed_AddMult':'×DRcv%', 'DispRecovSpeed_Mult':'×DRcv',
    'VelocDisp_Add':'+VDisp', 'VelocDisp_AddMult':'×VDisp%', 'VelocDisp_Mult':'×VDisp',
    'VelocDispRecov_Add':'+VDRcv', 'VelocDispRecov_AddMult':'×VDRcv%', 'VelocDispRecov_Mult':'×VDRcv',
    'ZoomDispScale_Add':'+ADSDsp', 'ZoomDispScale_AddMult':'×ADSDsp%', 'ZoomDispScale_Mult':'×ADSDsp',
    'ZoomDispRecovScale_Add':'+ADSDRcv', 'ZoomDispRecovScale_AddMult':'×ADSDRcv%', 'ZoomDispRecovScale_Mult':'×ADSDRcv',
    'EquipTime_Add':'+Equip', 'EquipTime_AddMult':'×Equip%', 'EquipTime_Mult':'×Equip',
    'UnequipTime_Add':'+Uneq', 'UnequipTime_AddMult':'×Uneq%', 'UnequipTime_Mult':'×Uneq',
    'ZoomSpeed_Add':'+ADS', 'ZoomSpeed_AddMult':'×ADS%', 'ZoomSpeed_Mult':'×ADS',
    'CritDmgMult_Add':'+Crit', 'CritDmgMult_AddMult':'×Crit%', 'CritDmgMult_Mult':'×Crit',
    'LaunchSpeed_Add':'+PSpd', 'LaunchSpeed_AddMult':'×PSpd%', 'LaunchSpeed_Mult':'×PSpd',
    'FalloffDist_Add':'+Fall', 'FalloffDist_AddMult':'×Fall%', 'FalloffDist_Mult':'×Fall',
    'LoopReloadAmt_Add':'+LpRld', 'LoopReloadAmt_AddMult':'×LpRld%', 'LoopReloadAmt_Mult':'×LpRld',
    'FiringNoiseAI_dB':'Noise',
    'FiringModeOverride':'Mode', 'BurstSizeOverride':'Burst', 'ProjectilesPerShotOverride':'Proj', 'FireRateBaseOverride':'RPM',
  };
  // Descriptions for mod fields (same pattern as Firearms tooltips)
  const MOD_DESCS = {
    'Dmg_Add':'Flat damage bonus', 'Dmg_AddMult':'Percentage damage bonus', 'Dmg_Mult':'Damage multiplier',
    'FireRate_Add':'Flat fire rate bonus (RPM)', 'FireRate_AddMult':'Percentage fire rate bonus', 'FireRate_Mult':'Fire rate multiplier',
    'ClipSize_Add':'Flat magazine size bonus', 'ClipSize_AddMult':'Percentage magazine bonus', 'ClipSize_Mult':'Magazine size multiplier',
    'ReloadTime_Add':'Flat reload time modifier (s)', 'ReloadTime_AddMult':'Percentage reload time modifier', 'ReloadTime_Mult':'Reload time multiplier',
    'CooldownTime_Add':'Flat cooldown modifier (s)', 'CooldownTime_AddMult':'Percentage cooldown modifier', 'CooldownTime_Mult':'Cooldown multiplier',
    'BurnRate_Add':'Flat burn rate modifier', 'BurnRate_AddMult':'Percentage burn rate modifier', 'BurnRate_Mult':'Burn rate multiplier',
    'HorizRecoil_Add':'Flat horizontal recoil modifier', 'HorizRecoil_AddMult':'Horizontal recoil percentage modifier', 'HorizRecoil_Mult':'Horizontal recoil multiplier',
    'VertRecoil_Add':'Flat vertical recoil modifier', 'VertRecoil_AddMult':'Vertical recoil percentage modifier', 'VertRecoil_Mult':'Vertical recoil multiplier',
    'RecoilRecov_Add':'Flat recoil recovery modifier', 'RecoilRecov_AddMult':'Recoil recovery percentage modifier', 'RecoilRecov_Mult':'Recoil recovery multiplier',
    'ZoomRecoilGain_Add':'Flat ADS recoil gain modifier', 'ZoomRecoilGain_AddMult':'ADS recoil gain percentage modifier', 'ZoomRecoilGain_Mult':'ADS recoil gain multiplier',
    'ZoomRecoilRecovScale_Add':'Flat ADS recoil recovery modifier', 'ZoomRecoilRecovScale_AddMult':'ADS recoil recovery percentage modifier', 'ZoomRecoilRecovScale_Mult':'ADS recoil recovery multiplier',
    'RecoilRecovDelay_Add':'Flat recoil recovery delay modifier (s)', 'RecoilRecovDelay_AddMult':'Recovery delay percentage modifier', 'RecoilRecovDelay_Mult':'Recovery delay multiplier',
    'BaseDisp_Add':'Flat base dispersion modifier', 'BaseDisp_AddMult':'Base dispersion percentage modifier', 'BaseDisp_Mult':'Base dispersion multiplier',
    'DispGain_Add':'Flat dispersion gain modifier', 'DispGain_AddMult':'Dispersion gain percentage modifier', 'DispGain_Mult':'Dispersion gain multiplier',
    'DispMax_Add':'Flat max dispersion modifier', 'DispMax_AddMult':'Max dispersion percentage modifier', 'DispMax_Mult':'Max dispersion multiplier',
    'DispRecovSpeed_Add':'Flat dispersion recovery modifier', 'DispRecovSpeed_AddMult':'Dispersion recovery percentage modifier', 'DispRecovSpeed_Mult':'Dispersion recovery multiplier',
    'VelocDisp_Add':'Flat movement dispersion modifier', 'VelocDisp_AddMult':'Movement dispersion percentage modifier', 'VelocDisp_Mult':'Movement dispersion multiplier',
    'VelocDispRecov_Add':'Flat movement dispersion recovery modifier', 'VelocDispRecov_AddMult':'Movement disp recovery percentage modifier', 'VelocDispRecov_Mult':'Movement disp recovery multiplier',
    'ZoomDispScale_Add':'Flat ADS dispersion modifier', 'ZoomDispScale_AddMult':'ADS dispersion percentage modifier', 'ZoomDispScale_Mult':'ADS dispersion multiplier',
    'ZoomDispRecovScale_Add':'Flat ADS disp recovery modifier', 'ZoomDispRecovScale_AddMult':'ADS disp recovery percentage modifier', 'ZoomDispRecovScale_Mult':'ADS disp recovery multiplier',
    'EquipTime_Add':'Flat equip time modifier (s)', 'EquipTime_AddMult':'Equip time percentage modifier', 'EquipTime_Mult':'Equip time multiplier',
    'UnequipTime_Add':'Flat unequip time modifier (s)', 'UnequipTime_AddMult':'Unequip time percentage modifier', 'UnequipTime_Mult':'Unequip time multiplier',
    'ZoomSpeed_Add':'Flat ADS speed modifier (s)', 'ZoomSpeed_AddMult':'ADS speed percentage modifier', 'ZoomSpeed_Mult':'ADS speed multiplier',
    'CritDmgMult_Add':'Flat crit damage bonus', 'CritDmgMult_AddMult':'Crit damage percentage modifier', 'CritDmgMult_Mult':'Crit damage multiplier',
    'LaunchSpeed_Add':'Flat projectile speed bonus', 'LaunchSpeed_AddMult':'Projectile speed percentage modifier', 'LaunchSpeed_Mult':'Projectile speed multiplier',
    'FalloffDist_Add':'Flat falloff distance modifier', 'FalloffDist_AddMult':'Falloff distance percentage modifier', 'FalloffDist_Mult':'Falloff distance multiplier',
    'LoopReloadAmt_Add':'Flat loop reload amount bonus', 'LoopReloadAmt_AddMult':'Loop reload percentage modifier', 'LoopReloadAmt_Mult':'Loop reload multiplier',
    'FiringNoiseAI_dB':'AI firing noise modifier (dB, negative = quieter)',
    'FiringModeOverride':'Override firing mode (e.g. Single → Burst)', 'BurstSizeOverride':'Override burst size',
    'ProjectilesPerShotOverride':'Override projectiles per shot', 'FireRateBaseOverride':'Override base fire rate',
  };
  for (const f of modFields) {
    const label = MOD_LABELS[f] || f;
    const desc = MOD_DESCS[f] || f;
    const tooltip = desc + '\n⚠ Editable here for testing, but cannot be saved to UE assets — mod stats are defined in Blueprint event graphs\n[' + f + ']';
    h += `<th class="sb-sortable sb-field-readonly-hdr" data-sb-sort="${f}" title="${tooltip}">${label}${sortArrow(f)}</th>`;
  }
  h += '</tr></thead><tbody>';

  for (const m of mods) {
    const isCustom = state.customItems.mods.some(cm => cm.Name === m.Name);
    const ov = state.overrides.mods[m.Name] || {};
    const hasOv = Object.keys(ov).length > 0;

    h += `<tr class="${isCustom ? 'sb-custom-row' : ''}" data-sb-mod="${m.Name}">`;
    h += '<td class="sb-row-actions">';
    if (isCustom) {
      h += `<button class="sb-delete-row" data-sb-cat="mods" data-sb-delete="${m.Name}" title="Delete custom mod">✕</button>`;
    } else {
      h += `<button class="sb-reset-row" data-sb-cat="mods" data-sb-reset="${m.Name}"${hasOv ? '' : ' disabled'} title="Reset all changes for this mod">Reset</button>`;
    }
    h += `<button class="sb-undo-btn" data-sb-undo="${m.Name}" title="${getUndoTooltip('mods', m.Name)}" onclick="undoSandboxItem('mods','${m.Name}')"${hasSandboxUndo('mods', m.Name) ? '' : ' disabled'}>Undo</button>`;
    h += '</td>';
    h += '<td class="sb-sep"></td>';
    h += '<td class="sb-sticky-0"></td>';
    h += `<td class="sb-name sb-sticky-1">${m.DisplayName || m.Name}${isCustom ? '<span class="sb-custom-badge">Custom</span>' : ''}</td>`;
    h += `<td class="sb-readonly">${modSlotLabel(m.ModSlotAsset)}</td>`;

    for (const f of modFields) {
      const val = m[f];
      const isMod = ov[f] !== undefined;
      const isEmpty = isModIdentity(f, val) && !isMod;
      h += `<td class="sb-cell${isMod ? ' modified' : ''}">`;
      h += `<input type="number" class="sb-input${isMod ? ' modified' : ''} sb-field-readonly" value="${isEmpty ? '' : val}" step="0.01" data-sb-cat="mods" data-sb-name="${m.Name}" data-sb-field="${f}"${isEmpty ? ' placeholder="—"' : ''} title="Editable here for testing, but cannot be saved to UE — mod stats are defined in Blueprint event graphs">`;
      h += '</td>';
    }

    h += '</tr>';
  }

  h += '</tbody></table>';
  wrap.innerHTML = h;
  wireSandboxTableEvents();

  // Re-apply selection highlight after re-render
  if (state.sandbox.selectedWeapon) {
    const selRow = wrap.querySelector(`tr[data-sb-weapon="${CSS.escape(state.sandbox.selectedWeapon)}"]`);
    if (selRow) selRow.classList.add('sb-selected');
  }
  renderSandboxAnalysis();
}

/** Render the Quick Analysis side panel for the selected weapon */
function renderSandboxAnalysis() {
  const panel = document.getElementById('sb-analysis-panel');
  if (!panel) return;

  const selName = state.sandbox.selectedWeapon;
  if (!selName || state.sandbox.subTab !== 'weapons') {
    panel.classList.remove('active');
    return;
  }

  const w = state.weapons.find(x => x.Name === selName);
  if (!w) { panel.classList.remove('active'); return; }

  const isCustom = state.customItems.weapons.some(c => c.Name === selName);
  const orig = isCustom ? null : state._originals.weapons.find(o => o.Name === selName);
  const q = 0; // Base quality

  // Current metrics
  const dps = calcDPS(w, q);
  const sDPS = calcSustainedDPS(w, q);
  const ttk100 = calcTTK(w, getPlayerHP(), q);
  const burstDmg = calcBurstDmg(w, q);
  const dmgMag = calcDmgPerMag(w, q);

  // Original metrics (for delta)
  let oDps = dps, oSdps = sDPS, oTtk = ttk100, oBurst = burstDmg, oDmgMag = dmgMag;
  if (orig) {
    oDps = calcDPS(orig, q);
    oSdps = calcSustainedDPS(orig, q);
    oTtk = calcTTK(orig, getPlayerHP(), q);
    oBurst = calcBurstDmg(orig, q);
    oDmgMag = calcDmgPerMag(orig, q);
  }

  function fmt(v, dp=1) { return v === Infinity ? '∞' : v.toFixed(dp); }
  function fmtTime(v) { return v === Infinity ? '∞' : v.toFixed(3) + 's'; }

  function deltaHTML(cur, origVal, invert=false) {
    if (!orig || origVal === cur) return '';
    if (origVal === 0 || cur === Infinity || origVal === Infinity) return '';
    const pct = ((cur - origVal) / Math.abs(origVal)) * 100;
    if (Math.abs(pct) < 0.05) return '';
    const isGood = invert ? pct < 0 : pct > 0;
    const cls = isGood ? 'good' : 'bad';
    const arrow = pct > 0 ? '▲' : '▼';
    return `<span class="sb-ap-delta ${cls}">${pct > 0 ? '+' : ''}${pct.toFixed(1)}% ${arrow}</span>`;
  }

  function statRow(label, cur, origVal, dp=1, invert=false) {
    const changed = orig && Math.abs(origVal - cur) > 1e-6;
    const origStr = changed ? `<span style="color:var(--muted);font-size:10px">${fmt(origVal, dp)} → </span>` : '';
    return `<div class="sb-ap-stat"><span class="sb-ap-stat-label">${label}</span><span class="sb-ap-stat-value">${origStr}${fmt(cur, dp)}${deltaHTML(cur, origVal, invert)}</span></div>`;
  }

  function timeRow(label, cur, origVal, invert=true) {
    const changed = orig && Math.abs(origVal - cur) > 1e-6;
    const origStr = changed ? `<span style="color:var(--muted);font-size:10px">${fmtTime(origVal)} → </span>` : '';
    return `<div class="sb-ap-stat"><span class="sb-ap-stat-label">${label}</span><span class="sb-ap-stat-value">${origStr}${fmtTime(cur)}${deltaHTML(cur, origVal, invert)}</span></div>`;
  }

  let html = `<div class="sb-ap-header"><span>${displayName(w)}</span><button class="sb-ap-close" id="sb-ap-close" title="Close panel">✕</button></div>`;

  // Core DPS / Damage
  html += '<div class="sb-ap-section">DPS & Damage (Q0)</div>';
  html += statRow('Burst DPS', dps, oDps);
  html += statRow('Sustained DPS', sDPS, oSdps);
  html += statRow('Burst Damage', burstDmg, oBurst, 0);
  html += statRow('Mag Damage', dmgMag, oDmgMag, 0);

  // TTK
  html += '<div class="sb-ap-section">Time to Kill (Q0)</div>';
  html += timeRow('TTK @Full HP', ttk100, oTtk);

  // Range DPS breakdown (only shown when falloff data is loaded for this weapon)
  if (w._falloff && w._falloff.hasCurve) {
    html += '<div class="sb-ap-section">Range DPS (Q0)</div>';
    const rangeBands = [
      { label: 'Close (10m)',    dist: 1000  },
      { label: 'Medium (45m)',   dist: 4500  },
      { label: 'Long (110m)',    dist: 11000 },
      { label: 'Extreme (200m)', dist: 20000 },
    ];
    for (const r of rangeBands) {
      const mult = getFalloffMultiplier(w, r.dist);
      const rangeDPS = dps * mult;
      const oRangeDPS = orig ? oDps * getFalloffMultiplier(orig, r.dist) : rangeDPS;
      html += statRow(r.label, rangeDPS, oRangeDPS);
    }
  }

  // Base stats snapshot
  const s = getStats(w, q);
  html += '<div class="sb-ap-section">Base Stats</div>';
  html += `<div class="sb-ap-stat"><span class="sb-ap-stat-label">Damage</span><span class="sb-ap-stat-value">${fmt(s.damage, 1)}</span></div>`;
  html += `<div class="sb-ap-stat"><span class="sb-ap-stat-label">Fire Rate</span><span class="sb-ap-stat-value">${fmt(s.fireRate, 0)} RPM</span></div>`;
  html += `<div class="sb-ap-stat"><span class="sb-ap-stat-label">Mag Size</span><span class="sb-ap-stat-value">${fmt(s.clipSize, 0)}</span></div>`;
  html += `<div class="sb-ap-stat"><span class="sb-ap-stat-label">Reload Time</span><span class="sb-ap-stat-value">${fmt(getEffectiveReloadTime(w, q), 2)}s${w.LoopingReloads ? ' <small style="color:var(--muted)">(loop)</small>' : ''}</span></div>`;

  // Shield scenarios
  if (state.shields.length > 0) {
    html += '<div class="sb-ap-section">Shield Scenarios (Q0)</div>';
    const playerHP = getPlayerHP();
    for (const shield of state.shields) {
      const ss = getShieldStats(shield, 0);
      if (ss.totalHP <= 0) continue;

      const shTTK = calcShieldedTTK(w, playerHP, ss.totalHP, ss.mitigation, q);
      const shSTK = calcShotsToKill(w, playerHP, ss.totalHP, ss.mitigation, q);

      let oShTTK = shTTK, oShSTK = shSTK;
      if (orig) {
        oShTTK = calcShieldedTTK(orig, playerHP, ss.totalHP, ss.mitigation, q);
        oShSTK = calcShotsToKill(orig, playerHP, ss.totalHP, ss.mitigation, q);
      }

      html += '<div class="sb-ap-shield">';
      html += `<div class="sb-ap-shield-name">${displayName(shield)}</div>`;
      html += timeRow('TTK', shTTK, oShTTK);
      html += statRow('STK', shSTK, oShSTK, 0, true);
      html += '</div>';
    }
  }

  panel.innerHTML = html;
  panel.classList.add('active');

  // Wire close button
  const closeBtn = document.getElementById('sb-ap-close');
  if (closeBtn) closeBtn.onclick = () => {
    state.sandbox.selectedWeapon = null;
    panel.classList.remove('active');
    const wrap = document.getElementById('sb-table-wrap');
    if (wrap) wrap.querySelectorAll('tr.sb-selected').forEach(r => r.classList.remove('sb-selected'));
  };
}

/** Wire change events on sandbox table inputs + buttons */
function wireSandboxTableEvents() {
  const wrap = document.getElementById('sb-table-wrap');
  if (!wrap) return;

  // Sortable column headers
  wrap.querySelectorAll('.sb-sortable').forEach(th => {
    th.style.cursor = 'pointer';
    th.addEventListener('click', () => {
      const col = th.dataset.sbSort;
      if (state.sandbox.sort.col === col) {
        state.sandbox.sort.asc = !state.sandbox.sort.asc;
      } else {
        state.sandbox.sort.col = col;
        state.sandbox.sort.asc = true;
      }
      if (state.sandbox.subTab === 'weapons') renderSandboxWeapons();
      else if (state.sandbox.subTab === 'shields') renderSandboxShields();
      else if (state.sandbox.subTab === 'mods') renderSandboxMods();
    });
  });

  // Input change → update override (or custom item directly)
  wrap.querySelectorAll('.sb-input').forEach(input => {
    input.addEventListener('change', () => {
      const cat = input.dataset.sbCat;
      const name = input.dataset.sbName;
      const field = input.dataset.sbField;
      const val = input.value;
      setSandboxOverride(cat, name, field, val);

      // Custom items are always "as-is" — no modified indicator needed
      const isCustom = state.customItems[cat].some(c => c.Name === name);
      if (!isCustom) {
        // Update visual indicators without full re-render
        const td = input.closest('.sb-cell');
        const orig = state._originals[cat].find(o => o.Name === name);
        const origVal = orig ? orig[field] : undefined;
        const numVal = parseFloat(val);
        const numOrig = parseFloat(origVal);
        const isModified = !(!isNaN(numVal) && !isNaN(numOrig) && Math.abs(numVal - numOrig) < 1e-9);

        if (td) td.classList.toggle('modified', isModified);
        input.classList.toggle('modified', isModified);

        // Update or create % delta indicator
        let deltaSpan = td ? td.querySelector('.sb-delta') : null;
        if (isModified && !isNaN(numVal) && !isNaN(numOrig) && numOrig !== 0) {
          const pct = ((numVal - numOrig) / Math.abs(numOrig)) * 100;
          const color = pct > 0.05 ? 'var(--green)' : pct < -0.05 ? 'var(--red)' : 'var(--muted)';
          const text = `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
          if (deltaSpan) {
            deltaSpan.textContent = text;
            deltaSpan.style.color = color;
          } else if (td) {
            deltaSpan = document.createElement('span');
            deltaSpan.className = 'sb-delta';
            deltaSpan.style.color = color;
            deltaSpan.textContent = text;
            td.appendChild(deltaSpan);
          }
        } else if (deltaSpan) {
          deltaSpan.remove();
        }

        // Update the row's reset button
        const row = input.closest('tr');
        if (row) {
          const resetBtn = row.querySelector('.sb-reset-row');
          if (resetBtn) {
            const itemName = resetBtn.dataset.sbReset;
            const hasOv = state.overrides[cat][itemName] && Object.keys(state.overrides[cat][itemName]).length > 0;
            resetBtn.disabled = !hasOv;
          }
        }
      }

      // Update delta badge for this weapon after value change
      if (cat === 'weapons' && typeof calcDPS === 'function' && typeof calcSustainedDPS === 'function') {
        try {
          const row = input.closest('tr');
          if (row) {
            const nameCell = row.querySelector('.sb-name');
            if (nameCell) {
              const existingBadge = nameCell.querySelector('.sb-balance-badge');
              if (existingBadge) existingBadge.remove();
              const w = state.weapons.find(x => x.Name === name);
              if (w) {
                const orig = state._originals.weapons.find(o => o.Name === name);
                if (orig && state.overrides.weapons[name] && Object.keys(state.overrides.weapons[name]).length > 0) {
                  const q = 0, hp = typeof getPlayerHP === 'function' ? getPlayerHP() : 100;
                  const curDPS = calcDPS(w, q), origDPS = calcDPS(orig, q);
                  const curSDPS = calcSustainedDPS(w, q), origSDPS = calcSustainedDPS(orig, q);
                  const curTTK = curSDPS > 0 ? hp / curSDPS : Infinity;
                  const origTTK = origSDPS > 0 ? hp / origSDPS : Infinity;
                  const dpsPct = origDPS > 0 ? ((curDPS - origDPS) / origDPS * 100) : 0;
                  const sdpsPct = origSDPS > 0 ? ((curSDPS - origSDPS) / origSDPS * 100) : 0;
                  const ttkPct = origTTK > 0 && origTTK < Infinity ? ((curTTK - origTTK) / origTTK * 100) : 0;
                  const maxPct = Math.max(Math.abs(dpsPct), Math.abs(sdpsPct), Math.abs(ttkPct));
                  if (maxPct >= 10) {
                    const details = 'DPS: ' + (dpsPct >= 0 ? '+' : '') + dpsPct.toFixed(0) + '%'
                      + ' | Sust.DPS: ' + (sdpsPct >= 0 ? '+' : '') + sdpsPct.toFixed(0) + '%'
                      + ' | TTK: ' + (ttkPct >= 0 ? '+' : '') + ttkPct.toFixed(0) + '%';
                    const span = document.createElement('span');
                    span.className = 'sb-balance-badge';
                    span.style.cssText = 'font-size:9px;padding:1px 4px;border-radius:3px;margin-left:4px;';
                    if (maxPct < 25) {
                      span.style.background = 'rgba(255,200,8,.15)'; span.style.color = '#f0ad4e';
                      span.textContent = '~' + Math.round(maxPct) + '%';
                      span.title = 'Moderate change from original\n' + details;
                    } else if (maxPct < 50) {
                      span.style.background = 'rgba(255,140,0,.2)'; span.style.color = '#ff8c00';
                      span.textContent = '⚠ ' + Math.round(maxPct) + '%';
                      span.title = 'Large change from original\n' + details;
                    } else {
                      span.style.background = 'rgba(229,62,65,.15)'; span.style.color = 'var(--red)';
                      span.textContent = '⚠ ' + Math.round(maxPct) + '%';
                      span.title = 'Very large change from original — review before saving\n' + details;
                    }
                    nameCell.appendChild(span);
                  }
                }
              }
            }
          }
        } catch(e) { /* delta badge update is optional */ }
      }
    });
  });

  // Expand/collapse tier details
  wrap.querySelectorAll('.sb-expand').forEach(btn => {
    btn.onclick = () => {
      const name = btn.dataset.sbExpand;
      if (state.sandbox.expanded.has(name)) state.sandbox.expanded.delete(name);
      else state.sandbox.expanded.add(name);
      // Re-render the current sub-tab
      if (state.sandbox.subTab === 'weapons') renderSandboxWeapons();
      else if (state.sandbox.subTab === 'shields') renderSandboxShields();
    };
  });

  // Reset single item
  wrap.querySelectorAll('.sb-reset-row').forEach(btn => {
    btn.onclick = () => {
      const cat = btn.dataset.sbCat;
      const name = btn.dataset.sbReset;
      resetSandboxItem(cat, name);
      if (state.sandbox.subTab === 'weapons') renderSandboxWeapons();
      else if (state.sandbox.subTab === 'shields') renderSandboxShields();
      else if (state.sandbox.subTab === 'mods') renderSandboxMods();
    };
  });

  // Delete custom item
  wrap.querySelectorAll('.sb-delete-row').forEach(btn => {
    btn.onclick = () => {
      const cat = btn.dataset.sbCat;
      const name = btn.dataset.sbDelete;
      if (!confirm(`Delete custom item "${name}"?`)) return;
      state.customItems[cat] = state.customItems[cat].filter(c => c.Name !== name);
      applyOverrides();
      saveSandbox();
      updateSandboxBadge();
      renderSandbox();
    };
  });

  // Row click → select weapon for Quick Analysis panel
  wrap.querySelectorAll('tr[data-sb-weapon]').forEach(row => {
    row.addEventListener('click', (e) => {
      // Don't trigger selection when clicking inputs, buttons, or selects
      if (e.target.closest('input, button, select, .sb-expand')) return;
      const name = row.dataset.sbWeapon;
      if (state.sandbox.selectedWeapon === name) {
        // Same weapon clicked again — deselect and close panel
        state.sandbox.selectedWeapon = null;
        row.classList.remove('sb-selected');
      } else {
        // Different weapon — select it
        state.sandbox.selectedWeapon = name;
        wrap.querySelectorAll('tr.sb-selected').forEach(r => r.classList.remove('sb-selected'));
        row.classList.add('sb-selected');
      }
      renderSandboxAnalysis();
    });
  });
}

/** Wire sandbox toolbar & sub-tab events (called once on first render) */
let _sbEventsWired = false;
function wireSandboxGlobalEvents() {
  if (_sbEventsWired) return;
  _sbEventsWired = true;

  // Sub-tab switching
  document.querySelectorAll('#sb-subtabs .sb-subtab').forEach(btn => {
    btn.onclick = () => {
      state.sandbox.subTab = btn.dataset.sb;
      renderSandbox();
    };
  });

  // Modified-only toggle
  const modCheck = document.getElementById('sb-modified-only');
  if (modCheck) {
    modCheck.onchange = () => {
      state.sandbox.modifiedOnly = modCheck.checked;
      renderSandbox();
    };
  }

  // Show Dev/Editor Only toggle
  const devCheck = document.getElementById('sb-show-dev');
  if (devCheck) {
    devCheck.onchange = () => {
      state.sandbox.showDev = devCheck.checked;
      renderSandbox();
    };
  }

  // Reset All (double-click to confirm, avoids native confirm() which is broken in CEF)
  const resetAll = document.getElementById('sb-reset-all');
  if (resetAll) {
    let resetPending = false;
    resetAll.onclick = () => {
      if (countOverrides() === 0) return;
      if (!resetPending) {
        resetPending = true;
        resetAll.textContent = 'Click again to confirm';
        resetAll.style.color = '#fff';
        setTimeout(() => { resetPending = false; resetAll.textContent = 'Reset All'; resetAll.style.color = ''; }, 3000);
        return;
      }
      resetPending = false;
      resetAll.textContent = 'Reset All';
      resetAll.style.color = '';
      resetSandboxAll();
    };
  }

  // Global Undo / Redo (buttons + keyboard shortcuts)
  const globalUndoBtn = document.getElementById('sb-global-undo');
  const globalRedoBtn = document.getElementById('sb-global-redo');
  if (globalUndoBtn) globalUndoBtn.onclick = globalUndo;
  if (globalRedoBtn) globalRedoBtn.onclick = globalRedo;
  document.addEventListener('keydown', (e) => {
    // Only handle when Tuning tab is active and no modal is open
    if (state.activeTab !== 'sandbox') return;
    if (document.querySelector('.settings-backdrop[style*="flex"],.cr-backdrop[style*="flex"]')) return;
    // Don't intercept when focused on a text/number input (let browser handle native undo there)
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z') {
      e.preventDefault();
      globalUndo();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'Z') || (e.shiftKey && e.key === 'z'))) {
      e.preventDefault();
      globalRedo();
    }
  });

  // Export
  const exportBtn = document.getElementById('sb-export');
  if (exportBtn) exportBtn.onclick = exportSandbox;

  // Import
  const importBtn = document.getElementById('sb-import-btn');
  const importFile = document.getElementById('sb-import-file');
  if (importBtn && importFile) {
    importBtn.onclick = () => importFile.click();
    importFile.onchange = e => {
      if (e.target.files[0]) importSandbox(e.target.files[0]);
      importFile.value = '';
    };
  }

  // + New item (hidden in UE — new weapons must be created as Blueprint assets)
  const newBtn = document.getElementById('sb-new-item');
  if (newBtn) {
    const isInUE = typeof window.__ue_receive === 'function';
    if (isInUE) { newBtn.style.display = 'none'; }
    else { newBtn.onclick = () => showNewItemDialog(state.sandbox.subTab); }
  }
}

/** Show a dialog to create a new custom weapon/shield/mod */
function showNewItemDialog(category) {
  // Build source list for "clone from" dropdown
  let sourceItems = [];
  if (category === 'weapons') sourceItems = state.weapons;
  else if (category === 'shields') sourceItems = state.shields;
  else if (category === 'mods') sourceItems = state.mods;

  const typeLabel = category === 'weapons' ? 'Firearm' : category === 'shields' ? 'Shield' : 'Mod';

  const overlay = document.createElement('div');
  overlay.className = 'sb-dialog-overlay';
  overlay.innerHTML = `
    <div class="sb-dialog">
      <h3>New Custom ${typeLabel}</h3>
      <label>Name (must be unique)</label>
      <input type="text" id="sb-dlg-name" placeholder="Custom_My${typeLabel}" value="Custom_${typeLabel}_${Date.now().toString(36)}">
      <label>Display Name</label>
      <input type="text" id="sb-dlg-display" placeholder="My ${typeLabel}">
      ${category === 'weapons' ? `
        <label>Weapon Type</label>
        <select id="sb-dlg-wtype">
          ${[...new Set(state.weapons.map(w=>w.WeaponType))].sort().map(t=>`<option>${t}</option>`).join('')}
        </select>
        <label>Firing Mode</label>
        <select id="sb-dlg-fmode">
          ${[...new Set(state.weapons.map(w=>w.FiringMode))].sort().map(m=>`<option>${m}</option>`).join('')}
        </select>
      ` : ''}
      ${category === 'shields' ? `
        <label>Armor Type</label>
        <select id="sb-dlg-atype">
          ${[...new Set(state.shields.map(s=>s.ArmorType||''))].filter(Boolean).sort().map(t=>`<option>${t}</option>`).join('')}
        </select>
      ` : ''}
      <label>Clone Stats From</label>
      <select id="sb-dlg-clone">
        <option value="">— Blank (all zeros) —</option>
        ${sourceItems.map(s => `<option value="${s.Name}">${(s.DisplayName || s.Name)}</option>`).join('')}
      </select>
      <div class="sb-dialog-btns">
        <button class="sb-dialog-cancel" id="sb-dlg-cancel">Cancel</button>
        <button class="sb-dialog-ok" id="sb-dlg-ok">Create</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  // Focus name input
  const nameInput = document.getElementById('sb-dlg-name');
  nameInput.select();

  // Cancel
  document.getElementById('sb-dlg-cancel').onclick = () => overlay.remove();
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

  // Create
  document.getElementById('sb-dlg-ok').onclick = () => {
    const name = nameInput.value.trim();
    const display = document.getElementById('sb-dlg-display').value.trim();
    if (!name) { alert('Name is required'); return; }

    // Check uniqueness across all items in this category
    const allNames = [...(state._originals[category] || []), ...state.customItems[category]].map(x => x.Name);
    if (allNames.includes(name)) { alert(`An item named "${name}" already exists.`); return; }

    const cloneSrc = document.getElementById('sb-dlg-clone').value;
    let newItem;

    if (cloneSrc) {
      // Deep clone the source item
      const src = sourceItems.find(s => s.Name === cloneSrc);
      newItem = JSON.parse(JSON.stringify(src));
    } else {
      // Create blank item with required structural fields
      newItem = {};
      if (category === 'weapons') {
        for (const col of SB_WEAPON_COLS) newItem[col.key] = 0;
        newItem.NumQualityLevels = 0;
        newItem.qualityTiers = [];
        newItem.NumModSlots = 0;
        newItem.ModSlotsList = [];
      } else if (category === 'shields') {
        for (const col of SB_SHIELD_COLS) newItem[col.key] = 0;
        newItem.NumQualityLevels = 0;
        newItem.qualityTiers = [];
      } else {
        newItem = {};
      }
    }

    // Override identity fields
    newItem.Name = name;
    newItem.DisplayName = display || name;
    if (category === 'weapons') {
      const wtype = document.getElementById('sb-dlg-wtype');
      const fmode = document.getElementById('sb-dlg-fmode');
      if (wtype) newItem.WeaponType = wtype.value;
      if (fmode) newItem.FiringMode = fmode.value;
    }
    if (category === 'shields') {
      const atype = document.getElementById('sb-dlg-atype');
      if (atype) newItem.ArmorType = atype.value;
    }

    state.customItems[category].push(newItem);
    applyOverrides();
    saveSandbox();
    updateSandboxBadge();
    overlay.remove();
    renderSandbox();
  };
}

/** Delete a custom item */
function deleteCustomItem(category, name) {
  state.customItems[category] = state.customItems[category].filter(c => c.Name !== name);
  applyOverrides();
  saveSandbox();
  updateSandboxBadge();
  renderSandbox();
}

/* ── Core CSV processor — shared by single-file and batch loading ── */
function processFileText(text, csvType) {
  if (csvType === 'armor') {
    state._rawCSV.armor = text;
    const result = parseArmorCSV(text, { includeDev: state.settings.includeDeveloperOnly });
    if (!result || !result.shields.length) { if (!state._batchLoading) alert('No armor/shield data found in CSV'); return; }
    state._originals.shields = deepCloneArray(result.shields);
    state.shields = result.shields;
    state.shieldMaxQ = result.maxQ;
    state.activeShield = 'none';
    loadSandbox(); applyOverrides(); updateSandboxBadge();
    joinEconomyData();
    updateSidebar();
    if (state.weapons.length > 0) renderActiveTab();
    showImportWarning('Armor CSV', result.filtered);
    return;
  }

  if (csvType === 'firearm') {
    state._rawCSV.firearm = text;
    const result = parseCSV(text, { includeDev: state.settings.includeDeveloperOnly });
    if (!result || !result.weapons.length) { if (!state._batchLoading) alert('No weapon data found in CSV'); return; }
    state._originals.weapons = deepCloneArray(result.weapons);
    state.weapons = result.weapons;
    state.maxQ = result.maxQ;
    loadSandbox(); applyOverrides(); updateSandboxBadge();
    state.filters.types = new Set(state.weapons.map(w => w.WeaponType));
    state.filters.modes = new Set(state.weapons.map(w => w.FiringMode));
    state.filters.rarities = new Set(); // empty = show all
    rebuildFiltered();  // respects global dev filter from the start (no render — CSV load will trigger render later)
    const dq = Math.min(state.settings.defaultQuality, state.maxQ);
    state.qualityLevel = dq;
    state.details.quality = dq;
    state.comparison.selected = [null, null, null, null];
    state.comparison.qualities = [dq, dq, dq, dq];
    if (state.sim) state.sim.quality = dq;
    document.getElementById('empty').style.display = 'none';
    document.getElementById('view-data').style.display = '';
    joinEconomyData();
    updateSidebar();
    renderActiveTab();
    showImportWarning('Firearm CSV', result.filtered);
    return;
  }

  if (csvType === 'mod') {
    state._rawCSV.mod = text;
    const result = parseModCSV(text, { includeDev: state.settings.includeDeveloperOnly });
    if (!result || !result.mods.length) { if (!state._batchLoading) alert('No mod data found in CSV'); return; }
    state._originals.mods = deepCloneArray(result.mods);
    state.mods = result.mods;
    loadSandbox(); applyOverrides(); updateSandboxBadge();
    joinEconomyData();
    updateSidebar();
    if (state.weapons.length > 0) renderActiveTab();
    showImportWarning('Mod CSV', result.filtered);
    return;
  }

  // ── Economy CSVs ──
  if (csvType === 'economy_weapons') {
    state.economy.weapons = parseEconomyWeaponsCSV(text);
    joinEconomyData();
    updateSidebar();
    if (state.weapons.length > 0) renderActiveTab();
    return;
  }
  if (csvType === 'economy_equipment') {
    const result = parseEconomyEquipmentCSV(text);
    state.economy.mods = result.mods;
    state.economy.armor = result.armor;
    joinEconomyData();
    updateSidebar();
    if (state.weapons.length > 0) renderActiveTab();
    return;
  }

  // ── Live Data CSVs ──
  if (csvType === 'live_pvp_ttk') {
    state.liveData.pvpTTK = parseLivePvPTTK(text);
    state.liveData.loaded = true; onLiveDataLoaded(); return;
  }
  if (csvType === 'live_hit_share') {
    state.liveData.hitShare = parseLiveSimple(text, 'weapon_player_bullet_hit_share');
    state.liveData.loaded = true; onLiveDataLoaded(); return;
  }
  if (csvType === 'live_bullet_hits') {
    state.liveData.bulletHits = parseLiveBulletHits(text);
    state.liveData.loaded = true; onLiveDataLoaded(); return;
  }
  if (csvType === 'live_damage_per_round') {
    state.liveData.damagePerRound = parseLiveSimple(text, 'weapon_damage_to_player_per_round');
    state.liveData.loaded = true; onLiveDataLoaded(); return;
  }
  if (csvType === 'live_dispersion') {
    state.liveData.dispersion = parseLiveSimple(text, 'dispersion_per_shot');
    state.liveData.loaded = true; onLiveDataLoaded(); return;
  }
  if (csvType === 'live_encounters') {
    state.liveData.encounters = parseLiveEncounters(text);
    state.liveData.loaded = true; onLiveDataLoaded(); return;
  }

  // ── Falloff Curve CSV ──
  if (csvType === 'falloff') {
    const result = parseFalloffCSV(text);
    if (!result) { if (!state._batchLoading) alert('No falloff data found in CSV'); return; }
    state.falloff.curves = result.curves;
    state.falloff.loaded = true;
    attachFalloffToWeapons();
    updateSidebar();
    if (state.weapons.length > 0) renderActiveTab();
    return;
  }

  // ── Recoil Curve CSV ──
  if (csvType === 'recoil') {
    const result = parseRecoilCSV(text);
    if (!result) { if (!state._batchLoading) alert('No recoil data found in CSV'); return; }
    state.recoil.profiles = result.profiles;
    state.recoil.loaded = true;
    attachRecoilToWeapons();
    updateSidebar();
    if (state.weapons.length > 0) renderActiveTab();
    return;
  }
}

/** Attach loaded recoil profile data to weapon objects */
function attachRecoilToWeapons() {
  if (!state.recoil.loaded) return;
  for (const w of state.weapons) {
    const profile = state.recoil.profiles[w.Name];
    if (profile) w._recoil = profile;
  }
  for (const w of state._originals.weapons) {
    const profile = state.recoil.profiles[w.Name];
    if (profile) w._recoil = profile;
  }
  // Also attach to custom items
  for (const w of (state.customItems.weapons || [])) {
    const profile = state.recoil.profiles[w.Name];
    if (profile) w._recoil = profile;
  }
}

/* ── Batch folder loading ── */
function loadFileBatch(files) {
  if (files.length === 0) return;
  const results = { loaded: [], skipped: [], warnings: [] };
  let pending = files.length;
  state._batchLoading = true;
  state._batchWarnings = [];

  for (const file of files) {
    const reader = new FileReader();
    reader.onload = e => {
      const text = e.target.result;
      const csvType = detectCSVType(text);
      if (csvType === 'unknown') {
        results.skipped.push(file.name);
      } else {
        try {
          processFileText(text, csvType);
          results.loaded.push({ name: file.name, type: csvType });
        } catch (err) {
          results.skipped.push(file.name);
        }
      }
      pending--;
      if (pending === 0) {
        results.warnings = state._batchWarnings || [];
        state._batchLoading = false;
        state._batchWarnings = [];
        showBatchSummary(results);
      }
    };
    reader.onerror = () => {
      results.skipped.push(file.name);
      pending--;
      if (pending === 0) {
        results.warnings = state._batchWarnings || [];
        state._batchLoading = false;
        state._batchWarnings = [];
        showBatchSummary(results);
      }
    };
    reader.readAsText(file);
  }
}

function showBatchSummary(results) {
  const { loaded, skipped, warnings } = results;
  if (!loaded.length && !skipped.length) return;
  const typeLabelMap = {
    firearm: 'Firearms', armor: 'Armor', mod: 'Mods',
    economy_weapons: 'Economy (Firearms)', economy_equipment: 'Economy (Equipment)',
    live_pvp_ttk: 'PvP TTK', live_hit_share: 'Hit Rate', live_bullet_hits: 'Range Distribution',
    live_damage_per_round: 'Damage/Round', live_dispersion: 'Dispersion', live_encounters: 'Encounters',
    falloff: 'Falloff Curves',
  };
  const loadedLabels = loaded.map(l => typeLabelMap[l.type] || l.type);
  let msg = loaded.length
    ? `Loaded ${loaded.length} file${loaded.length > 1 ? 's' : ''}: ${loadedLabels.join(', ')}`
    : '⚠ No recognized CSV files found in folder';
  if (warnings.length) msg += `\n⚠ ${warnings.length} file${warnings.length > 1 ? 's' : ''} had filtered items`;

  // Toast notification
  const toast = document.createElement('div');
  toast.textContent = msg;
  toast.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:12px 20px;font-size:13px;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,.5);cursor:pointer;white-space:pre-line;max-width:600px;text-align:center;opacity:0;transition:opacity .3s';
  document.body.appendChild(toast);
  requestAnimationFrame(() => { toast.style.opacity = '1'; });
  const dismiss = () => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); };
  toast.onclick = dismiss;
  setTimeout(dismiss, 5000);
}

function loadFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const text = e.target.result;
    const csvType = detectCSVType(text);
    if (csvType === 'unknown') {
      alert('Unrecognized CSV format. Expected FirearmData, ArmorData, ModData, Economy, FalloffCurve, or LiveData column headers.');
      return;
    }
    processFileText(text, csvType);
  };
  reader.readAsText(file);
}
