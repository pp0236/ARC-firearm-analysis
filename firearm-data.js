/* ════════════════════════════════════════════════════════════════
   firearm-data.js — CSV parsing, economy, falloff, and live data parsers
   Extracted from firearm-analysis.html
   ════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════
   CSV PARSER
   ════════════════════════════════════════════════════════════════ */
function parseCSVRow(line) {
  const result = []; let cur = '', inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"' && line[i+1] === '"') { cur += '"'; i++; }
      else if (c === '"') { inQuotes = false; }
      else { cur += c; }
    } else {
      if (c === '"') { inQuotes = true; }
      else if (c === ',') { result.push(cur); cur = ''; }
      else { cur += c; }
    }
  }
  result.push(cur);
  return result;
}

const NUMERIC_FIELDS = new Set([
  // Core combat
  'BaseDamage','BaseFireRate_RPM','BaseClipSize','BaseReloadTime_s','BaseCooldownTime_s',
  'BaseBurnRate','BaseFirePower','BurstSize','ProjectilesPerShot','CriticalDamageMultiplier',
  'MaxRange','EquipTime_s','UnequipTime_s',
  // AI multipliers
  'AIArmorDmgMult','AIArmorPropagationMult','AIWeakSpotDmgMult',
  // System
  'NumModSlots','NumQualityLevels',
  // Recoil (exported when CSV includes them)
  'HorizRecoil','VertRecoil','RecoilRecov','RecoilRecovDelay',
  'ZoomRecoilGain','ZoomRecoilRecovScale',
  // Dispersion (exported when CSV includes them)
  'BaseDisp','DispGain','DispMax','DispRecovSpeed',
  'VelocDisp','VelocDispRecov',
  'ZoomDispScale','ZoomDispRecovScale','ZoomSpeed',
  // Projectile / Falloff
  'LaunchSpeed','FalloffDist',
  // Looping reload timing
  'LoopingReloadEntryTime','LoopingReloadLoopTime','LoopingReloadExitTime','LoopingReloadBaseAmount',
  'AutoReloadDelay','ReloadGraceTime',
  // Visual dispersion
  'MinVisualDispersion','VisualDispersionMult','ADSVisualDispersionMult',
  // MultiShot (shotgun ring pattern)
  'MultiShotRings','MultiShotMoveDispFrac','MultiShotGrowDispFrac','MultiShotPatternMinSize',
  // [Tencent] WumingHan -BEGIN: Monthly pass broken-usable stats (appended by the UE firearm CSV export)
  'BU_Damage','BU_FireRate_RPM','BU_ReloadTime_s','BU_ClipSize','BU_HorizRecoil','BU_VertRecoil',
  'BU_BaseDisp','BU_DispGain','BU_DispMax','BU_DispRecovSpeed','BU_ZoomSpeed','BU_ARCArmorDmgMult','BU_BreakJam_s',
  // [Tencent] WumingHan -END:
]);

function parseCSV(text, { includeDev = false } = {}) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);
  let maxQ = 0;
  for (const h of headers) { const m = h.match(/^Q(\d+)_/); if (m) maxQ = Math.max(maxQ, +m[1]); }
  // [Tencent] WumingHan -BEGIN: Older CSVs have no broken-usable columns
  const hasBrokenUsableColumns = headers.some(h => h.trim() === 'BU_FireRate_RPM');
  // [Tencent] WumingHan -END:

  const weapons = [], filtered = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]);
    if (!cols[0] || !cols[0].trim()) continue;
    const w = {};
    // Critical numeric fields whose absence indicates bad source data — warn rather than
    // silently coercing blanks to 0 (which would later produce 0 or Infinity downstream).
    const CRITICAL_NUMERIC_FIELDS = ['BaseDamage', 'BaseFireRate_RPM', 'BaseClipSize', 'BaseReloadTime_s'];
    for (let j = 0; j < headers.length; j++) {
      const h = headers[j].trim(), v = (cols[j] || '').trim();
      if (NUMERIC_FIELDS.has(h) || h.match(/^Q\d+_/)) {
        const isCritical = CRITICAL_NUMERIC_FIELDS.includes(h);
        if (v === '') {
          if (isCritical) {
            console.warn('parseCSV: ' + h + ' is blank for "' + (cols[0] || '?') + '" — downstream metrics will be 0/Infinity');
          }
          w[h] = 0;
        } else {
          const n = parseFloat(v);
          if (!isFinite(n)) {
            // Non-empty cell that didn't parse — definitely a data error, warn for any field.
            console.warn('parseCSV: ' + h + '="' + v + '" for "' + (cols[0] || '?') + '" is not numeric; using 0');
            w[h] = 0;
          } else {
            w[h] = n;
          }
        }
      } else {
        w[h] = v;
      }
    }
    // Always parse dev items into the array (so Tuning tab can show/hide them independently).
    // Track filtered items for the import warning, but don't skip them.
    // "Scheduled for release" check — empty/missing ReleaseTag means PioneerCookTagUtils::
    // GetReleaseTag returned an invalid tag on the AS side (item is not scheduled to ship).
    // Falls back to the legacy DevelopmentAvailability enum so archived CSVs without the new
    // column still classify correctly.
    const hasReleaseColumn = w.ReleaseTag !== undefined;
    const isNotReleased = hasReleaseColumn
      ? (!w.ReleaseTag || w.ReleaseTag === 'None')
      : !!(w.DevelopmentAvailability && w.DevelopmentAvailability !== 'UserFacing');
    if (!includeDev && isNotReleased) {
      filtered.push({ name: w.Name || cols[0], availability: hasReleaseColumn ? (w.ReleaseTag || 'NotScheduled') : w.DevelopmentAvailability });
    }
    // Flag dev/deprecated items for filtering — hidden when "Show Dev Items" is off
    w._isDev = isNotReleased
            || /deprecated/i.test(w.DisplayName || '') || /deprecated/i.test(w.Name || '');
    w.ModSlotsList = w.ModSlots ? w.ModSlots.split('|').filter(Boolean) : [];
    for (const f of ['IsScoped','LoopingReloads','PartialReload','OneAmmoReloadsFullClip'])
      w[f] = (w[f] === 'true' || w[f] === 'True' || w[f] === '1');
    // Parse MultiShot ring data (shotguns with custom spread patterns)
    w._useMultiShot = (w.UseCustomMultiShot === 'true' || w.UseCustomMultiShot === 'True');
    if (w._useMultiShot && w.MultiShotRingData) {
      // Freeze ring objects + the containing array. buildModdedWeapon shallow-copies the
      // weapon, so without these freezes any callee that mutates a ring (e.g. sorts the
      // array, splices, mutates extraDispersion in place) would silently corrupt the base
      // weapon for all subsequent renders/calculations.
      w._multiShotRings = w.MultiShotRingData.split('|').map(ring => {
        const [proj, distFrac, extraDisp, halfOffset] = ring.split(':');
        return Object.freeze({ projectiles: +proj || 0, distanceFrac: +distFrac || 0, extraDispersion: +extraDisp || 0, halfOffset: halfOffset === 'True' || halfOffset === 'true' });
      });
      Object.freeze(w._multiShotRings);
      w._multiShotMoveDispFrac = parseFloat(w.MultiShotMoveDispFrac) || 0;
      w._multiShotGrowDispFrac = parseFloat(w.MultiShotGrowDispFrac) || 1;
      w._multiShotPatternMinSize = parseFloat(w.MultiShotPatternMinSize) || 0;
    }
    w.qualityTiers = [];
    for (let q = 0; q <= maxQ; q++) {
      const tier = {};
      for (const def of TIER_FIELD_DEFS) {
        const qVal = w[`Q${q}_${def.suffix}`];
        // != null preserves legitimate zero tier values (e.g. CooldownTime on single-fire);
        // > 0 would silently fall through to the base stat.
        tier[def.tierKey] = qVal != null ? qVal : w[def.base];
      }
      w.qualityTiers.push(tier);
    }
    // [Tencent] WumingHan -BEGIN: Broken-usable comparison is available when the export provided the columns
    w._hasBrokenUsable = hasBrokenUsableColumns && w.BU_FireRate_RPM > 0;
    // [Tencent] WumingHan -END:
    weapons.push(w);
  }
  return { weapons, maxQ, filtered };
}

const ARMOR_NUMERIC_FIELDS = new Set([
  'BaseArmorPerPlate','BaseDamageMitigation','MaxArmorPlates','BaseArmorValue',
  'DurabilityLossFromArmorDamage','NumModSlots','NumQualityLevels'
]);

function parseArmorCSV(text, { includeDev = false } = {}) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);
  let maxQ = 0;
  for (const h of headers) { const m = h.match(/^Q(\d+)_/); if (m) maxQ = Math.max(maxQ, +m[1]); }

  const shields = [], filtered = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]);
    if (!cols[0] || !cols[0].trim()) continue;
    const s = {};
    for (let j = 0; j < headers.length; j++) {
      const h = headers[j].trim(), v = (cols[j] || '').trim();
      if (ARMOR_NUMERIC_FIELDS.has(h) || h.match(/^Q\d+_/)) s[h] = parseFloat(v) || 0;
      else s[h] = v;
    }
    // ReleaseTag-driven dev check with DevelopmentAvailability fallback — see parseCSV above.
    const hasReleaseColumnS = s.ReleaseTag !== undefined;
    const isNotReleasedS = hasReleaseColumnS
      ? (!s.ReleaseTag || s.ReleaseTag === 'None')
      : !!(s.DevelopmentAvailability && s.DevelopmentAvailability !== 'UserFacing');
    if (!includeDev && isNotReleasedS) {
      filtered.push({ name: s.Name || cols[0], availability: hasReleaseColumnS ? (s.ReleaseTag || 'NotScheduled') : s.DevelopmentAvailability });
    }
    // Flag dev/deprecated items for filtering
    s._isDev = isNotReleasedS
            || /deprecated/i.test(s.DisplayName || '') || /deprecated/i.test(s.Name || '');
    s.AllowMobileRepair = (s.AllowMobileRepair === 'true' || s.AllowMobileRepair === 'True' || s.AllowMobileRepair === '1');
    s.ModSlotsList = s.ModSlots ? s.ModSlots.split('|').filter(Boolean) : [];
    s.qualityTiers = [];
    for (let q = 0; q <= maxQ; q++) {
      const has = s[`Q${q}_ArmorPerPlate`] > 0;
      s.qualityTiers.push({
        armorPerPlate: has ? s[`Q${q}_ArmorPerPlate`] : s.BaseArmorPerPlate,
        damageMitigation: has ? s[`Q${q}_DamageMitigation`] : s.BaseDamageMitigation,
      });
    }
    shields.push(s);
  }
  return { shields, maxQ, filtered };
}

const MOD_NUMERIC_FIELDS = new Set([
  // Core combat
  'Dmg_Add','Dmg_AddMult','Dmg_Mult',
  'FireRate_Add','FireRate_AddMult','FireRate_Mult',
  'ClipSize_Add','ClipSize_AddMult','ClipSize_Mult',
  'ReloadTime_Add','ReloadTime_AddMult','ReloadTime_Mult',
  'CooldownTime_Add','CooldownTime_AddMult','CooldownTime_Mult',
  'BurnRate_Add','BurnRate_AddMult','BurnRate_Mult',
  // Recoil
  'HorizRecoil_Add','HorizRecoil_AddMult','HorizRecoil_Mult',
  'VertRecoil_Add','VertRecoil_AddMult','VertRecoil_Mult',
  'RecoilRecov_Add','RecoilRecov_AddMult','RecoilRecov_Mult',
  'ZoomRecoilGain_Add','ZoomRecoilGain_AddMult','ZoomRecoilGain_Mult',
  'ZoomRecoilRecovScale_Add','ZoomRecoilRecovScale_AddMult','ZoomRecoilRecovScale_Mult',
  'RecoilRecovDelay_Add','RecoilRecovDelay_AddMult','RecoilRecovDelay_Mult',
  // Dispersion / spread
  'BaseDisp_Add','BaseDisp_AddMult','BaseDisp_Mult',
  'DispGain_Add','DispGain_AddMult','DispGain_Mult',
  'DispMax_Add','DispMax_AddMult','DispMax_Mult',
  'DispRecovSpeed_Add','DispRecovSpeed_AddMult','DispRecovSpeed_Mult',
  'VelocDisp_Add','VelocDisp_AddMult','VelocDisp_Mult',
  'VelocDispRecov_Add','VelocDispRecov_AddMult','VelocDispRecov_Mult',
  'ZoomDispScale_Add','ZoomDispScale_AddMult','ZoomDispScale_Mult',
  'ZoomDispRecovScale_Add','ZoomDispRecovScale_AddMult','ZoomDispRecovScale_Mult',
  // Timing / handling
  'EquipTime_Add','EquipTime_AddMult','EquipTime_Mult',
  'UnequipTime_Add','UnequipTime_AddMult','UnequipTime_Mult',
  'ZoomSpeed_Add','ZoomSpeed_AddMult','ZoomSpeed_Mult',
  // Projectile / range
  'CritDmgMult_Add','CritDmgMult_AddMult','CritDmgMult_Mult',
  'LaunchSpeed_Add','LaunchSpeed_AddMult','LaunchSpeed_Mult',
  'FalloffDist_Add','FalloffDist_AddMult','FalloffDist_Mult',
  // Reload / misc
  'LoopReloadAmt_Add','LoopReloadAmt_AddMult','LoopReloadAmt_Mult',
  'FiringNoiseAI_dB',
  // Overrides
  'BurstSizeOverride','ProjectilesPerShotOverride','FireRateBaseOverride',
]);

function parseModCSV(text, { includeDev = false } = {}) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);
  const mods = [], filtered = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]);
    if (!cols[0] || !cols[0].trim()) continue;
    const m = {};
    for (let j = 0; j < headers.length; j++) {
      const h = headers[j].trim(), v = (cols[j] || '').trim();
      if (MOD_NUMERIC_FIELDS.has(h)) m[h] = v !== '' ? parseFloat(v) || 0 : null;
      else m[h] = v;
    }
    // ReleaseTag-driven dev check with DevelopmentAvailability fallback — see parseCSV above.
    const hasReleaseColumnM = m.ReleaseTag !== undefined;
    const isNotReleasedM = hasReleaseColumnM
      ? (!m.ReleaseTag || m.ReleaseTag === 'None')
      : !!(m.DevelopmentAvailability && m.DevelopmentAvailability !== 'UserFacing');
    if (!includeDev && isNotReleasedM) {
      filtered.push({ name: m.Name || cols[0], availability: hasReleaseColumnM ? (m.ReleaseTag || 'NotScheduled') : m.DevelopmentAvailability });
    }
    // Flag dev/deprecated items for filtering
    m._isDev = isNotReleasedM
            || /deprecated/i.test(m.DisplayName || '') || /deprecated/i.test(m.Name || '');
    // Ensure modifier fields default correctly when null/absent (supports old CSVs missing new columns)
    const addMultFields = [
      'Dmg_AddMult','FireRate_AddMult','ClipSize_AddMult','ReloadTime_AddMult',
      'CooldownTime_AddMult','BurnRate_AddMult','HorizRecoil_AddMult','VertRecoil_AddMult',
      'RecoilRecov_AddMult','ZoomRecoilGain_AddMult','ZoomRecoilRecovScale_AddMult','RecoilRecovDelay_AddMult',
      'BaseDisp_AddMult','DispGain_AddMult','DispMax_AddMult','DispRecovSpeed_AddMult',
      'VelocDisp_AddMult','VelocDispRecov_AddMult','ZoomDispScale_AddMult','ZoomDispRecovScale_AddMult',
      'EquipTime_AddMult','UnequipTime_AddMult','ZoomSpeed_AddMult',
      'CritDmgMult_AddMult','LaunchSpeed_AddMult','FalloffDist_AddMult','LoopReloadAmt_AddMult',
    ];
    const multFields = [
      'Dmg_Mult','FireRate_Mult','ClipSize_Mult','ReloadTime_Mult',
      'CooldownTime_Mult','BurnRate_Mult','HorizRecoil_Mult','VertRecoil_Mult',
      'RecoilRecov_Mult','ZoomRecoilGain_Mult','ZoomRecoilRecovScale_Mult','RecoilRecovDelay_Mult',
      'BaseDisp_Mult','DispGain_Mult','DispMax_Mult','DispRecovSpeed_Mult',
      'VelocDisp_Mult','VelocDispRecov_Mult','ZoomDispScale_Mult','ZoomDispRecovScale_Mult',
      'EquipTime_Mult','UnequipTime_Mult','ZoomSpeed_Mult',
      'CritDmgMult_Mult','LaunchSpeed_Mult','FalloffDist_Mult','LoopReloadAmt_Mult',
    ];
    for (const f of addMultFields) if (m[f] == null) m[f] = 1;
    for (const f of multFields)    if (m[f] == null) m[f] = 1;
    const addFields = [
      'Dmg_Add','FireRate_Add','ClipSize_Add','ReloadTime_Add',
      'CooldownTime_Add','BurnRate_Add','HorizRecoil_Add','VertRecoil_Add',
      'RecoilRecov_Add','ZoomRecoilGain_Add','ZoomRecoilRecovScale_Add','RecoilRecovDelay_Add',
      'BaseDisp_Add','DispGain_Add','DispMax_Add','DispRecovSpeed_Add',
      'VelocDisp_Add','VelocDispRecov_Add','ZoomDispScale_Add','ZoomDispRecovScale_Add',
      'EquipTime_Add','UnequipTime_Add','ZoomSpeed_Add',
      'CritDmgMult_Add','LaunchSpeed_Add','FalloffDist_Add','LoopReloadAmt_Add',
      'FiringNoiseAI_dB',
    ];
    for (const f of addFields) if (m[f] == null) m[f] = 0;
    mods.push(m);
  }
  return { mods, filtered };
}

/* ════════════════════════════════════════════════════════════════
   ECONOMY CSV PARSERS (Google Sheets export format)
   ════════════════════════════════════════════════════════════════ */
function parseEconomyWeaponsCSV(text) {
  // Weapons economy sheet: 2 empty leading cols, data format:
  // ,,DesignTier,BaseName,EconomyTier,InGameName,ItemID,Craftable,TierScrapValue,DesignerScrapValue
  // Each base weapon has up to 4 rows: I (Q0) / II (Q1) / III (Q2) / IV (Q3)
  const QUALITY_PREFIXES = ['damaged', 'worn', 'intact', 'refined'];
  const lines = text.split(/\r?\n/);
  const groups = new Map(); // baseName.lower → { designTier, entries: [q0, q1, q2, q3] }
  for (const line of lines) {
    const cols = parseCSVRow(line);
    if (cols.length < 10) continue;
    const baseName = (cols[3] || '').trim();
    const inGameName = (cols[5] || '').trim();
    const value = parseInt(cols[9], 10);
    if (!baseName || isNaN(value)) continue;
    if (baseName.toLowerCase().includes('weapon name') || inGameName.toLowerCase().includes('ingame')) continue;
    // Determine quality index from in-game name prefix
    const inGameLower = inGameName.toLowerCase();
    let qi = -1;
    for (let i = 0; i < QUALITY_PREFIXES.length; i++) {
      if (inGameLower.startsWith(QUALITY_PREFIXES[i] + ' ')) { qi = i; break; }
    }
    if (qi < 0) qi = 0; // No prefix (e.g., Super tier "Jupiter") → Q0
    const entry = {
      displayName: inGameName,
      designTier: (cols[2] || '').trim(),
      baseName: baseName,
      economyTier: parseInt(cols[4], 10) || 0,
      itemId: (cols[6] || '').trim(),
      craftable: (cols[7] || '').trim() === 'Yes',
      tierScrapValue: parseInt(cols[8], 10) || 0,
      designerScrapValue: value,
      qualityIndex: qi,
    };
    const key = baseName.toLowerCase();
    if (!groups.has(key)) {
      groups.set(key, { designTier: entry.designTier, entries: [null, null, null, null] });
    }
    const g = groups.get(key);
    g.entries[qi] = entry;
    // For weapons with no quality prefix (Super tier), fill all quality slots
    if (qi === 0 && inGameLower === baseName.toLowerCase()) {
      for (let i = 1; i < 4; i++) if (!g.entries[i]) g.entries[i] = entry;
    }
  }
  return groups;
}

function parseEconomyEquipmentCSV(text) {
  // Equipment economy sheet: 1 empty leading col, data format:
  // ,Category,ItemName,ItemID,EconomyTier,Description,Craftable,TierScrapValue,DesignerScrapValue
  const lines = text.split(/\r?\n/);
  const mods = new Map(), armor = new Map();
  for (const line of lines) {
    const cols = parseCSVRow(line);
    if (cols.length < 9) continue;
    const category = (cols[1] || '').trim();
    const name = (cols[2] || '').trim();
    const value = parseInt(cols[8], 10);
    if (!name || isNaN(value)) continue;
    if (name.toLowerCase().includes('weapon name') || name.toLowerCase().includes('ingame')) continue;
    const entry = {
      displayName: name,
      category: category,
      itemId: (cols[3] || '').trim(),
      economyTier: parseInt(cols[4], 10) || 0,
      description: (cols[5] || '').trim(),
      craftable: (cols[6] || '').trim() === 'Yes',
      tierScrapValue: parseInt(cols[7], 10) || 0,
      designerScrapValue: value,
    };
    if (category === 'Weapon Mod') mods.set(name.toLowerCase(), entry);
    else if (category === 'Armor') armor.set(name.toLowerCase(), entry);
  }
  return { mods, armor };
}

function joinEconomyData() {
  // Join weapon economy data by matching DisplayName → baseName (grouped by quality)
  if (state.economy.weapons.size > 0) {
    for (const w of state.weapons) {
      const key = (w.DisplayName || '').toLowerCase();
      const group = state.economy.weapons.get(key);
      if (group) {
        w._coinValues = group.entries.map(e => e ? e.designerScrapValue : null);
        w._economyEntries = group.entries;
        w._designTier = group.designTier;
        // Per-quality economy tiers and craftable (from first available entry)
        const first = group.entries.find(e => e != null);
        w._craftable = first ? first.craftable : null;
      }
    }
  }
  // Join mod economy data
  if (state.economy.mods.size > 0) {
    for (const m of state.mods) {
      const key = (m.DisplayName || '').toLowerCase();
      const econ = state.economy.mods.get(key);
      if (econ) {
        m._coinValue = econ.designerScrapValue;
        m._economyTier = econ.economyTier;
        m._craftable = econ.craftable;
      }
    }
  }
  // Join armor economy data (editor uses "Shield", economy sheet uses "Armor")
  if (state.economy.armor.size > 0) {
    for (const s of state.shields) {
      const key = (s.DisplayName || '').toLowerCase();
      let econ = state.economy.armor.get(key);
      if (!econ) econ = state.economy.armor.get(key.replace('shield', 'armor'));
      if (!econ) econ = state.economy.armor.get(key.replace('armor', 'shield'));
      if (econ) {
        s._coinValue = econ.designerScrapValue;
        s._economyTier = econ.economyTier;
        s._craftable = econ.craftable;
      }
    }
  }
}

function detectCSVType(text) {
  const firstLine = text.split(/\r?\n/)[0] || '';
  // Live data CSVs — check FIRST (before firearm/armor which have broad header matches)
  if (firstLine.includes(',dt,') && !firstLine.includes('BaseDamage')) return 'live_pvp_ttk';
  if (firstLine.includes('weapon_player_bullet_hit_share')) return 'live_hit_share';
  if (firstLine.includes('close_range_relative')) return 'live_bullet_hits';
  if (firstLine.includes('weapon_damage_to_player_per_round')) return 'live_damage_per_round';
  if (firstLine.includes('dispersion_per_shot')) return 'live_dispersion';
  if (firstLine.includes('weapon_player') && firstLine.includes('killed_other_player_share')) return 'live_encounters';
  // Mod CSV: unique combination of 'ModSlotAsset' + 'Dmg_Add'
  if (firstLine.includes('ModSlotAsset') && firstLine.includes('Dmg_Add')) return 'mod';
  // Check armor FIRST: 'BaseDamageMitigation' contains 'BaseDamage' as a substring,
  // so the armor check must come before the firearm check to avoid false matches.
  if (firstLine.includes('BaseArmorPerPlate')) return 'armor';
  if (firstLine.includes('BaseFireRate_RPM') || firstLine.includes('BaseDamage')) return 'firearm';
  // Economy sheets (Google Sheets export format) — check first 10 lines
  const head10 = text.split(/\r?\n/).slice(0, 12).join('\n');
  if (head10.includes('Scrap Value')) {
    if (head10.includes('WEAPONS')) return 'economy_weapons';
    if (head10.includes('EQUIPMENT')) return 'economy_equipment';
  }
  // Falloff curve CSV from UExportFalloffCurvesToCSV
  if (firstLine.includes('HasFalloffCurve') && firstLine.includes('FalloffCurveName')) return 'falloff';
  // Recoil curve CSV from UExportRecoilCurvesToCSV
  if (firstLine.includes('RecoilProfileName') && firstLine.includes('S0_Yaw')) return 'recoil';
  return 'unknown';
}

/* ════════════════════════════════════════════════════════════════
   FALLOFF CURVE PARSER
   ════════════════════════════════════════════════════════════════ */
function parseFalloffCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);

  // Identify distance columns: "D_0", "D_500", "D_1000", ...
  const distCols = [];
  for (let i = 0; i < headers.length; i++) {
    const m = headers[i].match(/^D_(\d+)$/);
    if (m) distCols.push({ idx: i, dist: parseInt(m[1], 10) });
  }
  if (!distCols.length) return null;

  const iAsset = headers.indexOf('AssetName');
  const iHasCurve = headers.indexOf('HasFalloffCurve');
  const iCurveName = headers.indexOf('FalloffCurveName');
  const iMaxRange = headers.indexOf('MaxRange_cm');
  if (iAsset < 0) return null;

  const distances = distCols.map(c => c.dist);
  const curves = {};

  for (let li = 1; li < lines.length; li++) {
    const cols = parseCSVRow(lines[li]);
    if (!cols[iAsset]) continue;
    const assetName = cols[iAsset].trim();
    const hasCurve = cols[iHasCurve] === 'True' || cols[iHasCurve] === 'true' || cols[iHasCurve] === '1';
    const curveName = iCurveName >= 0 ? (cols[iCurveName] || '').trim() : '';
    const maxRange = iMaxRange >= 0 ? parseFloat(cols[iMaxRange]) || 20000 : 20000;
    const multipliers = distCols.map(c => {
      const v = parseFloat(cols[c.idx]);
      return isNaN(v) ? 1.0 : v;
    });
    curves[assetName] = { distances, multipliers, maxRange, curveName, hasCurve };
  }

  return { curves };
}

/* ════════════════════════════════════════════════════════════════
   RECOIL CURVE PARSER
   ════════════════════════════════════════════════════════════════ */
function parseRecoilCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);

  // Identify sample columns: "S0_Yaw", "S0_Pitch", "S1_Yaw", ...
  const sampleCols = [];
  for (let i = 0; i < headers.length; i++) {
    const m = headers[i].match(/^S(\d+)_Yaw$/);
    if (m) {
      const pitchIdx = headers.indexOf(`S${m[1]}_Pitch`);
      if (pitchIdx >= 0) sampleCols.push({ shot: +m[1], yawIdx: i, pitchIdx });
    }
  }

  const iAsset = headers.indexOf('AssetName');
  const iProfile = headers.indexOf('RecoilProfileName');
  const iSampleCount = headers.indexOf('SampleCount');
  const iRecovSpeed = headers.indexOf('RecoverySpeed');
  const iRecovDelay = headers.indexOf('RecoveryDelay');
  const iAdsGain = headers.indexOf('AdsGainMultiplier');
  const iLerp = headers.indexOf('LerpSpeed');
  const iSwing = headers.indexOf('ProceduralSwingSpeed');
  const iYawMin = headers.indexOf('YawProceduralMin');
  const iYawMax = headers.indexOf('YawProceduralMax');
  const iPitchMin = headers.indexOf('PitchProceduralMin');
  const iPitchMax = headers.indexOf('PitchProceduralMax');
  if (iAsset < 0) return null;

  const profiles = {};

  for (let li = 1; li < lines.length; li++) {
    const cols = parseCSVRow(lines[li]);
    if (!cols[iAsset]) continue;
    const assetName = cols[iAsset].trim();
    const sampleCount = iSampleCount >= 0 ? parseInt(cols[iSampleCount]) || 0 : 0;

    // Read cumulative yaw/pitch samples
    const samples = [];
    for (const sc of sampleCols) {
      if (sc.shot >= sampleCount) break;
      const yaw = parseFloat(cols[sc.yawIdx]);
      const pitch = parseFloat(cols[sc.pitchIdx]);
      if (isNaN(yaw) && isNaN(pitch)) break;
      samples.push({ yaw: yaw || 0, pitch: pitch || 0 });
    }

    profiles[assetName] = {
      profileName: iProfile >= 0 ? (cols[iProfile] || '').trim() : '',
      sampleCount,
      recoverySpeed: iRecovSpeed >= 0 ? parseFloat(cols[iRecovSpeed]) || 0 : 0,
      recoveryDelay: iRecovDelay >= 0 ? parseFloat(cols[iRecovDelay]) || 0 : 0,
      adsGainMult: iAdsGain >= 0 ? parseFloat(cols[iAdsGain]) || 0.5 : 0.5,
      lerpSpeed: iLerp >= 0 ? parseFloat(cols[iLerp]) || 0.7 : 0.7,
      proceduralSwingSpeed: iSwing >= 0 ? parseFloat(cols[iSwing]) || 2.0 : 2.0,
      yawProceduralRange: [
        iYawMin >= 0 ? parseFloat(cols[iYawMin]) || -0.5 : -0.5,
        iYawMax >= 0 ? parseFloat(cols[iYawMax]) || 0.5 : 0.5,
      ],
      pitchProceduralRange: [
        iPitchMin >= 0 ? parseFloat(cols[iPitchMin]) || 0 : 0,
        iPitchMax >= 0 ? parseFloat(cols[iPitchMax]) || 0.1 : 0.1,
      ],
      samples, // array of { yaw, pitch } cumulative offsets per shot
    };
  }

  return { profiles };
}

/* ════════════════════════════════════════════════════════════════
   LIVE DATA PARSERS
   ════════════════════════════════════════════════════════════════ */
function parseLivePvPTTK(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);
  // Skip index col + dt; weapon names start at index 2
  const weaponNames = headers.slice(2).filter(n => n && !n.startsWith('\ufeff'));
  const dates = [], weapons = {};
  for (const n of weaponNames) weapons[n] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]);
    dates.push(cols[1]);
    for (let j = 0; j < weaponNames.length; j++) {
      weapons[weaponNames[j]].push(parseFloat(cols[j + 2]) || 0);
    }
  }
  return { dates, weapons, dayCount: dates.length };
}

function parseLiveSimple(text, valueCol) {
  // Parses CSVs with shape: index, weapon, value
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);
  const valIdx = headers.indexOf(valueCol);
  const nameIdx = headers.indexOf('weapon');
  if (valIdx < 0 || nameIdx < 0) return null;
  const result = {};
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]);
    if (cols[nameIdx]) result[cols[nameIdx]] = parseFloat(cols[valIdx]) || 0;
  }
  return result;
}

function parseLiveBulletHits(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);
  const result = {};
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]);
    const weapon = cols[1], isController = cols[2] === 'True';
    const hits = parseFloat(cols[3]) || 0;
    const entry = {
      controller: isController, hits,
      close: parseFloat(cols[4]) || 0,
      extreme: parseFloat(cols[5]) || 0,
      long: parseFloat(cols[6]) || 0,
      medium: parseFloat(cols[7]) || 0,
    };
    if (!result[weapon]) result[weapon] = [];
    result[weapon].push(entry);
  }
  return result;
}

function parseLiveEncounters(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = parseCSVRow(lines[0]);
  const col = name => headers.indexOf(name);
  const iWP = col('weapon_player'), iWO = col('weapon_other_player'), iEnc = col('encounters');
  const iDTS = col('damaged_taken_share'), iDTA = col('damage_taken_avg');
  const iKS = col('killed_share'), iDDS = col('damage_dealt_share');
  const iDDA = col('damage_dealt_avg'), iKOS = col('killed_other_player_share');
  const iKSD = col('killed share diff');
  if (iWP < 0 || iEnc < 0) return null;
  const summary = {}, matchups = {}, weaponSet = new Set();
  const parseRow = (cols) => ({
    encounters:       parseInt(cols[iEnc]) || 0,
    damageTakenShare: parseFloat(cols[iDTS]) || 0,
    damageTakenAvg:   parseFloat(cols[iDTA]) || 0,
    killedShare:      parseFloat(cols[iKS])  || 0,
    damageDealtShare: parseFloat(cols[iDDS]) || 0,
    damageDealtAvg:   parseFloat(cols[iDDA]) || 0,
    killedOtherShare: parseFloat(cols[iKOS]) || 0,
    killShareDiff:    parseFloat(cols[iKSD]) || 0,
  });
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]);
    const wp = (cols[iWP] || '').trim(), wo = (cols[iWO] || '').trim();
    if (!wp) continue;               // skip overall summary rows (weapon_player empty)
    if (!wo) {                        // weapon summary row
      weaponSet.add(wp);
      summary[wp] = parseRow(cols);
    } else if (wp !== wo) {           // pairwise matchup (skip self-mirror)
      weaponSet.add(wp); weaponSet.add(wo);
      if (!matchups[wp]) matchups[wp] = {};
      matchups[wp][wo] = parseRow(cols);
    }
  }
  return { weapons: [...weaponSet].sort(), summary, matchups };
}

/** Inject per-shield TTK metrics into METRIC_DEFS after shields load */
function injectPerShieldMetrics() {
  // Remove any old per-shield entries
  Object.keys(METRIC_DEFS).filter(k => k.startsWith('ttkShield_') || k.startsWith('hsTtkShield_') || k.startsWith('sTtkShield_') || k.startsWith('theoTtkShield_')).forEach(k => delete METRIC_DEFS[k]);
  if (!state.shields.length) return;
  const SHIELD_ORDER = { Light: 1, Medium: 2, Heavy: 3 };
  const sorted = [...state.shields].sort((a, b) => (SHIELD_ORDER[a.ArmorType] || 99) - (SHIELD_ORDER[b.ArmorType] || 99));
  sorted.forEach(s => {
    const name = s.DisplayName || s.ArmorType;
    const key = 'ttkShield_' + s.ArmorType;
    if (!METRIC_DEFS[key]) {
      METRIC_DEFS[key] = {
        label: `TTK vs ${name}`, group: 'Shield TTK',
        fn: (w, q) => { const ss = getShieldStats(s, q); return calcShieldedTTK(w, getPlayerHP(), ss.totalHP, ss.mitigation, q); },
        shieldAware: false, higher: false,
      };
    }
    const sttkKey = 'sTtkShield_' + s.ArmorType;
    if (!METRIC_DEFS[sttkKey]) {
      METRIC_DEFS[sttkKey] = {
        label: `Sustained TTK vs ${name}`, group: 'Shield TTK',
        fn: (w, q) => { const ss = getShieldStats(s, q); return calcSustainedTTK(w, getPlayerHP(), ss.totalHP, ss.mitigation, q); },
        shieldAware: false, higher: false,
      };
    }
    const theoKey = 'theoTtkShield_' + s.ArmorType;
    if (!METRIC_DEFS[theoKey]) {
      METRIC_DEFS[theoKey] = {
        label: `Theo. TTK vs ${name}`, group: 'Shield TTK',
        tip: `Theoretical TTK through ${name} — mechanical shielded TTK adjusted by weapon inherent accuracy (recoil + dispersion).`,
        fn: (w, q) => {
          const ss = getShieldStats(s, q);
          const mechTTK = calcShieldedTTK(w, getPlayerHP(), ss.totalHP, ss.mitigation, q);
          if (mechTTK <= 0 || mechTTK === Infinity) return mechTTK;
          const acc = calcWeaponInherentAccuracy(w);
          return acc > 0 ? mechTTK / acc : Infinity;
        },
        shieldAware: false, higher: false,
      };
    }
  });
  // Clear already-rendered dropdowns so they re-populate with new metrics
  ['bal-x','bal-y','bal-preset','bal-metric-select','bal-rarity-metric','bal-value-metric','bal-costeff-metric'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '';
  });
  // Also update CALC_DEFS shield groups
  if (typeof injectCalcDefShields === 'function') injectCalcDefShields();
}
