/* ════════════════════════════════════════════════════════════════
   firearm-render.js — All tab rendering (Comparison, Balance, Simulation,
   Data Table, Details, Live Data, Calculations)
   Extracted from firearm-analysis.html
   ════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════
   TAB 2: COMPARISON
   ════════════════════════════════════════════════════════════════ */
function renderCmpToolbar() {
  const shieldSel = document.getElementById('cmp-shield-select');
  if (!shieldSel) return;
  {
    const SHIELD_ORDER = { Light: 1, Medium: 2, Heavy: 3 };
    const visibleShields = state.settings.includeDeveloperOnly ? state.shields : state.shields.filter(s => !s._isDev);
    const sorted = [...visibleShields].sort((a, b) => (SHIELD_ORDER[a.ArmorType] || 99) - (SHIELD_ORDER[b.ArmorType] || 99));
    shieldSel.innerHTML = '<option value="none">None</option>';
    for (const s of sorted) {
      const opt = document.createElement('option');
      opt.value = s.Name; opt.textContent = s.DisplayName || s.ArmorType;
      if (state.comparison.shield === s.Name) opt.selected = true;
      shieldSel.appendChild(opt);
    }
    shieldSel.onchange = () => { state.comparison.shield = shieldSel.value; renderComparison(); };
  }
  const deltaToggle = document.getElementById('cmp-delta-toggle');
  if (deltaToggle) { deltaToggle.checked = state.comparison.deltaMode; deltaToggle.onchange = () => { state.comparison.deltaMode = deltaToggle.checked; renderComparison(); }; }
}

function renderCmpStatTable(selData) {
  const numWeapons = selData.length;
  const gridCols = `minmax(120px, 160px) repeat(${numWeapons}, minmax(90px, 130px))`;
  const shield = getCmpShield();
  const deltaMode = state.comparison.deltaMode;
  const hp = getPlayerHP();

  const sections = [];
  // Identity
  sections.push({ header: null, rows: [
    { label: 'Upgrade Tier', fn: (w,q) => toRoman(q), higher: null },
    { label: 'Type', fn: (w,q) => w.WeaponType, higher: null },
    { label: 'Mode', fn: (w,q) => w.FiringMode, higher: null },
  ]});
  // Damage
  sections.push({ header: 'Damage', rows: [
    { label: 'Damage', fn: (w,q) => fmt(getStats(w,q).damage,1), val: (w,q) => getStats(w,q).damage, higher: true },
    { label: 'Fire Rate', fn: (w,q) => fmt(getStats(w,q).fireRate,0)+' RPM', val: (w,q) => getStats(w,q).fireRate, higher: true },
    { label: 'DPS', fn: (w,q) => fmt(calcDPS(w,q),1), val: (w,q) => calcDPS(w,q), higher: true },
    { label: 'Sustained DPS', fn: (w,q) => fmt(calcSustainedDPS(w,q),1), val: (w,q) => calcSustainedDPS(w,q), higher: true },
    { label: 'Headshot DPS', fn: (w,q) => fmt(calcHeadshotDPS(w,q),1), val: (w,q) => calcHeadshotDPS(w,q), higher: true },
  ]});
  // Kill Speed
  const killRows = [
    { label: 'TTK @Full HP', fn: (w,q) => fmt(calcTTK(w,hp,q),2)+'s', val: (w,q) => calcTTK(w,hp,q), higher: false },
    { label: 'Sustained TTK', fn: (w,q) => fmt(calcSustainedTTK(w,hp,0,0,q),2)+'s', val: (w,q) => calcSustainedTTK(w,hp,0,0,q), higher: false },
    { label: 'Engagement TTK', fn: (w,q) => fmt(calcETTK(w,hp,q),2)+'s', val: (w,q) => calcETTK(w,hp,q), higher: false },
    { label: 'HS TTK @Full HP', fn: (w,q) => fmt(calcActiveHeadshotTTK(w,hp,q),2)+'s', val: (w,q) => calcActiveHeadshotTTK(w,hp,q), higher: false },
    { label: 'Headshot Advantage', fn: (w,q) => { const ss = getCmpShieldStats(q); return fmt(calcHeadshotAdvantage(w,q,ss?ss.totalHP:0,ss?ss.mitigation:0),1)+'%'; }, val: (w,q) => { const ss = getCmpShieldStats(q); return calcHeadshotAdvantage(w,q,ss?ss.totalHP:0,ss?ss.mitigation:0); }, higher: true },
  ];
  if (shield) {
    killRows.push(
      { label: `Shielded TTK (${shield.DisplayName||shield.ArmorType})`, fn: (w,q) => { const ss=getShieldStats(shield,q); return fmt(calcShieldedTTK(w,hp,ss.totalHP,ss.mitigation,q),2)+'s'; }, val: (w,q) => { const ss=getShieldStats(shield,q); return calcShieldedTTK(w,hp,ss.totalHP,ss.mitigation,q); }, higher: false },
      { label: 'Shielded STK', fn: (w,q) => { const ss=getShieldStats(shield,q); return String(calcShotsToKill(w,hp,ss.totalHP,ss.mitigation,q)); }, val: (w,q) => { const ss=getShieldStats(shield,q); return calcShotsToKill(w,hp,ss.totalHP,ss.mitigation,q); }, higher: false },
      { label: 'HS Shielded TTK', fn: (w,q) => { const ss=getShieldStats(shield,q); return fmt(calcHeadshotShieldedTTK(w,hp,ss.totalHP,ss.mitigation,q),2)+'s'; }, val: (w,q) => { const ss=getShieldStats(shield,q); return calcHeadshotShieldedTTK(w,hp,ss.totalHP,ss.mitigation,q); }, higher: false },
      { label: 'Shield Penalty %', fn: (w,q) => fmt(calcShieldPenalty(w,shield,q),1)+'%', val: (w,q) => calcShieldPenalty(w,shield,q), higher: false },
    );
  }
  sections.push({ header: 'Kill Speed', rows: killRows });
  // Magazine
  sections.push({ header: 'Magazine', rows: [
    { label: 'Mag Size', fn: (w,q) => fmt(getStats(w,q).clipSize,0), val: (w,q) => getStats(w,q).clipSize, higher: true },
    { label: 'Reload Time', fn: (w,q) => fmt(getStats(w,q).reloadTime,2)+'s', val: (w,q) => getStats(w,q).reloadTime, higher: false },
    { label: 'Mag Forgiveness', fn: (w,q) => fmt(calcMagForgiveness(w,hp,q),2)+'x', val: (w,q) => calcMagForgiveness(w,hp,q), higher: true },
    { label: 'Kills/Magazine', fn: (w,q) => String(calcKillsPerMag(w,hp,q)), val: (w,q) => calcKillsPerMag(w,hp,q), higher: true },
  ]});
  // Handling
  sections.push({ header: 'Handling', rows: [
    { label: 'Crit Mult', fn: (w,q) => fmt(w.CriticalDamageMultiplier,1)+'x', val: (w,q) => w.CriticalDamageMultiplier, higher: true },
    { label: 'Proj/Shot', fn: (w,q) => String(w.ProjectilesPerShot), val: (w,q) => w.ProjectilesPerShot, higher: true },
    { label: 'Burst Size', fn: (w,q) => String(w.BurstSize), val: (w,q) => w.BurstSize, higher: true },
    { label: 'Equip Time', fn: (w,q) => fmt(getStats(w,q).equipTime,2)+'s', val: (w,q) => getStats(w,q).equipTime, higher: false },
    { label: 'Mod Slots', fn: (w,q) => String(w.NumModSlots), val: (w,q) => w.NumModSlots, higher: true },
    { label: 'Scoped', fn: (w,q) => w.IsScoped ? 'Yes' : 'No', higher: null },
  ]});
  // Recoil
  sections.push({ header: 'Recoil', rows: [
    { label: 'H-Recoil', fn: (w,q) => fmt(w.HorizRecoil||0,2), val: (w,q) => w.HorizRecoil||0, higher: false },
    { label: 'V-Recoil', fn: (w,q) => fmt(w.VertRecoil||0,2), val: (w,q) => w.VertRecoil||0, higher: false },
    { label: 'Recoil Magnitude', fn: (w,q) => fmt(Math.sqrt((w.HorizRecoil||0)**2+(w.VertRecoil||0)**2),2), val: (w,q) => Math.sqrt((w.HorizRecoil||0)**2+(w.VertRecoil||0)**2), higher: false },
    { label: 'Recoil Recovery', fn: (w,q) => fmt(w.RecoilRecov||0,2), val: (w,q) => w.RecoilRecov||0, higher: true },
    { label: 'ADS Recoil Scale', fn: (w,q) => fmt(w.ZoomRecoilGain||0,2), val: (w,q) => w.ZoomRecoilGain||0, higher: false },
    { label: 'Recovery Delay', fn: (w,q) => fmt(w.RecoilRecovDelay||0,2)+'s', val: (w,q) => w.RecoilRecovDelay||0, higher: false },
  ]});
  // Dispersion
  sections.push({ header: 'Dispersion', rows: [
    { label: 'Base Spread', fn: (w,q) => fmt(w.BaseDisp||0,2), val: (w,q) => w.BaseDisp||0, higher: false },
    { label: 'Spread Gain', fn: (w,q) => fmt(w.DispGain||0,2), val: (w,q) => w.DispGain||0, higher: false },
    { label: 'Max Spread', fn: (w,q) => fmt(w.DispMax||0,2), val: (w,q) => w.DispMax||0, higher: false },
    { label: 'Spread Recovery', fn: (w,q) => fmt(w.DispRecovSpeed||0,2), val: (w,q) => w.DispRecovSpeed||0, higher: true },
    { label: 'Move Spread', fn: (w,q) => fmt(w.VelocDisp||0,2), val: (w,q) => w.VelocDisp||0, higher: false },
    { label: 'ADS Spread Scale', fn: (w,q) => fmt(w.ZoomDispScale||0,2), val: (w,q) => w.ZoomDispScale||0, higher: false },
  ]});
  // Accuracy Estimate (mod-aware) — only show when any weapon has mods equipped
  const anyMods = selData.some(d => d.activeMods && d.activeMods.length);
  if (anyMods) {
    sections.push({ header: 'Mod Accuracy Estimate', rows: [
      { label: 'Acc. Bonus (est.)', fn: (w,q,d) => { const b = computeModAccuracyBonus(d.activeMods||[], { breakdown: true }); return b.bonus !== 0 ? (b.bonus>0?'+':'')+fmt(b.bonus,1)+'%' : '—'; },
        val: (w,q,d) => computeModAccuracyBonus(d.activeMods||[]), higher: true },
      { label: 'Recoil Factor', fn: (w,q,d) => { const b = computeModAccuracyBonus(d.activeMods||[], { breakdown: true }); return '×'+fmt(b.recoilFactor,2); },
        val: (w,q,d) => computeModAccuracyBonus(d.activeMods||[], { breakdown: true }).recoilFactor, higher: false },
      { label: 'Spread Factor', fn: (w,q,d) => { const b = computeModAccuracyBonus(d.activeMods||[], { breakdown: true }); return '×'+fmt(b.spreadFactor,2); },
        val: (w,q,d) => computeModAccuracyBonus(d.activeMods||[], { breakdown: true }).spreadFactor, higher: false },
    ]});
  }

  let html = `<div class="cmp-stat-wrap"><h3>Stat Comparison${shield ? ' (vs '+( shield.DisplayName||shield.ArmorType)+')' : ''}</h3>`;
  if (numWeapons >= 2) html += `<div class="cmp-stat-legend"><span class="cmp-legend-best">■</span> Best <span class="cmp-legend-worst">■</span> Worst</div>`;
  html += `<div class="cmp-stat-header" style="grid-template-columns:${gridCols}"><span style="color:var(--muted)">Stat</span>`;
  selData.forEach((d, i) => {
    const modBadge = d.activeMods && d.activeMods.length ? ` <span style="font-size:9px;color:var(--accent);opacity:.8">♦${d.activeMods.length}</span>` : '';
    html += `<span style="color:${getCmpColor(selData, i)};text-align:right">${displayName(d.w)}${modBadge} <span style="opacity:.6;font-size:10px">(${toRoman(d.q)})</span></span>`;
  });
  html += `</div><div class="cmp-stat-grid">`;
  for (const section of sections) {
    if (section.header) html += `<div class="cmp-stat-section-hdr">${section.header}</div>`;
    for (const r of section.rows) {
      const vals = selData.map(d => r.val ? r.val(d.w, d.q, d) : null);
      const numericVals = vals.filter(v => v !== null && v < Infinity && v > -Infinity);
      const best = r.higher !== null && numericVals.length ? (r.higher ? Math.max(...numericVals) : Math.min(...numericVals.filter(v => v >= 0))) : null;
      const worst = r.higher !== null && numericVals.length > 1 ? (r.higher ? Math.min(...numericVals.filter(v => v > 0)) : Math.max(...numericVals)) : null;
      html += `<div class="cmp-stat-row" style="grid-template-columns:${gridCols}"><span class="cmp-key">${r.label}</span>`;
      selData.forEach((d, i) => {
        if (deltaMode && r.val && r.higher !== null && best !== null && Math.abs(best) > 0.001) {
          const pct = ((vals[i] - best) / Math.abs(best)) * 100;
          if (Math.abs(pct) < 0.05) { html += '<span class="cmp-val delta-zero">BEST</span>'; }
          else {
            const sign = pct > 0 ? '+' : '';
            const isBad = r.higher ? pct < 0 : pct > 0;
            html += `<span class="cmp-val ${isBad ? 'delta-neg' : ''}">${sign}${fmt(pct,1)}%</span>`;
          }
        } else {
          let cls = 'cmp-val';
          if (best !== null && vals[i] === best) cls += ' best';
          else if (worst !== null && vals[i] === worst && numWeapons > 1) cls += ' worst';
          html += `<span class="${cls}">${r.fn(d.w, d.q, d)}</span>`;
        }
      });
      html += `</div>`;
    }
  }
  html += `</div></div>`;
  document.getElementById('cmp-stat-table-wrap').innerHTML = html;
}

function renderCmpStrengths(selData) {
  const wrap = document.getElementById('cmp-strengths-wrap');
  if (!wrap || selData.length < 2) { if (wrap) wrap.innerHTML = ''; return; }
  const rankMetrics = [
    { label: 'DPS', val: (w,q) => calcDPS(w,q), higher: true },
    { label: 'Sustained DPS', val: (w,q) => calcSustainedDPS(w,q), higher: true },
    { label: 'TTK', val: (w,q) => calcTTK(w,getPlayerHP(),q), higher: false },
    { label: 'Fire Rate', val: (w,q) => getStats(w,q).fireRate, higher: true },
    { label: 'Mag Size', val: (w,q) => getStats(w,q).clipSize, higher: true },
    { label: 'Reload Time', val: (w,q) => getStats(w,q).reloadTime, higher: false },
    { label: 'Crit Mult', val: (w,q) => w.CriticalDamageMultiplier, higher: true },
    { label: 'Recoil', val: (w,q) => Math.sqrt((w.HorizRecoil||0)**2+(w.VertRecoil||0)**2), higher: false },
    { label: 'Mag Forgiveness', val: (w,q) => calcMagForgiveness(w,getPlayerHP(),q), higher: true },
    { label: 'Equip Time', val: (w,q) => getStats(w,q).equipTime, higher: false },
  ];
  const perWeapon = selData.map(() => ({ best: [], worst: [] }));
  for (const m of rankMetrics) {
    const vals = selData.map(d => m.val(d.w, d.q));
    const valid = vals.filter(v => v !== null && v < Infinity && v > 0);
    if (valid.length < 2) continue;
    const bestVal = m.higher ? Math.max(...valid) : Math.min(...valid);
    const worstVal = m.higher ? Math.min(...valid) : Math.max(...valid);
    selData.forEach((d, i) => {
      if (vals[i] === bestVal) perWeapon[i].best.push(m.label);
      else if (vals[i] === worstVal) perWeapon[i].worst.push(m.label);
    });
  }
  let html = '<div class="cmp-sw-wrap">';
  selData.forEach((d, i) => {
    const color = getCmpColor(selData, i);
    const swMod = d.activeMods && d.activeMods.length ? ` <span style="font-size:9px;color:var(--accent);opacity:.8">♦${d.activeMods.length}</span>` : '';
    html += `<div class="cmp-sw-card"><h4 style="color:${color}">${displayName(d.w)}${swMod} <span style="opacity:.5;font-size:10px">(${toRoman(d.q)})</span></h4><div class="cmp-sw-pills">`;
    for (const b of perWeapon[i].best) html += `<span class="cmp-sw-pill best">Best: ${b}</span>`;
    for (const w of perWeapon[i].worst) html += `<span class="cmp-sw-pill worst">Worst: ${w}</span>`;
    if (!perWeapon[i].best.length && !perWeapon[i].worst.length) html += '<span style="font-size:11px;color:var(--muted)">Middle of the pack</span>';
    html += '</div></div>';
  });
  html += '</div>';
  wrap.innerHTML = html;
}

function renderCmpHeadshotAdvantage(selData) {
  const section = document.getElementById('cmp-hs-advantage-section');
  if (!section || selData.length < 2) { if (section) section.style.display = 'none'; return; }
  const hasHS = selData.some(d => getCritMult(d.w) > 1);
  if (!hasHS) { section.style.display = 'none'; return; }
  section.style.display = '';
  const hp = getPlayerHP(), shield = getCmpShield();
  const hsTitle = document.getElementById('cmp-hs-title');
  if (hsTitle) hsTitle.textContent = shield ? `Body TTK vs Headshot TTK (vs ${shield.DisplayName||shield.ArmorType})` : 'Body TTK vs Headshot TTK';
  const labels = selData.map(d => cmpLabel(d));
  const bodyTTKs = selData.map(d => {
    if (shield) { const ss = getShieldStats(shield, d.q); return calcShieldedTTK(d.w, hp, ss.totalHP, ss.mitigation, d.q); }
    return calcTTK(d.w, hp, d.q);
  });
  const hsTTKs = selData.map(d => {
    if (shield) { const ss = getShieldStats(shield, d.q); return calcHeadshotShieldedTTK(d.w, hp, ss.totalHP, ss.mitigation, d.q); }
    return calcHeadshotTTK(d.w, hp, d.q);
  });
  renderChart('chart-cmp-hs-advantage', 'bar', {
    labels,
    datasets: [
      { label: 'Body TTK', data: bodyTTKs.map(v => v < Infinity ? +v.toFixed(3) : null), backgroundColor: 'rgba(125,124,129,0.6)', borderRadius: 2 },
      { label: 'Headshot TTK', data: hsTTKs.map(v => v < Infinity ? +v.toFixed(3) : null), backgroundColor: 'rgba(240,160,64,0.7)', borderRadius: 2 },
    ]
  }, {
    scales: { x: chartScaleColor(), y: { ...chartScaleColor(), title: { display:true, text:'TTK (s)', color:'#9A999E' } } },
    plugins: { tooltip: { callbacks: { afterBody: (items) => {
      const idx = items[0]?.dataIndex;
      if (idx === undefined) return '';
      const body = bodyTTKs[idx], hs = hsTTKs[idx];
      if (body > 0 && body < Infinity && hs < Infinity) return `Advantage: -${fmt((body-hs)/body*100,1)}%`;
      return '';
    }}}}
  });
}

function renderCmpH2HMatrix(selData) {
  const section = document.getElementById('cmp-h2h-section');
  if (!section || selData.length < 2) { if (section) section.style.display = 'none'; return; }
  section.style.display = '';
  // Metric toggle
  const toggle = document.getElementById('cmp-h2h-metric-toggle');
  if (toggle) {
    const metrics = { ttk: 'TTK', sttk: 'Sustained TTK', stk: 'Shots to Kill', ettk: 'Engagement TTK' };
    if (state.liveData.encounters) metrics.enc = 'Live Encounters';
    toggle.innerHTML = Object.entries(metrics).map(([k,v]) => `<button class="seg-btn ${state.comparison.h2hMetric===k?'active':''}" data-m="${k}">${v}</button>`).join('');
    toggle.querySelectorAll('.seg-btn').forEach(b => b.onclick = () => { state.comparison.h2hMetric = b.dataset.m; renderComparison(); });
  }
  const shield = getCmpShield(), metric = state.comparison.h2hMetric;

  // ── Live Encounters mode ──
  if (metric === 'enc' && state.liveData.encounters) {
    let html = '<table class="cmp-h2h-table"><thead><tr><th style="text-align:left">Firearm ↓ vs →</th>';
    selData.forEach((d, i) => html += `<th style="color:${getCmpColor(selData, i)}">${displayName(d.w)}${d.activeMods&&d.activeMods.length?' ♦'+d.activeMods.length:''}</th>`);
    html += '</tr></thead><tbody>';
    for (let r = 0; r < selData.length; r++) {
      const aName = displayName(selData[r].w);
      html += `<tr><td class="h2h-name" style="color:${getCmpColor(selData, r)}">${aName}${selData[r].activeMods&&selData[r].activeMods.length?' ♦'+selData[r].activeMods.length:''}</td>`;
      for (let c = 0; c < selData.length; c++) {
        if (r === c) { html += '<td style="color:var(--muted);font-size:10px">—</td>'; continue; }
        const bName = displayName(selData[c].w);
        const mu = getEncounterMatchup(aName, bName);
        if (!mu) { html += '<td style="color:var(--muted);font-size:10px">N/A</td>'; continue; }
        const ksd = mu.killShareDiff;
        const cls = ksd > 0.005 ? 'winner' : ksd < -0.005 ? 'loser' : 'tie';
        const tip = `${mu.encounters.toLocaleString()} encounters | Kill: ${fmt(mu.killedOtherShare*100,1)}% | Died: ${fmt(mu.killedShare*100,1)}% | Dmg dealt: ${fmt(mu.damageDealtAvg,1)} | Dmg taken: ${fmt(mu.damageTakenAvg,1)}`;
        html += `<td class="${cls}" title="${tip}">${(ksd>0?'+':'')+fmt(ksd*100,1)}%<br><span style="font-size:9px;color:var(--muted);font-weight:400">(n=${mu.encounters.toLocaleString()})</span></td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    document.getElementById('cmp-h2h-matrix-wrap').innerHTML = html;
    return;
  }

  // ── Theoretical metrics mode ──
  const valueFn = (w, q) => {
    const hp = getPlayerHP();
    const ss = shield ? getShieldStats(shield, q) : null;
    const sHP = ss ? ss.totalHP : 0, mit = ss ? ss.mitigation : 0;
    if (metric === 'stk') return sHP > 0 ? calcShotsToKill(w, hp, sHP, mit, q) : calcBodySTK(w, hp, q);
    if (metric === 'sttk') return calcSustainedTTK(w, hp, sHP, mit, q);
    const baseTTK = sHP > 0 ? calcShieldedTTK(w, hp, sHP, mit, q) : calcTTK(w, hp, q);
    if (metric === 'ettk') return getStats(w, q).equipTime + baseTTK;
    return baseTTK;
  };
  const fmtFn = (v) => metric === 'stk' ? (v >= Infinity ? '∞' : String(Math.round(v))) : fmt(v, 2) + 's';
  let html = '<table class="cmp-h2h-table"><thead><tr><th style="text-align:left">Attacker ↓</th>';
  selData.forEach((d, i) => html += `<th style="color:${getCmpColor(selData, i)}">${displayName(d.w)}${d.activeMods&&d.activeMods.length?' ♦'+d.activeMods.length:''}</th>`);
  html += '</tr></thead><tbody>';
  for (let r = 0; r < selData.length; r++) {
    const attacker = selData[r];
    const aVal = valueFn(attacker.w, attacker.q);
    html += `<tr><td class="h2h-name" style="color:${getCmpColor(selData, r)}">${displayName(attacker.w)}${attacker.activeMods&&attacker.activeMods.length?' ♦'+attacker.activeMods.length:''}</td>`;
    for (let c = 0; c < selData.length; c++) {
      if (r === c) { html += '<td style="color:var(--muted);font-size:10px">—</td>'; continue; }
      const bVal = valueFn(selData[c].w, selData[c].q);
      let cls = 'tie';
      if (metric === 'stk') { if (aVal < bVal) cls = 'winner'; else if (aVal > bVal) cls = 'loser'; }
      else { if (aVal < bVal - 0.01) cls = 'winner'; else if (aVal > bVal + 0.01) cls = 'loser'; }
      html += `<td class="${cls}">${fmtFn(aVal)}</td>`;
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  document.getElementById('cmp-h2h-matrix-wrap').innerHTML = html;
}

function renderCmpFalloff(selData) {
  const section = document.getElementById('cmp-falloff-section');
  if (!section) return;
  if (!state.falloff || !state.falloff.loaded) { section.style.display = 'none'; return; }
  const datasets = [];
  for (let i = 0; i < selData.length; i++) {
    const d = selData[i], w = d.w;
    if (!w._falloff || !w._falloff.hasCurve) continue;
    const { distances, multipliers } = w._falloff;
    const falloffDash = [[], [6,3], [2,2], [8,4,2,4]];
    datasets.push({
      label: cmpLabel(d),
      data: distances.map((dist, j) => ({ x: dist / 100, y: multipliers[j] })),
      borderColor: getCmpColor(selData, i), backgroundColor: 'transparent', pointRadius: 0,
      borderWidth: 2.5, tension: 0.3, borderDash: falloffDash[i % falloffDash.length],
    });
  }
  if (!datasets.length) { section.style.display = 'none'; return; }
  section.style.display = '';
  renderChart('chart-cmp-falloff', 'line', { datasets }, {
    scales: {
      x: { ...chartScaleColor(), title: { display:true, text:'Distance (m)', color:'#9A999E' }, type:'linear' },
      y: { ...chartScaleColor(), title: { display:true, text:'Damage Multiplier', color:'#9A999E' }, min:0, max:2, ticks: { stepSize: 0.25 } },
    },
    plugins: { tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ×${ctx.raw.y.toFixed(3)} @ ${ctx.raw.x}m` } } },
  });
}

/** Comparison chart label: weapon name + mod badge + quality tier */
function cmpLabel(d) {
  const mc = d.activeMods && d.activeMods.length ? ` ♦${d.activeMods.length}` : '';
  return `${displayName(d.w)}${mc} (${toRoman(d.q)})`;
}

function renderComparison() {
  const W = state.filtered.length ? state.filtered : state.weapons;
  if (!W.length) return;

  // Selectors — each weapon gets its own quality dropdown
  const selWrap = document.getElementById('cmp-selectors');
  selWrap.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const card = document.createElement('div'); card.className = 'cmp-weapon-card';
    const lbl = document.createElement('label'); lbl.className = 'sim-label';
    lbl.textContent = `Weapon ${i+1}`;
    const sel = document.createElement('select'); sel.className = 'sim-input'; sel.dataset.idx = i;
    sel.innerHTML = '<option value="">-- none --</option>' + W.map(w => `<option value="${w.Name}" ${state.comparison.selected[i]===w.Name?'selected':''}>${displayName(w)}</option>`).join('');
    sel.onchange = () => { state.comparison.selected[i] = sel.value || null; state.comparison.mods[i] = {}; state.comparison.modOpen[i] = false; renderComparison(); };
    lbl.appendChild(sel); card.appendChild(lbl);
    const qRow = document.createElement('div'); qRow.className = 'cmp-q-row';
    const qLbl = document.createElement('span'); qLbl.className = 'q-label-text'; qLbl.textContent = 'Upgrade Tier';
    qRow.appendChild(qLbl);
    const qSeg = document.createElement('div'); qSeg.className = 'seg-toggle';
    for (let qi = 0; qi <= state.maxQ; qi++) {
      const btn = document.createElement('button'); btn.className = 'seg-btn'; btn.textContent = toRoman(qi); btn.dataset.q = qi;
      if (qi === state.comparison.qualities[i]) btn.classList.add('active');
      btn.onclick = () => { state.comparison.qualities[i] = +btn.dataset.q; renderComparison(); };
      qSeg.appendChild(btn);
    }
    qRow.appendChild(qSeg); card.appendChild(qRow);

    // ── Mod slots (collapsible) ──
    const cmpW = state.comparison.selected[i] ? W.find(x => x.Name === state.comparison.selected[i]) : null;

    // [Tencent] WumingHan -BEGIN: Monthly pass broken-usable toggle per slot (+ duplicate into a free slot)
    if (cmpW) {
      if (!state.comparison.brokenUsable) state.comparison.brokenUsable = [false, false, false, false];
      const canBU = !!cmpW._hasBrokenUsable;
      const buRow = document.createElement('div');
      buRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap';
      const buLbl = document.createElement('label');
      buLbl.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;cursor:' + (canBU ? 'pointer' : 'not-allowed') + ';color:' + (canBU ? 'var(--text)' : 'var(--muted)');
      buLbl.title = canBU ? 'Show this weapon with the monthly pass broken-usable penalties (DA_MonthlyPassBrokenUsable_Entrophy)'
                          : 'No broken-usable data in the loaded CSV. Press Refresh to re-export from UE.';
      const buCb = document.createElement('input'); buCb.type = 'checkbox';
      buCb.checked = canBU && !!state.comparison.brokenUsable[i];
      buCb.disabled = !canBU;
      buCb.onchange = () => { state.comparison.brokenUsable[i] = buCb.checked; renderComparison(); };
      buLbl.appendChild(buCb);
      buLbl.appendChild(document.createTextNode('Broken-usable (Monthly Pass)'));
      buRow.appendChild(buLbl);
      const freeSlot = state.comparison.selected.findIndex(n => !n);
      if (canBU && !state.comparison.brokenUsable[i] && freeSlot >= 0) {
        const dupBtn = document.createElement('button');
        dupBtn.className = 'seg-btn';
        dupBtn.style.cssText = 'font-size:10px;padding:1px 6px';
        dupBtn.textContent = '+ Compare broken-usable';
        dupBtn.title = 'Copy this slot into a free slot with broken-usable enabled';
        dupBtn.onclick = () => {
          state.comparison.selected[freeSlot] = state.comparison.selected[i];
          state.comparison.qualities[freeSlot] = state.comparison.qualities[i];
          state.comparison.mods[freeSlot] = { ...(state.comparison.mods[i] || {}) };
          state.comparison.modOpen[freeSlot] = false;
          state.comparison.brokenUsable[freeSlot] = true;
          renderComparison();
        };
        buRow.appendChild(dupBtn);
      }
      card.appendChild(buRow);
    }
    // [Tencent] WumingHan -END:
    if (state.mods.length > 0 && cmpW && cmpW.ModSlotsList && cmpW.ModSlotsList.length > 0) {
      const modWrap = document.createElement('div');
      const cmpMods = state.comparison.mods[i] || {};
      const hasAnyMod = Object.values(cmpMods).some(v => v);
      const modCount = Object.values(cmpMods).filter(v => v).length;
      const toggleId = `cmp-mod-toggle-${i}`;
      const panelId = `cmp-mod-panel-${i}`;
      let mh = `<div id="${toggleId}" class="cmp-mod-toggle" style="display:flex;align-items:center;gap:6px;margin-top:8px;cursor:pointer;user-select:none">`;
      mh += `<span style="font-size:10px;color:var(--muted);transition:transform .15s" class="cmp-mod-arrow">▶</span>`;
      mh += `<span class="q-label-text" style="font-size:11px">Mods</span>`;
      if (modCount > 0) mh += `<span style="font-size:10px;color:var(--accent);background:rgba(84,200,232,.1);border:1px solid rgba(84,200,232,.25);border-radius:3px;padding:0 5px">${modCount}</span>`;
      mh += `</div>`;
      mh += `<div id="${panelId}" style="display:none;margin-top:6px;padding-top:6px;border-top:1px solid var(--border)">`;
      const slotLabels = cmpW.ModSlotsList.map(s => modSlotLabel(s));
      const maxLabelLen = Math.max(...slotLabels.map(l => l.length), 0);
      const labelWidth = Math.max(72, Math.ceil(maxLabelLen * 6.5) + 4);
      for (let si = 0; si < cmpW.ModSlotsList.length; si++) {
        const slot = cmpW.ModSlotsList[si];
        const slotLabel = slotLabels[si];
        const slotMods = state.mods.filter(m => m.ModSlotAsset === slot && (state.settings.includeDeveloperOnly || !m._isDev));
        const selectedMod = cmpMods[slot] || '';
        mh += `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">`;
        mh += `<span style="font-size:10px;color:var(--muted);width:${labelWidth}px;flex-shrink:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${slotLabel}</span>`;
        mh += `<select class="sim-input" data-cmpslot="${i}" data-slot="${slot}" style="font-size:11px;padding:2px 4px;flex:1;min-width:0">`;
        mh += buildModOptions(slotMods, selectedMod);
        mh += `</select></div>`;
      }
      mh += `</div>`;
      modWrap.innerHTML = mh;
      card.appendChild(modWrap);
      // Wire toggle
      requestAnimationFrame(() => {
        const toggle = document.getElementById(toggleId);
        const panel = document.getElementById(panelId);
        if (toggle && panel) {
          // Restore persisted open/close state (auto-open on first mod equip)
          const isOpen = state.comparison.modOpen[i] || (hasAnyMod && !state.comparison.modOpen[i]);
          if (isOpen) { panel.style.display = ''; toggle.querySelector('.cmp-mod-arrow').style.transform = 'rotate(90deg)'; state.comparison.modOpen[i] = true; }
          toggle.onclick = () => {
            const wasOpen = panel.style.display !== 'none';
            panel.style.display = wasOpen ? 'none' : '';
            toggle.querySelector('.cmp-mod-arrow').style.transform = wasOpen ? '' : 'rotate(90deg)';
            state.comparison.modOpen[i] = !wasOpen;
          };
        }
        modWrap.querySelectorAll('select[data-cmpslot]').forEach(modSel => {
          modSel.onchange = () => {
            const si = +modSel.dataset.cmpslot;
            if (!state.comparison.mods[si]) state.comparison.mods[si] = {};
            state.comparison.mods[si][modSel.dataset.slot] = modSel.value;
            renderComparison();
          };
        });
      });
    }

    selWrap.appendChild(card);
  }

  // Toolbar (shield + delta)
  renderCmpToolbar();

  // Resolve selected weapons (apply mods if any)
  const selData = [];
  for (let i = 0; i < 4; i++) {
    const selName = state.comparison.selected[i];
    const baseW = selName ? W.find(x => x.Name === selName) : null;
    if (baseW) {
      const cmpMods = state.comparison.mods[i] || {};
      const activeMods = resolveActiveMods(cmpMods);
      let w = buildModdedWeapon(baseW, activeMods);
      // [Tencent] WumingHan -BEGIN: Broken-usable slot uses the debuffed variant for every comparison chart
      if (state.comparison.brokenUsable && state.comparison.brokenUsable[i] && baseW._hasBrokenUsable) w = makeBrokenUsableWeapon(w);
      // [Tencent] WumingHan -END:
      selData.push({ w, q: state.comparison.qualities[i], idx: i, baseW, activeMods });
    }
  }
  if (!selData.length) {
    document.getElementById('cmp-stat-table-wrap').innerHTML = '<div class="no-data">Select firearms above to compare</div>';
    // Clear dynamically-populated wraps
    const clearWrap = document.getElementById('cmp-strengths-wrap');
    if (clearWrap) clearWrap.innerHTML = '';
    // Hide sections WITHOUT clearing innerHTML — they have static child elements (canvas, toggles)
    ['cmp-hs-advantage-section','cmp-h2h-section','cmp-falloff-section'].forEach(id => {
      const el = document.getElementById(id); if (el) el.style.display = 'none';
    });
    // Destroy leftover charts so they don't show stale data
    ['chart-radar','chart-ttk-cmp','chart-cmp-hs-advantage','chart-cmp-falloff','chart-quality-prog'].forEach(id => {
      if (state.charts[id]) { state.charts[id].destroy(); delete state.charts[id]; }
    });
    return;
  }

  // ── Stat Table ──
  renderCmpStatTable(selData);

  // ── Strengths & Weaknesses ──
  renderCmpStrengths(selData);

  // ── Radar chart (unchanged) ──
  const q0 = selData[0].q;
  const radarAxes = ['Damage','FireRate','ClipSize','ReloadSpeed','CritMult','Responsiveness'];
  const allW = state.weapons;
  const ranges = {
    Damage: [0, Math.max(...allW.map(w=>getStats(w,q0).damage))||1],
    FireRate: [0, Math.max(...allW.map(w=>getStats(w,q0).fireRate))||1],
    ClipSize: [0, Math.max(...allW.map(w=>getStats(w,q0).clipSize))||1],
    ReloadSpeed: [0, Math.max(...allW.map(w=>1/(getEffectiveReloadTime(w,q0)||1)))||1],
    CritMult: [0, Math.max(...allW.map(w=>w.CriticalDamageMultiplier))||1],
    Responsiveness: [0, Math.max(...allW.map(w=>calcResponsiveness(w,q0)))||1],
  };
  const norm = (w, wq, axis) => {
    const s = getStats(w, wq); let v;
    if (axis === 'Damage') v = s.damage; else if (axis === 'FireRate') v = s.fireRate;
    else if (axis === 'ClipSize') v = s.clipSize; else if (axis === 'ReloadSpeed') v = 1 / (getEffectiveReloadTime(w, wq) || 1);
    else if (axis === 'CritMult') v = w.CriticalDamageMultiplier; else v = calcResponsiveness(w, wq);
    return ranges[axis][1] > 0 ? v / ranges[axis][1] : 0;
  };
  renderChart('chart-radar', 'radar', {
    labels: radarAxes,
    datasets: selData.map((d, i) => ({
      label: cmpLabel(d), data: radarAxes.map(a => norm(d.w, d.q, a)),
      borderColor: getCmpColor(selData, i), backgroundColor: getCmpColor(selData, i).replace('0.85','0.15'),
      pointBackgroundColor: getCmpColor(selData, i), fill: true,
    }))
  }, {
    scales: { r: { angleLines: { color: 'rgba(255,255,255,.1)' }, grid: { color: 'rgba(255,255,255,.08)' }, ticks: { display: false }, pointLabels: { color: '#9A999E', font: { size: 11 } }, min: 0, max: 1 } },
    plugins: { legend: { labels: { color: '#E7E7E8' } } }
  });

  // ── TTK comparison (shield-aware) ──
  const cmpShield = getCmpShield();
  const ttkTitle = document.getElementById('cmp-ttk-title');
  if (ttkTitle) ttkTitle.textContent = cmpShield ? `TTK at Various HP Thresholds (vs ${cmpShield.DisplayName||cmpShield.ArmorType})` : 'TTK at Various HP Thresholds';
  const hpSteps = [50, 100, 150, 200, 250, 300, 400, 500];
  const ttkPointStyles = ['circle', 'rectRot', 'triangle', 'rect'];
  const ttkDashPatterns = [[], [6,3], [2,2], [8,4,2,4]];
  renderChart('chart-ttk-cmp', 'line', {
    labels: hpSteps.map(h => h + ' HP'),
    datasets: selData.map((d, i) => ({
      label: cmpLabel(d),
      data: hpSteps.map(h => {
        if (cmpShield) { const ss = getShieldStats(cmpShield, d.q); return calcShieldedTTK(d.w, h, ss.totalHP, ss.mitigation, d.q); }
        return calcTTK(d.w, h, d.q);
      }),
      borderColor: getCmpColor(selData, i), backgroundColor: 'transparent', tension: 0.2,
      pointRadius: state.settings.chartPointSize, pointStyle: ttkPointStyles[i % ttkPointStyles.length],
      borderWidth: 2.5, borderDash: ttkDashPatterns[i % ttkDashPatterns.length],
    }))
  }, { scales: { x: chartScaleColor(), y: { ...chartScaleColor(), title: { display: true, text: 'TTK (s)', color: '#9A999E' } } } });

  // ── Headshot Advantage ──
  renderCmpHeadshotAdvantage(selData);

  // ── Head-to-Head Matrix ──
  renderCmpH2HMatrix(selData);

  // ── Damage Falloff Overlay ──
  renderCmpFalloff(selData);

  // ── Quality progression (expanded metrics) ──
  const qpMetrics = { dps: 'DPS', sustainedDps: 'Sustained DPS', damage: 'Damage', clipSize: 'Mag Size', reloadTime: 'Reload Time', ttk: 'TTK', sustainedTtk: 'Sustained TTK', ettk: 'Engagement TTK' };
  const qpToggle = document.getElementById('qp-metric-toggle');
  qpToggle.innerHTML = Object.entries(qpMetrics).map(([k,v]) => `<button class="seg-btn ${state.comparison.metric===k?'active':''}" data-m="${k}">${v}</button>`).join('');
  qpToggle.querySelectorAll('.seg-btn').forEach(b => b.onclick = () => { state.comparison.metric = b.dataset.m; renderComparison(); });
  const qLabels = [];
  for (let i = 0; i <= state.maxQ; i++) qLabels.push(toRoman(i));
  const qpFn = {
    dps: (w,qi) => calcDPS(w,qi), sustainedDps: (w,qi) => calcSustainedDPS(w,qi),
    damage: (w,qi) => getStats(w,qi).damage, clipSize: (w,qi) => getStats(w,qi).clipSize,
    reloadTime: (w,qi) => getStats(w,qi).reloadTime, ttk: (w,qi) => calcTTK(w, getPlayerHP(), qi),
    sustainedTtk: (w,qi) => calcSustainedTTK(w, getPlayerHP(), 0, 0, qi), ettk: (w,qi) => calcETTK(w, getPlayerHP(), qi),
  }[state.comparison.metric];
  const CMP_POINT_STYLES = ['circle', 'rectRot', 'triangle', 'rect'];
  const CMP_DASH_PATTERNS = [[], [6,3], [2,2], [8,4,2,4]];
  renderChart('chart-quality-prog', 'line', {
    labels: qLabels,
    datasets: selData.map((d, di) => ({
      label: cmpLabel(d), data: qLabels.map((_,i) => qpFn(d.w, i)),
      borderColor: getCmpColor(selData, di), backgroundColor: 'transparent', tension: 0.2,
      pointRadius: state.settings.chartPointSize, pointStyle: CMP_POINT_STYLES[di % CMP_POINT_STYLES.length],
      borderWidth: 2.5, borderDash: CMP_DASH_PATTERNS[di % CMP_DASH_PATTERNS.length],
    }))
  }, { scales: { x: chartScaleColor(), y: { ...chartScaleColor(), title: { display: true, text: qpMetrics[state.comparison.metric], color: '#9A999E' } } } });
}

/* ════════════════════════════════════════════════════════════════
   TAB 3: BALANCE (split into sub-functions for targeted re-rendering)
   ════════════════════════════════════════════════════════════════ */

/* Helper: render a per-section quality toggle into a wrapper div */
function renderBalQSeg(wrapperId, stateKey, renderFn) {
  const wrap = document.getElementById(wrapperId);
  if (!wrap || state.maxQ <= 0) { if (wrap) wrap.innerHTML = ''; return; }
  const q = state.balance[stateKey];
  let h = '<span style="font-size:10px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.3px">Upgrade Tier</span><div class="seg-toggle">';
  for (let i = 0; i <= state.maxQ; i++) h += `<button class="seg-btn${i===q?' active':''}" data-q="${i}">${toRoman(i)}</button>`;
  h += '</div>';
  wrap.innerHTML = h;
  wrap.querySelectorAll('.seg-btn[data-q]').forEach(b => {
    b.onclick = () => { state.balance[stateKey] = +b.dataset.q; renderFn(); };
  });
}

/* Helper: get shield-aware suffix for chart titles */
function shieldSuffix() {
  const sh = getActiveShield();
  return sh ? ` (vs ${sh.DisplayName || sh.ArmorType})` : '';
}

/** Render a compact per-graph shield picker inline.
 *  @param {string} containerId — DOM id of wrapper element
 *  @param {string} stateKey   — key in state.balance for this graph's shield choice
 *  @param {Function} renderFn — re-render callback when shield changes */
function renderBalShieldPicker(containerId, stateKey, renderFn) {
  const wrap = document.getElementById(containerId);
  if (!wrap || !state.shields.length) { if (wrap) wrap.innerHTML = ''; return; }
  const cur = state.balance[stateKey] || 'none';
  const SHIELD_ORDER = { Light: 1, Medium: 2, Heavy: 3 };
  const sorted = [...state.filteredShields].sort((a, b) => (SHIELD_ORDER[a.ArmorType] || 99) - (SHIELD_ORDER[b.ArmorType] || 99));
  let html = '<select class="sidebar-select" style="width:auto;font-size:11px;padding:3px 6px">';
  html += `<option value="none" ${cur==='none'?'selected':''}>No Shield</option>`;
  for (const s of sorted) {
    html += `<option value="${s.Name}" ${cur===s.Name?'selected':''}>${s.DisplayName || s.ArmorType}</option>`;
  }
  html += '</select>';
  wrap.innerHTML = html;
  wrap.querySelector('select').onchange = function() {
    state.balance[stateKey] = this.value; renderFn();
  };
}

/** Temporarily override state.activeShield, run fn, then restore.
 *  Lets METRIC_DEFS closures pick up the correct per-graph shield. */
function withBalShield(stateKey, fn) {
  const saved = state.activeShield;
  state.activeShield = state.balance[stateKey] || 'none';
  try { fn(); } finally { state.activeShield = saved; }
}

function renderBalFilters() {
  renderInlineFilters('balance-filters'); // no qualityOpts — quality is per-chart now

  // Wire up scatter dropdowns + preset (only once — check children count)
  const selX = document.getElementById('bal-x'), selY = document.getElementById('bal-y');
  const presetSel = document.getElementById('bal-preset');
  if (selX && selX.children.length < 2) {
    selX.innerHTML = buildMetricOptions(state.balance.x);
    selY.innerHTML = buildMetricOptions(state.balance.y);
    selX.onchange = () => { state.balance.x = selX.value; state.balance._customAxes = true; if (presetSel) presetSel.value = ''; renderBalScatter(); };
    selY.onchange = () => { state.balance.y = selY.value; state.balance._customAxes = true; if (presetSel) presetSel.value = ''; renderBalScatter(); };
    document.getElementById('bal-color').onchange = () => renderBalScatter();
  }
  // Preset dropdown (populate once)
  if (presetSel && presetSel.children.length < 2) {
    presetSel.innerHTML = '<option value="">Custom</option>';
    SCATTER_PRESETS.forEach((p, i) => {
      presetSel.innerHTML += `<option value="${i}" title="${p.tip || ''}">${p.label}</option>`;
    });
    presetSel.onchange = () => {
      const idx = presetSel.value;
      if (idx === '') {
        // "Custom" selected — hide preset description and ref line, re-render with current axes
        state.balance._customAxes = true;
        renderBalScatter();
        return;
      }
      state.balance._customAxes = false;
      const p = SCATTER_PRESETS[+idx];
      state.balance.x = p.x; state.balance.y = p.y;
      if (selX) selX.value = p.x;
      if (selY) selY.value = p.y;
      renderBalScatter();
    };
  }
  // Sync preset selection to current x/y state
  if (presetSel) {
    const matchIdx = SCATTER_PRESETS.findIndex(p => p.x === state.balance.x && p.y === state.balance.y);
    presetSel.value = matchIdx >= 0 ? String(matchIdx) : '';
  }

  // Wire up PvP matrix metric toggle
  const pvpToggle = document.getElementById('pvp-matrix-metric');
  if (pvpToggle) {
    pvpToggle.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.m === state.balance.pvpMetric);
      b.onclick = () => {
        pvpToggle.querySelectorAll('.seg-btn').forEach(bb => bb.classList.remove('active'));
        b.classList.add('active');
        state.balance.pvpMetric = b.dataset.m; renderBalPvPMatrix();
      };
    });
  }

  // Wire up headshot toggle
  const hsToggle = document.getElementById('bal-headshot-toggle');
  if (hsToggle) {
    hsToggle.checked = state.balance.headshot;
    hsToggle.onchange = () => { state.balance.headshot = hsToggle.checked; renderBalPvPMatrix(); };
  }

  // Wire up metric bar select (only once)
  const metricSel = document.getElementById('bal-metric-select');
  if (metricSel && metricSel.children.length < 2) {
    metricSel.innerHTML = buildMetricOptions(state.balance.metricBar);
    metricSel.onchange = () => { state.balance.metricBar = metricSel.value; renderBalMetricBar(); };
  }

  // Wire up metric bar sort toggle
  const metricSort = document.getElementById('bal-metric-sort');
  if (metricSort) {
    metricSort.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.s === state.balance.metricSort);
      b.onclick = () => {
        metricSort.querySelectorAll('.seg-btn').forEach(bb => bb.classList.remove('active'));
        b.classList.add('active');
        state.balance.metricSort = b.dataset.s; renderBalMetricBar();
      };
    });
  }

  // Wire up headshot advantage sort toggle
  const hsSort = document.getElementById('bal-hs-sort');
  if (hsSort) {
    hsSort.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.s === state.balance.hsSort);
      b.onclick = () => {
        hsSort.querySelectorAll('.seg-btn').forEach(bb => bb.classList.remove('active'));
        b.classList.add('active');
        state.balance.hsSort = b.dataset.s; renderBalPvPMatrix();
      };
    });
  }

  // Wire up shield impact sort toggle
  const shieldSort = document.getElementById('bal-shield-sort');
  if (shieldSort) {
    shieldSort.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.s === state.balance.shieldSort);
      b.onclick = () => {
        shieldSort.querySelectorAll('.seg-btn').forEach(bb => bb.classList.remove('active'));
        b.classList.add('active');
        state.balance.shieldSort = b.dataset.s; renderBalShieldAnalysis();
      };
    });
  }

  // Wire up QF toggle
  const qfToggle = document.getElementById('qf-metric-toggle');
  if (qfToggle) {
    qfToggle.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.m === state.balance.qfMetric);
      b.onclick = () => {
        qfToggle.querySelectorAll('.seg-btn').forEach(bb => bb.classList.remove('active'));
        b.classList.add('active');
        state.balance.qfMetric = b.dataset.m; renderBalQualityFair();
      };
    });
  }

  // Wire up Rarity Efficacy metric select (only once)
  const raritySel = document.getElementById('bal-rarity-metric');
  if (raritySel && raritySel.children.length < 2) {
    raritySel.innerHTML = buildMetricOptions(state.balance.rarityMetric);
    raritySel.onchange = () => { state.balance.rarityMetric = raritySel.value; renderBalRarityEfficacy(); };
  }

  // Wire up Value Efficiency metric select (only once)
  const valueSel = document.getElementById('bal-value-metric');
  if (valueSel && valueSel.children.length < 2) {
    valueSel.innerHTML = buildMetricOptions(state.balance.valueMetric);
    valueSel.onchange = () => { state.balance.valueMetric = valueSel.value; renderBalValueEfficiency(); };
  }

  // Wire up Cost-Effectiveness metric select (only once)
  const costEffSel = document.getElementById('bal-costeff-metric');
  if (costEffSel && costEffSel.children.length < 2) {
    costEffSel.innerHTML = buildMetricOptions(state.balance.costEffMetric);
    costEffSel.onchange = () => { state.balance.costEffMetric = costEffSel.value; renderBalCostEffectiveness(); };
  }
  // Cost-Effectiveness sort toggle
  const costEffSort = document.getElementById('bal-costeff-sort');
  if (costEffSort) {
    costEffSort.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.s === state.balance.costEffSort);
      b.onclick = () => { state.balance.costEffSort = b.dataset.s; costEffSort.querySelectorAll('.seg-btn').forEach(bb => bb.classList.toggle('active', bb.dataset.s === b.dataset.s)); renderBalCostEffectiveness(); };
    });
  }
}

function renderBalScatter() {
  const W = state.filtered, q = state.balance.scatterQ;
  if (!W.length) return;

  renderBalQSeg('bal-scatter-q', 'scatterQ', renderBalScatter);

  const xDef = METRIC_DEFS[state.balance.x], yDef = METRIC_DEFS[state.balance.y];
  const colorBy = document.getElementById('bal-color').value;
  // Per-graph shield picker (only shown when axes use shield-aware metrics)
  const needsShield = xDef.shieldAware || yDef.shieldAware;
  if (needsShield) renderBalShieldPicker('bal-scatter-shield', 'scatterShield', renderBalScatter);
  else { const sp = document.getElementById('bal-scatter-shield'); if (sp) sp.innerHTML = ''; }
  let scatterTitle = `${xDef.label} vs ${yDef.label}`;
  const scatterShield = state.shields.find(s => s.Name === state.balance.scatterShield);
  if (scatterShield && needsShield) scatterTitle += ` (vs ${scatterShield.DisplayName || scatterShield.ArmorType})`;
  const scatterEl = document.getElementById('bal-scatter-title');
  if (scatterEl) scatterEl.innerHTML = scatterTitle + ' <span style="font-size:11px;opacity:.5">ℹ</span>';

  // Show preset description + ref line only when a preset is actively selected (not custom axes)
  const isCustom = state.balance._customAxes;
  const matchedPreset = isCustom ? null : SCATTER_PRESETS.find(p => p.x === state.balance.x && p.y === state.balance.y);
  const descEl = document.getElementById('bal-scatter-desc');
  if (descEl) {
    if (matchedPreset && matchedPreset.desc) {
      let html = matchedPreset.desc;
      // Render "Watch for" as a collapsible bullet list if the preset has watchFor points
      if (matchedPreset.watchFor && matchedPreset.watchFor.length) {
        let bullets = '<ul style="margin:6px 0 0;padding-left:18px;list-style:disc">';
        for (const pt of matchedPreset.watchFor) bullets += `<li style="margin-bottom:4px">${pt}</li>`;
        bullets += '</ul>';
        html += `<div style="margin-top:6px"><button class="cr-breakdown-toggle" onclick="toggleCrBreakdown(this)"><span class="cr-chevron">▶</span> Watch for</button>`
              + `<div class="cr-breakdown" style="margin-top:4px;padding:8px 12px">${bullets}</div></div>`;
      }
      descEl.innerHTML = html;
      descEl.style.display = 'block';
    } else {
      descEl.style.display = 'none';
    }
  }

  withBalShield('scatterShield', () => {
  const groups = {};
  let allX = [], allY = [];
  const isPerWeapon = colorBy === 'Weapon';
  W.forEach((w, wi) => {
    const key = isPerWeapon ? displayName(w) : (w[colorBy] || 'Unknown');
    if (!groups[key]) {
      const bg = isPerWeapon
        ? `hsla(${(wi * 360 / Math.max(W.length, 1)) % 360}, 70%, 60%, 0.85)`
        : colorBy === 'WeaponType' ? (WEAPON_COLORS[key]||'#888') : (MODE_COLORS[key]||'#888');
      groups[key] = { label: key, data: [], backgroundColor: bg, pointRadius: state.settings.chartPointSize };
    }
    const xVal = xDef.fn(w, q), yVal = yDef.fn(w, q);
    if (xVal < Infinity && yVal < Infinity) { groups[key].data.push({ x: xVal, y: yVal, name: displayName(w) }); allX.push(xVal); allY.push(yVal); }
  });

  // Build reference line dataset if the active preset defines one
  const datasets = Object.values(groups);
  if (matchedPreset && matchedPreset.refLine && allX.length) {
    const ref = matchedPreset.refLine;
    const maxVal = Math.max(...allX, ...allY) * 1.1;
    if (ref.type === 'diagonal') {
      // y = x reference line from origin to max
      datasets.push({ label: ref.label, data: [{x:0,y:0},{x:maxVal,y:maxVal}], type:'line', borderColor: ref.color, borderDash:[6,4], borderWidth:2, pointRadius:0, fill:false });
    } else if (ref.type === 'isoDPS') {
      // Hyperbolic iso-DPS curve: RPM × Damage / 60 = medianDPS → Damage = medianDPS × 60 / RPM
      const dpsValues = W.map(w => calcDPS(w, q)).filter(v => v > 0 && v < Infinity).sort((a,b) => a-b);
      const medianDPS = dpsValues.length ? dpsValues[Math.floor(dpsValues.length / 2)] : 100;
      const minRPM = Math.max(10, Math.min(...allX) * 0.8), maxRPM = Math.max(...allX) * 1.1;
      const curvePoints = [];
      for (let rpm = minRPM; rpm <= maxRPM; rpm += (maxRPM - minRPM) / 60) {
        curvePoints.push({ x: rpm, y: medianDPS * 60 / rpm });
      }
      datasets.push({ label: ref.label + ` (${fmt(medianDPS,0)} DPS)`, data: curvePoints, type:'line', borderColor: ref.color, borderDash:[6,4], borderWidth:2, pointRadius:0, fill:false, tension: 0.4 });
    }
  }

  renderChart('chart-bal-scatter', 'scatter', { datasets }, {
    scales: { x: { ...chartScaleColor(), title: { display:true, text: xDef.label, color:'#9A999E' } }, y: { ...chartScaleColor(), title: { display:true, text: yDef.label, color:'#9A999E' } } },
    plugins: { legend: { display: !isPerWeapon }, tooltip: { callbacks: { label: ctx => ctx.raw.name ? `${ctx.raw.name}: ${xDef.label}=${fmt(ctx.raw.x,2)}, ${yDef.label}=${fmt(ctx.raw.y,2)}` : '' } } }
  });

  // Custom HTML legend for per-weapon coloring
  const legendEl = document.getElementById('bal-scatter-legend');
  if (legendEl) {
    if (isPerWeapon && datasets.length) {
      const items = datasets.filter(d => d.data && d.data.length).map(d =>
        `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 6px"><span style="width:8px;height:8px;border-radius:50%;background:${d.backgroundColor};flex-shrink:0"></span><span style="font-size:11px;color:var(--text);white-space:nowrap">${d.label}</span></span>`
      ).join('');
      legendEl.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:10px;padding:8px 10px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.06);border-radius:var(--radius);max-height:140px;overflow-y:auto">${items}</div>`;
    } else {
      legendEl.innerHTML = '';
    }
  }
  }); // end withBalShield
}

function renderBalPvPMatrix() {
  const W = state.filtered, q = state.balance.pvpQ;
  if (!W.length) return;

  renderBalQSeg('bal-pvp-q', 'pvpQ', renderBalPvPMatrix);

  const SHIELD_ORDER = { Light: 1, Medium: 2, Heavy: 3 };
  const PVP_SCENARIOS = [{ key: 'none', label: 'No Shield', shieldHP: 0, mitigation: 0 }];
  const sortedShields = [...state.filteredShields].sort((a, b) => (SHIELD_ORDER[a.ArmorType] || 99) - (SHIELD_ORDER[b.ArmorType] || 99));
  for (const s of sortedShields) {
    const ss = getShieldStats(s, q);
    PVP_SCENARIOS.push({ key: s.Name, label: s.DisplayName || s.ArmorType, shieldHP: ss.totalHP, mitigation: ss.mitigation, color: SHIELD_COLORS[s.ArmorType] || '#888' });
  }

  const useHeadshot = state.balance.headshot;
  const pvpMetric = state.balance.pvpMetric;
  const pvpValueFn = (w, scenario) => {
    if (pvpMetric === 'stk') {
      if (useHeadshot) {
        return scenario.shieldHP > 0 ? calcHeadshotSTK(w, getPlayerHP(), scenario.shieldHP, scenario.mitigation, q)
          : calcHeadshotBodySTK(w, getPlayerHP(), q);
      }
      return scenario.shieldHP > 0 ? calcShotsToKill(w, getPlayerHP(), scenario.shieldHP, scenario.mitigation, q)
        : calcBodySTK(w, getPlayerHP(), q);
    }
    if (pvpMetric === 'sttk') {
      if (useHeadshot) return calcHeadshotSustainedTTK(w, getPlayerHP(), scenario.shieldHP, scenario.mitigation, q);
      return calcSustainedTTK(w, getPlayerHP(), scenario.shieldHP, scenario.mitigation, q);
    }
    let baseTTK;
    if (useHeadshot) {
      baseTTK = scenario.shieldHP > 0 ? calcHeadshotShieldedTTK(w, getPlayerHP(), scenario.shieldHP, scenario.mitigation, q) : calcHeadshotTTK(w, getPlayerHP(), q);
    } else {
      baseTTK = scenario.shieldHP > 0 ? calcShieldedTTK(w, getPlayerHP(), scenario.shieldHP, scenario.mitigation, q) : calcTTK(w, getPlayerHP(), q);
    }
    if (pvpMetric === 'ettk') return getStats(w, q).equipTime + baseTTK;
    return baseTTK;
  };
  const pvpFmtFn = (v) => pvpMetric === 'stk' ? (v >= Infinity ? '∞' : String(Math.round(v))) : fmt(v, 2) + 's';

  let allPvpVals = [];
  W.forEach(w => PVP_SCENARIOS.forEach(sc => { const v = pvpValueFn(w, sc); if (v < Infinity) allPvpVals.push(v); }));
  const pvpMin = Math.min(...allPvpVals) || 0, pvpMax = Math.max(...allPvpVals) || 1;

  // Diverging heatmap for TTK metrics: centered on 2.5s desired mean TTK
  // Below 2.5s → red (kills too fast), At 2.5s → neutral gray, Above 2.5s → blue (kills too slow)
  // For STK metric, fall back to a simple linear green→red scale
  const PVP_TARGET_TTK = state.settings.pvpTargetTTK || 2.5;
  const isTTKMetric = pvpMetric === 'ttk' || pvpMetric === 'ettk' || pvpMetric === 'sttk';
  const pvpHeatColor = (v) => {
    if (v >= Infinity) return 'rgba(80,80,80,0.5)';
    if (isTTKMetric) {
      // Diverging: below target = red, at target = neutral, above target = blue
      const diff = v - PVP_TARGET_TTK;
      const maxDev = Math.max(PVP_TARGET_TTK - pvpMin, pvpMax - PVP_TARGET_TTK, 0.5);
      const t = Math.min(1, Math.max(-1, diff / maxDev));
      if (t < 0) {
        // Below target (too fast) → red tones. t goes from -1 (fastest) to 0 (at target)
        const a = -t; // 0 = at target, 1 = max below
        const R = Math.round(60 + 169 * a), G = Math.round(60 - 10 * a), B = Math.round(65 - 15 * a);
        return `rgba(${R},${G},${B},0.6)`;
      } else {
        // Above target (too slow) → blue tones. t goes from 0 (at target) to 1 (slowest)
        const a = t;
        const R = Math.round(60 - 10 * a), G = Math.round(60 + 80 * a), B = Math.round(65 + 150 * a);
        return `rgba(${R},${G},${B},0.6)`;
      }
    }
    // STK: linear green (low) → red (high)
    const r = Math.min(1, Math.max(0, (v - pvpMin) / (pvpMax - pvpMin)));
    const R = Math.round(0*(1-r) + 229*r), G = Math.round(206*(1-r) + 62*r), B = Math.round(124*(1-r) + 65*r);
    return `rgba(${R},${G},${B},0.6)`;
  };

  const pvpWeapons = [...W].sort((a, b) => {
    if (a.WeaponType !== b.WeaponType) return a.WeaponType.localeCompare(b.WeaponType);
    return pvpValueFn(a, PVP_SCENARIOS[0]) - pvpValueFn(b, PVP_SCENARIOS[0]);
  });

  const hsLabel = useHeadshot ? ' (Headshot)' : '';
  // Size the firearm column to fit the longest name + padding, rather than stretching to fill
  const longestName = pvpWeapons.reduce((max, w) => { const n = displayName(w); return n.length > max.length ? n : max; }, '');
  const nameColWidth = Math.max(120, Math.ceil(longestName.length * 7.5) + 24);
  // Size scenario columns uniformly based on the longest heading
  const longestScenario = PVP_SCENARIOS.reduce((max, sc) => sc.label.length > max.length ? sc.label : max, '');
  const scenarioColWidth = Math.max(70, Math.ceil(longestScenario.length * 7) + 20);
  let pvpHtml = `<table class="heatmap-table"><thead><tr><th class="item-col" style="width:${nameColWidth}px;max-width:${nameColWidth}px">Firearm${hsLabel}</th>`;
  PVP_SCENARIOS.forEach(sc => {
    const colorAttr = sc.color ? `;color:${sc.color}` : '';
    pvpHtml += `<th style="width:${scenarioColWidth}px;min-width:${scenarioColWidth}px${colorAttr}">${sc.label}</th>`;
  });
  pvpHtml += '</tr></thead><tbody>';
  pvpWeapons.forEach(w => {
    const cm = getCritMult(w);
    const critBadge = useHeadshot && cm > 1 ? ` <span style="color:#F0A040;font-size:9px">${fmt(cm,1)}x</span>` : '';
    pvpHtml += `<tr><td class="item-name" style="width:${nameColWidth}px;max-width:${nameColWidth}px"><span style="color:${getColor(w)}">${displayName(w)}</span>${critBadge}</td>`;
    PVP_SCENARIOS.forEach(sc => {
      const v = pvpValueFn(w, sc);
      pvpHtml += `<td style="width:${scenarioColWidth}px;min-width:${scenarioColWidth}px;background:${pvpHeatColor(v)};color:#fff">${pvpFmtFn(v)}</td>`;
    });
    pvpHtml += '</tr>';
  });
  pvpHtml += '</tbody></table>';
  // Color legend
  if (isTTKMetric) {
    pvpHtml += `<div style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:10px;color:var(--muted)">`;
    pvpHtml += `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:rgba(229,50,50,0.6)"></span> Fast kill (<${PVP_TARGET_TTK}s)`;
    pvpHtml += `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:rgba(60,60,65,0.6);margin-left:8px"></span> On target (${PVP_TARGET_TTK}s)`;
    pvpHtml += `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:rgba(50,140,215,0.6);margin-left:8px"></span> Slow kill (>${PVP_TARGET_TTK}s)`;
    pvpHtml += `</div>`;
  }
  document.getElementById('pvp-matrix-wrap').innerHTML = pvpHtml;
  makeTableSortable(document.getElementById('pvp-matrix-wrap').querySelector('table'));

  /* ── Headshot Advantage Charts ── */
  const hsAdvRow = document.getElementById('headshot-advantage-row');
  if (hsAdvRow) {
    const hsSortMode = state.balance.hsSort;
    const hsWeapons = [...W].filter(w => getCritMult(w) > 1).sort((a, b) => {
      if (hsSortMode === 'name') return displayName(a).localeCompare(displayName(b));
      const diff = calcHeadshotAdvantage(b, q, 0, 0) - calcHeadshotAdvantage(a, q, 0, 0);
      return hsSortMode === 'asc' ? -diff : diff;
    });
    if (hsWeapons.length > 0) {
      hsAdvRow.style.display = '';
      const hsScenarios = [{ label: 'No Shield', shieldHP: 0, mitigation: 0, color: 'rgba(125,124,129,0.7)' }];
      for (const s of state.filteredShields) {
        const ss = getShieldStats(s, q);
        hsScenarios.push({ label: s.DisplayName || s.ArmorType, shieldHP: ss.totalHP, mitigation: ss.mitigation, color: SHIELD_COLORS[s.ArmorType] || '#888' });
      }
      const hsDatasets = hsScenarios.map(sc => ({
        label: sc.label,
        data: hsWeapons.map(w => { const v = calcHeadshotAdvantage(w, q, sc.shieldHP, sc.mitigation); return v > 0 && v < Infinity ? +v.toFixed(1) : 0; }),
        backgroundColor: sc.color,
        borderRadius: 2,
      }));
      renderChart('chart-headshot-advantage', 'bar', {
        labels: hsWeapons.map(w => `${displayName(w)} (${fmt(getCritMult(w),1)}x)`),
        datasets: hsDatasets,
      }, {
        indexAxis: 'y',
        scales: {
          x: { ...chartScaleColor(), title: { display: true, text: '% TTK Reduction from Headshots', color: '#9A999E' } },
          y: { ...chartScaleColor(), ticks: { font: { size: 10 } } }
        },
        plugins: { tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: -${fmt(ctx.raw, 1)}% TTK` } } }
      });

      // Body vs Headshot TTK scatter (per-graph shield picker)
      renderBalShieldPicker('bal-bvh-shield', 'bvhShield', renderBalPvPMatrix);
      const bvhShield = state.shields.find(s => s.Name === state.balance.bvhShield);
      const bvhGroups = {};
      const bvhSS = bvhShield ? getShieldStats(bvhShield, q) : null;
      const bvhLabel = bvhShield ? `(vs ${bvhShield.DisplayName || bvhShield.ArmorType})` : '(No Shield)';
      W.forEach(w => {
        if (getCritMult(w) <= 1) return;
        const t = w.WeaponType;
        if (!bvhGroups[t]) bvhGroups[t] = { label: t, data: [], backgroundColor: WEAPON_COLORS[t] || '#888', pointRadius: state.settings.chartPointSize };
        const bodyTTK = bvhSS ? calcShieldedTTK(w, getPlayerHP(), bvhSS.totalHP, bvhSS.mitigation, q) : calcTTK(w, getPlayerHP(), q);
        const hsTTK = bvhSS ? calcHeadshotShieldedTTK(w, getPlayerHP(), bvhSS.totalHP, bvhSS.mitigation, q) : calcHeadshotTTK(w, getPlayerHP(), q);
        if (bodyTTK < Infinity && hsTTK < Infinity) bvhGroups[t].data.push({ x: bodyTTK, y: hsTTK, name: displayName(w), crit: getCritMult(w) });
      });
      let maxTTK = 0;
      Object.values(bvhGroups).forEach(g => g.data.forEach(d => { if (d.x > maxTTK) maxTTK = d.x; if (d.y > maxTTK) maxTTK = d.y; }));
      maxTTK = Math.max(maxTTK, 1);
      const refLineEqual = { label: 'No advantage (body = headshot)', data: [{x:0,y:0},{x:maxTTK*1.1,y:maxTTK*1.1}], type:'line', borderColor:'rgba(229,62,65,0.4)', borderDash:[6,4], borderWidth:2, pointRadius:0, fill:false };

      const bvhTitleEl = document.getElementById('chart-body-vs-headshot')?.closest('.chart-box')?.querySelector('h3');
      if (bvhTitleEl) bvhTitleEl.innerHTML = `Body vs Headshot TTK @Full HP ${bvhLabel} <span style="font-size:11px;opacity:.5">ℹ</span>`;

      renderChart('chart-body-vs-headshot', 'scatter', {
        datasets: [...Object.values(bvhGroups), refLineEqual]
      }, {
        scales: {
          x: { ...chartScaleColor(), title: { display: true, text: 'Body Shot TTK (s)', color: '#9A999E' }, min: 0 },
          y: { ...chartScaleColor(), title: { display: true, text: 'Headshot TTK (s)', color: '#9A999E' }, min: 0 }
        },
        plugins: { tooltip: { callbacks: {
          label: ctx => ctx.raw.name ? `${ctx.raw.name} (${fmt(ctx.raw.crit,1)}x): Body=${fmt(ctx.raw.x,2)}s, HS=${fmt(ctx.raw.y,2)}s, -${fmt(((ctx.raw.x-ctx.raw.y)/ctx.raw.x)*100,0)}%` : ctx.dataset.label
        }}}
      });
    } else {
      hsAdvRow.style.display = 'none';
    }
  }
}

function renderBalMetricBar() {
  const W = state.filtered, q = state.balance.metricQ;
  if (!W.length) return;
  const hasShields = state.shields.length > 0;

  renderBalQSeg('bal-metric-q', 'metricQ', renderBalMetricBar);

  const metricDef = METRIC_DEFS[state.balance.metricBar];
  // Per-graph shield picker (only shown when metric is shield-aware)
  if (metricDef.shieldAware) renderBalShieldPicker('bal-metric-shield', 'metricShield', renderBalMetricBar);
  else { const sp = document.getElementById('bal-metric-shield'); if (sp) sp.innerHTML = ''; }
  const metricShield = state.shields.find(s => s.Name === state.balance.metricShield);
  let metricTitle = metricDef.label;
  if (metricShield && metricDef.shieldAware) metricTitle += ` (vs ${metricShield.DisplayName || metricShield.ArmorType})`;

  withBalShield('metricShield', () => {
  let sortedWeapons;
  const metricSortMode = state.balance.metricSort;
  if (metricSortMode === 'type') {
    const byType = {};
    W.forEach(w => { if (!byType[w.WeaponType]) byType[w.WeaponType] = []; byType[w.WeaponType].push(w); });
    sortedWeapons = [];
    Object.keys(byType).sort().forEach(t => {
      byType[t].sort((a,b) => {
        const va = metricDef.fn(a, q), vb = metricDef.fn(b, q);
        return (vb === Infinity ? -1e9 : vb) - (va === Infinity ? -1e9 : va);
      }).forEach(w => sortedWeapons.push(w));
    });
  } else {
    sortedWeapons = [...W].sort((a, b) => {
      const va = metricDef.fn(a, q), vb = metricDef.fn(b, q);
      const aVal = va === Infinity ? (metricSortMode === 'asc' ? 1e9 : -1e9) : va;
      const bVal = vb === Infinity ? (metricSortMode === 'asc' ? 1e9 : -1e9) : vb;
      return metricSortMode === 'asc' ? aVal - bVal : bVal - aVal;
    });
  }
  const metricVals = sortedWeapons.map(w => { const v = metricDef.fn(w, q); return v === Infinity ? 0 : v; });
  renderChart('chart-metric-by-weapon', 'bar', {
    labels: sortedWeapons.map(w => displayName(w)),
    datasets: [{ data: metricVals, backgroundColor: sortedWeapons.map(w => getColor(w)), borderRadius: 2 }]
  }, { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { ...chartScaleColor(), title: { display:true, text: metricTitle, color:'#9A999E' } }, y: { ...chartScaleColor(), ticks: { font: { size: 10 } } } } });
  }); // end withBalShield

  /* ── Balance Score (multi-dimensional outlier detection) ── */
  /* Uses Sustained TTK instead of burst TTK for more realistic outlier detection */
  const hp = getPlayerHP();
  const calcSTTK = (w, q) => calcSustainedTTK(w, hp, 0, 0, q);
  const types = [...new Set(W.map(w => w.WeaponType))];
  const typeMeans = {};
  types.forEach(t => {
    const tw = W.filter(w => w.WeaponType === t);
    typeMeans[t] = {
      dps: mean(tw.map(w => calcDPS(w, q))),
      sttk: mean(tw.map(w => calcSTTK(w, q)).filter(v => v < Infinity)),
      sdps: mean(tw.map(w => calcSustainedDPS(w, q))),
    };
    if (hasShields) {
      const penalties = [];
      for (const sh of state.filteredShields) {
        const pens = tw.map(w => calcShieldPenalty(w, sh, q)).filter(v => v < Infinity && v > 0);
        if (pens.length) penalties.push(mean(pens));
      }
      typeMeans[t].shieldPen = penalties.length ? mean(penalties) : 0;
    }
  });
  const scores = W.map(w => {
    const m = typeMeans[w.WeaponType];
    const dpsNorm = m.dps > 0 ? (calcDPS(w, q) - m.dps) / m.dps : 0;
    const sttkVal = calcSTTK(w, q);
    const sttkNorm = m.sttk > 0 && sttkVal < Infinity ? (sttkVal - m.sttk) / m.sttk : 0;
    const sdpsNorm = m.sdps > 0 ? (calcSustainedDPS(w, q) - m.sdps) / m.sdps : 0;
    let shieldNorm = 0;
    if (hasShields && m.shieldPen > 0) {
      const avgPen = mean(state.filteredShields.map(sh => calcShieldPenalty(w, sh, q)).filter(v => v < Infinity && v > 0));
      shieldNorm = m.shieldPen > 0 ? (avgPen - m.shieldPen) / m.shieldPen : 0;
    }
    return { w, score: Math.sqrt(dpsNorm**2 + sttkNorm**2 + sdpsNorm**2 + shieldNorm**2) };
  }).sort((a,b) => b.score - a.score).slice(0, 15);
  const maxScore = Math.max(...scores.map(s => s.score)) || 1;
  renderChart('chart-bal-score', 'bar', {
    labels: scores.map(s => displayName(s.w)),
    datasets: [{ data: scores.map(s => s.score), backgroundColor: scores.map(s => {
      const r = s.score / maxScore;
      return `rgba(${Math.round(229*r + 0*(1-r))}, ${Math.round(62*r + 206*(1-r))}, ${Math.round(65*r + 124*(1-r))}, 0.85)`;
    }), borderRadius: 2 }]
  }, { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { ...chartScaleColor(), title: { display:true, text:'Outlier Score', color:'#9A999E' } }, y: { ...chartScaleColor(), ticks: { font: { size: 10 } } } } });
}

function renderBalShieldAnalysis() {
  const W = state.filtered, q = state.balance.shieldQ;
  const hasShields = state.shields.length > 0;

  const shieldRow = document.getElementById('shield-analysis-row');
  if (shieldRow) shieldRow.style.display = hasShields ? '' : 'none';
  if (!hasShields || !W.length) return;

  renderBalQSeg('bal-shield-q', 'shieldQ', renderBalShieldAnalysis);

  // Shield Impact: grouped horizontal bar
  const shieldSortMode = state.balance.shieldSort;
  const shieldWeapons = [...W].sort((a, b) => {
    if (shieldSortMode === 'name') return displayName(a).localeCompare(displayName(b));
    const penA = Math.max(...state.filteredShields.map(sh => { const p = calcShieldPenalty(a, sh, q); return p < Infinity ? p : 0; }));
    const penB = Math.max(...state.filteredShields.map(sh => { const p = calcShieldPenalty(b, sh, q); return p < Infinity ? p : 0; }));
    const diff = penB - penA;
    return shieldSortMode === 'asc' ? -diff : diff;
  });
  const shieldDatasets = state.filteredShields.map(sh => ({
    label: sh.DisplayName || sh.ArmorType,
    data: shieldWeapons.map(w => { const p = calcShieldPenalty(w, sh, q); return p < Infinity ? +p.toFixed(1) : 0; }),
    backgroundColor: SHIELD_COLORS[sh.ArmorType] || '#888',
    borderRadius: 2,
  }));
  renderChart('chart-shield-impact', 'bar', {
    labels: shieldWeapons.map(w => displayName(w)),
    datasets: shieldDatasets,
  }, {
    indexAxis: 'y',
    scales: {
      x: { ...chartScaleColor(), title: { display:true, text:'% TTK Increase (Shield Penalty)', color:'#9A999E' } },
      y: { ...chartScaleColor(), ticks: { font: { size: 10 } } }
    },
    plugins: { tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: +${fmt(ctx.raw, 1)}%` } } }
  });

  // Magazine Forgiveness scatter (per-graph shield picker)
  renderBalShieldPicker('bal-forg-shield', 'forgShield', renderBalShieldAnalysis);
  const forgShield = state.shields.find(s => s.Name === state.balance.forgShield);
  const forgGroups = {};
  const forgSS = forgShield ? getShieldStats(forgShield, q) : null;
  W.forEach(w => {
    const t = w.WeaponType;
    if (!forgGroups[t]) forgGroups[t] = { label: t, data: [], backgroundColor: WEAPON_COLORS[t] || '#888', pointRadius: state.settings.chartPointSize };
    const stk = forgSS ? calcShotsToKill(w, getPlayerHP(), forgSS.totalHP, forgSS.mitigation, q)
      : calcBodySTK(w, getPlayerHP(), q);
    const clip = getStats(w, q).clipSize;
    if (stk < Infinity) forgGroups[t].data.push({ x: stk, y: clip, name: displayName(w) });
  });

  let maxSTK = 0;
  Object.values(forgGroups).forEach(g => g.data.forEach(d => { if (d.x > maxSTK) maxSTK = d.x; }));
  maxSTK = Math.max(maxSTK, 10);

  const refLine1 = { label: 'Forgiveness = 1.0 (must land every shot)', data: [{x:0,y:0},{x:maxSTK+5,y:maxSTK+5}], type:'line', borderColor:'rgba(229,62,65,0.6)', borderDash:[6,4], borderWidth:2, pointRadius:0, fill:false };
  const refLine2 = { label: 'Forgiveness = 2.0 (can miss half)', data: [{x:0,y:0},{x:maxSTK+5,y:(maxSTK+5)*2}], type:'line', borderColor:'rgba(0,206,124,0.4)', borderDash:[6,4], borderWidth:2, pointRadius:0, fill:false };

  const forgScatterTitle = forgShield ? `Magazine Forgiveness (vs ${forgShield.DisplayName || forgShield.ArmorType})` : 'Magazine Forgiveness (No Shield)';
  const forgChartBox = document.getElementById('chart-forgiveness')?.closest('.chart-box');
  if (forgChartBox) {
    const h3 = forgChartBox.querySelector('h3');
    if (h3) h3.innerHTML = forgScatterTitle + ' <span style="font-size:11px;opacity:.5">ℹ</span>';
  }

  renderChart('chart-forgiveness', 'scatter', {
    datasets: [...Object.values(forgGroups), refLine1, refLine2]
  }, {
    scales: {
      x: { ...chartScaleColor(), title: { display:true, text:'Shots to Kill', color:'#9A999E' }, min: 0 },
      y: { ...chartScaleColor(), title: { display:true, text:'Magazine Size', color:'#9A999E' }, min: 0 }
    },
    plugins: { tooltip: { callbacks: {
      label: ctx => ctx.raw.name ? `${ctx.raw.name}: STK=${ctx.raw.x}, Mag=${ctx.raw.y}, Forg=${fmt(ctx.raw.y/ctx.raw.x,1)}` : ctx.dataset.label
    }}}
  });
}

function renderBalQualityFair() {
  const W = state.filtered;
  if (!W.length || state.maxQ <= 0) return;

  const qfMetric = state.balance.qfMetric;
  const qfBaseFn = qfMetric === 'ttk' ? (w, qi) => calcTTK(w, getPlayerHP(), qi)
    : qfMetric === 'sttk' ? (w, qi) => calcSustainedTTK(w, getPlayerHP(), 0, 0, qi)
    : (w, qi) => calcDPS(w, qi);
  const metricLabel = qfMetric === 'ttk' ? 'TTK' : qfMetric === 'sttk' ? 'Sustained TTK' : 'DPS';
  const axisLabel = `% ${metricLabel} change: Tier I → Tier ${toRoman(state.maxQ)}`;

  // Calculate per-weapon total scaling from Tier I to max tier.
  // Only includes firearms that have quality tier data — those without are omitted.
  const weaponScaling = [];
  for (const w of W) {
    if (!w.qualityTiers || w.qualityTiers.length <= 1) continue;
    const base = qfBaseFn(w, 0);
    if (base <= 0 || base === Infinity) continue;
    const top = qfBaseFn(w, state.maxQ);
    if (top === Infinity) continue;
    let pct;
    if (qfMetric === 'ttk' || qfMetric === 'sttk') {
      pct = ((base - top) / base) * 100; // positive = faster (improved)
    } else {
      pct = ((top - base) / base) * 100; // positive = more DPS (improved)
    }
    // Skip firearms where tiers exist but have no actual scaling (all tiers identical to base)
    if (Math.abs(pct) < 0.01) continue;
    weaponScaling.push({ w, name: displayName(w), pct, type: w.WeaponType });
  }

  if (!weaponScaling.length) return;

  // Sort by scaling amount (highest first) to surface outliers
  weaponScaling.sort((a, b) => b.pct - a.pct);

  // Compute mean and stddev for outlier highlighting
  const allPcts = weaponScaling.map(ws => ws.pct);
  const avgPct = allPcts.length ? allPcts.reduce((s, v) => s + v, 0) / allPcts.length : 0;
  const stdPct = allPcts.length ? Math.sqrt(allPcts.reduce((s, v) => s + (v - avgPct) ** 2, 0) / allPcts.length) || 1 : 1;

  // Vertical bar chart — names on X-axis rotated for readability
  const canvas = document.getElementById('chart-quality-fair');
  if (canvas) canvas.style.height = '350px';

  renderChart('chart-quality-fair', 'bar', {
    labels: weaponScaling.map(ws => ws.name),
    datasets: [{
      label: axisLabel,
      data: weaponScaling.map(ws => ws.pct),
      backgroundColor: weaponScaling.map(ws => {
        if (ws.pct > avgPct + stdPct) return 'rgba(255,200,8,0.7)';
        if (ws.pct < avgPct - stdPct) return 'rgba(229,62,65,0.7)';
        return 'rgba(84,200,232,0.5)';
      }),
      borderRadius: 2,
    }, {
      // Mean reference line
      label: `Mean (${fmt(avgPct, 1)}%)`,
      data: weaponScaling.map(() => avgPct),
      type: 'line',
      borderColor: 'rgba(255,255,255,0.35)',
      borderDash: [6, 4],
      borderWidth: 1.5,
      pointRadius: 0,
      fill: false,
    }]
  }, {
    scales: {
      x: { ...chartScaleColor(), ticks: {
        font: { size: 10 }, maxRotation: 55, minRotation: 35,
        color: (ctx) => {
          const ws = weaponScaling[ctx.index];
          if (!ws || !ws.w.Rarity) return '#9A999E';
          const rm = RARITY_MAP[ws.w.Rarity];
          return rm ? rm.color : '#9A999E';
        }
      } },
      y: { ...chartScaleColor(), title: { display: true, text: axisLabel, color: '#9A999E' } }
    },
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: {
        label: ctx => {
          if (ctx.dataset.type === 'line') return ctx.dataset.label;
          const ws = weaponScaling[ctx.dataIndex];
          return `${ctx.label}: ${fmt(ctx.raw, 1)}% (${ws?.type || ''})`;
        }
      }}
    }
  });

  // Color legend below the chart
  const legendWrap = canvas.parentElement;
  let existingLegend = legendWrap.querySelector('.qf-legend');
  if (!existingLegend) {
    existingLegend = document.createElement('div');
    existingLegend.className = 'qf-legend';
    existingLegend.style.cssText = 'display:flex;align-items:center;gap:14px;margin-top:8px;font-size:10px;color:var(--muted);flex-wrap:wrap';
    legendWrap.appendChild(existingLegend);
  }
  let legendHtml = `<span style="display:inline-flex;align-items:center;gap:4px"><span style="display:inline-block;width:12px;height:12px;border-radius:2px;background:rgba(255,200,8,0.7)"></span> Over-scales (&gt;1σ above mean)</span>`;
  legendHtml += `<span style="display:inline-flex;align-items:center;gap:4px"><span style="display:inline-block;width:12px;height:12px;border-radius:2px;background:rgba(229,62,65,0.7)"></span> Under-scales (&gt;1σ below mean)</span>`;
  legendHtml += `<span style="display:inline-flex;align-items:center;gap:4px"><span style="display:inline-block;width:12px;height:12px;border-radius:2px;background:rgba(84,200,232,0.5)"></span> Normal range</span>`;
  legendHtml += `<span style="display:inline-flex;align-items:center;gap:4px"><span style="display:inline-block;width:18px;border-top:1.5px dashed rgba(255,255,255,0.35)"></span> Mean (${fmt(avgPct, 1)}%)</span>`;
  legendHtml += `<span style="margin-left:6px;opacity:0.7">Labels colored by rarity</span>`;
  existingLegend.innerHTML = legendHtml;

  // ── Metric-specific note ──
  let noteEl = legendWrap.querySelector('.qf-metric-note');
  if (!noteEl) {
    noteEl = document.createElement('div');
    noteEl.className = 'qf-metric-note';
    noteEl.style.cssText = 'margin-top:8px;font-size:10px;color:var(--muted);line-height:1.5;font-style:italic';
    legendWrap.appendChild(noteEl);
  }
  const totalWithTiers = W.filter(w => w.qualityTiers && w.qualityTiers.length > 1).length;
  const excluded = totalWithTiers - weaponScaling.length;
  if (excluded > 0) {
    const metricExplain = qfMetric === 'dps' ? 'DPS depends only on Damage and Fire Rate'
      : qfMetric === 'ttk' ? 'TTK depends only on Damage and Fire Rate'
      : 'Sustained TTK depends on Damage, Fire Rate, Magazine Size, and Reload Time';
    noteEl.innerHTML = `Showing <strong style="color:var(--text)">${weaponScaling.length}</strong> of ${totalWithTiers} firearms with tier data. `
      + `${excluded} firearm${excluded !== 1 ? 's' : ''} excluded because their tiers don't change this metric (0% scaling). `
      + `${metricExplain} — some weapons' tiers only modify magazine or reload stats, which affects Sustained TTK but not DPS or TTK.`;
    noteEl.style.display = '';
  } else {
    noteEl.style.display = 'none';
  }

  // ── Rarity Scaling Summary ──
  // Compute per-rarity average scaling and display a summary panel
  let raritySummary = legendWrap.querySelector('.qf-rarity-summary');
  if (!raritySummary) {
    raritySummary = document.createElement('div');
    raritySummary.className = 'qf-rarity-summary';
    raritySummary.style.cssText = 'margin-top:12px;padding:12px 16px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.06);border-radius:var(--radius);font-size:11px;color:var(--muted);line-height:1.6';
    legendWrap.appendChild(raritySummary);
  }

  // Group by rarity, compute averages (only weapons with tier data are in weaponScaling)
  const rarityGroups = {};
  for (const ws of weaponScaling) {
    const rKey = ws.w.Rarity || '_none';
    if (!rarityGroups[rKey]) rarityGroups[rKey] = [];
    rarityGroups[rKey].push(ws);
  }

  // Sort by rarity order
  const sortedRarities = Object.keys(rarityGroups).sort((a, b) => {
    const oa = RARITY_MAP[a] ? RARITY_MAP[a].order : 99;
    const ob = RARITY_MAP[b] ? RARITY_MAP[b].order : 99;
    return oa - ob;
  });

  let rsHtml = '<div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text);margin-bottom:8px">Scaling by Rarity Tier</div>';
  rsHtml += '<table style="border-collapse:collapse;width:100%;font-size:11px">';
  rsHtml += '<thead><tr style="border-bottom:1px solid var(--border)">';
  rsHtml += '<th style="text-align:left;padding:4px 8px;color:var(--muted);font-weight:600">Rarity</th>';
  rsHtml += '<th style="text-align:right;padding:4px 8px;color:var(--muted);font-weight:600">Firearms</th>';
  rsHtml += `<th style="text-align:right;padding:4px 8px;color:var(--muted);font-weight:600">Avg ${metricLabel} Scaling</th>`;
  rsHtml += '<th style="text-align:right;padding:4px 8px;color:var(--muted);font-weight:600">Min</th>';
  rsHtml += '<th style="text-align:right;padding:4px 8px;color:var(--muted);font-weight:600">Max</th>';
  rsHtml += '<th style="text-align:right;padding:4px 8px;color:var(--muted);font-weight:600">Spread</th>';
  rsHtml += '</tr></thead><tbody>';

  const rarityAvgs = []; // for trend analysis
  for (const rKey of sortedRarities) {
    const rm = RARITY_MAP[rKey];
    const rName = rm ? rm.name : 'No Rarity';
    const rColor = rm ? rm.color : '#9A999E';
    const items = rarityGroups[rKey];
    const count = items.length;
    const avg = items.reduce((s, ws) => s + ws.pct, 0) / count;
    const min = Math.min(...items.map(ws => ws.pct));
    const max = Math.max(...items.map(ws => ws.pct));
    const spread = max - min;
    rarityAvgs.push({ name: rName, avg, count, order: rm ? rm.order : 99 });

    // Color the spread to indicate consistency — low spread = green, high = yellow/red
    const spreadColor = spread < 10 ? 'var(--green)' : spread < 30 ? 'var(--yellow)' : 'var(--red)';

    rsHtml += `<tr style="border-bottom:1px solid rgba(255,255,255,.04)">`;
    rsHtml += `<td style="padding:4px 8px;font-weight:600;color:${rColor}">${rName}</td>`;
    rsHtml += `<td style="text-align:right;padding:4px 8px">${count}</td>`;
    rsHtml += `<td style="text-align:right;padding:4px 8px;font-weight:600;color:var(--text)">${fmt(avg, 1)}%</td>`;
    rsHtml += `<td style="text-align:right;padding:4px 8px;font-size:10px">${fmt(min, 1)}%</td>`;
    rsHtml += `<td style="text-align:right;padding:4px 8px;font-size:10px">${fmt(max, 1)}%</td>`;
    rsHtml += `<td style="text-align:right;padding:4px 8px;font-size:10px;color:${spreadColor}">${fmt(spread, 1)}pp</td>`;
    rsHtml += `</tr>`;
  }
  rsHtml += '</tbody></table>';

  // Trend analysis text
  const validAvgs = rarityAvgs.filter(r => r.count > 0).sort((a, b) => a.order - b.order);
  if (validAvgs.length >= 2) {
    const first = validAvgs[0], last = validAvgs[validAvgs.length - 1];
    const trend = last.avg - first.avg;
    const increasing = validAvgs.every((r, i) => i === 0 || r.avg >= validAvgs[i - 1].avg - 1);
    const decreasing = validAvgs.every((r, i) => i === 0 || r.avg <= validAvgs[i - 1].avg + 1);

    rsHtml += '<div style="margin-top:10px;padding:8px 12px;border-left:2px solid var(--accent);background:rgba(255,200,8,.03);border-radius:0 4px 4px 0;font-size:11px;line-height:1.6">';
    rsHtml += '<strong style="color:var(--text)">Rarity–Scaling Trend:</strong> ';
    if (increasing && trend > 5) {
      rsHtml += `Higher rarities scale <strong style="color:var(--yellow)">more</strong> from upgrades (${first.name}: ${fmt(first.avg,1)}% → ${last.name}: ${fmt(last.avg,1)}%). This creates a <strong>compounding advantage</strong> — rarer firearms are both stronger at base AND benefit more from investment. Players upgrading common firearms get less return on their upgrade materials.`;
    } else if (decreasing && trend < -5) {
      rsHtml += `Lower rarities scale <strong style="color:var(--green)">more</strong> from upgrades (${first.name}: ${fmt(first.avg,1)}% → ${last.name}: ${fmt(last.avg,1)}%). This is a <strong>catch-up mechanic</strong> — upgrading accessible weapons narrows the gap with rarer ones. This rewards investment in common firearms.`;
    } else if (Math.abs(trend) <= 5) {
      rsHtml += `Scaling is <strong style="color:var(--cyan)">roughly flat</strong> across rarities (${first.name}: ${fmt(first.avg,1)}% → ${last.name}: ${fmt(last.avg,1)}%). Upgrades provide similar proportional benefit regardless of rarity. The power gap between rarities stays consistent across tiers.`;
    } else {
      rsHtml += `Scaling is <strong>inconsistent</strong> across rarities — no clear trend (${validAvgs.map(r => r.name + ': ' + fmt(r.avg,1) + '%').join(', ')}). This suggests upgrade values were set per-weapon without a rarity-aware framework. Consider normalizing scaling bands per rarity tier.`;
    }
    rsHtml += '</div>';
  }

  raritySummary.innerHTML = rsHtml;
}

/* ── Weapon Type Overview Heatmap ── */
function renderBalTypeOverview() {
  const W = state.filtered, q = state.balance.typeOverviewQ;
  if (!W.length) return;
  renderBalQSeg('bal-type-q', 'typeOverviewQ', renderBalTypeOverview);

  const types = [...new Set(W.map(w => w.WeaponType))].sort();
  if (!types.length) return;

  // Metrics to show in the heatmap
  const cols = [
    { key: 'dps',           label: 'DPS',         higher: true },
    { key: 'sustainedDps',  label: 'Sust. DPS',   higher: true },
    { key: 'ttkPvP',        label: 'TTK',          higher: false },
    { key: 'ettk',          label: 'ETTK',         higher: false },
    { key: 'burstDmg',      label: 'Burst Dmg',    higher: true },
    { key: 'dmgPerMag',     label: 'Dmg/Mag',      higher: true },
    { key: 'responsiveness', label: 'Responsive',  higher: true },
    { key: 'killsPerMag',   label: 'Kills/Mag',    higher: true },
    { key: 'recoilMagnitude', label: 'Recoil',     higher: false },
    { key: 'baseDispersion', label: 'Dispersion',  higher: false },
  ];

  // Compute per-type averages
  const typeData = {};
  for (const t of types) {
    const tw = W.filter(w => w.WeaponType === t);
    typeData[t] = { count: tw.length, vals: {} };
    for (const col of cols) {
      const fn = METRIC_DEFS[col.key]?.fn;
      if (!fn) continue;
      const vals = tw.map(w => fn(w, q)).filter(v => v > 0 && v < Infinity);
      typeData[t].vals[col.key] = vals.length ? mean(vals) : null;
    }
  }

  // Find min/max per column for coloring
  const colRanges = {};
  for (const col of cols) {
    const allVals = types.map(t => typeData[t].vals[col.key]).filter(v => v != null);
    colRanges[col.key] = { min: Math.min(...allVals), max: Math.max(...allVals) };
  }

  const heatColor = (val, col) => {
    if (val == null) return 'rgba(80,80,80,0.3)';
    const range = colRanges[col.key];
    if (!range || range.max === range.min) return 'rgba(125,124,129,0.4)';
    let r = (val - range.min) / (range.max - range.min); // 0 = min, 1 = max
    if (!col.higher) r = 1 - r; // invert for "lower is better"
    // Green (good) → Red (bad)
    const R = Math.round(229 * (1 - r) + 0 * r), G = Math.round(62 * (1 - r) + 206 * r), B = Math.round(65 * (1 - r) + 124 * r);
    return `rgba(${R},${G},${B},0.55)`;
  };

  let html = '<table class="heatmap-table"><thead><tr><th class="item-col">Type</th><th>Count</th>';
  for (const col of cols) html += `<th title="${col.higher ? 'Higher is better' : 'Lower is better'}">${col.label} ${col.higher ? '↑' : '↓'}</th>`;
  html += '</tr></thead><tbody>';

  for (const t of types) {
    const d = typeData[t];
    html += `<tr><td class="item-name"><span style="color:${WEAPON_COLORS[t] || '#888'}">${t}</span></td>`;
    html += `<td style="color:var(--muted)">${d.count}</td>`;
    for (const col of cols) {
      const v = d.vals[col.key];
      const bg = heatColor(v, col);
      const display = v != null ? (col.key.includes('ttk') || col.key.includes('ettk') ? fmt(v, 2) + 's' : fmt(v, 0)) : '—';
      html += `<td style="background:${bg};color:#fff;text-align:center">${display}</td>`;
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  document.getElementById('bal-type-heatmap').innerHTML = html;
  makeTableSortable(document.getElementById('bal-type-heatmap').querySelector('table'));
}

/* ── Health Check: automated concern detection ── */
function toggleHealthCheck() {
  const content = document.getElementById('bal-health-content');
  const chevron = document.getElementById('bal-health-chevron');
  if (!content) return;
  const open = content.style.display !== 'none';
  content.style.display = open ? 'none' : '';
  if (chevron) chevron.style.transform = open ? '' : 'rotate(90deg)';
}

/** Health check subcategories for grouping concerns */
const HC_GROUPS = {
  data:       { label: 'Missing / Bad Data',       icon: '', order: 0 },
  outlier:    { label: 'Performance Outliers',      icon: '', order: 1 },
  rarity:     { label: 'Rarity Balance',            icon: '', order: 2 },
  economy:    { label: 'Economy',                   icon: '', order: 3 },
  modCombo:   { label: 'Mod Combination Outliers',  icon: '', order: 4 },
};

function renderBalHealthCheck() {
  const section = document.getElementById('bal-health-section');
  const content = document.getElementById('bal-health-content');
  const pills = document.getElementById('bal-health-pills');
  const header = document.getElementById('bal-health-header');
  if (!section || !content || !pills) return;

  if (header && !header._wired) { header.onclick = toggleHealthCheck; header._wired = true; }

  const W = state.filtered;
  if (!W.length) { section.style.display = 'none'; return; }
  section.style.display = '';

  const concerns = [];
  const push = (severity, group, category, weapons, message) => concerns.push({ severity, group, category, weapons, message });
  const hp = getPlayerHP();

  // ═══════════════════════════════════════════════
  // GROUP: data — Missing / Bad Data
  // ═══════════════════════════════════════════════

  // Missing critical stats
  for (const w of W) {
    const missing = [];
    if (!w.BaseDamage || w.BaseDamage <= 0) missing.push('BaseDamage');
    if (!w.BaseFireRate_RPM || w.BaseFireRate_RPM <= 0) missing.push('BaseFireRate_RPM');
    if (!w.BaseClipSize || w.BaseClipSize <= 0) missing.push('BaseClipSize');
    if (missing.length) push('error', 'data', 'Missing Stats', [displayName(w)], `Zero or missing: ${missing.join(', ')}`);
  }

  // Missing rarity
  const noRarity = W.filter(w => !w.Rarity || !RARITY_MAP[w.Rarity]);
  if (noRarity.length) push('warning', 'data', 'Missing Rarity', noRarity.map(displayName), 'No rarity tag assigned');

  // Missing economy data (when economy loaded)
  const hasEconomy = W.some(w => w._coinValues);
  if (hasEconomy) {
    const noEcon = W.filter(w => !w._coinValues);
    if (noEcon.length) push('info', 'data', 'Missing Economy', noEcon.map(displayName), 'No economy/scrap value data matched');
  }

  // Missing falloff curve
  if (state.falloff.loaded) {
    const noFalloff = W.filter(w => !w._falloff || !w._falloff.hasCurve);
    if (noFalloff.length && noFalloff.length < W.length) push('info', 'data', 'Missing Falloff', noFalloff.map(displayName), 'No damage falloff curve data');
  }

  // Negative numeric values
  for (const w of W) {
    const negFields = [];
    for (const f of NUMERIC_FIELDS) { if (w[f] != null && w[f] < 0) negFields.push(`${f}=${w[f]}`); }
    if (negFields.length) push('warning', 'data', 'Negative Values', [displayName(w)], negFields.join(', '));
  }

  // ═══════════════════════════════════════════════
  // GROUP: outlier — Performance Outliers
  // ═══════════════════════════════════════════════

  const types = [...new Set(W.map(w => w.WeaponType))];
  for (const t of types) {
    const tw = W.filter(w => w.WeaponType === t);
    if (tw.length < 3) continue;

    const dpsVals = tw.map(w => ({ w, v: calcDPS(w, 0) })).filter(d => d.v > 0 && d.v < Infinity);
    if (dpsVals.length >= 3) {
      const m = mean(dpsVals.map(d => d.v)), s = stddev(dpsVals.map(d => d.v));
      if (s > 0) {
        const oSig = state.settings.outlierSigma;
        for (const d of dpsVals) {
          if (d.v > m + oSig * s) push('warning', 'outlier', 'DPS Outlier', [displayName(d.w)], `DPS ${fmt(d.v,0)} is >${fmt(oSig,1)}\u03c3 above ${t} avg ${fmt(m,0)} (\u03c3=${fmt(s,0)})`);
          if (d.v < m - oSig * s) push('warning', 'outlier', 'DPS Outlier', [displayName(d.w)], `DPS ${fmt(d.v,0)} is >${fmt(oSig,1)}\u03c3 below ${t} avg ${fmt(m,0)} (\u03c3=${fmt(s,0)})`);
        }
      }
    }
    const ttkVals = tw.map(w => ({ w, v: calcTTK(w, hp, 0) })).filter(d => d.v > 0 && d.v < Infinity);
    if (ttkVals.length >= 3) {
      const m = mean(ttkVals.map(d => d.v)), s = stddev(ttkVals.map(d => d.v));
      if (s > 0) {
        const tSig = state.settings.outlierSigma;
        for (const d of ttkVals) {
          if (d.v > m + tSig * s) push('warning', 'outlier', 'TTK Outlier', [displayName(d.w)], `TTK ${fmt(d.v,2)}s is >${fmt(tSig,1)}\u03c3 above ${t} avg ${fmt(m,2)}s`);
          if (d.v < m - tSig * s) push('warning', 'outlier', 'TTK Outlier', [displayName(d.w)], `TTK ${fmt(d.v,2)}s is >${fmt(tSig,1)}\u03c3 below ${t} avg ${fmt(m,2)}s`);
        }
      }
    }
  }

  // ═══════════════════════════════════════════════
  // GROUP: rarity — Rarity Balance
  // ═══════════════════════════════════════════════

  const withRarity = W.filter(w => w.Rarity && RARITY_MAP[w.Rarity]);
  if (withRarity.length >= 5) {
    const rarityGroups = {};
    for (const w of withRarity) {
      const order = rarityInfo(w.Rarity).order;
      if (!rarityGroups[order]) rarityGroups[order] = [];
      rarityGroups[order].push(w);
    }
    for (const [order, gw] of Object.entries(rarityGroups)) {
      if (gw.length < 2) continue;
      const dpsVals = gw.map(w => ({ w, v: calcDPS(w, 0) })).filter(d => d.v > 0 && d.v < Infinity);
      if (dpsVals.length < 2) continue;
      const m = mean(dpsVals.map(d => d.v)), s = stddev(dpsVals.map(d => d.v));
      if (s <= 0) continue;
      const rName = rarityInfo(gw[0].Rarity).name;
      const rSig = state.settings.raritySigma;
      for (const d of dpsVals) {
        if (d.v < m - rSig * s) push('warning', 'rarity', 'Rarity Underperformer', [displayName(d.w)], `DPS ${fmt(d.v,0)} is weak for ${rName} (avg ${fmt(m,0)}, \u03c3=${fmt(s,0)})`);
        if (d.v > m + rSig * s) push('warning', 'rarity', 'Rarity Overperformer', [displayName(d.w)], `DPS ${fmt(d.v,0)} is strong for ${rName} (avg ${fmt(m,0)}, \u03c3=${fmt(s,0)})`);
      }
    }
  }

  // ═══════════════════════════════════════════════
  // GROUP: economy — Economy
  // ═══════════════════════════════════════════════

  if (hasEconomy) {
    const withValue = W.filter(w => w._coinValues && getCoinValue(w, 0) > 0)
      .map(w => ({ w, dps: calcDPS(w, 0), coin: getCoinValue(w, 0) }))
      .filter(d => d.dps > 0 && d.dps < Infinity);
    if (withValue.length >= 3) {
      const ratios = withValue.map(d => ({ ...d, ratio: d.dps / d.coin }));
      const m = mean(ratios.map(r => r.ratio)), s = stddev(ratios.map(r => r.ratio));
      if (s > 0) {
        const vSig = state.settings.valueSigma;
        for (const r of ratios) {
          if (r.ratio > m + vSig * s) push('info', 'economy', 'Value Outlier', [displayName(r.w)], `DPS/Coin ratio ${fmt(r.ratio,2)} is high — possible bargain (avg ${fmt(m,2)})`);
          if (r.ratio < m - vSig * s) push('info', 'economy', 'Value Outlier', [displayName(r.w)], `DPS/Coin ratio ${fmt(r.ratio,2)} is low — possibly overpriced (avg ${fmt(m,2)})`);
        }
      }
    }
  }

  // ═══════════════════════════════════════════════
  // GROUP: modCombo — Mod Combination Outliers
  // Tests every weapon × tier × compatible mod combo for extreme values.
  // ═══════════════════════════════════════════════

  if (state.mods.length > 0) {
    const ttkThr = state.settings.comboTtkThreshold;
    const dpsThr = state.settings.comboDpsThreshold;

    // Build TTK checks: unshielded + one per loaded shield
    const COMBO_THRESHOLDS = {
      reloadNeg:    { check: (s,w,q) => getEffectiveReloadTime(w,q) <= 0, label: 'Reload ≤ 0',    sev: 'error' },
      recoilZero:   { check: (s) => (s.horizRecoil || 1) <= 0.01 && (s.vertRecoil || 1) <= 0.01, label: 'Recoil ≈ 0', sev: 'error' },
      dispZero:     { check: (s) => (s.baseDisp || 0) <= 0 && (s.dispMax || 0) <= 0, label: 'Dispersion ≈ 0', sev: 'warning' },
      ttkNoShield:  { check: (s,w,q) => { const t = calcTheoreticalTTK(w, hp, q); return t > 0 && t < ttkThr; },
                      label: () => `Theo. TTK (no shield) < ${fmt(ttkThr,2)}s`, sev: 'error' },
      dpsCrazy:     { check: (s,w,q) => { const d = calcSustainedDPS(w, q); return d > dpsThr; }, label: () => `Sustained DPS > ${fmt(dpsThr,0)}`, sev: 'warning' },
      negCooldown:  { check: (s) => (s.cooldownTime || 0) < 0, label: 'Cooldown < 0', sev: 'error' },
    };

    // Add a shielded TTK check for each loaded shield.
    // Uses the same accuracy-adjusted + reload-aware logic as calcTheoreticalTTK
    // but with shield HP/mitigation factored into shots-to-kill.
    for (const sh of state.filteredShields) {
      const shName = sh.DisplayName || sh.ArmorType || sh.Name;
      COMBO_THRESHOLDS['ttk_' + sh.Name] = {
        check: (s, w, q) => {
          const ss = getShieldStats(sh, q);
          if (ss.totalHP <= 0) return false;
          const acc = calcWeaponInherentAccuracy(w);
          if (acc <= 0) return false;
          // Shielded shots-to-kill (100% accuracy)
          const stk = calcShotsToKill(w, hp, ss.totalHP, ss.mitigation, q);
          if (stk <= 0 || stk === Infinity) return false;
          // Accuracy-adjusted effective shots, then compute time with reloads
          const effShots = Math.ceil(stk / acc);
          const tps = s.fireRate > 0 ? 60 / s.fireRate : 1;
          const reload = getEffectiveReloadTime(w, q);
          let time;
          if (effShots <= s.clipSize) {
            time = (effShots - 1) * tps;
          } else {
            const fullMags = Math.floor(effShots / s.clipSize);
            const rem = effShots - fullMags * s.clipSize;
            time = fullMags * (calcMagDur(w, q) + reload);
            time += rem > 0 ? (rem - 1) * tps : -reload;
          }
          return time > 0 && time < ttkThr;
        },
        label: () => `Theo. TTK vs ${shName} < ${fmt(ttkThr,2)}s`,
        sev: 'warning',
      };
    }

    // Build slot→mods map
    const modsBySlot = {};
    for (const m of state.filteredMods) {
      const slot = m.ModSlotAsset || '';
      if (!modsBySlot[slot]) modsBySlot[slot] = [];
      modsBySlot[slot].push(m);
    }

    // Collect raw hits: { weapon, checkKey, modComboKey, modNames, tier, sev, label }
    const comboHits = [];

    for (const w of W) {
      if (!w.ModSlotsList || !w.ModSlotsList.length) continue;
      const numTiers = (w.qualityTiers || []).length || 1;

      const slotCandidates = w.ModSlotsList.map(slot => {
        const candidates = [null];
        const slotMods = modsBySlot[slot] || [];
        for (const m of slotMods) { if (!m._isDev || state.settings.includeDeveloperOnly) candidates.push(m); }
        return candidates;
      });

      const MAX_COMBOS = 5000;
      let comboCount = 1;
      for (const sc of slotCandidates) comboCount *= sc.length;
      if (comboCount > MAX_COMBOS) continue;

      function* allCombos(slots, idx, current) {
        if (idx >= slots.length) { yield [...current]; return; }
        for (const mod of slots[idx]) { current[idx] = mod; yield* allCombos(slots, idx + 1, current); }
      }

      for (const combo of allCombos(slotCandidates, 0, [])) {
        const activeMods = combo.filter(Boolean);
        if (!activeMods.length) continue;
        const wMod = buildModdedWeapon(w, activeMods);
        const modNames = activeMods.map(m => m.DisplayName || m.Name).sort().join(' + ');

        for (let qi = 0; qi < numTiers; qi++) {
          const s = getStats(wMod, qi);
          for (const [key, th] of Object.entries(COMBO_THRESHOLDS)) {
            if (th.check(s, wMod, qi)) {
              comboHits.push({ wName: displayName(w), checkKey: key, modNames, tier: qi, sev: th.sev,
                label: typeof th.label === 'function' ? th.label() : th.label });
            }
          }
        }
      }
    }

    // Consolidate: group by weapon + check + mod combo, collapse tiers
    const comboGroups = {};
    for (const h of comboHits) {
      const gKey = `${h.wName}||${h.checkKey}||${h.modNames}`;
      if (!comboGroups[gKey]) comboGroups[gKey] = { ...h, tiers: [] };
      comboGroups[gKey].tiers.push(h.tier);
    }

    // Format tier list as compact range string
    function fmtTierRange(tiers) {
      tiers.sort((a, b) => a - b);
      if (tiers.length === 1) return toRoman(tiers[0]);
      const isConsecutive = tiers.every((t, i) => i === 0 || t === tiers[i - 1] + 1);
      if (isConsecutive) return `${toRoman(tiers[0])}–${toRoman(tiers[tiers.length - 1])}`;
      return tiers.map(toRoman).join(', ');
    }

    // Build per-combo lines with tier ranges
    const comboLines = []; // { wName, checkKey, label, sev, line }
    for (const g of Object.values(comboGroups)) {
      const tierStr = fmtTierRange(g.tiers);
      const tierLabel = g.tiers.length > 1 ? `Tiers ${tierStr}` : `Tier ${tierStr}`;
      comboLines.push({ wName: g.wName, checkKey: g.checkKey, label: g.label, sev: g.sev,
        line: `${tierLabel} + ${g.modNames}` });
    }

    // Further consolidate: group by weapon + check, list all mod combos in one concern
    const weaponCheckGroups = {};
    for (const cl of comboLines) {
      const wcKey = `${cl.wName}||${cl.checkKey}`;
      if (!weaponCheckGroups[wcKey]) weaponCheckGroups[wcKey] = { wName: cl.wName, label: cl.label, sev: cl.sev, lines: [] };
      weaponCheckGroups[wcKey].lines.push(cl.line);
      // Escalate severity: if any line is error, the whole group is error
      if (cl.sev === 'error') weaponCheckGroups[wcKey].sev = 'error';
    }

    for (const wg of Object.values(weaponCheckGroups)) {
      const msg = wg.lines.length <= 5
        ? wg.lines.map(l => `• ${l}`).join('<br>')
        : wg.lines.slice(0, 4).map(l => `• ${l}`).join('<br>') + `<br><span style="color:var(--muted)">… and ${wg.lines.length - 4} more combinations</span>`;
      push(wg.sev, 'modCombo', wg.label, [wg.wName], msg);
    }
  }

  // ═══════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════

  if (!concerns.length) {
    pills.innerHTML = '<span class="health-badge" style="background:rgba(0,206,124,.15);color:var(--green)">All clear</span>';
    content.innerHTML = '<div class="health-concern" style="border-left-color:var(--green)"><span class="hc-icon"></span><span class="hc-body"><span class="hc-cat" style="color:var(--green)">All Clear</span><span class="hc-msg">No balance concerns detected across ' + W.length + ' firearms.</span></span></div>';
    return;
  }

  // Count by severity
  const counts = { error: 0, warning: 0, info: 0 };
  concerns.forEach(c => counts[c.severity]++);

  let pillsHtml = '';
  if (counts.error) pillsHtml += `<span class="health-badge" style="background:rgba(229,62,65,.15);color:var(--red)">${counts.error} error${counts.error>1?'s':''}</span>`;
  if (counts.warning) pillsHtml += `<span class="health-badge" style="background:rgba(240,160,64,.15);color:var(--yellow)">${counts.warning} warning${counts.warning>1?'s':''}</span>`;
  if (counts.info) pillsHtml += `<span class="health-badge" style="background:rgba(255,200,8,.15);color:var(--accent)">${counts.info} info</span>`;
  pills.innerHTML = pillsHtml;

  // Render grouped by subcategory
  const sevIcons = { error: '●', warning: '🟡', info: '●' };
  const sevOrder = { error: 0, warning: 1, info: 2 };

  // Group concerns by HC_GROUPS
  const grouped = {};
  for (const c of concerns) {
    if (!grouped[c.group]) grouped[c.group] = [];
    grouped[c.group].push(c);
  }
  // Sort groups by their defined order
  const sortedGroups = Object.keys(grouped).sort((a, b) => (HC_GROUPS[a]?.order ?? 99) - (HC_GROUPS[b]?.order ?? 99));

  // Auto-expand groups that contain errors; collapse info-only groups
  const autoExpand = (gCounts) => gCounts.error > 0 || gCounts.warning > 0;

  // Build shield filter options for the modCombo group
  if (!state.balance._hcFilter) state.balance._hcFilter = 'all';
  const hcShieldFilters = [{ key: 'all', label: 'All' }, { key: 'noShield', label: 'No Shield' }];
  for (const sh of state.filteredShields) {
    hcShieldFilters.push({ key: sh.Name, label: sh.DisplayName || sh.ArmorType || sh.Name });
  }

  let html = '';
  for (const gKey of sortedGroups) {
    const gInfo = HC_GROUPS[gKey] || { label: gKey, icon: '?' };
    let gConcerns = grouped[gKey].sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

    // Apply shield filter to modCombo group
    if (gKey === 'modCombo' && state.balance._hcFilter !== 'all') {
      const f = state.balance._hcFilter;
      gConcerns = gConcerns.filter(c => {
        // Match by category label: "Theo. TTK (no shield)..." or "Theo. TTK vs Light Shield..."
        if (f === 'noShield') return /no shield/i.test(c.category) || !/Theo\. TTK/.test(c.category);
        // Match by shield name in category label
        const sh = state.shields.find(s => s.Name === f);
        if (sh) {
          const shLabel = sh.DisplayName || sh.ArmorType || sh.Name;
          return c.category.includes(shLabel) || !/Theo\. TTK/.test(c.category);
        }
        return true;
      });
    }

    const gCounts = { error: 0, warning: 0, info: 0 };
    gConcerns.forEach(c => gCounts[c.severity]++);
    const expanded = autoExpand(gCounts);
    const gId = 'hc-grp-' + gKey;

    html += `<div class="hc-group" style="margin-bottom:12px">`;
    // Clickable group header
    html += `<div class="hc-group-header" data-hc-toggle="${gId}" style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);cursor:pointer;user-select:none">`;
    html += `<span class="hc-group-chevron" style="font-size:9px;color:var(--muted);transition:transform .15s;transform:${expanded ? 'rotate(90deg)' : 'none'}">▶</span>`;
    html += `<span style="font-size:13px">${gInfo.icon}</span>`;
    html += `<span style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--text)">${gInfo.label}</span>`;
    html += `<span style="font-size:11px;color:var(--muted)">(${gConcerns.length})</span>`;
    if (gCounts.error) html += `<span class="health-badge" style="background:rgba(229,62,65,.15);color:var(--red);font-size:10px;padding:1px 6px">${gCounts.error}</span>`;
    if (gCounts.warning) html += `<span class="health-badge" style="background:rgba(240,160,64,.15);color:var(--yellow);font-size:10px;padding:1px 6px">${gCounts.warning}</span>`;
    if (gCounts.info) html += `<span class="health-badge" style="background:rgba(255,200,8,.15);color:var(--accent);font-size:10px;padding:1px 6px">${gCounts.info}</span>`;
    html += `</div>`;

    // Shield filter bar for modCombo group
    if (gKey === 'modCombo' && state.shields.length > 0) {
      html += `<div class="hc-filter-bar" style="display:${expanded ? 'flex' : 'none'};gap:4px;margin:6px 0;flex-wrap:wrap;align-items:center" id="${gId}-filters">`;
      html += `<span style="font-size:10px;color:var(--muted);margin-right:4px">TTK Filter:</span>`;
      for (const f of hcShieldFilters) {
        const active = state.balance._hcFilter === f.key;
        html += `<button class="seg-btn${active ? ' active' : ''}" data-hc-filter="${f.key}" style="font-size:10px;padding:2px 8px">${f.label}</button>`;
      }
      html += `</div>`;
    }

    // Collapsible concern items
    html += `<div class="health-concerns" id="${gId}" style="display:${expanded ? '' : 'none'};margin-top:6px">`;
    if (gKey === 'modCombo' && gConcerns.length === 0 && state.balance._hcFilter !== 'all') {
      html += `<div style="font-size:11px;color:var(--muted);padding:8px 0">No concerns for this filter.</div>`;
    }
    for (const c of gConcerns) {
      const weaponList = c.weapons.length <= 3 ? c.weapons.join(', ') : c.weapons.slice(0, 3).join(', ') + ` +${c.weapons.length - 3} more`;
      html += `<div class="health-concern ${c.severity}">`;
      html += `<span class="hc-icon">${sevIcons[c.severity]}</span>`;
      html += `<div class="hc-body"><div class="hc-cat">${c.category}</div><div class="hc-msg">${c.message}</div>`;
      html += `<div class="hc-weapons">${weaponList}</div></div></div>`;
    }
    html += '</div></div>';
  }
  content.innerHTML = html;

  // Wire collapsible group toggles
  content.querySelectorAll('.hc-group-header[data-hc-toggle]').forEach(hdr => {
    hdr.onclick = () => {
      const targetId = hdr.dataset.hcToggle;
      const target = document.getElementById(targetId);
      const filterBar = document.getElementById(targetId + '-filters');
      const chevron = hdr.querySelector('.hc-group-chevron');
      if (!target) return;
      const open = target.style.display !== 'none';
      target.style.display = open ? 'none' : '';
      if (filterBar) filterBar.style.display = open ? 'none' : 'flex';
      if (chevron) chevron.style.transform = open ? 'none' : 'rotate(90deg)';
    };
  });

  // Wire shield filter buttons in modCombo group
  content.querySelectorAll('[data-hc-filter]').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation(); // don't toggle the group
      state.balance._hcFilter = btn.dataset.hcFilter;
      renderBalHealthCheck();
    };
  });
}

/* ── Rarity vs Efficacy: scatter + outlier table ── */
function renderBalRarityEfficacy() {
  const section = document.getElementById('bal-rarity-section');
  if (!section) return;

  const W = state.filtered, q = state.balance.rarityQ;
  const withRarity = W.filter(w => w.Rarity && RARITY_MAP[w.Rarity]);
  if (withRarity.length < 3) { section.style.display = 'none'; return; }
  section.style.display = '';

  renderBalQSeg('bal-rarity-q', 'rarityQ', renderBalRarityEfficacy);

  const metricKey = state.balance.rarityMetric;
  const metricDef = METRIC_DEFS[metricKey];
  if (!metricDef) return;
  const metricFn = metricDef.fn;
  const higher = metricDef.higher !== false; // default true

  // Build scatter data grouped by weapon type
  const groups = {};
  const allPoints = [];
  for (const w of withRarity) {
    const t = w.WeaponType;
    if (!groups[t]) groups[t] = { label: t, data: [], backgroundColor: WEAPON_COLORS[t] || '#888', pointRadius: state.settings.chartPointSize };
    const rOrder = rarityInfo(w.Rarity).order;
    const v = metricFn(w, q);
    if (v <= 0 || v >= Infinity) continue;
    const jitter = (Math.random() - 0.5) * 0.3;
    groups[t].data.push({ x: rOrder + jitter, y: v, name: displayName(w), rarity: rarityInfo(w.Rarity).name });
    allPoints.push({ w, rOrder, v });
  }

  // Per-rarity mean line
  const rarityMeans = [];
  const rarityStats = {};
  for (let r = 1; r <= 5; r++) {
    const vals = allPoints.filter(p => p.rOrder === r).map(p => p.v);
    if (vals.length) {
      const m = mean(vals), s = stddev(vals);
      rarityMeans.push({ x: r, y: m });
      rarityStats[r] = { mean: m, stddev: s, count: vals.length };
    }
  }

  const datasets = [...Object.values(groups)];
  if (rarityMeans.length >= 2) {
    datasets.push({
      label: 'Rarity Mean Trend',
      data: rarityMeans,
      type: 'line',
      borderColor: 'rgba(255,255,255,0.4)',
      borderDash: [6, 4],
      borderWidth: 2,
      pointRadius: state.settings.chartPointSize,
      pointBackgroundColor: 'rgba(255,255,255,0.6)',
      fill: false,
      order: -1,
    });
  }

  // Rarity label map for X axis
  const rarityLabels = { 1: 'Common', 2: 'Uncommon', 3: 'Rare', 4: 'Epic', 5: 'Legendary' };

  renderChart('chart-bal-rarity', 'scatter', { datasets }, {
    scales: {
      x: {
        ...chartScaleColor(),
        title: { display: true, text: 'Rarity', color: '#9A999E' },
        min: 0.5, max: 5.5,
        ticks: { callback: v => rarityLabels[v] || '', stepSize: 1 },
      },
      y: { ...chartScaleColor(), title: { display: true, text: metricDef.label, color: '#9A999E' } },
    },
    plugins: {
      tooltip: { callbacks: {
        label: ctx => ctx.raw.name ? `${ctx.raw.name} (${ctx.raw.rarity}): ${fmt(ctx.raw.y, 2)}` : `Mean: ${fmt(ctx.raw.y, 2)}`
      }},
    },
  });

  // Outlier table
  const outliers = [];
  for (const p of allPoints) {
    const rs = rarityStats[p.rOrder];
    if (!rs || rs.count < 2 || rs.stddev <= 0) continue;
    const dev = (p.v - rs.mean) / rs.stddev;
    if (Math.abs(dev) > 1.5) {
      const isOver = higher ? dev > 0 : dev < 0;
      outliers.push({
        w: p.w,
        type: p.w.WeaponType,
        rarity: rarityInfo(p.w.Rarity).name,
        value: p.v,
        rMean: rs.mean,
        dev,
        status: isOver ? 'over' : 'under',
      });
    }
  }
  outliers.sort((a, b) => Math.abs(b.dev) - Math.abs(a.dev));

  const outDiv = document.getElementById('bal-rarity-outliers');
  if (!outliers.length) { outDiv.innerHTML = '<div style="padding:8px;color:var(--muted);font-size:12px">No rarity outliers detected (all firearms within \u00b11.5\u03c3 of their rarity band).</div>'; return; }

  let tbl = '<table class="outlier-table"><thead><tr><th>Firearm</th><th>Type</th><th>Rarity</th><th>' + metricDef.label + '</th><th>Rarity Avg</th><th>Deviation</th><th>Status</th></tr></thead><tbody>';
  for (const o of outliers) {
    const cls = o.status === 'over' ? 'over' : 'under';
    const statusLabel = o.status === 'over' ? '\u2191 Over' : '\u2193 Under';
    const statusCls = o.status === 'over' ? 'status-over' : 'status-under';
    tbl += `<tr class="${cls}"><td>${displayName(o.w)}</td><td style="color:${WEAPON_COLORS[o.type]||'#888'}">${o.type}</td><td>${o.rarity}</td><td>${fmt(o.value, 1)}</td><td>${fmt(o.rMean, 1)}</td><td>${fmt(o.dev, 1)}\u03c3</td><td class="${statusCls}">${statusLabel}</td></tr>`;
  }
  tbl += '</tbody></table>';
  outDiv.innerHTML = tbl;
  makeTableSortable(outDiv.querySelector('table'));
}

/* ── Value Efficiency: scatter + linear regression + outlier table ── */
function renderBalValueEfficiency() {
  const section = document.getElementById('bal-value-section');
  if (!section) return;

  const W = state.filtered, q = state.balance.valueQ;
  const withValue = W.filter(w => w._coinValues && getCoinValue(w, q) > 0);
  if (withValue.length < 3) { section.style.display = 'none'; return; }
  section.style.display = '';

  renderBalQSeg('bal-value-q', 'valueQ', renderBalValueEfficiency);

  const metricKey = state.balance.valueMetric;
  const metricDef = METRIC_DEFS[metricKey];
  if (!metricDef) return;
  const metricFn = metricDef.fn;
  const higher = metricDef.higher !== false;

  // Build scatter data grouped by rarity
  const groups = {};
  const regPoints = [];
  for (const w of withValue) {
    const v = metricFn(w, q);
    if (v <= 0 || v >= Infinity) continue;
    const coin = getCoinValue(w, q);
    const rTag = w.Rarity || '';
    const rInfo = rarityInfo(rTag);
    const gKey = rInfo.name;
    if (!groups[gKey]) groups[gKey] = { label: gKey, data: [], backgroundColor: rInfo.color, pointRadius: state.settings.chartPointSize };
    groups[gKey].data.push({ x: v, y: coin, name: displayName(w), rarity: rInfo.name });
    regPoints.push({ x: v, y: coin, w });
  }

  const datasets = Object.values(groups);

  // Linear regression line
  if (regPoints.length >= 3) {
    const reg = linearRegression(regPoints);
    if (reg.slope !== 0) {
      const xVals = regPoints.map(p => p.x);
      const xMin = Math.min(...xVals), xMax = Math.max(...xVals);
      datasets.push({
        label: `Trend (R\u00b2=${fmt(reg.r2, 2)})`,
        data: [{ x: xMin, y: reg.slope * xMin + reg.intercept }, { x: xMax, y: reg.slope * xMax + reg.intercept }],
        type: 'line',
        borderColor: 'rgba(255,255,255,0.35)',
        borderDash: [6, 4],
        borderWidth: 2,
        pointRadius: 0,
        fill: false,
        order: -1,
      });
    }
  }

  renderChart('chart-bal-value', 'scatter', { datasets }, {
    scales: {
      x: { ...chartScaleColor(), title: { display: true, text: metricDef.label, color: '#9A999E' } },
      y: { ...chartScaleColor(), title: { display: true, text: 'Coin Value', color: '#9A999E' } },
    },
    plugins: {
      tooltip: { callbacks: {
        label: ctx => ctx.raw.name ? `${ctx.raw.name} (${ctx.raw.rarity}): ${metricDef.label}=${fmt(ctx.raw.x, 1)}, Coin=${ctx.raw.y.toLocaleString()}` : ctx.dataset.label
      }},
    },
  });

  // Efficiency outlier table
  // For "higher is better" metrics: efficiency = metric / coin (higher = bargain)
  // For "lower is better" metrics: efficiency = coin / metric (higher = bargain... inverted)
  const effData = regPoints.map(p => ({
    w: p.w,
    metric: p.x,
    coin: p.y,
    ratio: higher ? p.x / p.y : p.y / p.x,
  }));
  const ratios = effData.map(d => d.ratio);
  const m = mean(ratios), s = stddev(ratios);

  const outliers = [];
  if (s > 0) {
    for (const d of effData) {
      const dev = (d.ratio - m) / s;
      if (Math.abs(dev) > 1.5) {
        outliers.push({
          w: d.w,
          rarity: rarityInfo(d.w.Rarity).name,
          metric: d.metric,
          coin: d.coin,
          ratio: d.ratio,
          dev,
          status: dev > 0 ? 'bargain' : 'overpriced',
        });
      }
    }
  }
  outliers.sort((a, b) => Math.abs(b.dev) - Math.abs(a.dev));

  const outDiv = document.getElementById('bal-value-outliers');
  if (!outliers.length) {
    outDiv.innerHTML = '<div style="padding:8px;color:var(--muted);font-size:12px">No value outliers detected (all firearms within \u00b11.5\u03c3 efficiency range).</div>';
    return;
  }

  let tbl = '<table class="outlier-table"><thead><tr><th>Firearm</th><th>Rarity</th><th>' + metricDef.label + '</th><th>Coin Value</th><th>Efficiency</th><th>Deviation</th><th>Status</th></tr></thead><tbody>';
  for (const o of outliers) {
    const cls = o.status === 'bargain' ? 'under' : 'over'; // green for bargain, red for overpriced
    const statusIcon = o.status === 'bargain' ? '\ud83d\udcb0 Bargain' : '\ud83d\udcb8 Overpriced';
    const statusCls = o.status === 'bargain' ? 'status-under' : 'status-over';
    tbl += `<tr class="${cls}"><td>${displayName(o.w)}</td><td>${o.rarity}</td><td>${fmt(o.metric, 1)}</td><td>${o.coin.toLocaleString()}</td><td>${fmt(o.ratio, 3)}</td><td>${fmt(o.dev, 1)}\u03c3</td><td class="${statusCls}">${statusIcon}</td></tr>`;
  }
  tbl += '</tbody></table>';
  outDiv.innerHTML = tbl;
  makeTableSortable(outDiv.querySelector('table'));
}

/* ── Cost-Effectiveness Ranking: bar chart + table of performance-per-coin ── */
function renderBalCostEffectiveness() {
  const section = document.getElementById('bal-costeff-section');
  if (!section) return;

  const W = state.filtered, q = state.balance.costEffQ;
  const withValue = W.filter(w => w._coinValues && getCoinValue(w, q) > 0);
  if (withValue.length < 3) { section.style.display = 'none'; return; }
  section.style.display = '';

  renderBalQSeg('bal-costeff-q', 'costEffQ', renderBalCostEffectiveness);

  const metricKey = state.balance.costEffMetric;
  const metricDef = METRIC_DEFS[metricKey];
  if (!metricDef) return;
  const metricFn = metricDef.fn;
  const higher = metricDef.higher !== false;

  // Build data: for each weapon, compute performance, cost, and ratio
  const items = [];
  for (const w of withValue) {
    const perf = metricFn(w, q);
    if (perf <= 0 || perf >= Infinity) continue;
    const coin = getCoinValue(w, q);
    if (coin <= 0) continue;
    // For "higher is better" metrics: ratio = perf / coin (higher = better value)
    // For "lower is better" metrics (TTK): ratio = coin / perf (lower TTK at low cost = good)
    // Normalize: always make "higher ratio = better deal"
    const ratio = higher ? (perf / coin) * 1000 : (1 / perf / coin) * 100000;
    const ri = rarityInfo(w.Rarity);
    items.push({ w, perf, coin, ratio, rarity: ri.name, color: ri.color });
  }

  if (!items.length) { section.style.display = 'none'; return; }

  // Sort
  const sortMode = state.balance.costEffSort;
  if (sortMode === 'ratio') items.sort((a, b) => b.ratio - a.ratio);
  else if (sortMode === 'cost') items.sort((a, b) => a.coin - b.coin);
  else if (sortMode === 'perf') items.sort((a, b) => higher ? b.perf - a.perf : a.perf - b.perf);

  // Compute mean ratio for reference line
  const meanRatio = items.reduce((s, d) => s + d.ratio, 0) / items.length;

  // Bar chart
  renderChart('chart-bal-costeff', 'bar', {
    labels: items.map(d => displayName(d.w)),
    datasets: [{
      label: 'Cost-Effectiveness',
      data: items.map(d => d.ratio),
      backgroundColor: items.map(d => d.color),
      borderRadius: 2,
    }]
  }, {
    indexAxis: 'y',
    scales: {
      x: { ...chartScaleColor(), title: { display: true, text: `${metricDef.label} per coin (higher = better value)`, color: '#9A999E' } },
      y: { ...chartScaleColor(), ticks: { font: { size: 10 } } },
    },
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: {
        label: ctx => {
          const d = items[ctx.dataIndex];
          return `${metricDef.label}: ${fmt(d.perf, 1)} · Cost: ${d.coin.toLocaleString()} · Ratio: ${fmt(d.ratio, 2)}`;
        }
      }},
      annotation: {
        annotations: {
          meanLine: { type: 'line', xMin: meanRatio, xMax: meanRatio, borderColor: 'rgba(255,200,8,.4)', borderWidth: 2, borderDash: [6, 4], label: { display: true, content: 'Mean', color: '#FFC808', font: { size: 10 }, position: 'start' } }
        }
      }
    }
  });

  // Summary table
  let tbl = '<table class="outlier-table"><thead><tr>';
  tbl += '<th>Firearm</th><th>Type</th><th>Rarity</th>';
  tbl += `<th>${metricDef.label}</th><th>Coin Value</th><th>Efficiency</th><th>vs Mean</th>`;
  tbl += '</tr></thead><tbody>';
  for (const d of items) {
    const devPct = ((d.ratio - meanRatio) / meanRatio) * 100;
    const cls = devPct > 15 ? 'under' : devPct < -15 ? 'over' : '';
    const devColor = devPct > 5 ? 'var(--green)' : devPct < -5 ? 'var(--red)' : 'var(--muted)';
    tbl += `<tr class="${cls}">`;
    tbl += `<td>${displayName(d.w)}</td>`;
    tbl += `<td>${d.w.WeaponType || ''}</td>`;
    tbl += `<td style="color:${d.color}">${d.rarity}</td>`;
    tbl += `<td>${fmt(d.perf, 1)}</td>`;
    tbl += `<td>${d.coin.toLocaleString()}</td>`;
    tbl += `<td>${fmt(d.ratio, 2)}</td>`;
    tbl += `<td style="color:${devColor}">${devPct > 0 ? '+' : ''}${fmt(devPct, 1)}%</td>`;
    tbl += `</tr>`;
  }
  tbl += '</tbody></table>';
  const tableDiv = document.getElementById('bal-costeff-table');
  if (tableDiv) {
    tableDiv.innerHTML = tbl;
    makeTableSortable(tableDiv.querySelector('table'));
  }
}

function renderBalance() {
  renderBalFilters();
  if (!state.filtered.length) return;
  renderBalHealthCheck();
  renderBalScatter();
  renderBalPvPMatrix();
  renderBalMetricBar();
  renderBalTypeOverview();
  renderBalShieldAnalysis();
  renderBalQualityFair();
  renderBalRarityEfficacy();
  renderBalValueEfficiency();
  renderBalCostEffectiveness();
  renderBalFalloff();
}

/** Balance tab: Damage falloff curves chart — shows all weapons' falloff multipliers vs distance */
function renderBalFalloff() {
  const section = document.getElementById('bal-falloff-section');
  if (!section) return;
  if (!state.falloff.loaded) { section.style.display = 'none'; return; }

  const W = state.filtered;
  const datasets = [];
  for (const w of W) {
    if (!w._falloff || !w._falloff.hasCurve) continue;
    const { distances, multipliers } = w._falloff;
    datasets.push({
      label: displayName(w),
      data: distances.map((d, i) => ({ x: d / 100, y: multipliers[i] })),
      borderColor: getColor(w),
      backgroundColor: 'transparent',
      pointRadius: 0,
      borderWidth: 2,
      tension: 0.3,
    });
  }
  if (!datasets.length) { section.style.display = 'none'; return; }

  section.style.display = '';
  renderChart('chart-bal-falloff', 'line', { datasets }, {
    scales: {
      x: { ...chartScaleColor(), title: { display: true, text: 'Distance (m)', color: '#9A999E' }, type: 'linear' },
      y: { ...chartScaleColor(), title: { display: true, text: 'Damage Multiplier', color: '#9A999E' }, min: 0, max: 2, ticks: { stepSize: 0.25 } },
    },
    plugins: {
      tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ×${ctx.raw.y.toFixed(3)} @ ${ctx.raw.x}m` } },
    },
  });
}

/* ════════════════════════════════════════════════════════════════
   TAB 4: SIMULATION
   ════════════════════════════════════════════════════════════════ */
/* renderSimChartFilters removed — now handled by renderInlineFilters with opts */

function renderSimulation() {
  if (!state.weapons.length) return;

  if (!state.sim) state.sim = { quality: 0, mods: {} };
  if (!state.sim.mods) state.sim.mods = {};
  if (!state.sim.scenario) state.sim.scenario = { ads: false, moving: false, holster: false, rangeBand: state.settings.defaultRange, headshot: false };
  if (!state.sim.scenario.rangeBand) state.sim.scenario.rangeBand = state.settings.defaultRange;
  if (state.sim.scenario.headshot === undefined) state.sim.scenario.headshot = false;
  if (state.sim.showEstimates === undefined) state.sim.showEstimates = true;

  const simSel = document.getElementById('sim-weapon');
  const prevSimWeapon = simSel.value;
  // Rebuild dropdown from filtered weapons (respects global dev filter + type/mode/rarity filters)
  const simWeapons = state.filtered.length ? state.filtered : state.weapons;
  {
    const prevName = prevSimWeapon;
    const sortByType = document.getElementById('sim-sort-type')?.checked;
    const sortByRarity = document.getElementById('sim-sort-rarity')?.checked;

    if (sortByType) {
      // Group by weapon type with optgroups
      const typeGroups = {};
      const typeOrder = [];
      for (const w of simWeapons) {
        const t = w.WeaponType || 'Other';
        if (!typeGroups[t]) { typeGroups[t] = []; typeOrder.push(t); }
        typeGroups[t].push(w);
      }
      typeOrder.sort();
      for (const t of typeOrder) typeGroups[t].sort((a, b) => displayName(a).localeCompare(displayName(b)));
      let html = '';
      for (const t of typeOrder) {
        html += `<optgroup label="${t}">`;
        for (const w of typeGroups[t]) html += `<option value="${w.Name}"${w.Name === prevName ? ' selected' : ''}>${displayName(w)}</option>`;
        html += '</optgroup>';
      }
      simSel.innerHTML = html;
    } else if (sortByRarity) {
      // Group by rarity with optgroups, ordered Common → Legendary
      const rarityGroups = {};
      const rarityOrder = [];
      for (const w of simWeapons) {
        const r = w.Rarity || '_none';
        if (!rarityGroups[r]) { rarityGroups[r] = []; rarityOrder.push(r); }
        rarityGroups[r].push(w);
      }
      rarityOrder.sort((a, b) => ((RARITY_MAP[a]?.order) || 99) - ((RARITY_MAP[b]?.order) || 99));
      for (const r of rarityOrder) rarityGroups[r].sort((a, b) => displayName(a).localeCompare(displayName(b)));
      let html = '';
      for (const r of rarityOrder) {
        const rm = RARITY_MAP[r];
        const label = rm ? rm.name : 'No Rarity';
        html += `<optgroup label="${label}">`;
        for (const w of rarityGroups[r]) html += `<option value="${w.Name}"${w.Name === prevName ? ' selected' : ''}>${displayName(w)}</option>`;
        html += '</optgroup>';
      }
      simSel.innerHTML = html;
    } else {
      // Default: alphabetical
      const sorted = [...simWeapons].sort((a, b) => displayName(a).localeCompare(displayName(b)));
      simSel.innerHTML = sorted.map(w => `<option value="${w.Name}"${w.Name === prevName ? ' selected' : ''}>${displayName(w)}</option>`).join('');
    }

    [simSel, document.getElementById('sim-accuracy')].forEach(el => { if (el) el.onchange = () => renderSimulation(); });
    // Wire sort checkboxes to re-render (only once — check if already wired)
    const typeCheck = document.getElementById('sim-sort-type');
    const rarityCheck = document.getElementById('sim-sort-rarity');
    if (typeCheck && !typeCheck._wired) {
      typeCheck._wired = true;
      typeCheck.onchange = () => { if (typeCheck.checked && rarityCheck) rarityCheck.checked = false; renderSimulation(); };
    }
    if (rarityCheck && !rarityCheck._wired) {
      rarityCheck._wired = true;
      rarityCheck.onchange = () => { if (rarityCheck.checked && typeCheck) typeCheck.checked = false; renderSimulation(); };
    }
  }

  // Wire scenario toggle buttons (delegate from panel, re-attach each render to stay fresh)
  const scenarioPanel = document.getElementById('sim-scenario-panel');
  if (scenarioPanel) {
    scenarioPanel.querySelectorAll('.scene-btn').forEach(btn => {
      const key = btn.dataset.key, val = btn.dataset.val === 'true';
      btn.classList.toggle('active', state.sim.scenario[key] === val);
      btn.onclick = () => {
        state.sim.scenario[key] = val;
        renderSimulation();
      };
    });
    // Wire headshot rate input + presets
    const hsRateEl = document.getElementById('sim-hs-rate');
    if (hsRateEl) {
      hsRateEl.value = state.settings.headshotHitRate;
      hsRateEl.onchange = () => {
        const v = Math.min(100, Math.max(0, Math.round(+hsRateEl.value || 0)));
        state.settings.headshotHitRate = v;
        hsRateEl.value = v;
        saveSettings();
        renderSimulation();
      };
    }
    const hsPresetRow = document.getElementById('sim-hs-presets');
    if (hsPresetRow) {
      const curHS = state.settings.headshotHitRate;
      let hph = '';
      for (const p of HEADSHOT_PRESETS) {
        hph += `<button class="acc-preset${curHS===p.value?' active':''}" data-hs="${p.value}" title="${p.tip}">${p.label} · ${p.value}%</button>`;
      }
      hsPresetRow.innerHTML = hph;
      hsPresetRow.querySelectorAll('.acc-preset').forEach(btn => {
        btn.onclick = () => {
          state.settings.headshotHitRate = +btn.dataset.hs;
          if (hsRateEl) hsRateEl.value = btn.dataset.hs;
          saveSettings();
          renderSimulation();
        };
      });
    }
  }
  // Wire range band buttons
  const simRangeBtns = document.getElementById('sim-range-btns');
  if (simRangeBtns) {
    simRangeBtns.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.range === state.sim.scenario.rangeBand);
      b.onclick = () => {
        simRangeBtns.querySelectorAll('.seg-btn').forEach(bb => bb.classList.remove('active'));
        b.classList.add('active');
        state.sim.scenario.rangeBand = b.dataset.range;
        renderSimulation();
      };
    });
  }
  // Clear mods when weapon changes
  simSel.onchange = () => {
    if (simSel.value !== prevSimWeapon) state.sim.mods = {};
    renderSimulation();
  };
  // Populate quality toggle
  const simQSeg = document.getElementById('sim-q-seg');
  if (simQSeg) {
    let qh = '';
    for (let qi = 0; qi <= state.maxQ; qi++) qh += `<button class="seg-btn${qi===state.sim.quality?' active':''}" data-q="${qi}">${toRoman(qi)}</button>`;
    simQSeg.innerHTML = qh;
    simQSeg.querySelectorAll('.seg-btn').forEach(b => { b.onclick = () => { state.sim.quality = +b.dataset.q; renderSimulation(); }; });
  }
  // Populate shield selector (respects global dev filter)
  const simShieldSel = document.getElementById('sim-shield');
  if (simShieldSel) {
    const prevShield = simShieldSel.value;
    const visibleShields = state.settings.includeDeveloperOnly ? state.shields : state.shields.filter(s => !s._isDev);
    let sh = '<option value="none">None</option>';
    for (const s of visibleShields) {
      sh += `<option value="${s.Name}"${prevShield === s.Name ? ' selected' : ''}>${s.DisplayName || s.ArmorType}</option>`;
    }
    simShieldSel.innerHTML = sh;
    if (prevShield && visibleShields.some(s => s.Name === prevShield)) simShieldSel.value = prevShield;
    simShieldSel.onchange = () => renderSimulation();
  }

  const hp = getPlayerHP();
  const simAccPct = Math.min(100, Math.max(1, +(document.getElementById('sim-accuracy')?.value) || 75));
  const q = state.sim.quality;
  const w = simWeapons.find(x => x.Name === simSel.value) || simWeapons[0];
  if (!w) return;

  // ── ACCURACY PRESETS ──
  const presetRow = document.getElementById('sim-acc-presets');
  if (presetRow) {
    const curAcc = simAccPct;
    let ph = '';
    for (const p of ACCURACY_PRESETS) {
      ph += `<button class="acc-preset${curAcc===p.value?' active':''}" data-acc="${p.value}" title="${p.tip}">${p.label} · ${p.value}%</button>`;
    }
    // If live hit share is loaded, show weapon-specific button
    const liveHS = getLiveHitShare(w);
    if (liveHS !== null) {
      const hsVal = Math.round(liveHS * 100);
      ph += `<button class="acc-preset${curAcc===hsVal?' active':''}" data-acc="${hsVal}" title="Measured per-projectile hit rate for ${displayName(w)} from live data" style="border-color:rgba(84,200,232,.3)"> Live · ${hsVal}%</button>`;
    }
    presetRow.innerHTML = ph;
    presetRow.querySelectorAll('.acc-preset').forEach(btn => {
      btn.onclick = () => {
        const accEl = document.getElementById('sim-accuracy');
        if (accEl) accEl.value = btn.dataset.acc;
        renderSimulation();
      };
    });
  }
  // ── Live hit rate annotation next to accuracy input ──
  const liveHitrateSpan = document.getElementById('sim-live-hitrate');
  if (liveHitrateSpan) {
    const liveHS = getLiveHitShare(w);
    if (liveHS !== null) {
      liveHitrateSpan.style.display = '';
      liveHitrateSpan.title = 'Measured per-projectile hit rate from live data';
      liveHitrateSpan.textContent = `Live: ${fmt(liveHS*100,1)}% hit rate`;
    } else {
      liveHitrateSpan.style.display = 'none';
    }
  }

  // ── WEAPON MODS PANEL ──
  const simModsPanel = document.getElementById('sim-mods-panel');
  const simModsSlots = document.getElementById('sim-mods-slots');
  if (simModsPanel && simModsSlots) {
    if (state.mods.length > 0 && w.ModSlotsList && w.ModSlotsList.length > 0) {
      simModsPanel.style.display = '';
      // Compute uniform dropdown width from longest display name across all slots
      let maxModNameLen = 4; // minimum 'None'
      for (const slot of w.ModSlotsList) {
        const slotMods = state.mods.filter(m => m.ModSlotAsset === slot && (state.settings.includeDeveloperOnly || !m._isDev));
        for (const m of slotMods) {
          const n = (m.DisplayName || m.Name || '').length;
          if (n > maxModNameLen) maxModNameLen = n;
        }
      }
      // ~7.5px per char (monospace-ish), plus padding for select chrome; clamp 100–280px
      const dropdownWidth = Math.min(280, Math.max(100, Math.round(maxModNameLen * 7.5) + 28)) + 'px';
      let simModsHtml = `<div style="display:flex;gap:6px;margin-bottom:8px">
        <button id="sim-mods-reset" class="scene-btn" style="font-size:11px;padding:3px 10px">Reset All</button>
        <button id="sim-mods-random" class="scene-btn" style="font-size:11px;padding:3px 10px">Randomize</button>
      </div>`;
      simModsHtml += '<div style="display:flex;flex-direction:column;gap:6px">';
      for (const slot of w.ModSlotsList) {
        const slotLabel = modSlotLabel(slot);
        const slotMods = state.mods.filter(m => m.ModSlotAsset === slot && (state.settings.includeDeveloperOnly || !m._isDev));
        const selectedMod = state.sim.mods[slot] || '';
        simModsHtml += `<label style="display:flex;flex-direction:column;gap:2px">`;
        simModsHtml += `<span class="sim-label" style="font-size:10px;text-transform:uppercase;letter-spacing:.5px">${slotLabel}</span>`;
        simModsHtml += `<select class="sim-input" data-slot="${slot}" style="width:100%">`;
        simModsHtml += buildModOptions(slotMods, selectedMod);
        simModsHtml += `</select></label>`;
      }
      simModsHtml += '</div>';
      simModsSlots.innerHTML = simModsHtml;
      simModsSlots.querySelectorAll('select[data-slot]').forEach(selEl => {
        selEl.onchange = () => {
          state.sim.mods[selEl.dataset.slot] = selEl.value;
          renderSimulation();
        };
      });
      document.getElementById('sim-mods-reset')?.addEventListener('click', () => {
        for (const slot of w.ModSlotsList) state.sim.mods[slot] = '';
        renderSimulation();
      });
      document.getElementById('sim-mods-random')?.addEventListener('click', () => {
        for (const slot of w.ModSlotsList) {
          const slotMods = state.mods.filter(m => m.ModSlotAsset === slot && (state.settings.includeDeveloperOnly || !m._isDev));
          if (slotMods.length > 0) {
            state.sim.mods[slot] = slotMods[Math.floor(Math.random() * slotMods.length)].Name;
          }
        }
        renderSimulation();
      });
    } else {
      simModsPanel.style.display = '';
      simModsSlots.innerHTML = '<span style="font-size:11px;color:var(--muted);font-style:italic">This firearm has no mod slots</span>';
    }
  }

  // Build effective (modded) weapon for all calculations
  const simActiveMods = resolveActiveMods(state.sim.mods);
  const wEff = buildModdedWeapon(w, simActiveMods);

  // Build "original" weapon (pre-tuning-overrides) for delta comparison
  const wOrig = hasWeaponOverrides(w.Name) ? getOriginalWeapon(w.Name) : null;
  const wOrigEff = wOrig ? buildModdedWeapon(wOrig, simActiveMods) : null;

  // ── Combat Scenario ──
  const scenAds     = state.sim.scenario.ads;
  const scenMoving  = state.sim.scenario.moving;
  const scenHolster = state.sim.scenario.holster;

  // Distance bands → accuracy multipliers (compounds with user accuracy slider)
  const RANGE_BANDS = {
    close:   { label: '0–20 m',   accMult: 1.0,  distCm: 1000  },
    medium:  { label: '20–70 m',  accMult: 0.70, distCm: 4500  },
    long:    { label: '70–150 m', accMult: 0.40, distCm: 11000 },
    extreme: { label: '>150 m',   accMult: 0.20, distCm: 20000 },
  };
  const rangeBand = state.sim.scenario.rangeBand || 'close';
  const rangeDef = RANGE_BANDS[rangeBand] || RANGE_BANDS.close;

  // Update range label with accuracy multiplier
  const simRangeRow = document.getElementById('sim-range-row');
  if (simRangeRow) simRangeRow.style.display = '';
  const simRangeLabel = document.getElementById('sim-range-label');
  if (simRangeLabel) {
    simRangeLabel.textContent = rangeDef.accMult < 1 ? `${Math.round(rangeDef.accMult * 100)}% accuracy` : 'No penalty';
  }

  // ── Accuracy: mod bonus + scenario penalty compound on the user slider ──
  // Estimate from compound recoil + dispersion improvement factors (labelled as estimate in UI)
  const pureModBonusPct = computeModAccuracyBonus(simActiveMods, { ads: scenAds });
  let movingPenaltyPct = 0;
  if (scenMoving) {
    // Fixed -15% base moving penalty; VelocDisp mods scale it up or down
    let veloFactor = 1;
    for (const mod of simActiveMods) veloFactor *= (mod.VelocDisp_AddMult ?? 1) * (mod.VelocDisp_Mult ?? 1);
    movingPenaltyPct = -15 * veloFactor;
  }
  const modAccBonusPct  = pureModBonusPct + movingPenaltyPct;
  // Distance multiplier compounds with base accuracy + mod bonuses
  const preRangeAccPct  = Math.min(100, Math.max(1, simAccPct + modAccBonusPct));
  const effectiveAccPct = Math.min(100, Math.max(1, preRangeAccPct * rangeDef.accMult));
  const effectiveAcc    = effectiveAccPct / 100;
  const wFinal = wEff;

  // Use the simulation-local shield selector (not the global activeShield)
  const simShieldName = simShieldSel ? simShieldSel.value : 'none';
  const simShield = simShieldName !== 'none' ? state.shields.find(s => s.Name === simShieldName) || null : null;
  const simSS = simShield ? getShieldStats(simShield, q) : null;

  // ── Damage falloff: create sim-local weapon copy with adjusted damage ──
  const falloffMult = getFalloffMultiplier(wFinal, rangeDef.distCm);
  let wSim = wFinal;
  if (falloffMult < 1.0) {
    wSim = Object.assign({}, wFinal);
    wSim.BaseDamage = wFinal.BaseDamage * falloffMult;
    if (wSim.qualityTiers) {
      wSim.qualityTiers = wSim.qualityTiers.map(t => ({ ...t, damage: t.damage * falloffMult }));
    }
  }

  const s = getStats(wSim, q), proj = wSim.ProjectilesPerShot || 1, dmgShot = s.damage * proj;
  const critMult = getCritMult(wSim);
  const hsDmgShot = dmgShot * critMult;

  // All calculations use blended damage (body + headshot weighted by headshot rate setting)
  const shotsToKill = simSS ? calcShotsToKill(wSim, hp, simSS.totalHP, simSS.mitigation, q) : calcBodySTK(wSim, hp, q);
  const ttkMechanical = simSS ? calcShieldedTTK(wSim, hp, simSS.totalHP, simSS.mitigation, q) : calcTTK(wSim, hp, q);

  const totalDmgToKill = calcTotalDmgToKill(hp, simSS?.totalHP ?? 0, simSS?.mitigation ?? 0);
  const sustainedDPS = calcSustainedDPS(wSim, q);
  const sTTK = calcSustainedTTK(wSim, hp, simSS?.totalHP ?? 0, simSS?.mitigation ?? 0, q);

  // Accuracy-adjusted display values
  const firedToKill = effectiveAcc < 1 ? Math.ceil(shotsToKill / effectiveAcc) : shotsToKill;
  const dmgPerMag = calcDmgPerMag(wSim, q) * effectiveAcc;
  const killsPerMag = totalDmgToKill > 0 ? Math.floor(dmgPerMag / totalDmgToKill) : 0;
  const lifetime = wSim.BaseBurnRate > 0 ? (1 / wSim.BaseBurnRate) : Infinity;

  // TTK / Sustained TTK scale inversely with accuracy
  const ttkD  = ttkMechanical / effectiveAcc;
  const sTTKD = sTTK / effectiveAcc;

  const fmtTTK = v => v < Infinity && v > 0 ? fmt(v,2)+'s' : '∞';
  const hsRatePct = state.settings.headshotHitRate;
  const hsNote = hsRatePct > 0 ? `${hsRatePct}% headshot rate` : '';

  // Headshot advantage (for DPS section)
  const hsAdv = simSS ? calcHeadshotAdvantage(wSim, q, simSS.totalHP, simSS.mitigation) : calcHeadshotAdvantage(wSim, q, 0, 0);

  // ── Pre-override (original) metrics for delta display ──
  let origDPS = null, origSDPS = null, origTTK = null, origSTTK = null, origDmgMag = null, origSTK = null;
  let origTheoSTTK = null;
  if (wOrigEff) {
    let wOrigSim = wOrigEff;
    if (falloffMult < 1) {
      wOrigSim = Object.assign({}, wOrigEff);
      wOrigSim.BaseDamage = wOrigEff.BaseDamage * falloffMult;
      if (wOrigSim.qualityTiers) wOrigSim.qualityTiers = wOrigSim.qualityTiers.map(t => ({ ...t, damage: t.damage * falloffMult }));
    }
    origDPS    = calcDPS(wOrigSim, q) * effectiveAcc;
    origSDPS   = calcSustainedDPS(wOrigSim, q) * effectiveAcc;
    origTTK    = (simSS ? calcShieldedTTK(wOrigSim, hp, simSS.totalHP, simSS.mitigation, q) : calcTTK(wOrigSim, hp, q)) / effectiveAcc;
    origSTTK   = calcSustainedTTK(wOrigSim, hp, simSS?.totalHP ?? 0, simSS?.mitigation ?? 0, q) / effectiveAcc;
    origDmgMag = calcDmgPerMag(wOrigSim, q) * effectiveAcc;
    origSTK    = simSS ? calcShotsToKill(wOrigSim, hp, simSS.totalHP, simSS.mitigation, q) : calcBodySTK(wOrigSim, hp, q);
    const oAcc = calcWeaponInherentAccuracy(wOrigSim, { ads: scenAds });
    const oMechTTK = simSS ? calcShieldedTTK(wOrigSim, hp, simSS.totalHP, simSS.mitigation, q) : calcTTK(wOrigSim, hp, q);
    origTheoSTTK = oMechTTK < Infinity && oAcc > 0 ? (calcSustainedTTK(wOrigSim, hp, simSS?.totalHP ?? 0, simSS?.mitigation ?? 0, q) / oAcc) : Infinity;
  }

  // ── Stat progression pipelines (Base QI → Selected Quality → With Mods) ──
  // Pure weapon stats only — no accuracy, range, or scenario multipliers
  const qRomanMap = ['Tier I','Tier II','Tier III','Tier IV','Tier V'];
  const qLabel = qRomanMap[q] || `Tier ${q+1}`;
  const pipeModCount = simActiveMods.length;           // total mods equipped (label for ♦N node)
  const dpsPipe  = buildPipeline(calcDPS(w,0), calcDPS(w,q), calcDPS(wSim,q),
    { higherBetter:true,  fmtFn:v=>fmt(v,1), modCount:pipeModCount, qLabel });
  const sdpsPipe = buildPipeline(calcSustainedDPS(w,0), calcSustainedDPS(w,q), calcSustainedDPS(wSim,q),
    { higherBetter:true,  fmtFn:v=>fmt(v,1), modCount:pipeModCount, qLabel });
  // TTK base/mid: use same headshot mode as current display, no shield modifier
  // TTK pipeline uses blended damage (headshot rate already factored in via getBlendedDamagePerShot)
  const ttkRaw0  = calcTTK(w, hp, 0);
  const ttkRawQ  = calcTTK(w, hp, q);
  const ttkRawF  = calcTTK(wSim, hp, q);
  const ttkPipe  = buildPipeline(ttkRaw0, ttkRawQ, ttkRawF,
    { higherBetter:false, fmtFn:fmtTTK, modCount:pipeModCount, qLabel });
  const dmgMPipe = buildPipeline(calcDmgPerMag(w,0), calcDmgPerMag(w,q), calcDmgPerMag(wSim,q),
    { higherBetter:true,  fmtFn:v=>fmt(v,0), modCount:pipeModCount, qLabel });

  // ── Live data annotation on Sustained TTK card only (live TTK data is sustained) ──
  let liveSTTKAnn = null;
  const ttkMech = calcTTK(w, hp, 0); // Q0 mechanical TTK for estimation
  if (state.liveData.loaded && state.liveData.pvpTTK) {
    const liveInfo = getLiveTTK(w);
    if (liveInfo && sTTKD > 0 && sTTKD < Infinity) {
      liveSTTKAnn = { liveValue: fmtTTK(liveInfo.latest), liveLabel: 'Live', ratio: liveInfo.latest / sTTKD, sparkHtml: sparkSVG(liveInfo.series) };
    }
  }
  // If no live data loaded, show calibration-based estimates on sustained TTK
  if (!liveSTTKAnn && state.sim.showEstimates && ttkMech > 0 && ttkMech < Infinity) {
    const est = estimateLiveTTK(w, ttkMech);
    if (est) {
      const confDot = est.confidence === 'high' ? 'var(--green)' : est.confidence === 'medium' ? '#F0A040' : 'var(--muted)';
      liveSTTKAnn = {
        liveValue: fmtTTK(est.value),
        liveLabel: `<span class="est-badge" title="Estimated from ${est.source} data (${est.confidence} confidence)"><span style="color:${confDot}">●</span> est</span>`,
        ratio: sTTKD > 0 && sTTKD < Infinity ? est.value / sTTKD : 0,
        sparkHtml: '',
      };
    }
  }

  let cardsHtml =
    statCard('Burst DPS', fmt(calcDPS(wSim,q) * effectiveAcc, 1), hsNote, 'Damage per second while actively firing, ignoring reload time. Full-auto: damage × RPM ÷ 60. Burst/bolt: burst damage ÷ burst window duration.', 'DPS', dpsPipe, null,
      origDPS != null ? fmtDelta(calcDPS(wSim,q)*effectiveAcc, origDPS, { higherBetter: true }) : null) +
    statCard('Sustained DPS', fmt(sustainedDPS * effectiveAcc, 1), '', 'Magazine damage ÷ (fire duration + reload time). Reflects real-world average output across full magazine cycles.', 'DPS', sdpsPipe, null,
      origSDPS != null ? fmtDelta(sustainedDPS*effectiveAcc, origSDPS, { higherBetter: true }) : null) +
    (critMult > 1 ? statCard('Headshot DMG', fmt(hsDmgShot, 1), `${fmt(critMult,1)}x mult · ${fmt(hsAdv,1)}% faster kill`, '', 'DPS') : '') +
    statCard('TTK', fmtTTK(ttkD), hsNote, 'Time from first shot to kill shot, assuming all shots connect and no reload is needed. Burst/bolt accounts for inter-burst cooldown gaps.', 'Mechanical', ttkPipe, null,
      origTTK != null ? fmtDelta(ttkD, origTTK, { higherBetter: false, dp: 2, suffix: 's' }) : null) +
    statCard('Sustained TTK', fmtTTK(sTTKD), '', 'Target HP ÷ Sustained DPS. Amortizes reload time into the kill — shows realistic TTK when a reload may be needed mid-engagement.', 'Mechanical', null, null,
      origSTTK != null ? fmtDelta(sTTKD, origSTTK, { higherBetter: false, dp: 2, suffix: 's' }) : null) +
    (() => {
      const wAcc = calcWeaponInherentAccuracy(wSim, { ads: scenAds });
      const theoTTK = ttkD < Infinity && wAcc > 0 ? ttkD / wAcc : Infinity;
      const theoSTTK = sTTKD < Infinity && wAcc > 0 ? sTTKD / wAcc : Infinity;
      const accPctStr = fmt(wAcc * 100, 0) + '% weapon accuracy';
      // Live/estimated comparison for Theoretical TTK — ratio against theoSTTK
      let liveTheoAnn = null;
      if (state.liveData.loaded && state.liveData.pvpTTK) {
        const liveInfo = getLiveTTK(w);
        if (liveInfo && theoSTTK > 0 && theoSTTK < Infinity) {
          liveTheoAnn = { liveValue: fmtTTK(liveInfo.latest), liveLabel: 'Live', ratio: liveInfo.latest / theoSTTK, sparkHtml: sparkSVG(liveInfo.series) };
        }
      }
      if (!liveTheoAnn && state.sim.showEstimates && ttkMech > 0 && ttkMech < Infinity) {
        const est = estimateLiveTTK(w, ttkMech);
        if (est && theoSTTK > 0 && theoSTTK < Infinity) {
          const confDot = est.confidence === 'high' ? 'var(--green)' : est.confidence === 'medium' ? '#F0A040' : 'var(--muted)';
          liveTheoAnn = {
            liveValue: fmtTTK(est.value),
            liveLabel: `<span class="est-badge" title="Estimated from ${est.source} data (${est.confidence} confidence)"><span style="color:${confDot}">●</span> est</span>`,
            ratio: est.value / theoSTTK,
            sparkHtml: '',
          };
        }
      }
      return statCard('Theoretical TTK', fmtTTK(theoSTTK), accPctStr, 'The most realistic kill time estimate — combines mechanical TTK, reload downtime, and weapon controllability (recoil, dispersion, ADS, and equipped mod effects). Attempts to simulate TTK with all known factors.', 'Theoretical', null, liveTheoAnn,
        origTheoSTTK != null ? fmtDelta(theoSTTK, origTheoSTTK, { higherBetter: false, dp: 2, suffix: 's' }) : null);
    })() +
    statCard('Dmg/Mag', fmt(calcDmgPerMag(wSim,q),0), '', '', 'TTK', dmgMPipe, null,
      origDmgMag != null ? fmtDelta(calcDmgPerMag(wSim,q)*effectiveAcc, origDmgMag, { higherBetter: true, dp: 0 }) : null) +
    statCard('Shots to Kill', firedToKill === Infinity ? '∞' : firedToKill,
      `${killsPerMag} kills/mag`, '', 'TTK', null, null,
      origSTK != null ? fmtDelta(firedToKill, effectiveAcc < 1 ? Math.ceil(origSTK/effectiveAcc) : origSTK, { higherBetter: false, dp: 0 }) : null);

  if (simSS) {
    const shieldBreakShots = calcShotsToKill(wSim, Infinity, simSS.totalHP, simSS.mitigation, q);
    const shieldBreakTime = calcShieldedTTK(wSim, Infinity, simSS.totalHP, simSS.mitigation, q);
    cardsHtml +=
      statCard('Shield Break', shieldBreakShots === Infinity ? '∞' : `${shieldBreakShots} shots`, fmt(shieldBreakTime, 2) + 's (no HS bonus)', '', 'Shield') +
      statCard('Effective DPS', fmt(calcEffectiveDPS(wSim, hp, simSS.totalHP, simSS.mitigation, q), 1), 'total dmg / TTK', '', 'Shield');
  }
  // ── Scenario-specific extra cards ──
  // Draw + Fire TTK: equip time added to fire TTK (when "From Holster" is active)
  if (scenHolster) {
    const equipT = getStats(wSim, q).equipTime || 0;
    const drawFireTTK = ttkD + equipT;
    cardsHtml += statCard('Draw + Fire TTK', fmtTTK(drawFireTTK), `equip ${fmt(equipT,2)}s + fire ${fmtTTK(ttkD)}`, 'Total time from weapon holstered to kill shot.', 'TTK');
  }
  // ADS Speed modifier card: shown when ADS scenario and mods are equipped
  if (scenAds && simActiveMods.length > 0) {
    let adsSpeedMod = 1;
    for (const m of simActiveMods) adsSpeedMod *= (m.ZoomSpeed_AddMult ?? 1) * (m.ZoomSpeed_Mult ?? 1);
    if (Math.abs(adsSpeedMod - 1) >= 0.001) {
      cardsHtml += statCard('ADS Speed', `×${fmt(adsSpeedMod, 2)}`, adsSpeedMod > 1 ? 'faster' : 'slower', 'Combined mod effect on aim-down-sights speed (ZoomSpeed multipliers).', 'Handle');
    }
  }
  // Distance accuracy card: shown when not at close range
  if (rangeDef.accMult < 1) {
    cardsHtml += statCard('Distance Penalty', `×${fmt(rangeDef.accMult * 100, 0)}%`, `${rangeBand} range (${rangeDef.label})`, 'Accuracy multiplier at this engagement distance. Reduces effective hit rate, lowering DPS and increasing TTK.', 'Range');
  }
  // Damage falloff card: shown when falloff reduces damage at this range
  if (falloffMult < 1.0) {
    cardsHtml += statCard('Damage Falloff', `×${fmt(falloffMult * 100, 0)}%`,
      `${fmt(rangeDef.distCm / 100, 0)}m (${rangeBand})`,
      'Damage multiplier from the weapon\'s falloff curve at this engagement distance. Reduces per-shot damage.',
      'Range');
  }
  // Combined range card: both accuracy and falloff active
  if (rangeDef.accMult < 1 && falloffMult < 1) {
    const combined = rangeDef.accMult * falloffMult;
    cardsHtml += statCard('Combined Range', `×${fmt(combined * 100, 0)}%`,
      `acc ${fmt(rangeDef.accMult * 100, 0)}% × falloff ${fmt(falloffMult * 100, 0)}%`,
      'Combined effect of distance accuracy penalty and damage falloff curve.',
      'Range');
  }

  // ── Live Data Indicator (compact, next to weapon dropdown) ──
  const liveInd = document.getElementById('sim-live-indicator');
  if (liveInd) {
    if (state.liveData.loaded && state.liveData.pvpTTK) {
      const liveKey = matchLiveWeapon(w);
      liveInd.style.display = '';
      liveInd.innerHTML = liveKey
        ? `<span style="color:var(--green)"> Live (${state.liveData.pvpTTK.dayCount}d)</span>`
        : `<span style="color:var(--muted)"> No match</span>`;
    } else if (state.sim.showEstimates) {
      liveInd.style.display = '';
      liveInd.innerHTML = `<span style="color:rgba(240,160,64,.9)"> Estimated</span>`;
    } else {
      liveInd.style.display = 'none';
    }
  }

  // ── Estimates Toggle ──
  let estToggle = document.getElementById('sim-show-estimates');
  if (!estToggle) {
    // Insert toggle after accuracy presets row
    const presetRowEl = document.getElementById('sim-acc-presets');
    if (presetRowEl) {
      const toggleWrap = document.createElement('label');
      toggleWrap.style.cssText = 'font-size:11px;color:var(--muted);display:flex;align-items:center;gap:5px;margin-top:6px;cursor:pointer';
      toggleWrap.innerHTML = `<input type="checkbox" id="sim-show-estimates" ${state.sim.showEstimates ? 'checked' : ''} style="accent-color:var(--accent)"> Show estimated live performance`;
      presetRowEl.parentNode.insertBefore(toggleWrap, presetRowEl.nextSibling);
      estToggle = document.getElementById('sim-show-estimates');
    }
  }
  if (estToggle) {
    estToggle.checked = state.sim.showEstimates;
    estToggle.onchange = () => { state.sim.showEstimates = estToggle.checked; renderSimulation(); };
  }

  document.getElementById('sim-cards').innerHTML = cardsHtml;

  // ── Stat Progression Panel (always visible — shows placeholder when no mods/quality) ──
  const simProgPanelEl = document.getElementById('sim-prog-panel');
  if (simProgPanelEl) {
    // Delta formatter: colored span showing % change, or '—' if negligible / non-finite
    const progDelta = (a, b, hb) => {
      if (a == null || b == null || !isFinite(a) || !isFinite(b) || a === 0) return '<span class="prog-delta-neu">—</span>';
      const d = b - a;
      if (Math.abs(d / a) < 0.001) return '<span class="prog-delta-neu">—</span>';
      const better = hb ? d > 0 : d < 0;
      const cls = better ? 'prog-delta-pos' : 'prog-delta-neg';
      return `<span class="${cls}">${d > 0 ? '+' : ''}${fmt((d / Math.abs(a)) * 100, 1)}%</span>`;
    };
    // Pre-compute stats at each stage (stage 0: QI no-mods, stage 1: Qn no-mods, stage 2: Qn modded)
    // NO accuracy/range/scenario multipliers — this panel is purely Quality + Mods
    const stW0 = getStats(w, 0);
    const stWq = getStats(w, q);
    const stFq = getStats(wSim, q);
    const proj = w.ProjectilesPerShot || 1;
    const projF = wSim.ProjectilesPerShot || 1;
    const lifeBase = w.BaseBurnRate > 0      ? 1 / w.BaseBurnRate      : null;
    const lifeFin  = wSim.BaseBurnRate > 0 ? 1 / wSim.BaseBurnRate : null;
    // Raw TTK (no accuracy) for progression: mechanical shots / fire-rate timing only
    const progTTK0 = calcTTK(w, hp, 0);
    const progTTKq = calcTTK(w, hp, q);
    const progTTKf = calcTTK(wSim, hp, q);
    const progRows = [
      // ── Performance ──
      { label:'Burst DPS',     base:calcDPS(w,0),             mid:calcDPS(w,q),             final:calcDPS(wSim,q),             hb:true,  fmtV:v=>fmt(v,1)        },
      { label:'Sustained DPS', base:calcSustainedDPS(w,0),    mid:calcSustainedDPS(w,q),    final:calcSustainedDPS(wSim,q),    hb:true,  fmtV:v=>fmt(v,1)        },
      { label:'TTK',           base:progTTK0,                 mid:progTTKq,                 final:progTTKf,                      hb:false, fmtV:fmtTTK             },
      { label:'Sustained TTK', base:calcSustainedTTK(w,hp,0,0,0), mid:calcSustainedTTK(w,hp,0,0,q), final:calcSustainedTTK(wSim,hp,0,0,q), hb:false, fmtV:fmtTTK },
      { label:'Dmg / Mag',     base:calcDmgPerMag(w,0),       mid:calcDmgPerMag(w,q),       final:calcDmgPerMag(wSim,q),       hb:true,  fmtV:v=>fmt(v,0)        },
      // ── Weapon Stats ──
      { label:'Dmg / Shot',    base:stW0.damage*proj,         mid:stWq.damage*proj,         final:stFq.damage*projF,             hb:true,  fmtV:v=>fmt(v,2)        },
      { label:'Fire Rate',     base:stW0.fireRate,            mid:stWq.fireRate,            final:stFq.fireRate,                 hb:true,  fmtV:v=>fmt(v,0)+' RPM' },
      { label:'Mag Size',      base:stW0.clipSize,            mid:stWq.clipSize,            final:stFq.clipSize,                 hb:true,  fmtV:v=>fmt(v,0)        },
      { label:'Reload Time',   base:stW0.reloadTime,          mid:stWq.reloadTime,          final:stFq.reloadTime,               hb:false, fmtV:v=>fmt(v,2)+'s'   },
      { label:'Cooldown',      base:stW0.cooldownTime,        mid:stWq.cooldownTime,        final:stFq.cooldownTime,             hb:false, fmtV:v=>fmt(v,3)+'s'   },
      // ── Handling ──
      { label:'Equip Time',    base:stW0.equipTime,           mid:stWq.equipTime,           final:stFq.equipTime,                hb:false, fmtV:v=>fmt(v,2)+'s'   },
      { label:'Unequip Time',  base:stW0.unequipTime,         mid:stWq.unequipTime,         final:stFq.unequipTime,              hb:false, fmtV:v=>fmt(v,2)+'s'   },
      { label:'ADS Speed',     base:1,                        mid:1,                        final:(() => { let v=1; for(const m of simActiveMods) v *= (m.ZoomSpeed_AddMult??1)*(m.ZoomSpeed_Mult??1); return v; })(), hb:true, fmtV:v=>fmt(v,2)+'x' },
      { label:'Weapon Life',   base:lifeBase,                 mid:lifeBase,                 final:lifeFin,                       hb:true,  fmtV:v=>v!=null?fmt(v,0)+' shots':'∞' },
    ];
    const hasQStage = q > 0;
    const hasMods   = simActiveMods.length > 0;
    const hasDeltas = hasQStage || hasMods;
    // Build subtitle
    const progSubtitle = !hasDeltas
      ? 'Select upgrade tier or equip mods to see progression'
      : hasQStage
        ? `Base (Tier I, no mods) → ${qLabel}${hasMods ? ' → Final (with mods)' : ' (no mods)'}`
        : `Base (Tier I, no mods) → Final (with mods)`;
    // Table: always shown — when no deltas, show all rows with base values and '—' placeholders
    const qHdrLabel = hasQStage ? `${qLabel} Δ` : 'Tier I Δ';
    let tableHtml = `<table class="prog-table" style="table-layout:fixed;width:100%">
      <thead><tr><th style="width:30%">Stat</th><th style="width:22%">Base (Tier I)</th><th style="width:16%">${qHdrLabel}</th><th style="width:16%">Mods Δ</th><th style="width:16%">Net Δ</th></tr></thead><tbody>`;
    const groups = [
      { header:'Performance', rows: progRows.slice(0,5) },
      { header:'Weapon Stats', rows: progRows.slice(5,10) },
      { header:'Handling',    rows: progRows.slice(10) },
    ];
    const dash = '<span class="prog-delta-neu">—</span>';
    for (const g of groups) {
      // When deltas exist, only show rows that changed; when baseline, show all valid rows
      const activeRows = hasDeltas
        ? g.rows.filter(r => {
            if (r.base == null || r.final == null || !isFinite(r.base)) return false;
            const qd = r.base !== 0 ? Math.abs((r.mid  - r.base) / r.base) : 0;
            const md = r.mid  !== 0 ? Math.abs((r.final - r.mid)  / r.mid)  : 0;
            return qd >= 0.001 || md >= 0.001;
          })
        : g.rows.filter(r => r.base != null && isFinite(r.base));
      if (!activeRows.length) continue;
      tableHtml += `<tr><td colspan="5" style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;color:var(--muted);padding:8px 0 3px">${g.header}</td></tr>`;
      for (const r of activeRows) {
        const baseStr = r.base != null && isFinite(r.base) ? r.fmtV(r.base) : '∞';
        if (hasDeltas) {
          tableHtml += `<tr><td>${r.label}</td><td>${baseStr}</td><td>${progDelta(r.base,r.mid,r.hb)}</td><td>${progDelta(r.mid,r.final,r.hb)}</td><td>${progDelta(r.base,r.final,r.hb)}</td></tr>`;
        } else {
          tableHtml += `<tr><td>${r.label}</td><td>${baseStr}</td><td>${dash}</td><td>${dash}</td><td>${dash}</td></tr>`;
        }
      }
    }
    tableHtml += '</tbody></table>';
    simProgPanelEl.innerHTML = `<h3>Stat Progression</h3>
      <div style="font-size:11px;color:var(--muted);margin-top:-6px;margin-bottom:10px">${progSubtitle}</div>
      ${tableHtml}`;
  }

  // ── Active Mod Effects Panel ──
  const simModEffectsEl = document.getElementById('sim-mod-effects');
  if (simModEffectsEl) {
    const SIM_MOD_STAT_INFO = [
      // Combat
      { label: 'Damage',          addKey: 'Dmg_Add',                 amKey: 'Dmg_AddMult',                mKey: 'Dmg_Mult',                higherBetter: true  },
      { label: 'Crit Mult',       addKey: 'CritDmgMult_Add',         amKey: 'CritDmgMult_AddMult',        mKey: 'CritDmgMult_Mult',        higherBetter: true  },
      { label: 'Fire Rate',       addKey: 'FireRate_Add',             amKey: 'FireRate_AddMult',           mKey: 'FireRate_Mult',           higherBetter: true  },
      { label: 'Mag Size',        addKey: 'ClipSize_Add',             amKey: 'ClipSize_AddMult',           mKey: 'ClipSize_Mult',           higherBetter: true  },
      { label: 'Reload Time',     addKey: 'ReloadTime_Add',           amKey: 'ReloadTime_AddMult',         mKey: 'ReloadTime_Mult',         higherBetter: false },
      { label: 'Cooldown',        addKey: 'CooldownTime_Add',         amKey: 'CooldownTime_AddMult',       mKey: 'CooldownTime_Mult',       higherBetter: false },
      { label: 'Burn Rate',       addKey: 'BurnRate_Add',             amKey: 'BurnRate_AddMult',           mKey: 'BurnRate_Mult',           higherBetter: false },
      // Recoil
      { label: 'H-Recoil',        addKey: 'HorizRecoil_Add',          amKey: 'HorizRecoil_AddMult',        mKey: 'HorizRecoil_Mult',        higherBetter: false },
      { label: 'V-Recoil',        addKey: 'VertRecoil_Add',           amKey: 'VertRecoil_AddMult',         mKey: 'VertRecoil_Mult',         higherBetter: false },
      { label: 'Recoil Recov',    addKey: 'RecoilRecov_Add',          amKey: 'RecoilRecov_AddMult',        mKey: 'RecoilRecov_Mult',        higherBetter: false },
      { label: 'ADS Recoil',      addKey: 'ZoomRecoilGain_Add',       amKey: 'ZoomRecoilGain_AddMult',     mKey: 'ZoomRecoilGain_Mult',     higherBetter: false },
      { label: 'ADS Recov Scale', addKey: 'ZoomRecoilRecovScale_Add', amKey: 'ZoomRecoilRecovScale_AddMult',mKey: 'ZoomRecoilRecovScale_Mult',higherBetter: false },
      { label: 'Recoil Delay',    addKey: 'RecoilRecovDelay_Add',     amKey: 'RecoilRecovDelay_AddMult',   mKey: 'RecoilRecovDelay_Mult',   higherBetter: false },
      // Spread
      { label: 'Base Spread',     addKey: 'BaseDisp_Add',             amKey: 'BaseDisp_AddMult',           mKey: 'BaseDisp_Mult',           higherBetter: false },
      { label: 'Spread Gain',     addKey: 'DispGain_Add',             amKey: 'DispGain_AddMult',           mKey: 'DispGain_Mult',           higherBetter: false },
      { label: 'Max Spread',      addKey: 'DispMax_Add',              amKey: 'DispMax_AddMult',            mKey: 'DispMax_Mult',            higherBetter: false },
      { label: 'Spread Recov',    addKey: 'DispRecovSpeed_Add',       amKey: 'DispRecovSpeed_AddMult',     mKey: 'DispRecovSpeed_Mult',     higherBetter: true  },
      { label: 'Move Spread',     addKey: 'VelocDisp_Add',            amKey: 'VelocDisp_AddMult',          mKey: 'VelocDisp_Mult',          higherBetter: false },
      { label: 'Move Spread Rcv', addKey: 'VelocDispRecov_Add',       amKey: 'VelocDispRecov_AddMult',     mKey: 'VelocDispRecov_Mult',     higherBetter: true  },
      { label: 'ADS Spread',      addKey: 'ZoomDispScale_Add',        amKey: 'ZoomDispScale_AddMult',      mKey: 'ZoomDispScale_Mult',      higherBetter: false },
      { label: 'ADS Spread Rcv',  addKey: 'ZoomDispRecovScale_Add',   amKey: 'ZoomDispRecovScale_AddMult', mKey: 'ZoomDispRecovScale_Mult', higherBetter: false },
      // Timing
      { label: 'Equip Time',      addKey: 'EquipTime_Add',            amKey: 'EquipTime_AddMult',          mKey: 'EquipTime_Mult',          higherBetter: false },
      { label: 'Unequip Time',    addKey: 'UnequipTime_Add',          amKey: 'UnequipTime_AddMult',        mKey: 'UnequipTime_Mult',        higherBetter: false },
      { label: 'ADS Speed',       addKey: 'ZoomSpeed_Add',            amKey: 'ZoomSpeed_AddMult',          mKey: 'ZoomSpeed_Mult',          higherBetter: true  },
      // Projectile / range
      { label: 'Proj Speed',      addKey: 'LaunchSpeed_Add',          amKey: 'LaunchSpeed_AddMult',        mKey: 'LaunchSpeed_Mult',        higherBetter: true  },
      { label: 'Falloff Range',   addKey: 'FalloffDist_Add',          amKey: 'FalloffDist_AddMult',        mKey: 'FalloffDist_Mult',        higherBetter: true  },
      // Misc
      { label: 'Loop Reload',     addKey: 'LoopReloadAmt_Add',        amKey: 'LoopReloadAmt_AddMult',      mKey: 'LoopReloadAmt_Mult',      higherBetter: true  },
      // FiringNoiseAI_dB handled separately (plain float, not a 3-value modifier)
    ];

    // CSS for shared column cells — defined once, applied via inline style strings
    const LABEL_CELL = `style="min-width:100px;flex-shrink:0;padding:4px 12px 4px 0;color:var(--muted);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.3px;white-space:nowrap"`;
    const VALUE_CELL = `style="padding:4px 0;font-size:12px;font-weight:500"`;

    let meh = `<h3>Active Mod Effects</h3>`;
    meh += `<div style="margin-top:10px">`;

    if (simActiveMods.length === 0) {
      meh += `<p style="color:var(--muted);font-size:12px;margin:0;padding:6px 0">No mods selected — choose weapon mods in the Weapon Mods section above to see their effects here.</p>`;
    } else {
      for (const mod of simActiveMods) {
        const slotAsset = Object.entries(state.sim.mods).find(([,v]) => v === mod.Name)?.[0] || '';
        const slotLabel = modSlotLabel(slotAsset);
        const modName = mod.DisplayName || mod.Name;

        // Slot type label above mod name
        meh += `<div style="display:flex;flex-direction:column;gap:2px;padding:8px 0 2px;border-top:1px solid var(--border)">`;
        if (slotLabel) meh += `<span style="font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.4px;font-weight:600">${slotLabel}</span>`;
        meh += `<span style="font-weight:600;font-size:13px;color:var(--text)">${modName}</span>`;
        meh += `</div>`;

        // All stat rows share one flex-column container so cells are visually tabular
        let rows = '';
        let hadEffect = false;
        for (const si of SIM_MOD_STAT_INFO) {
          const add = mod[si.addKey] || 0;
          const am  = (mod[si.amKey] !== undefined && mod[si.amKey] !== null) ? mod[si.amKey] : 1;
          const mul = (mod[si.mKey]  !== undefined && mod[si.mKey]  !== null) ? mod[si.mKey]  : 1;
          if (Math.abs(add) < 0.00001 && Math.abs(am - 1) < 0.00001 && Math.abs(mul - 1) < 0.00001) continue;
          hadEffect = true;
          const parts = [];
          if (Math.abs(add) >= 0.00001) {
            const good = si.higherBetter ? add > 0 : add < 0;
            parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">${add > 0 ? '+' : ''}${fmt(add, 2)}</span>`);
          }
          if (Math.abs(am - 1) >= 0.00001) {
            const pct = (am - 1) * 100;
            const good = si.higherBetter ? pct > 0 : pct < 0;
            parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">${pct > 0 ? '+' : ''}${fmt(pct, 1)}%</span>`);
          }
          if (Math.abs(mul - 1) >= 0.00001) {
            const good = si.higherBetter ? mul > 1 : mul < 1;
            parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">×${fmt(mul, 3)}</span>`);
          }
          rows += `<div style="display:flex;align-items:baseline">` +
                  `<span ${LABEL_CELL}>${si.label}</span>` +
                  `<span ${VALUE_CELL}>${parts.join(' <span style="color:var(--muted);margin:0 1px">·</span> ')}</span>` +
                  `</div>`;
        }
        // FiringNoiseAI_dB — plain float; negative = quieter = better (silencers)
        const noiseVal = mod['FiringNoiseAI_dB'] || 0;
        if (Math.abs(noiseVal) >= 0.00001) {
          hadEffect = true;
          const good = noiseVal < 0;
          rows += `<div style="display:flex;align-items:baseline">` +
                  `<span ${LABEL_CELL}>Sound Level</span>` +
                  `<span ${VALUE_CELL}><span style="color:${good?'var(--green)':'var(--red)'}">` +
                  `${noiseVal > 0 ? '+' : ''}${fmt(noiseVal, 2)} dB</span></span></div>`;
        }

        if (hadEffect) {
          meh += `<div style="display:flex;flex-direction:column;margin-bottom:4px">${rows}</div>`;
        } else {
          meh += `<div style="color:var(--muted);font-size:12px;padding:4px 0 0">No stat changes</div>`;
        }
      }
    }

    meh += `</div>`;
    simModEffectsEl.innerHTML = meh;
  }

  // ── PvP Scenario Comparison Panel ──
  const pvpPanel = document.getElementById('sim-pvp-scenarios');
  if (pvpPanel) {
    if (state.shields.length > 0) {
      pvpPanel.style.display = '';
      const SHIELD_ORDER = { Light: 1, Medium: 2, Heavy: 3 };
      const pvpScenarios = [
        { label: 'No Shield', shieldHP: 0, mitigation: 0, color: 'rgba(125,124,129,0.85)', borderColor: '#9A999E' },
      ];
      const sortedShields = [...state.filteredShields].sort((a,b) => (SHIELD_ORDER[a.ArmorType]||9) - (SHIELD_ORDER[b.ArmorType]||9));
      for (const sh of sortedShields) {
        const ss = getShieldStats(sh, q);
        pvpScenarios.push({
          label: sh.DisplayName || sh.ArmorType,
          shieldHP: ss.totalHP, mitigation: ss.mitigation,
          color: SHIELD_COLORS[sh.ArmorType] || '#888',
          borderColor: SHIELD_COLORS[sh.ArmorType] || '#888',
        });
      }
      const forgColor = v => v >= 2 ? '#00CE7C' : v >= 1.5 ? '#FFC808' : v >= 1 ? '#F0A040' : '#E53E41';
      const fmtV = v => v < Infinity && v > 0 ? fmt(v,2)+'s' : '∞';
      const forgTip = `Magazine size ÷ shots to fire (at ${Math.round(effectiveAccPct)}% effective accuracy). Higher = more room to miss. ≥2 is forgiving, <1 requires a reload.`;
      const cardMinW = '140px';
      const modBadgePart = Math.abs(pureModBonusPct) >= 0.05
        ? ` (mods est. ${pureModBonusPct > 0 ? '+' : ''}${fmt(pureModBonusPct, 1)}%)` : '';
      const accBadge = effectiveAcc < 1 || anyShift
        ? ` <span style="font-size:11px;font-weight:400;color:#F0A040;background:rgba(240,160,64,.12);border:1px solid rgba(240,160,64,.3);border-radius:4px;padding:1px 6px">${Math.round(effectiveAccPct)}% eff acc${modBadgePart}</span>` : '';
      let pvpHtml = `<div class="chart-box" style="padding:12px"><h3>PvP Scenario Comparison${accBadge}</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(${cardMinW},1fr));gap:12px">`;
      for (const sc of pvpScenarios) {
        // All calculations use blended damage (headshot rate already factored in)
        const scTTK = sc.shieldHP > 0 ? calcShieldedTTK(wSim, getPlayerHP(), sc.shieldHP, sc.mitigation, q) : calcTTK(wSim, getPlayerHP(), q);
        const scSTK = sc.shieldHP > 0 ? calcShotsToKill(wSim, getPlayerHP(), sc.shieldHP, sc.mitigation, q) : calcBodySTK(wSim, getPlayerHP(), q);
        const scTTKD = scTTK / effectiveAcc;
        const scSTTK = calcSustainedTTK(wSim, getPlayerHP(), sc.shieldHP, sc.mitigation, q);
        const scSTTKD = scSTTK / effectiveAcc;
        const scWAcc = calcWeaponInherentAccuracy(wSim, { ads: scenAds });
        const scTheoTTK = scSTTKD < Infinity && scWAcc > 0 ? scSTTKD / scWAcc : Infinity;
        const scFire = effectiveAcc < 1 ? Math.ceil(scSTK / effectiveAcc) : scSTK;
        const scForg = scFire > 0 && scFire < Infinity ? s.clipSize / scFire : 0;

        pvpHtml += `<div style="background:rgba(30,30,32,0.8);border:1px solid ${sc.borderColor};border-radius:8px;padding:10px">`;
        pvpHtml += `<div style="font-weight:600;color:${sc.color};font-size:13px;margin-bottom:8px;text-align:center">${sc.label}</div>`;

        {
          const row = (label, val, tip='') =>
            `<div style="font-size:10px;color:#9A999E;margin-top:4px;${tip?'cursor:help':''}" ${tip?`title="${tip}"`:''}>${label}</div>` +
            `<div style="font-size:13px;color:#E7E7E8;font-weight:600;text-align:center">${val}</div>`;
          pvpHtml += `<div style="text-align:center">`;
          pvpHtml += row('TTK', fmtV(scTTKD));
          pvpHtml += row('Sustained TTK', fmtV(scSTTKD));
          pvpHtml += row('Theoretical TTK', fmtV(scTheoTTK));
          pvpHtml += row('Shots to Kill', scFire === Infinity ? '∞' : scFire);
          pvpHtml += `<div style="font-size:10px;color:#9A999E;margin-top:4px;cursor:help" title="${forgTip}">Forgiveness ℹ</div>`;
          pvpHtml += `<div style="font-size:13px;color:${forgColor(scForg)};font-weight:600;text-align:center">${fmt(scForg,1)}×</div>`;
          pvpHtml += `</div>`;
        }

        // ── Magazine Utilization bar (per-scenario) ──
        if (s.clipSize > 0) {
          const magBar = (shots, label, labelColor) => {
            if (shots >= Infinity || shots <= 0) return '';
            const pct = Math.min(100, (shots / s.clipSize) * 100);
            const spare = Math.max(0, s.clipSize - shots);
            const needsReload = shots > s.clipSize;
            const barColor = needsReload ? '#E53E41' : pct <= 50 ? '#00CE7C' : pct <= 75 ? '#FFC808' : '#F0A040';
            const barW = needsReload ? 100 : pct;
            const grayW = needsReload ? 0 : 100 - pct;
            let h = `<div style="flex:1;min-width:0">`;
            h += `<div style="font-size:9px;color:${labelColor};margin-bottom:2px">${label}</div>`;
            h += `<div style="height:6px;background:rgba(80,80,80,0.3);border-radius:3px;overflow:hidden;display:flex">`;
            h += `<div style="width:${barW}%;background:${barColor}"></div>`;
            if (grayW > 0) h += `<div style="width:${grayW}%;background:rgba(125,124,129,0.25)"></div>`;
            h += `</div>`;
            if (needsReload) {
              const reloads = Math.ceil(shots / s.clipSize) - 1;
              h += `<div style="font-size:9px;color:#E53E41;margin-top:2px">${shots}/${s.clipSize} — ${reloads} reload${reloads > 1 ? 's' : ''}</div>`;
            } else {
              h += `<div style="font-size:9px;color:#9A999E;margin-top:2px">${shots}/${s.clipSize} — ${spare} spare</div>`;
            }
            h += `</div>`;
            return h;
          };
          const bodyBar = magBar(scFire, 'Mag Usage', '#9A999E');
          if (bodyBar) {
            pvpHtml += `<div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.06)">`;
            pvpHtml += `<div style="font-size:10px;color:var(--muted);margin-bottom:4px">Mag Utilization</div>`;
            pvpHtml += bodyBar;
            pvpHtml += `</div>`;
          }
        }

        pvpHtml += '</div>';
      }
      pvpHtml += '</div></div>';
      pvpPanel.innerHTML = pvpHtml;
    } else {
      pvpPanel.style.display = 'none';
    }
  }

  // ── Live Data Comparison Section ──
  const liveCompEl = document.getElementById('sim-live-comparison');
  if (liveCompEl) {
    const hasLiveTTK = state.liveData.loaded && state.liveData.pvpTTK;
    const hasEstimates = state.sim.showEstimates;
    if (hasLiveTTK || hasEstimates) {
      liveCompEl.style.display = '';
      let lcHtml = '<div class="chart-box">';
      lcHtml += `<h3> ${hasLiveTTK ? 'Live vs Theoretical' : 'Estimated Live'} Comparison</h3>`;

      // ── Build comparison data for all weapons (respects global dev filter) ──
      const compRows = [];
      for (const cw of simWeapons) {
        const dn = displayName(cw);
        const theoTTK = calcTTK(cw, hp, 0); // Q0 mechanical
        if (theoTTK <= 0 || theoTTK === Infinity) continue;
        const theoDisplay = theoTTK / effectiveAcc;

        let liveTTKVal = null, source = '', trend = null;
        if (hasLiveTTK) {
          const li = getLiveTTK(cw);
          if (li) { liveTTKVal = li.latest; source = 'measured'; trend = li.series; }
        }
        if (liveTTKVal === null && hasEstimates) {
          const est = estimateLiveTTK(cw, theoTTK);
          if (est) { liveTTKVal = est.value; source = est.source; }
        }
        if (liveTTKVal === null) continue;

        const hitShare = getLiveHitShare(cw);
        const dmgRound = state.liveData.damagePerRound ? (state.liveData.damagePerRound[dn] ?? null) : null;
        compRows.push({
          name: dn, type: cw.WeaponType, color: getColor(cw),
          theoTTK: theoDisplay, liveTTK: liveTTKVal, ratio: liveTTKVal / theoDisplay,
          hitShare, dmgRound, source, trend, isCurrent: cw === w,
        });
      }
      compRows.sort((a, b) => a.liveTTK - b.liveTTK);

      // ── Grouped Bar Chart: Theoretical vs Live TTK ──
      lcHtml += '<div style="margin-bottom:16px"><canvas id="chart-live-ttk-compare" style="height:300px"></canvas></div>';

      // ── Comparison Data Table ──
      lcHtml += '<div style="overflow-x:auto"><table class="prog-table" style="width:100%;font-size:11px">';
      lcHtml += '<thead><tr style="border-bottom:1px solid var(--border)">';
      lcHtml += '<th style="text-align:left;padding:4px 8px;color:var(--muted)">Weapon</th>';
      lcHtml += '<th style="text-align:left;padding:4px 8px;color:var(--muted)">Type</th>';
      lcHtml += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Theo. TTK</th>';
      lcHtml += `<th style="text-align:right;padding:4px 8px;color:var(--muted)">${hasLiveTTK ? 'Live' : 'Est.'} TTK</th>`;
      lcHtml += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Ratio</th>';
      if (state.liveData.hitShare) lcHtml += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Hit Rate</th>';
      if (state.liveData.damagePerRound) lcHtml += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Dmg/Rnd</th>';
      if (hasLiveTTK) lcHtml += '<th style="text-align:center;padding:4px 8px;color:var(--muted)">Trend</th>';
      lcHtml += '</tr></thead><tbody>';
      for (const r of compRows) {
        const rc = r.ratio > 5 ? '#f87171' : r.ratio > 2 ? '#F0A040' : 'var(--green)';
        const rowBg = r.isCurrent ? 'background:rgba(255,200,8,.08)' : '';
        const nameStyle = r.isCurrent ? 'font-weight:600;color:var(--accent)' : '';
        lcHtml += `<tr style="${rowBg}">`;
        lcHtml += `<td style="padding:4px 8px;${nameStyle}"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${r.color};margin-right:5px;vertical-align:middle"></span>${r.name}</td>`;
        lcHtml += `<td style="padding:4px 8px;color:var(--muted)">${r.type}</td>`;
        lcHtml += `<td style="padding:4px 8px;text-align:right">${fmt(r.theoTTK, 2)}s</td>`;
        lcHtml += `<td style="padding:4px 8px;text-align:right;font-weight:600">${fmt(r.liveTTK, 2)}s</td>`;
        lcHtml += `<td style="padding:4px 8px;text-align:right;color:${rc};font-weight:600">${fmt(r.ratio, 1)}×</td>`;
        if (state.liveData.hitShare) lcHtml += `<td style="padding:4px 8px;text-align:right">${r.hitShare !== null ? fmt(r.hitShare * 100, 1) + '%' : '—'}</td>`;
        if (state.liveData.damagePerRound) lcHtml += `<td style="padding:4px 8px;text-align:right">${r.dmgRound !== null ? fmt(r.dmgRound, 1) : '—'}</td>`;
        if (hasLiveTTK) lcHtml += `<td style="padding:4px 8px;text-align:center">${r.trend ? sparkSVG(r.trend) : '—'}</td>`;
        lcHtml += '</tr>';
      }
      lcHtml += '</tbody></table></div>';
      lcHtml += '</div>';
      liveCompEl.innerHTML = lcHtml;

      // ── Render Chart.js grouped bar chart ──
      const chartCanvas = document.getElementById('chart-live-ttk-compare');
      if (chartCanvas && compRows.length > 0) {
        const topN = compRows.slice(0, 25); // Show top 25 by live TTK
        renderChart('chart-live-ttk-compare', 'bar', {
          labels: topN.map(r => r.name),
          datasets: [
            {
              label: 'Theoretical TTK',
              data: topN.map(r => r.theoTTK),
              backgroundColor: topN.map(r => r.color.replace('0.85', '0.5')),
              borderColor: topN.map(r => r.color),
              borderWidth: 1,
            },
            {
              label: hasLiveTTK ? 'Live TTK' : 'Estimated Live TTK',
              data: topN.map(r => r.liveTTK),
              backgroundColor: topN.map(() => 'rgba(84,200,232,0.4)'),
              borderColor: topN.map(() => 'rgba(84,200,232,0.85)'),
              borderWidth: 1,
            },
          ],
        }, {
          indexAxis: 'y',
          scales: {
            x: { ...chartScaleColor(), title: { display: true, text: 'TTK (seconds)', color: '#9A999E' } },
            y: { ...chartScaleColor(), ticks: { color: '#9A999E', font: { size: 10 } } },
          },
          plugins: {
            legend: { labels: { color: '#9A999E', font: { size: 11 } } },
            tooltip: {
              callbacks: {
                afterBody: (items) => {
                  const idx = items[0]?.dataIndex;
                  if (idx != null && topN[idx]) return `Ratio: ${fmt(topN[idx].ratio, 1)}×`;
                },
              },
            },
          },
        });
      }
    } else {
      liveCompEl.style.display = 'none';
      liveCompEl.innerHTML = '';
    }
  }

  // ── Encounter Record Panel ──
  const encRecEl = document.getElementById('sim-encounter-record');
  if (encRecEl) {
    const encSum = getEncounterSummary(displayName(w));
    const encData = state.liveData.encounters;
    if (encSum && encData) {
      encRecEl.style.display = '';
      const wn = displayName(w);
      const wnLower = wn.toLowerCase();
      // Find matching key in matchups
      const mKey = Object.keys(encData.matchups).find(k => k.toLowerCase() === wnLower);
      const myMatchups = mKey ? encData.matchups[mKey] : {};
      // Build sorted matchup list (min 50 encounters for reliability)
      const muList = Object.entries(myMatchups)
        .map(([opp, d]) => ({ opp, ...d }))
        .filter(d => d.encounters >= 50)
        .sort((a, b) => b.killShareDiff - a.killShareDiff);

      let eh = '<div class="chart-box">';
      eh += '<h3> Live Encounter Record</h3>';
      // Summary cards row
      const dom = encSum.killedOtherShare, death = encSum.killedShare;
      const kd = death > 0 ? (dom / death) : dom > 0 ? Infinity : 0;
      eh += '<div class="summary-cards" style="margin-bottom:14px">';
      eh += statCard('Encounters', encSum.encounters.toLocaleString(), '', 'Total PvP encounters recorded for this weapon');
      eh += statCard('Kill Rate', fmt(dom * 100, 1) + '%', '', 'Share of encounters where this weapon killed the opponent');
      eh += statCard('Death Rate', fmt(death * 100, 1) + '%', '', 'Share of encounters where the wielder was killed');
      const kdClr = encSum.killShareDiff > 0.05 ? 'var(--green)' : encSum.killShareDiff < -0.05 ? 'var(--red)' : 'var(--muted)';
      eh += statCard('Net Advantage', `<span style="color:${kdClr}">${encSum.killShareDiff > 0 ? '+' : ''}${fmt(encSum.killShareDiff * 100, 1)}%</span>`, '', 'Kill rate minus death rate — positive means this weapon wins more than it loses');
      eh += '</div>';

      // Best & worst matchups (top 3 each)
      if (muList.length >= 2) {
        const best3 = muList.slice(0, 3);
        const worst3 = muList.slice(-3).reverse();
        eh += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px">';
        // Best matchups
        eh += '<div style="background:rgba(0,206,124,.05);border:1px solid rgba(0,206,124,.15);border-radius:6px;padding:10px">';
        eh += '<div style="font-size:11px;font-weight:600;color:var(--green);margin-bottom:6px">Best Matchups</div>';
        for (const m of best3) {
          eh += `<div style="display:flex;justify-content:space-between;font-size:11px;padding:2px 0">`;
          eh += `<span style="color:#E7E7E8">${m.opp}</span>`;
          eh += `<span style="color:var(--green);font-weight:600">+${fmt(m.killShareDiff * 100, 1)}%</span>`;
          eh += `</div>`;
        }
        eh += '</div>';
        // Worst matchups
        eh += '<div style="background:rgba(229,62,65,.05);border:1px solid rgba(229,62,65,.15);border-radius:6px;padding:10px">';
        eh += '<div style="font-size:11px;font-weight:600;color:var(--red);margin-bottom:6px">Worst Matchups</div>';
        for (const m of worst3) {
          const sign = m.killShareDiff > 0 ? '+' : '';
          eh += `<div style="display:flex;justify-content:space-between;font-size:11px;padding:2px 0">`;
          eh += `<span style="color:#E7E7E8">${m.opp}</span>`;
          eh += `<span style="color:var(--red);font-weight:600">${sign}${fmt(m.killShareDiff * 100, 1)}%</span>`;
          eh += `</div>`;
        }
        eh += '</div>';
        eh += '</div>';
      }

      // Full matchup table
      if (muList.length > 0) {
        eh += '<div style="overflow-x:auto"><table class="prog-table" style="width:100%;font-size:11px">';
        eh += '<thead><tr style="border-bottom:1px solid var(--border)">';
        eh += '<th style="text-align:left;padding:4px 8px;color:var(--muted)">Opponent</th>';
        eh += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Encounters</th>';
        eh += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Kill Rate</th>';
        eh += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Death Rate</th>';
        eh += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Kill Δ</th>';
        eh += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Dmg Dealt</th>';
        eh += '<th style="text-align:right;padding:4px 8px;color:var(--muted)">Dmg Taken</th>';
        eh += '</tr></thead><tbody>';
        for (const m of muList) {
          const dClr = m.killShareDiff > 0.05 ? 'var(--green)' : m.killShareDiff < -0.05 ? 'var(--red)' : 'var(--muted)';
          const sign = m.killShareDiff > 0 ? '+' : '';
          eh += '<tr>';
          eh += `<td style="padding:4px 8px;color:#E7E7E8">${m.opp}</td>`;
          eh += `<td style="padding:4px 8px;text-align:right;color:var(--muted)">${m.encounters.toLocaleString()}</td>`;
          eh += `<td style="padding:4px 8px;text-align:right">${fmt(m.killedOtherShare * 100, 1)}%</td>`;
          eh += `<td style="padding:4px 8px;text-align:right">${fmt(m.killedShare * 100, 1)}%</td>`;
          eh += `<td style="padding:4px 8px;text-align:right;color:${dClr};font-weight:600">${sign}${fmt(m.killShareDiff * 100, 1)}%</td>`;
          eh += `<td style="padding:4px 8px;text-align:right">${fmt(m.damageDealtAvg, 1)}</td>`;
          eh += `<td style="padding:4px 8px;text-align:right">${fmt(m.damageTakenAvg, 1)}</td>`;
          eh += '</tr>';
        }
        eh += '</tbody></table></div>';
      }

      eh += '</div>';
      encRecEl.innerHTML = eh;
    } else {
      encRecEl.style.display = 'none';
      encRecEl.innerHTML = '';
    }
  }

  // ── Magazine Utilization Visual (standalone — hidden when PvP scenarios provide per-card bars) ──
  const magUtilEl = document.getElementById('sim-mag-util');
  if (magUtilEl) {
    if (state.shields.length > 0) {
      // PvP Scenario cards each show their own mag utilization bar
      magUtilEl.innerHTML = '';
    } else if (shotsToKill < Infinity && s.clipSize > 0) {
      const pct = Math.min(100, (shotsToKill / s.clipSize) * 100);
      const spare = Math.max(0, s.clipSize - shotsToKill);
      const needsReload = shotsToKill > s.clipSize;
      const barColor = needsReload ? '#E53E41' : pct <= 50 ? '#00CE7C' : pct <= 75 ? '#FFC808' : '#F0A040';
      const barWidth = needsReload ? 100 : pct;
      const grayWidth = needsReload ? 0 : 100 - pct;
      let magHtml = '<div class="chart-box" style="padding:12px">';
      magHtml += '<div style="display:flex;align-items:center;gap:12px">';
      magHtml += '<span style="font-weight:600;color:#E7E7E8;font-size:13px">Magazine Utilization</span>';
      magHtml += `<div style="flex:1;height:20px;background:rgba(80,80,80,0.3);border-radius:4px;overflow:hidden;display:flex">`;
      magHtml += `<div style="width:${barWidth}%;background:${barColor};transition:width .3s"></div>`;
      if (grayWidth > 0) magHtml += `<div style="width:${grayWidth}%;background:rgba(125,124,129,0.25)"></div>`;
      magHtml += '</div>';
      if (needsReload) {
        const reloads = Math.ceil(shotsToKill / s.clipSize) - 1;
        magHtml += `<span style="font-size:12px;color:#E53E41;font-weight:600">${shotsToKill}/${s.clipSize} shots — needs ${reloads} reload${reloads > 1 ? 's' : ''}</span>`;
      } else {
        magHtml += `<span style="font-size:12px;color:#E7E7E8">${shotsToKill}/${s.clipSize} shots (${Math.round(pct)}%) — ${spare} spare</span>`;
      }
      magHtml += '</div></div>';
      magUtilEl.innerHTML = magHtml;
    } else {
      magUtilEl.innerHTML = '';
    }
  }

  // ── Mod Impact Analysis Panel ──
  const modImpactEl = document.getElementById('sim-mod-impact');
  if (modImpactEl) {
    if (simActiveMods.length === 0) {
      modImpactEl.style.display = 'none';
      modImpactEl.innerHTML = '';
    } else {
      modImpactEl.style.display = '';
      const accBreakdown = computeModAccuracyBonus(simActiveMods, { ads: scenAds, breakdown: true });
      // Helper: compute modded value for a dispersion/recoil stat
      const modStat = (baseVal, addKey, amKey, mKey) => {
        let add = 0, am = 1, mul = 1;
        for (const mod of simActiveMods) {
          add += (mod[addKey] || 0);
          am  += ((mod[amKey] !== undefined && mod[amKey] !== null) ? mod[amKey] : 1) - 1;
          mul *= ((mod[mKey]  !== undefined && mod[mKey]  !== null) ? mod[mKey]  : 1);
        }
        return applyModStat(baseVal, add, am, mul);
      };
      const deltaSpan = (base, modded, higherBetter) => {
        if (base == null || modded == null || !isFinite(base) || !isFinite(modded) || Math.abs(base) < 0.0001) return '<span style="color:var(--muted)">—</span>';
        const d = modded - base;
        if (Math.abs(d / base) < 0.001) return '<span style="color:var(--muted)">—</span>';
        const pct = (d / Math.abs(base)) * 100;
        const better = higherBetter ? d > 0 : d < 0;
        const clr = better ? 'var(--green)' : 'var(--red)';
        return `<span style="color:${clr};font-weight:600">${pct > 0 ? '+' : ''}${fmt(pct, 1)}%</span>`;
      };
      const fmtV = (v, dec) => v != null && isFinite(v) ? fmt(v, dec) : '—';
      const fmtTTKi = v => v > 0 && v < Infinity ? fmt(v,2)+'s' : '∞';
      // Dispersion rows
      const dispRows = [
        { label: 'Base Spread',   prop: 'BaseDisp',         add: 'BaseDisp_Add',         am: 'BaseDisp_AddMult',         m: 'BaseDisp_Mult',         hb: false, dec: 3 },
        { label: 'Spread Gain',   prop: 'DispGain',          add: 'DispGain_Add',          am: 'DispGain_AddMult',          m: 'DispGain_Mult',          hb: false, dec: 3 },
        { label: 'Max Spread',    prop: 'DispMax',           add: 'DispMax_Add',           am: 'DispMax_AddMult',           m: 'DispMax_Mult',           hb: false, dec: 3 },
        { label: 'Spread Recov',  prop: 'DispRecovSpeed',    add: 'DispRecovSpeed_Add',    am: 'DispRecovSpeed_AddMult',    m: 'DispRecovSpeed_Mult',    hb: true,  dec: 2 },
        { label: 'Move Spread',   prop: 'VelocDisp',         add: 'VelocDisp_Add',         am: 'VelocDisp_AddMult',         m: 'VelocDisp_Mult',         hb: false, dec: 3 },
        { label: 'Move Recov',    prop: 'VelocDispRecov',    add: 'VelocDispRecov_Add',    am: 'VelocDispRecov_AddMult',    m: 'VelocDispRecov_Mult',    hb: true,  dec: 2 },
        { label: 'ADS Spread',    prop: 'ZoomDispScale',     add: 'ZoomDispScale_Add',     am: 'ZoomDispScale_AddMult',     m: 'ZoomDispScale_Mult',     hb: false, dec: 3 },
        { label: 'ADS Spread Rcv',prop: 'ZoomDispRecovScale',add: 'ZoomDispRecovScale_Add',am: 'ZoomDispRecovScale_AddMult',m: 'ZoomDispRecovScale_Mult',hb: false, dec: 3 },
      ];
      // Recoil rows
      const recoilRows = [
        { label: 'H-Recoil',      prop: 'HorizRecoil',          add: 'HorizRecoil_Add',          am: 'HorizRecoil_AddMult',          m: 'HorizRecoil_Mult',          hb: false, dec: 3 },
        { label: 'V-Recoil',      prop: 'VertRecoil',           add: 'VertRecoil_Add',           am: 'VertRecoil_AddMult',           m: 'VertRecoil_Mult',           hb: false, dec: 3 },
        { label: 'Recovery',       prop: 'RecoilRecov',          add: 'RecoilRecov_Add',          am: 'RecoilRecov_AddMult',          m: 'RecoilRecov_Mult',          hb: false, dec: 3 },
        { label: 'ADS Recoil',    prop: 'ZoomRecoilGain',       add: 'ZoomRecoilGain_Add',       am: 'ZoomRecoilGain_AddMult',       m: 'ZoomRecoilGain_Mult',       hb: false, dec: 3 },
        { label: 'ADS Recov',     prop: 'ZoomRecoilRecovScale', add: 'ZoomRecoilRecovScale_Add', am: 'ZoomRecoilRecovScale_AddMult', m: 'ZoomRecoilRecovScale_Mult', hb: false, dec: 3 },
        { label: 'Recov Delay',   prop: 'RecoilRecovDelay',     add: 'RecoilRecovDelay_Add',     am: 'RecoilRecovDelay_AddMult',     m: 'RecoilRecovDelay_Mult',     hb: false, dec: 3 },
      ];
      // Shared column styles for consistent alignment across all Mod Impact tables
      const _thStyle = 'padding:3px 6px;color:var(--muted);font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.3px;border-bottom:1px solid var(--border)';
      const _tblStyle = 'width:100%;border-collapse:collapse;font-size:12px;table-layout:fixed';
      const _colDef = '<colgroup><col style="width:40%"><col style="width:20%"><col style="width:20%"><col style="width:20%"></colgroup>';

      const buildStatTable = (rows) => {
        const active = rows.filter(r => {
          const base = w[r.prop];
          if (base == null || !isFinite(base)) return false;
          const modded = modStat(base, r.add, r.am, r.m);
          return Math.abs(base) >= 0.0001 && Math.abs(modded - base) / Math.abs(base) >= 0.001;
        });
        if (!active.length) return '<span style="color:var(--muted);font-size:12px">No changes from mods</span>';
        let t = `<table style="${_tblStyle}">${_colDef}`;
        t += `<thead><tr><th style="text-align:left;${_thStyle}">Stat</th>`;
        t += `<th style="text-align:right;${_thStyle}">Base</th>`;
        t += `<th style="text-align:right;${_thStyle}">Modded</th>`;
        t += `<th style="text-align:right;${_thStyle}">Change</th></tr></thead><tbody>`;
        for (const r of active) {
          const base = w[r.prop];
          const modded = modStat(base, r.add, r.am, r.m);
          t += `<tr><td style="padding:4px 6px 4px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.label}</td>`;
          t += `<td style="text-align:right;padding:4px 6px;font-variant-numeric:tabular-nums">${fmtV(base, r.dec)}</td>`;
          t += `<td style="text-align:right;padding:4px 6px;font-variant-numeric:tabular-nums;font-weight:600">${fmtV(modded, r.dec)}</td>`;
          t += `<td style="text-align:right;padding:4px 0 4px 6px">${deltaSpan(base, modded, r.hb)}</td></tr>`;
        }
        t += '</tbody></table>';
        return t;
      };
      // Derived stat impact
      const derivedRows = [
        { label: 'Burst DPS',     base: calcDPS(w, q),             final: calcDPS(wSim, q),             hb: true,  fmtFn: v => fmt(v, 1) },
        { label: 'Sustained DPS', base: calcSustainedDPS(w, q),    final: calcSustainedDPS(wSim, q),    hb: true,  fmtFn: v => fmt(v, 1) },
        { label: 'TTK',           base: calcTTK(w, hp, q),         final: calcTTK(wSim, hp, q),         hb: false, fmtFn: fmtTTKi },
        { label: 'Sustained TTK', base: calcSustainedTTK(w, hp, 0, 0, q), final: calcSustainedTTK(wSim, hp, 0, 0, q), hb: false, fmtFn: fmtTTKi },
        { label: 'Dmg / Mag',     base: calcDmgPerMag(w, q),       final: calcDmgPerMag(wSim, q),       hb: true,  fmtFn: v => fmt(v, 0) },
      ];
      const activeDerived = derivedRows.filter(r => r.base != null && r.final != null && isFinite(r.base) && isFinite(r.final) && Math.abs(r.base) > 0.001 && Math.abs((r.final - r.base) / r.base) >= 0.001);
      let derivedHtml = '';
      if (activeDerived.length) {
        derivedHtml = `<table style="${_tblStyle}">${_colDef}`;
        derivedHtml += `<thead><tr><th style="text-align:left;${_thStyle}">Stat</th>`;
        derivedHtml += `<th style="text-align:right;${_thStyle}">Base</th>`;
        derivedHtml += `<th style="text-align:right;${_thStyle}">Modded</th>`;
        derivedHtml += `<th style="text-align:right;${_thStyle}">Impact</th></tr></thead><tbody>`;
        for (const r of activeDerived) {
          derivedHtml += `<tr><td style="padding:4px 6px 4px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.label}</td>`;
          derivedHtml += `<td style="text-align:right;padding:4px 6px;font-variant-numeric:tabular-nums">${r.fmtFn(r.base)}</td>`;
          derivedHtml += `<td style="text-align:right;padding:4px 6px;font-variant-numeric:tabular-nums;font-weight:600">${r.fmtFn(r.final)}</td>`;
          derivedHtml += `<td style="text-align:right;padding:4px 0 4px 6px">${deltaSpan(r.base, r.final, r.hb)}</td></tr>`;
        }
        derivedHtml += '</tbody></table>';
      }
      // Accuracy breakdown section
      const bonusPct = accBreakdown.bonus;
      const rf = accBreakdown.recoilFactor;
      const sf = accBreakdown.spreadFactor;
      const cf = accBreakdown.combined;
      const rfColor = rf < 1 ? 'var(--green)' : rf > 1 ? 'var(--red)' : 'var(--muted)';
      const sfColor = sf < 1 ? 'var(--green)' : sf > 1 ? 'var(--red)' : 'var(--muted)';
      const cfColor = cf < 1 ? 'var(--green)' : cf > 1 ? 'var(--red)' : 'var(--muted)';
      const bonusColor = bonusPct > 0.05 ? 'var(--green)' : bonusPct < -0.05 ? 'var(--red)' : 'var(--muted)';
      let accHtml = '<div style="font-size:12px;line-height:1.8">';
      accHtml += `<div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Base Accuracy</span><span>${simAccPct}%</span></div>`;
      if (Math.abs(bonusPct) >= 0.05) {
        accHtml += `<div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Mod Bonus (est.)</span><span style="color:${bonusColor};font-weight:600">${bonusPct > 0 ? '+' : ''}${fmt(bonusPct, 1)}%</span></div>`;
      }
      if (scenMoving && Math.abs(movingPenaltyPct) >= 0.05) {
        accHtml += `<div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Moving Penalty</span><span style="color:var(--red);font-weight:600">${fmt(movingPenaltyPct, 1)}%</span></div>`;
      }
      accHtml += `<div style="display:flex;justify-content:space-between;border-top:1px solid var(--border);margin-top:4px;padding-top:4px"><span style="font-weight:600">Effective Accuracy</span><span style="font-weight:600">${fmt(effectiveAccPct, 1)}%</span></div>`;
      accHtml += `<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border)">`;
      accHtml += `<div style="font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.3px;color:var(--muted);margin-bottom:6px">Estimation Breakdown</div>`;
      accHtml += `<div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Recoil Factor</span><span style="color:${rfColor}">×${fmt(rf, 3)}</span></div>`;
      accHtml += `<div style="font-size:10px;color:var(--muted);margin:-2px 0 2px;padding-left:8px">avg(H ×${fmt(accBreakdown.hRecoil,3)}, V ×${fmt(accBreakdown.vRecoil,3)})</div>`;
      accHtml += `<div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Spread Factor</span><span style="color:${sfColor}">×${fmt(sf, 3)}</span></div>`;
      accHtml += `<div style="font-size:10px;color:var(--muted);margin:-2px 0 2px;padding-left:8px">.25×base + .45×gain + .30×max</div>`;
      accHtml += `<div style="display:flex;justify-content:space-between;border-top:1px solid var(--border);margin-top:4px;padding-top:4px"><span style="color:var(--muted)">Combined</span><span style="color:${cfColor};font-weight:600">×${fmt(cf, 3)}</span></div>`;
      accHtml += `<div style="font-size:10px;color:var(--muted);margin-top:-2px;padding-left:8px">sqrt(recoil × spread)</div>`;
      accHtml += '</div></div>';
      // Assemble full panel (inside shared chart-box with Active Mod Effects)
      let mip = '';
      mip += '<h3>Mod Impact Analysis</h3>';
      mip += '<div style="display:flex;flex-direction:column;gap:12px;margin-top:10px">';
      // Column 1: Accuracy
      mip += '<div>';
      mip += '<div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.3px;color:var(--muted);margin-bottom:8px">Accuracy Impact</div>';
      mip += accHtml;
      mip += '</div>';
      // Column 2: Dispersion
      mip += '<div>';
      mip += '<div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.3px;color:var(--muted);margin-bottom:8px">Dispersion Changes</div>';
      mip += buildStatTable(dispRows);
      mip += '</div>';
      // Column 3: Recoil
      mip += '<div>';
      mip += '<div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.3px;color:var(--muted);margin-bottom:8px">Recoil Changes</div>';
      mip += buildStatTable(recoilRows);
      mip += '</div>'; // close columns
      // Derived stat impact (full width below the 3-column grid)
      if (derivedHtml) {
        mip += '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">';
        mip += '<div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.3px;color:var(--muted);margin-bottom:8px">Derived Stat Impact</div>';
        mip += derivedHtml;
        mip += '</div>';
      }
      // Explanation footer
      mip += '<div style="margin-top:12px;font-size:11px;color:var(--muted);line-height:1.5;padding:8px 10px;background:rgba(255,255,255,.02);border-radius:var(--radius)">';
      mip += 'Accuracy estimate: geometric mean of recoil (avg of H + V) and spread (25% base + 45% gain + 30% max) compound factors. This is an approximation — actual in-game accuracy depends on fire patterns, aim behaviour, and target movement.';
      mip += '</div>';
      modImpactEl.innerHTML = mip;
    }
  }

  // Damage timeline (shield-aware, headshot-aware: tracks effective damage to target)
  // ── Weapon Comparison Charts (filtered) ──
  renderInlineFilters('sim-comparison-filters', null, { showRarity: false, showShield: false });
  const W = state.filtered;

  // Kills per mag (shield-aware, accuracy-adjusted)
  const magData = W.map(w => {
    const dmgToKill = simSS ? (simSS.totalHP / (1 - simSS.mitigation) + hp) : hp;
    return { w, kills: Math.floor(calcDmgPerMag(w,q) * effectiveAcc / dmgToKill) };
  }).filter(d=>d.kills>0).sort((a,b)=>b.kills-a.kills);
  renderChart('chart-mag-eff', 'bar', {
    labels: magData.map(d=>displayName(d.w)),
    datasets: [{ data: magData.map(d=>d.kills), backgroundColor: magData.map(d=>getColor(d.w)), borderRadius: 2 }]
  }, { indexAxis:'y', plugins:{legend:{display:false}}, scales:{ x:{...chartScaleColor(),title:{display:true,text:'Kills per Magazine',color:'#9A999E'}}, y:{...chartScaleColor(),ticks:{font:{size:10}}} } });

  // TTK ranking (shield-aware) with mode toggle: TTK / Sustained / Theoretical
  if (!state.sim.ttkRankMode) state.sim.ttkRankMode = 'ttk';
  const _renderTTKRank = () => {
    const mode = state.sim.ttkRankMode;
    const ttkFn = (w) => {
      const mechTTK = simSS ? calcShieldedTTK(w, hp, simSS.totalHP, simSS.mitigation, q) : calcTTK(w, hp, q);
      if (mode === 'sttk') {
        return calcSustainedTTK(w, hp, simSS?.totalHP ?? 0, simSS?.mitigation ?? 0, q) / effectiveAcc;
      }
      if (mode === 'theo') {
        const sTTK = calcSustainedTTK(w, hp, simSS?.totalHP ?? 0, simSS?.mitigation ?? 0, q);
        const wAcc = calcWeaponInherentAccuracy(w, { ads: scenAds });
        return wAcc > 0 ? (sTTK / effectiveAcc) / wAcc : Infinity;
      }
      return mechTTK / effectiveAcc;
    };
    const ttkData = W.map(w => ({ w, ttk: ttkFn(w) })).filter(d=>d.ttk<Infinity).sort((a,b)=>a.ttk-b.ttk);
    const modeLabel = mode === 'theo' ? 'Theoretical TTK' : mode === 'sttk' ? 'Sustained TTK' : 'TTK';
    const hsRL = hsRatePct > 0 ? ` (${hsRatePct}% HS)` : '';
    const accL = effectiveAcc < 1 ? ` @ ${Math.round(effectiveAccPct)}% acc` : '';
    const shL = simSS ? ` vs ${simShield.DisplayName || simShield.ArmorType}` : '';
    renderChart('chart-ttk-rank', 'bar', {
      labels: ttkData.map(d=>displayName(d.w)),
      datasets: [{ data: ttkData.map(d=>d.ttk), backgroundColor: ttkData.map(d=>getColor(d.w)), borderRadius: 2 }]
    }, { indexAxis:'y', plugins:{legend:{display:false}}, scales:{ x:{...chartScaleColor(),title:{display:true,text:`${modeLabel} (s)${hsRL}${accL}${shL}`,color:'#9A999E'}}, y:{...chartScaleColor(),ticks:{font:{size:10}}} } });
  };
  const ttkRankToggle = document.getElementById('sim-ttk-rank-mode');
  if (ttkRankToggle) {
    ttkRankToggle.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === state.sim.ttkRankMode);
      btn.onclick = () => {
        state.sim.ttkRankMode = btn.dataset.mode;
        ttkRankToggle.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === state.sim.ttkRankMode));
        _renderTTKRank();
      };
    });
  }
  _renderTTKRank();

  // Weapon lifetime (shield-aware)
  const ltData = W.filter(w=>w.BaseBurnRate>0).map(w => {
    const shots = 1/w.BaseBurnRate;
    const stk = simSS ? calcShotsToKill(w, hp, simSS.totalHP, simSS.mitigation, q)
                      : calcBodySTK(w, hp, q);
    const fired = effectiveAcc < 1 ? Math.ceil(stk / effectiveAcc) : stk;
    return { w, kills: fired > 0 && fired < Infinity ? Math.floor(shots / fired) : 0 };
  }).filter(d=>d.kills>0).sort((a,b)=>b.kills-a.kills);
  const ltLabel = simSS ? `Kills before Break (${hp} HP + ${simShield.DisplayName || simShield.ArmorType})` : `Kills before Break (${hp} HP target)`;
  renderChart('chart-lifetime', 'bar', {
    labels: ltData.map(d=>displayName(d.w)),
    datasets: [{ data: ltData.map(d=>d.kills), backgroundColor: ltData.map(d=>getColor(d.w)), borderRadius: 2 }]
  }, { indexAxis:'y', plugins:{legend:{display:false}}, scales:{ x:{...chartScaleColor(),title:{display:true,text:ltLabel,color:'#9A999E'}}, y:{...chartScaleColor(),ticks:{font:{size:10}}} } });
}

/* ════════════════════════════════════════════════════════════════
   TAB 5: DATA TABLE
   ════════════════════════════════════════════════════════════════ */
const DT_COLS = [
  // Identity
  { key: 'DisplayName', label: 'Name', type: 's', group: 'Identity' },
  { key: 'WeaponType', label: 'Type', type: 's', group: 'Identity' },
  { key: 'FiringMode', label: 'Mode', type: 's', group: 'Identity' },
  { key: 'Rarity', label: 'Rarity', type: 's', group: 'Identity' },
  // Combat (tier-aware)
  { key: 'BaseDamage', label: 'Damage', type: 'd', dp: 2, fn: (w,q) => getStats(w,q).damage, group: 'Combat' },
  { key: 'BaseFireRate_RPM', label: 'FireRate', type: 'd', dp: 1, fn: (w,q) => getStats(w,q).fireRate, group: 'Combat' },
  { key: 'BaseClipSize', label: 'Mag', type: 'd', dp: 0, fn: (w,q) => getStats(w,q).clipSize, group: 'Combat' },
  { key: 'BaseReloadTime_s', label: 'Reload', type: 'd', dp: 2, fn: (w,q) => getStats(w,q).reloadTime, group: 'Combat' },
  { key: 'BaseCooldownTime_s', label: 'Cooldown', type: 'd', dp: 3, fn: (w,q) => getStats(w,q).cooldownTime, group: 'Combat' },
  { key: 'BurstSize', label: 'Burst', type: 'n', dp: 0, group: 'Combat' },
  { key: 'ProjectilesPerShot', label: 'Proj/Shot', type: 'n', dp: 0, group: 'Combat' },
  { key: 'CriticalDamageMultiplier', label: 'CritMult', type: 'd', dp: 2, fn: (w,q) => { const t = (w.qualityTiers||[])[Math.min(q||0,(w.qualityTiers||[]).length-1)]; return t ? (t.critDmgMult || w.CriticalDamageMultiplier) : w.CriticalDamageMultiplier; }, group: 'Combat' },
  // Handling (tier-aware)
  { key: 'EquipTime_s', label: 'Equip', type: 'd', dp: 3, fn: (w,q) => getStats(w,q).equipTime, group: 'Handling' },
  { key: 'UnequipTime_s', label: 'Unequip', type: 'd', dp: 3, fn: (w,q) => getStats(w,q).unequipTime, group: 'Handling' },
  { key: 'BaseBurnRate', label: 'BurnRate', type: 'd', dp: 6, fn: (w,q) => { const t = (w.qualityTiers||[])[Math.min(q||0,(w.qualityTiers||[]).length-1)]; return t ? (t.burnRate || w.BaseBurnRate) : w.BaseBurnRate; }, group: 'Handling' },
  { key: 'IsScoped', label: 'Scoped', type: 'b', group: 'Handling' },
  // Projectile & Range
  { key: 'BaseFirePower', label: 'ProjSpd', type: 'n', dp: 0, group: 'Projectile' },
  // Falloff
  { key: 'falloffStart', label: 'Start (m)', type: 'd', dp: 0, fn: w => { const f = getFalloffSummary(w); return f ? f.startCm / 100 : null; }, group: 'Falloff' },
  { key: 'falloffEnd', label: 'End (m)', type: 'd', dp: 0, fn: w => { const f = getFalloffSummary(w); return f ? f.endCm / 100 : null; }, group: 'Falloff' },
  { key: 'falloffRange', label: 'Range (m)', type: 'd', dp: 0, fn: w => { const f = getFalloffSummary(w); return f ? (f.endCm - f.startCm) / 100 : null; }, group: 'Falloff' },
  { key: 'falloffRetention', label: 'Retention', type: 'd', dp: 1, fn: (w,q) => { const f = getFalloffSummary(w); return f ? f.retention * 100 : null; },
    fmtCell: (w,q) => { const f = getFalloffSummary(w); if (!f) return null; const s = getStats(w,q); const dmg = s.damage * f.retention; return `${fmtSmart(dmg,1)} dmg (${fmtSmart(f.retention*100,0)}%)`; }, group: 'Falloff' },
  // Looping Reload
  { key: 'LoopingReloads', label: 'Loop Reload', type: 'b', group: 'Looping Reload' },
  { key: 'LoopingReloadEntryTime', label: 'Loop Entry', type: 'n', dp: 3, group: 'Looping Reload' },
  { key: 'LoopingReloadLoopTime', label: 'Loop Time', type: 'n', dp: 3, group: 'Looping Reload' },
  { key: 'LoopingReloadExitTime', label: 'Loop Exit', type: 'n', dp: 3, group: 'Looping Reload' },
  { key: 'LoopingReloadBaseAmount', label: 'Loop Amt', type: 'n', dp: 0, group: 'Looping Reload' },
  { key: 'fullReloadTime', label: 'Full Reload', type: 'd', dp: 2, fn: (w,q) => getEffectiveReloadTime(w,q), group: 'Looping Reload' },
  // Economy & Meta
  { key: 'NumModSlots', label: 'Mods', type: 'n', dp: 0, group: 'Meta' },
  { key: 'NumQualityLevels', label: 'Tiers', type: 'n', dp: 0, group: 'Meta' },
  { key: '_coinValue', label: 'Value', type: 'd', fn: (w,q) => getCoinValue(w,q), group: 'Meta' },
  { key: 'DevelopmentAvailability', label: 'Availability', type: 's', group: 'Meta' },
  { key: 'Name', label: 'Asset Name', type: 's', group: 'Meta' },
  // Falloff
  { key: '_hasFalloff',  label: 'Has Falloff',   type: 'd', dp: 0, fn: (w) => (w._falloff && w._falloff.hasCurve) ? 1 : 0, group: 'Falloff' },
  { key: '_falloff50m',  label: '@50m',  type: 'd', dp: 3, fn: (w) => getFalloffMultiplier(w, 5000), group: 'Falloff' },
  { key: '_falloff100m', label: '@100m', type: 'd', dp: 3, fn: (w) => getFalloffMultiplier(w, 10000), group: 'Falloff' },
  { key: '_falloff200m', label: '@200m', type: 'd', dp: 3, fn: (w) => getFalloffMultiplier(w, 20000), group: 'Falloff' },
];

/* ── Derived metrics data table columns ── */
const DT_DERIVED_COLS = [
  // Identity (same as params view)
  { key: 'DisplayName', label: 'Name', type: 's', group: 'Identity' },
  { key: 'WeaponType', label: 'Type', type: 's', group: 'Identity' },
  { key: 'FiringMode', label: 'Mode', type: 's', group: 'Identity' },
  { key: 'Rarity', label: 'Rarity', type: 's', group: 'Identity' },
  // Damage Output
  { key: 'dps', label: 'DPS (Burst)', type: 'd', dp: 1, fn: (w,q) => calcDPS(w,q), group: 'Damage Output' },
  { key: 'sustainedDps', label: 'Sustained DPS', type: 'd', dp: 1, fn: (w,q) => calcSustainedDPS(w,q), group: 'Damage Output' },
  { key: 'burstDmg', label: 'Burst Dmg', type: 'd', dp: 1, fn: (w,q) => calcBurstDmg(w,q), group: 'Damage Output' },
  { key: 'dmgPerMag', label: 'Dmg/Mag', type: 'd', dp: 0, fn: (w,q) => calcDmgPerMag(w,q), group: 'Damage Output' },
  { key: 'hsDps', label: 'HS DPS', type: 'd', dp: 1, fn: (w,q) => calcHeadshotDPS(w,q), group: 'Damage Output' },
  // Time to Kill
  { key: 'ttk', label: 'TTK', type: 'd', dp: 2, fn: (w,q) => calcTTK(w, getPlayerHP(), q), group: 'Time to Kill' },
  { key: 'sustainedTtk', label: 'Sustained TTK', type: 'd', dp: 2, fn: (w,q) => calcSustainedTTK(w, getPlayerHP(), 0, 0, q), group: 'Time to Kill' },
  { key: 'ettk', label: 'Engagement TTK', type: 'd', dp: 2, fn: (w,q) => calcETTK(w, getPlayerHP(), q), group: 'Time to Kill' },
  { key: 'theoTtk', label: 'Theoretical TTK', type: 'd', dp: 2, fn: (w,q) => calcTheoreticalTTK(w, getPlayerHP(), q), group: 'Time to Kill' },
  { key: 'stk', label: 'Shots to Kill', type: 'd', dp: 0, fn: (w,q) => calcBodySTK(w, getPlayerHP(), q), group: 'Time to Kill' },
  { key: 'hsTtk', label: 'HS TTK', type: 'd', dp: 2, fn: (w,q) => calcHeadshotTTK(w, getPlayerHP(), q), group: 'Time to Kill' },
  { key: 'hsAdv', label: 'HS Advantage', type: 'd', dp: 1, fn: (w,q) => calcHeadshotAdvantage(w, q, 0, 0), group: 'Time to Kill' },
  // Magazine & Economy
  { key: 'magDur', label: 'Mag Duration', type: 'd', dp: 2, fn: (w,q) => calcMagDur(w,q), group: 'Magazine & Economy' },
  { key: 'effReload', label: 'Eff. Reload', type: 'd', dp: 2, fn: (w,q) => getEffectiveReloadTime(w,q), group: 'Magazine & Economy' },
  { key: 'magForgive', label: 'Mag Forgiveness', type: 'd', dp: 2, fn: (w,q) => calcMagForgiveness(w, getPlayerHP(), q), group: 'Magazine & Economy' },
  { key: 'killsPerMag', label: 'Kills/Mag', type: 'd', dp: 0, fn: (w,q) => calcKillsPerMag(w, getPlayerHP(), q), group: 'Magazine & Economy' },
  { key: 'weaponLife', label: 'Weapon Lifetime', type: 'd', dp: 0, fn: (w,q) => { const br = w.BaseBurnRate; return br > 0 ? Math.round(1/br) : Infinity; }, group: 'Magazine & Economy' },
  // Handling
  { key: 'responsiveness', label: 'Responsiveness', type: 'd', dp: 3, fn: (w,q) => calcResponsiveness(w,q), group: 'Handling' },
  // Economy (if loaded)
  { key: '_coinValue', label: 'Value', type: 'd', fn: (w,q) => getCoinValue(w,q), group: 'Economy' },
  { key: '_costEff', label: 'Cost Efficiency', type: 'd', dp: 2, fn: (w,q) => { const cv = getCoinValue(w,q); const sdps = calcSustainedDPS(w,q); return cv > 0 ? sdps / cv * 1000 : null; }, group: 'Economy' },
];

/* ── Shield data table columns ── */
const DT_SHIELD_COLS = [
  { key: 'DisplayName', label: 'Name', type: 's' },
  { key: 'ArmorType', label: 'Type', type: 's' },
  { key: 'Rarity', label: 'Rarity', type: 's' },
  { key: '_totalHP', label: 'Total HP', type: 'd', fn: (s,q) => { const ss = getShieldStats(s, q); return ss.totalHP; } },
  { key: '_mitigation', label: 'Mitigation %', type: 'd', fn: (s,q) => { const ss = getShieldStats(s, q); return ss.mitigation * 100; } },
  { key: '_effectiveHP', label: 'Effective HP', type: 'd', dp: 0, fn: (s,q) => { const ss = getShieldStats(s, q); return ss.mitigation < 1 ? ss.totalHP / (1 - ss.mitigation) : Infinity; } },
  { key: 'MaxArmorPlates', label: 'Plates', type: 'n', dp: 0 },
  { key: 'BaseArmorPerPlate', label: 'Armor/Plate', type: 'n', dp: 0 },
  { key: 'BaseDamageMitigation', label: 'Base Mitig.', type: 'd', dp: 2, fn: s => s.BaseDamageMitigation * 100 },
  { key: 'BaseArmorValue', label: 'Armor Value', type: 'n', dp: 0 },
  { key: 'DurabilityLossFromArmorDamage', label: 'Durability Loss', type: 'n', dp: 0 },
  { key: 'AllowMobileRepair', label: 'Mobile Repair', type: 'b' },
  { key: 'NumModSlots', label: 'Mod Slots', type: 'n', dp: 0 },
  { key: 'DevelopmentAvailability', label: 'Availability', type: 's' },
  { key: 'Name', label: 'Asset Name', type: 's' },
];

/* ── Mod data table columns ── */
// Helper: return null for default mod values (0 for _Add, 1 for _AddMult/_Mult)
function modCol(key, label, isMultiplier) {
  return { key, label, type: 'd', dp: 3, fn: m => {
    const v = m[key];
    if (v == null) return null;
    const def = isMultiplier ? 1 : 0;
    return Math.abs(v - def) < 0.00001 ? null : v;
  }};
}
const DT_MOD_COLS = [
  { key: 'DisplayName', label: 'Name', type: 's' },
  { key: '_slot', label: 'Slot', type: 's', fn: m => modSlotLabel(m.ModSlotAsset) },
  { key: 'Rarity', label: 'Rarity', type: 's' },
  // Combat
  modCol('CritDmgMult_Add', 'Crit +', false),
  modCol('CritDmgMult_AddMult', 'Crit ×+', true),
  modCol('FireRate_Add', 'Rate +', false),
  modCol('FireRate_AddMult', 'Rate ×+', true),
  modCol('ClipSize_Add', 'Mag +', false),
  modCol('ClipSize_AddMult', 'Mag ×+', true),
  modCol('ReloadTime_Add', 'Reload +', false),
  modCol('ReloadTime_AddMult', 'Reload ×+', true),
  modCol('CooldownTime_AddMult', 'Cooldown ×+', true),
  modCol('BurnRate_AddMult', 'BurnRate ×+', true),
  // Recoil
  modCol('HorizRecoil_AddMult', 'HRecoil ×+', true),
  modCol('VertRecoil_AddMult', 'VRecoil ×+', true),
  modCol('RecoilRecov_AddMult', 'RecoilRecov ×+', true),
  modCol('RecoilRecovDelay_AddMult', 'RecovDelay ×+', true),
  modCol('ZoomRecoilGain_AddMult', 'ADSRecoil ×+', true),
  modCol('ZoomRecoilRecovScale_AddMult', 'ADSRecoilRecov ×+', true),
  // Dispersion
  modCol('BaseDisp_AddMult', 'Disp ×+', true),
  modCol('DispGain_AddMult', 'DispGain ×+', true),
  modCol('DispMax_AddMult', 'DispMax ×+', true),
  modCol('DispRecovSpeed_AddMult', 'DispRecov ×+', true),
  modCol('VelocDisp_AddMult', 'MoveDisp ×+', true),
  modCol('VelocDispRecov_AddMult', 'MvDispRecov ×+', true),
  modCol('ZoomDispScale_AddMult', 'ADSDisp ×+', true),
  modCol('ZoomDispRecovScale_AddMult', 'ADSDispRecov ×+', true),
  // Timing & Handling
  modCol('EquipTime_AddMult', 'Equip ×+', true),
  modCol('UnequipTime_AddMult', 'Unequip ×+', true),
  modCol('ZoomSpeed_AddMult', 'ADSSpd ×+', true),
  // Projectile & Range
  modCol('LaunchSpeed_AddMult', 'ProjSpd ×+', true),
  modCol('FalloffDist_AddMult', 'Falloff ×+', true),
  // Misc
  modCol('LoopReloadAmt_AddMult', 'LoopRld ×+', true),
  { key: 'DevelopmentAvailability', label: 'Availability', type: 's' },
  { key: 'Name', label: 'Asset Name', type: 's' },
];

/** Apply a saved column order to a column definition array. Returns reordered copy. */
function applyColOrder(cols, order) {
  if (!order || !order.length) return cols;
  const byKey = {};
  for (const c of cols) byKey[c.key] = c;
  const ordered = [];
  for (const key of order) { if (byKey[key]) { ordered.push(byKey[key]); delete byKey[key]; } }
  // Append any new columns not in the saved order (e.g., newly added columns)
  for (const c of cols) { if (byKey[c.key]) ordered.push(c); }
  return ordered;
}

/** Wire mousedown-based drag-to-reorder on Data Table column headers.
 *  Uses mousedown/mousemove/mouseup instead of HTML5 drag API for CEF compatibility. */
let _dtDragOccurred = false;
function wireDtColumnDrag(tableWrapId, activeCols, orderKey) {
  const wrap = document.getElementById(tableWrapId);
  if (!wrap) return;
  const ths = Array.from(wrap.querySelectorAll('thead th[data-col]'));
  if (!ths.length) return;

  ths.forEach(th => {
    const grip = th.querySelector('.dt-grip');
    if (!grip) return;

    grip.addEventListener('mousedown', e => {
      e.preventDefault();
      e.stopPropagation();
      const fromKey = th.dataset.col;
      const startX = e.clientX;
      let moved = false;
      let lastHighlight = null;

      function onMove(me) {
        if (!moved && Math.abs(me.clientX - startX) < 5) return;
        moved = true;
        _dtDragOccurred = true;
        th.style.opacity = '0.4';

        // Find which th we're over
        let target = null;
        for (const t of ths) {
          const r = t.getBoundingClientRect();
          if (me.clientX >= r.left && me.clientX <= r.right) { target = t; break; }
        }

        // Clear old highlights
        if (lastHighlight && lastHighlight !== target) {
          lastHighlight.style.borderLeft = '';
          lastHighlight.style.borderRight = '';
        }

        if (target && target !== th) {
          const r = target.getBoundingClientRect();
          const midX = r.left + r.width / 2;
          target.style.borderLeft = me.clientX < midX ? '2px solid var(--accent)' : '';
          target.style.borderRight = me.clientX >= midX ? '2px solid var(--accent)' : '';
          lastHighlight = target;
        }
      }

      function onUp(me) {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        th.style.opacity = '';
        ths.forEach(t => { t.style.borderLeft = ''; t.style.borderRight = ''; });

        if (!moved) { _dtDragOccurred = false; return; }

        // Find drop target
        let target = null;
        for (const t of ths) {
          const r = t.getBoundingClientRect();
          if (me.clientX >= r.left && me.clientX <= r.right) { target = t; break; }
        }

        setTimeout(() => { _dtDragOccurred = false; }, 50);

        if (!target || target.dataset.col === fromKey) return;

        const r = target.getBoundingClientRect();
        const insertBefore = me.clientX < r.left + r.width / 2;

        const keys = activeCols.map(c => c.key);
        const fromIdx = keys.indexOf(fromKey);
        if (fromIdx < 0) return;
        keys.splice(fromIdx, 1);
        let toIdx = keys.indexOf(target.dataset.col);
        if (!insertBefore) toIdx++;
        keys.splice(toIdx, 0, fromKey);

        state.dt[orderKey] = keys;
        saveDtLayout();
        renderDataTable();
      }

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  });
}

function renderDataTable() {
  // ── MODE TOGGLE WIRING ──
  const modeToggle = document.getElementById('dt-mode-toggle');
  if (modeToggle) {
    modeToggle.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === state.dt.mode);
      b.onclick = () => {
        state.dt.mode = b.dataset.mode;
        renderDataTable();
      };
    });
    // Hide mode buttons if no data loaded for that type
    const shieldBtn = modeToggle.querySelector('[data-mode="shield"]');
    if (shieldBtn) shieldBtn.style.display = state.shields.length > 0 ? '' : 'none';
    const modBtn = modeToggle.querySelector('[data-mode="mod"]');
    if (modBtn) modBtn.style.display = state.mods.length > 0 ? '' : 'none';
  }

  // Show/hide sections based on mode
  const weaponSec = document.getElementById('dt-weapon-section');
  const shieldSec = document.getElementById('dt-shield-section');
  const modSec = document.getElementById('dt-mod-section');
  if (weaponSec) weaponSec.style.display = state.dt.mode === 'weapon' ? '' : 'none';
  if (shieldSec) shieldSec.style.display = state.dt.mode === 'shield' ? '' : 'none';
  if (modSec) modSec.style.display = state.dt.mode === 'mod' ? '' : 'none';

  if (state.dt.mode === 'shield') { renderShieldDataTable(); return; }
  if (state.dt.mode === 'mod') { renderModDataTable(); return; }

  // ── WEAPON MODE ──
  if (!state.dt.view) state.dt.view = 'params';

  // Wire view toggle (Parameters / Derived Metrics)
  const viewToggle = document.getElementById('dt-view-toggle');
  if (viewToggle) {
    viewToggle.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === state.dt.view);
      b.onclick = () => {
        state.dt.view = b.dataset.view;
        renderDataTable();
      };
    });
  }

  const baseCols = state.dt.view === 'derived' ? DT_DERIVED_COLS : DT_COLS;
  const activeHidden = state.dt.view === 'derived' ? (state.dt.derivedHiddenCols || (state.dt.derivedHiddenCols = new Set())) : state.dt.hiddenCols;
  // Apply user column order if set
  const orderKey = state.dt.view === 'derived' ? 'derivedColOrder' : 'colOrder';
  const activeCols = applyColOrder(baseCols, state.dt[orderKey]);

  renderInlineFilters('datatable-filters', { getQ: () => state.qualityLevel, setQ: v => state.qualityLevel = v, renderFn: renderDataTable }, { showShield: false });
  const W = state.filtered, q = state.qualityLevel;
  if (!W.length) return;

  const search = (document.getElementById('dt-search').value || '').toLowerCase();
  let rows = W.filter(w => !search || displayName(w).toLowerCase().includes(search) || w.Name.toLowerCase().includes(search) || w.WeaponType.toLowerCase().includes(search));

  const sc = state.dt.sort.col, sa = state.dt.sort.asc;
  const colDef = activeCols.find(c => c.key === sc);
  rows.sort((a, b) => {
    let va, vb;
    if (colDef && colDef.type === 'd') { va = colDef.fn(a,q); vb = colDef.fn(b,q); va = (va == null || isNaN(va)) ? -Infinity : va; vb = (vb == null || isNaN(vb)) ? -Infinity : vb; }
    else if (colDef && colDef.type === 'n') { va = a[sc] || 0; vb = b[sc] || 0; }
    else { va = (a[sc]||'').toString(); vb = (b[sc]||'').toString(); return sa ? va.localeCompare(vb) : vb.localeCompare(va); }
    return sa ? va - vb : vb - va;
  });

  const visCols = activeCols.filter(c => !activeHidden.has(c.key));

  let html = '<table><thead>';
  // Column header row
  html += '<tr>';
  visCols.forEach(c => {
    const sorted = sc === c.key;
    const ariaSort = sorted ? (sa ? 'ascending' : 'descending') : 'none';
    html += `<th class="${sorted?'sorted':''}" data-col="${c.key}" aria-sort="${ariaSort}" tabindex="0" title="Click to sort · Drag to reorder"><span class="dt-grip" aria-hidden="true">⠿</span>${c.label}<span class="sort-arrow" aria-hidden="true">${sorted ? (sa ? '▲' : '▼') : '⇅'}</span></th>`;
  });
  html += '</tr></thead><tbody>';
  // Default/uninteresting values — these get dimmed to reduce noise
  const DT_DEFAULTS = { ProjectilesPerShot: 1, BurstSize: 1, IsScoped: false, LoopingReloads: false,
    LoopingReloadEntryTime: 0, LoopingReloadLoopTime: 0, LoopingReloadExitTime: 0, LoopingReloadBaseAmount: 0,
    PartialReload: false, OneAmmoReloadsFullClip: false, CriticalDamageMultiplier: 1 };

  rows.forEach(w => {
    const wOrig = hasWeaponOverrides(w.Name) ? getOriginalWeapon(w.Name) : null;
    html += '<tr>';
    visCols.forEach(c => {
      let v, rawVal = null;
      if (c.type === 'd') { rawVal = c.fn(w,q); v = c.fmtCell ? (c.fmtCell(w,q) || '') : (rawVal == null || (typeof rawVal === 'number' && isNaN(rawVal))) ? '' : fmtSmart(rawVal, c.dp != null ? c.dp : 1); }
      else if (c.type === 'n') { rawVal = w[c.key]; v = fmtSmart(rawVal, c.dp != null ? c.dp : (rawVal < 1 ? 6 : 1)); }
      else if (c.type === 'b') { rawVal = w[c.key]; v = rawVal ? '<span class="badge badge-green">Yes</span>' : 'No'; }
      else v = w[c.key] || '';
      // Dim default/uninteresting values
      const isDefault = c.key in DT_DEFAULTS && (c.type === 'b' ? rawVal === DT_DEFAULTS[c.key] : rawVal === DT_DEFAULTS[c.key]);
      const isEmptyDerived = c.type === 'd' && (rawVal == null || (typeof rawVal === 'number' && (isNaN(rawVal) || rawVal === 0)));
      if (isDefault || isEmptyDerived) v = `<span style="opacity:0.3">${v || '—'}</span>`;
      if (c.key === 'DisplayName') v = `<span style="color:${getColor(w)}">${v}</span>`;
      if (c.key === 'WeaponType') v = `<span class="badge badge-accent">${v}</span>`;
      if (c.key === 'Rarity') v = w.Rarity ? rarityBadge(w.Rarity) : '';
      if (c.key === '_coinValue') { const cv = getCoinValue(w, q); v = cv != null ? `<span style="color:#ffd700"> ${cv.toLocaleString()}</span>` : ''; }
      // Delta indicator when weapon has tuning overrides
      let deltaHtml = '';
      if (wOrig) {
        let curVal = null, origVal = null;
        if (c.type === 'd' && c.fn) {
          curVal = c.fn(w, q);
          origVal = c.fn(wOrig, q);
        } else if (c.type === 'n' && c.key) {
          curVal = w[c.key];
          origVal = wOrig[c.key];
        }
        if (curVal != null && origVal != null && isFinite(curVal) && isFinite(origVal) && origVal !== 0 && curVal !== origVal) {
          // Lower is better for: TTK variants, reload, cooldown, recoil, dispersion, equip/unequip time, burn rate
          const lowerBetterKeys = /ttk|Ttk|stk|effReload|Reload|Cooldown|Recoil|Disp|Equip|Unequip|BurnRate/;
          const higherBetter = !lowerBetterKeys.test(c.key);
          const pct = ((curVal - origVal) / Math.abs(origVal)) * 100;
          if (Math.abs(pct) >= 0.05) {
            const better = higherBetter ? curVal > origVal : curVal < origVal;
            const color = better ? 'var(--green)' : 'var(--red)';
            const diff = curVal - origVal;
            const diffSign = diff > 0 ? '+' : '';
            const diffDp = c.dp != null ? c.dp : (Math.abs(diff) < 1 ? 2 : 1);
            const arrow = better ? '▲' : '▼';
            deltaHtml = `<div style="font-size:10px;font-weight:600;color:${color};line-height:1.2">${arrow} ${diffSign}${fmt(diff, diffDp)} (${diffSign}${fmt(pct, 1)}%)</div>`;
          }
        }
      }
      html += `<td>${v}${deltaHtml}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table>';
  document.getElementById('dt-table-wrap').innerHTML = html;
  document.getElementById('dt-count').textContent = `${rows.length} weapons` + (q > 0 ? ` · Tier ${toRoman(q)}` : '');

  // Wire sort (suppressed during drag-to-reorder)
  document.querySelectorAll('#dt-table-wrap th[data-col]').forEach(th => {
    th.onclick = () => {
      if (_dtDragOccurred) return; // suppress click after a drag operation
      const col = th.dataset.col;
      if (state.dt.sort.col === col) state.dt.sort.asc = !state.dt.sort.asc;
      else { state.dt.sort.col = col; state.dt.sort.asc = true; }
      renderDataTable();
    };
  });

  // Column panel
  const panel = document.getElementById('dt-col-panel');
  if (state.dt.showPanel) {
    panel.style.display = '';
    panel.className = 'col-panel';
    let lastPanelGroup = '';
    panel.innerHTML = activeCols.map(c => {
      let prefix = '';
      if (c.group && c.group !== lastPanelGroup) { prefix = `<div style="font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--accent);margin:6px 0 2px;border-bottom:1px solid var(--border);padding-bottom:2px">${c.group}</div>`; lastPanelGroup = c.group; }
      return prefix + `<label><input type="checkbox" ${!activeHidden.has(c.key)?'checked':''} data-col="${c.key}"> ${c.label}</label>`;
    }).join('');
    panel.querySelectorAll('input').forEach(cb => {
      cb.onchange = () => { if (cb.checked) activeHidden.delete(cb.dataset.col); else activeHidden.add(cb.dataset.col); saveDtLayout(); renderDataTable(); };
    });
    // Reset Column Order button
    const resetOrderBtn = document.getElementById('dt-reset-order');
    if (resetOrderBtn) {
      resetOrderBtn.style.display = state.dt[orderKey] ? '' : 'none';
      resetOrderBtn.onclick = () => { delete state.dt[orderKey]; saveDtLayout(); renderDataTable(); };
    }
  } else { panel.style.display = 'none'; }

  // Wire column drag-to-reorder
  wireDtColumnDrag('dt-table-wrap', activeCols, orderKey);
}

/* ── Generic data table helper for shield / mod tables ── */
function renderGenericDataTable(items, colDefs, { searchId, tableWrapId, countId, colBtnId, colPanelId, stateKey, labelSingular, labelPlural, colorFn, badgeFn, searchFn }) {
  if (!items.length) {
    document.getElementById(tableWrapId).innerHTML = `<div class="no-data">No ${labelSingular} data loaded.</div>`;
    return;
  }

  // Init per-mode state lazily
  if (!state.dt[stateKey]) state.dt[stateKey] = { sort: { col: colDefs[0].key, asc: true }, hiddenCols: new Set(), showPanel: false };
  const ms = state.dt[stateKey];

  const search = (document.getElementById(searchId).value || '').toLowerCase();
  const q = state.qualityLevel;
  let rows = items.filter(item => {
    if (!search) return true;
    if (searchFn) return searchFn(item, search);
    const dn = (item.DisplayName || item.Name || '').toLowerCase();
    const an = (item.Name || '').toLowerCase();
    return dn.includes(search) || an.includes(search);
  });

  // Sort
  const sc = ms.sort.col, sa = ms.sort.asc;
  const colDef = colDefs.find(c => c.key === sc);
  rows.sort((a, b) => {
    let va, vb;
    if (colDef && colDef.fn && colDef.type === 's') { va = (colDef.fn(a, q) || '').toString(); vb = (colDef.fn(b, q) || '').toString(); return sa ? va.localeCompare(vb) : vb.localeCompare(va); }
    else if (colDef && colDef.fn) { va = colDef.fn(a, q) ?? -Infinity; vb = colDef.fn(b, q) ?? -Infinity; }
    else if (colDef && colDef.type === 'n') { va = a[sc] || 0; vb = b[sc] || 0; }
    else if (colDef && colDef.type === 'b') { va = a[sc] ? 1 : 0; vb = b[sc] ? 1 : 0; }
    else { va = (a[sc] || '').toString(); vb = (b[sc] || '').toString(); return sa ? va.localeCompare(vb) : vb.localeCompare(va); }
    return sa ? va - vb : vb - va;
  });

  const visCols = colDefs.filter(c => !ms.hiddenCols.has(c.key));
  let html = '<table><thead><tr>';
  visCols.forEach(c => {
    const sorted = sc === c.key;
    html += `<th class="${sorted ? 'sorted' : ''}" data-col="${c.key}">${c.label}<span class="sort-arrow">${sorted ? (sa ? '▲' : '▼') : '⇅'}</span></th>`;
  });
  html += '</tr></thead><tbody>';
  rows.forEach(item => {
    html += '<tr>';
    visCols.forEach(c => {
      let v;
      if (c.fn && c.type === 's') {
        v = c.fn(item, q) || '';
      } else if (c.fn) {
        const raw = c.fn(item, q);
        v = (raw == null) ? '' : (raw === Infinity) ? '∞' : fmt(raw, c.dp != null ? c.dp : 1);
      }
      else if (c.type === 'n') { const nv = item[c.key]; v = (nv != null && nv !== '') ? fmt(nv, c.dp != null ? c.dp : (Math.abs(nv) < 1 && nv !== 0 ? 4 : 1)) : ''; }
      else if (c.type === 'b') v = item[c.key] ? '<span class="badge badge-green">Yes</span>' : 'No';
      else v = item[c.key] || '';
      // Custom cell formatting
      if (c.key === 'DisplayName') v = `<span style="color:${colorFn ? colorFn(item) : 'var(--text)'}">${v}</span>`;
      if (c.key === 'ArmorType') { const col = SHIELD_COLORS[item.ArmorType] || '#888'; v = `<span class="badge" style="background:${col}22;border:1px solid ${col};color:${col}">${v}</span>`; }
      if (c.key === '_slot' && c.fn) { const sl = c.fn(item, q); v = `<span class="badge badge-accent">${sl}</span>`; }
      if (c.key === 'Rarity') v = item.Rarity ? rarityBadge(item.Rarity) : '';
      if (badgeFn) v = badgeFn(c, item, v, q) || v;
      html += `<td>${v}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table>';
  document.getElementById(tableWrapId).innerHTML = html;
  document.getElementById(countId).textContent = `${rows.length} ${rows.length === 1 ? labelSingular : labelPlural}`;

  // Wire sort
  document.querySelectorAll(`#${tableWrapId} th`).forEach(th => {
    th.onclick = () => {
      const col = th.dataset.col;
      if (ms.sort.col === col) ms.sort.asc = !ms.sort.asc;
      else { ms.sort.col = col; ms.sort.asc = true; }
      renderDataTable();
    };
  });

  // Wire search
  const searchEl = document.getElementById(searchId);
  if (searchEl && !searchEl._dtWired) {
    searchEl._dtWired = true;
    searchEl.oninput = () => renderDataTable();
  }

  // Column panel
  const panel = document.getElementById(colPanelId);
  const colBtn = document.getElementById(colBtnId);
  if (colBtn && !colBtn._dtWired) {
    colBtn._dtWired = true;
    colBtn.onclick = () => { ms.showPanel = !ms.showPanel; renderDataTable(); };
  }
  if (ms.showPanel) {
    panel.style.display = '';
    panel.className = 'col-panel';
    panel.innerHTML = colDefs.map(c => `<label><input type="checkbox" ${!ms.hiddenCols.has(c.key) ? 'checked' : ''} data-col="${c.key}"> ${c.label}</label>`).join('');
    panel.querySelectorAll('input').forEach(cb => {
      cb.onchange = () => { if (cb.checked) ms.hiddenCols.delete(cb.dataset.col); else ms.hiddenCols.add(cb.dataset.col); renderDataTable(); };
    });
  } else { panel.style.display = 'none'; }
}

function renderShieldDataTable() {
  // Filter dev/placeholder shields unless includeDeveloperOnly is on. The weapon Data Table
  // uses state.filtered (which already strips dev items); shields/mods don't have an equivalent
  // pre-filtered array, so we apply the filter inline here.
  const visibleShields = state.settings.includeDeveloperOnly ? state.shields : state.shields.filter(s => !s._isDev);
  renderGenericDataTable(visibleShields, DT_SHIELD_COLS, {
    searchId: 'dt-shield-search',
    tableWrapId: 'dt-shield-table-wrap',
    countId: 'dt-shield-count',
    colBtnId: 'dt-shield-col-btn',
    colPanelId: 'dt-shield-col-panel',
    stateKey: '_shield',
    labelSingular: 'shield',
    labelPlural: 'shields',
    colorFn: s => SHIELD_COLORS[s.ArmorType] || '#888',
    searchFn: (item, search) => {
      const dn = (item.DisplayName || item.Name || '').toLowerCase();
      const an = (item.Name || '').toLowerCase();
      const at = (item.ArmorType || '').toLowerCase();
      return dn.includes(search) || an.includes(search) || at.includes(search);
    },
  });
}

function renderModDataTable() {
  // Color-code mod stat values: green for buffs, red for debuffs
  const modStatKeys = new Set(DT_MOD_COLS.filter(c => c.fn && c.key !== '_slot').map(c => c.key));
  // Same dev-filter applied to renderShieldDataTable — keep symmetry with the weapon view.
  const visibleMods = state.settings.includeDeveloperOnly ? state.mods : state.mods.filter(m => !m._isDev);
  renderGenericDataTable(visibleMods, DT_MOD_COLS, {
    searchId: 'dt-mod-search',
    tableWrapId: 'dt-mod-table-wrap',
    countId: 'dt-mod-count',
    colBtnId: 'dt-mod-col-btn',
    colPanelId: 'dt-mod-col-panel',
    stateKey: '_mod',
    labelSingular: 'mod',
    labelPlural: 'mods',
    colorFn: () => '#F0A040',
    searchFn: (item, search) => {
      const dn = (item.DisplayName || item.Name || '').toLowerCase();
      const an = (item.Name || '').toLowerCase();
      const sl = modSlotLabel(item.ModSlotAsset).toLowerCase();
      return dn.includes(search) || an.includes(search) || sl.includes(search);
    },
    badgeFn: (col, item, v) => {
      if (!modStatKeys.has(col.key) || !v) return null;
      const raw = col.fn(item);
      if (raw == null) return null;
      // Determine if higher is better based on stat prefix
      const isAddMult = col.key.endsWith('_AddMult') || col.key.endsWith('_Mult');
      const k = col.key;
      const higherIsBetter = k.startsWith('CritDmgMult_') || k.startsWith('FireRate_') || k.startsWith('ClipSize_')
        || k.startsWith('DispRecovSpeed_') || k.startsWith('VelocDispRecov_') || k.startsWith('LaunchSpeed_')
        || k.startsWith('FalloffDist_') || k.startsWith('ZoomSpeed_') || k.startsWith('LoopReloadAmt_');
      const positive = isAddMult ? raw > 1 : raw > 0;
      const good = higherIsBetter ? positive : !positive;
      return `<span style="color:${good ? 'var(--green)' : 'var(--red)'}">${v}</span>`;
    },
  });
}

/* ════════════════════════════════════════════════════════════════
   TAB: FIREARM DETAILS
   ════════════════════════════════════════════════════════════════ */
function detailRow(key, val) {
  return `<div class="detail-row"><span class="detail-key">${key}</span><span class="detail-val">${val}</span></div>`;
}
function detailRowAccent(key, val) {
  return `<div class="detail-row"><span class="detail-key">${key}</span><span class="detail-val accent">${val}</span></div>`;
}
function detailBool(key, val) {
  return detailRow(key, val ? 'Yes' : 'No');
}

/* [Tencent] WumingHan -BEGIN: Details tab: normal vs monthly pass broken-usable for the selected weapon */
function buildBrokenUsableDetailBox(wEff, qi) {
  if (!wEff || !wEff._hasBrokenUsable) return '';
  const bu = makeBrokenUsableWeapon(wEff);
  const hp = getPlayerHP();
  const n = getStats(wEff, qi), b = getStats(bu, qi);
  const row = (label, nv, bv, dp, higherBetter, unit) => {
    unit = unit || '';
    let delta = '';
    if (isFinite(nv) && isFinite(bv) && nv !== 0 && Math.abs(bv - nv) > 1e-9) {
      const pct = ((bv - nv) / Math.abs(nv)) * 100;
      const better = higherBetter ? bv > nv : bv < nv;
      delta = ` <span style="color:${better ? 'var(--green)' : 'var(--red)'};font-size:11px">(${pct > 0 ? '+' : ''}${fmt(pct, 1)}%)</span>`;
    }
    return detailRow(label, `<span style="color:var(--muted)">${fmt(nv, dp)}${unit}</span> &rarr; ${fmt(bv, dp)}${unit}${delta}`);
  };
  let h = `<div class="detail-box"><h3>Monthly Pass: Broken-usable (${toRoman(qi)})</h3><div class="detail-rows">`;
  h += `<div class="detail-row"><span class="detail-key" style="color:var(--muted)">Normal &rarr; Broken-usable</span><span class="detail-val" style="color:var(--muted);font-size:11px">DA_MonthlyPassBrokenUsable_Entrophy</span></div>`;
  h += row('Damage', n.damage, b.damage, 2, true);
  h += row('Fire Rate', n.fireRate, b.fireRate, 1, true, ' RPM');
  h += row('Mag Size', n.clipSize, b.clipSize, 0, true);
  h += row('Reload Time', getEffectiveReloadTime(wEff, qi), getEffectiveReloadTime(bu, qi), 2, false, 's');
  h += row('DPS', calcDPS(wEff, qi), calcDPS(bu, qi), 1, true);
  h += row('Sustained DPS', calcSustainedDPS(wEff, qi), calcSustainedDPS(bu, qi), 1, true);
  h += row('TTK @Full HP', calcTTK(wEff, hp, qi), calcTTK(bu, hp, qi), 3, false, 's');
  h += row('Shots to Kill', calcBodySTK(wEff, hp, qi), calcBodySTK(bu, hp, qi), 0, false);
  h += row('Horizontal Recoil', n.horizRecoil, b.horizRecoil, 3, false);
  h += row('Vertical Recoil', n.vertRecoil, b.vertRecoil, 3, false);
  h += row('Base Dispersion', n.baseDisp, b.baseDisp, 3, false);
  h += row('Dispersion Gain', n.dispGain, b.dispGain, 3, false);
  h += row('Dispersion Max', n.dispMax, b.dispMax, 3, false);
  h += row('Dispersion Recovery', n.dispRecovSpeed, b.dispRecovSpeed, 3, true);
  h += row('ADS Speed', n.zoomSpeed, b.zoomSpeed, 3, true);
  h += row('ARC Armor Damage', wEff.AIArmorDmgMult, bu.AIArmorDmgMult, 2, true, 'x');
  if (bu._breakJamS > 0) h += detailRow('Break Jam', fmt(bu._breakJamS, 2) + 's (once, on the breaking shot)');
  h += `</div></div>`;
  return h;
}
/* [Tencent] WumingHan -END: */

function renderDetails() {
  // ── MODE TOGGLE WIRING ──
  const modeToggle = document.getElementById('det-mode-toggle');
  if (modeToggle) {
    modeToggle.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === state.details.mode);
      b.onclick = () => {
        state.details.mode = b.dataset.mode;
        renderDetails();
      };
    });
  }

  // Show/hide selectors based on mode
  const weaponLabel = document.getElementById('det-weapon-label');
  const shieldLabel = document.getElementById('det-shield-label');
  const modLabel = document.getElementById('det-mod-label');
  if (weaponLabel) weaponLabel.style.display = state.details.mode === 'weapon' ? '' : 'none';
  if (shieldLabel) shieldLabel.style.display = state.details.mode === 'shield' ? '' : 'none';
  if (modLabel) modLabel.style.display = state.details.mode === 'mod' ? '' : 'none';

  // Hide mode buttons if no data loaded for that type
  if (modeToggle) {
    const shieldBtn = modeToggle.querySelector('[data-mode="shield"]');
    if (shieldBtn) shieldBtn.style.display = state.shields.length > 0 ? '' : 'none';
    const modBtn = modeToggle.querySelector('[data-mode="mod"]');
    if (modBtn) modBtn.style.display = state.mods.length > 0 ? '' : 'none';
  }

  if (state.details.mode === 'shield') {
    document.getElementById('det-mods-row').style.display = 'none';
    renderShieldDetails();
    return;
  }
  if (state.details.mode === 'mod') {
    document.getElementById('det-mods-row').style.display = 'none';
    renderModDetails();
    return;
  }

  // ── WEAPON MODE ──
  const W = state.filtered.length ? state.filtered : state.weapons;
  const q = state.details.quality;
  if (!W.length) {
    const si = document.getElementById('det-sticky-info'); if (si) si.innerHTML = '';
    const sq = document.getElementById('det-sticky-quality'); if (sq) sq.innerHTML = '';
    document.getElementById('det-content').innerHTML = '<div class="no-data">No firearms loaded</div>'; return;
  }

  // Populate weapon selector grouped by weapon type (uses Name as value for filter-stability)
  const sel = document.getElementById('det-weapon');
  const typeGroups = new Map();
  W.forEach((w) => {
    const t = w.WeaponType || 'Other';
    if (!typeGroups.has(t)) typeGroups.set(t, []);
    typeGroups.get(t).push(w);
  });
  const prevDetName = state.details._weaponName || (state.details.weapon != null && state.weapons[state.details.weapon] ? state.weapons[state.details.weapon].Name : null);
  let selHtml = '';
  const sortedTypes = [...typeGroups.keys()].sort((a, b) => a.localeCompare(b));
  for (const type of sortedTypes) {
    const items = typeGroups.get(type);
    items.sort((a, b) => displayName(a).localeCompare(displayName(b)));
    selHtml += `<optgroup label="${type}">`;
    for (const ww of items) selHtml += `<option value="${ww.Name}"${ww.Name === prevDetName ? ' selected' : ''}>${displayName(ww)}</option>`;
    selHtml += `</optgroup>`;
  }
  sel.innerHTML = selHtml;
  // Resolve selected weapon by name
  const detSelName = sel.value || (W.length ? W[0].Name : '');
  state.details._weaponName = detSelName;
  state.details.weapon = state.weapons.findIndex(x => x.Name === detSelName);
  if (state.details.weapon < 0) state.details.weapon = 0;
  sel.onchange = () => {
    state.details._weaponName = sel.value;
    state.details.weapon = state.weapons.findIndex(x => x.Name === sel.value);
    state.details.mods = {}; // clear mod selections when weapon changes
    renderDetails();
  };

  const w = W.find(x => x.Name === detSelName) || W[0];
  if (!w) { console.warn('[renderDetails] No weapon found for', detSelName); return; }

  try { _renderDetailsWeapon(w, W, q); } catch (e) {
    console.error('[renderDetails] Error rendering weapon details:', e);
    document.getElementById('det-content').innerHTML = `<div class="no-data" style="color:var(--red)">Error rendering details: ${e.message}</div>`;
  }
}

function _renderDetailsWeapon(w, W, q) {
  // ── MOD SLOT DROPDOWNS ──
  const detModsRow = document.getElementById('det-mods-row');
  if (detModsRow) {
    if (state.mods.length > 0 && w.ModSlotsList && w.ModSlotsList.length > 0) {
      detModsRow.style.display = 'flex';
      let modsHtml = '';
      for (const slot of w.ModSlotsList) {
        const slotLabel = modSlotLabel(slot);
        const slotMods = state.mods.filter(m => m.ModSlotAsset === slot && (state.settings.includeDeveloperOnly || !m._isDev));
        const selectedMod = state.details.mods[slot] || '';
        modsHtml += `<label style="display:flex;flex-direction:column;gap:3px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;color:var(--muted)">`;
        modsHtml += `${slotLabel}<select class="sim-input" style="font-size:12px;padding:3px 6px;width:auto" data-slot="${slot}">`;
        modsHtml += buildModOptions(slotMods, selectedMod);
        modsHtml += `</select></label>`;
      }
      detModsRow.innerHTML = modsHtml;
      detModsRow.querySelectorAll('select[data-slot]').forEach(sel2 => {
        sel2.onchange = () => {
          state.details.mods[sel2.dataset.slot] = sel2.value;
          renderDetails();
        };
      });
    } else {
      detModsRow.style.display = 'none';
      detModsRow.innerHTML = '';
    }
  }

  // Build effective weapon with active mods applied
  const activeMods = resolveActiveMods(state.details.mods);
  const wEff = buildModdedWeapon(w, activeMods);

  const s = getStats(wEff, q);
  const proj = wEff.ProjectilesPerShot || 1;

  // Weapon lifetime
  const totalShots = wEff.BaseBurnRate > 0 ? (1 / wEff.BaseBurnRate) : Infinity;
  const dmgShot = s.damage * proj;
  const shotsToKillHP = calcBodySTK(wEff, getPlayerHP(), q);
  const lifetimeKills = totalShots < Infinity && shotsToKillHP > 0 ? Math.floor(totalShots / shotsToKillHP) : Infinity;

  // ── STICKY: Clear badge info (moved to content body) ──
  const dq = state.details.quality;
  const stickyInfoEl = document.getElementById('det-sticky-info');
  if (stickyInfoEl) stickyInfoEl.innerHTML = '';

  // ── STICKY: Row 3 quality tier (into det-sticky-quality) ──
  const stickyQEl = document.getElementById('det-sticky-quality');
  if (stickyQEl) {
    if (state.maxQ > 0) {
      let qHtml = `<div class="q-inline" style="margin:8px 0 0">`;
      qHtml += `<span class="q-label-text">Upgrade Tier</span>`;
      qHtml += `<div class="seg-toggle" id="det-q-seg">`;
      for (let qi = 0; qi <= state.maxQ; qi++) qHtml += `<button class="seg-btn${qi===dq?' active':''}" data-q="${qi}">${toRoman(qi)}</button>`;
      qHtml += `</div></div>`;
      stickyQEl.innerHTML = qHtml;
    } else {
      stickyQEl.innerHTML = '';
    }
  }

  let html = '';
  const cm = getCritMult(wEff);

  // ── WEAPON HEADER ──
  html += `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:16px">`;
  html += `<span style="color:${getColor(w)};font-size:18px;font-weight:700">${displayName(w)}</span>`;
  html += `<span class="badge badge-accent">${w.WeaponType}</span>`;
  html += `<span class="badge badge-blue">${w.FiringMode}</span>`;
  if (w.Rarity) html += rarityBadge(w.Rarity);
  { const cv = getCoinValue(w, dq); if (cv != null) html += coinBadge(cv); }
  html += `<span style="font-size:12px;color:var(--muted)">${w.Name}</span>`;
  html += `</div>`;

  // ── DETAIL SECTIONS (2-column grid) ──
  html += `<div class="detail-sections">`;

  // 1. Base Stats — rebased to QI (qualityTiers[0]) so higher tiers always look like improvements
  const baseRef = w.qualityTiers && w.qualityTiers[0] ? w.qualityTiers[0] : { damage: w.BaseDamage, fireRate: w.BaseFireRate_RPM, clipSize: w.BaseClipSize, reloadTime: w.BaseReloadTime_s, cooldownTime: w.BaseCooldownTime_s, equipTime: w.EquipTime_s, unequipTime: w.UnequipTime_s };
  html += `<div class="detail-box"><h3>Base Stats (${toRoman(0)})</h3><div class="detail-rows">`;
  html += detailRowAccent('Damage', fmt(baseRef.damage, 2));
  html += detailRowAccent('Fire Rate', fmt(baseRef.fireRate, 1) + ' RPM');
  html += detailRowAccent('Mag Size', fmt(baseRef.clipSize, 0));
  html += detailRow('Reload Time', fmt(baseRef.reloadTime, 2) + 's');
  html += detailRow('Cooldown Time', fmt(baseRef.cooldownTime, 3) + 's');
  html += detailRow('Burn Rate', fmt(w.BaseBurnRate, 6) + ' / shot');
  html += detailRow('Projectile Speed', fmt(w.BaseFirePower, 1));
  html += `</div></div>`;

  // ── Tier-dependent sections (rebuilt on quality change without full re-render) ──
  // Store references needed by the quality-update helper
  const _detCtx = { w, wEff, baseRef, activeMods, cm };
  function buildTierDependentHTML(qi) {
    const sEff = getStats(_detCtx.wEff, qi);
    const statDelta = (cur, ref, higherBetter) => {
      if (cur === ref || ref === 0) return '';
      const pct = ((cur - ref) / Math.abs(ref)) * 100;
      const better = higherBetter ? cur > ref : cur < ref;
      return ` <span style="color:${better ? 'var(--green)' : 'var(--red)'}; font-size:10px">(${pct > 0 ? '+' : ''}${fmt(pct, 1)}%)</span>`;
    };
    const br = _detCtx.baseRef;
    let h = '';
    // Quality-Adjusted Stats
    const qAdjTitle = _detCtx.activeMods.length > 0 ? `Tier + Mods (${toRoman(qi)})` : `Tier-Adjusted Stats (${toRoman(qi)})`;
    h += `<div class="detail-box"><h3>${qAdjTitle}</h3><div class="detail-rows">`;
    h += detailRowAccent('Damage', fmt(sEff.damage, 2) + statDelta(sEff.damage, br.damage, true));
    h += detailRowAccent('Fire Rate', fmt(sEff.fireRate, 1) + ' RPM' + statDelta(sEff.fireRate, br.fireRate, true));
    h += detailRowAccent('Mag Size', fmt(sEff.clipSize, 0) + statDelta(sEff.clipSize, br.clipSize, true));
    h += detailRow('Reload Time', fmt(sEff.reloadTime, 3) + 's' + statDelta(sEff.reloadTime, br.reloadTime, false));
    h += detailRow('Cooldown Time', fmt(sEff.cooldownTime, 3) + 's' + statDelta(sEff.cooldownTime, br.cooldownTime, false));
    h += detailRow('Equip Time', fmt(sEff.equipTime, 3) + 's' + statDelta(sEff.equipTime, br.equipTime, false));
    h += detailRow('Unequip Time', fmt(sEff.unequipTime, 3) + 's' + statDelta(sEff.unequipTime, br.unequipTime, false));
    h += `</div></div>`;
    // Derived Combat Metrics — organized by category with glossary links
    const dFmt = v => v < Infinity && v > 0 ? fmt(v,2)+'s' : '∞';
    const gLink = (label, term) => `<span class="det-glink" onclick="openGlossary('${(term||label).replace(/'/g,"\\'")}')" title="Click for glossary">${label}</span>`;
    const catHeader = (label) => `<div class="det-cat-header">${label}</div>`;
    h += `<div class="detail-box"><h3>Derived Combat Metrics</h3><div class="detail-rows">`;
    // Damage Output
    h += catHeader('Damage Output');
    h += detailRowAccent(gLink('DPS (Burst)', 'burst dps'), fmt(calcDPS(_detCtx.wEff, qi), 1));
    h += detailRowAccent(gLink('Sustained DPS', 'sustained dps'), fmt(calcSustainedDPS(_detCtx.wEff, qi), 1));
    h += detailRow(gLink('Burst Damage', 'burst damage'), fmt(calcBurstDmg(_detCtx.wEff, qi), 1));
    h += detailRow(gLink('Damage / Magazine', 'dmg/mag'), fmt(calcDmgPerMag(_detCtx.wEff, qi), 0));
    if (_detCtx.cm > 1) {
      h += detailRow(gLink('Headshot DPS', 'headshot dps'), fmt(calcHeadshotDPS(_detCtx.wEff, qi), 1));
    }
    // Time to Kill
    h += catHeader('Time to Kill');
    h += detailRow(gLink('TTK @Full HP', 'ttk'), dFmt(calcTTK(_detCtx.wEff, getPlayerHP(), qi)));
    h += detailRow(gLink('Sustained TTK', 'sustained ttk'), dFmt(calcSustainedTTK(_detCtx.wEff, getPlayerHP(), 0, 0, qi)));
    h += detailRow(gLink('Engagement TTK', 'engagement ttk'), dFmt(calcETTK(_detCtx.wEff, getPlayerHP(), qi)));
    h += detailRow(gLink('Theoretical TTK', 'theoretical ttk'), dFmt(calcTheoreticalTTK(_detCtx.wEff, getPlayerHP(), qi)));
    h += detailRow(gLink('Shots to Kill', 'shots to kill'), calcBodySTK(_detCtx.wEff, getPlayerHP(), qi));
    if (_detCtx.cm > 1) {
      h += detailRow(gLink('Headshot TTK'), dFmt(calcHeadshotTTK(_detCtx.wEff, getPlayerHP(), qi)));
      h += detailRow(gLink('Headshot Advantage'), fmt(calcHeadshotAdvantage(_detCtx.wEff, qi, 0, 0), 1) + '%');
    }
    // Shielded TTK (merged in)
    if (state.shields.length > 0) {
      h += catHeader('Shielded TTK');
      for (const sh of state.filteredShields) {
        const shS = getShieldStats(sh, qi);
        const shTTK = calcShieldedTTK(_detCtx.wEff, getPlayerHP(), shS.totalHP, shS.mitigation, qi);
        const shSTK = calcShotsToKill(_detCtx.wEff, getPlayerHP(), shS.totalHP, shS.mitigation, qi);
        const shName = sh.DisplayName || sh.ArmorType;
        let val = dFmt(shTTK) + ` <span style="font-size:10px;color:var(--muted)">(${shSTK} shots)</span>`;
        if (_detCtx.cm > 1) {
          const shHSTTK = calcHeadshotShieldedTTK(_detCtx.wEff, getPlayerHP(), shS.totalHP, shS.mitigation, qi);
          val += ` <span style="font-size:10px;color:#F0A040">HS: ${dFmt(shHSTTK)}</span>`;
        }
        h += detailRow(gLink(shName, 'shielded ttk'), val);
      }
    }
    // Magazine & Economy
    h += catHeader('Magazine & Economy');
    h += detailRow(gLink('Magazine Duration', 'mag duration'), fmt(calcMagDur(_detCtx.wEff, qi), 2) + 's');
    h += detailRow(gLink('Mag Forgiveness'), fmt(calcMagForgiveness(_detCtx.wEff, getPlayerHP(), qi), 2) + '×');
    h += detailRow(gLink('Kills / Magazine', 'kills/mag'), calcKillsPerMag(_detCtx.wEff, getPlayerHP(), qi));
    const ts = _detCtx.wEff.BaseBurnRate > 0 ? (1 / _detCtx.wEff.BaseBurnRate) : Infinity;
    h += detailRow(gLink('Weapon Lifetime', 'durability'), ts < Infinity ? fmt(ts, 0) + ' shots' : '∞');
    // Handling
    h += catHeader('Handling');
    h += detailRow(gLink('Responsiveness', 'responsiveness'), fmt(calcResponsiveness(_detCtx.wEff, qi), 3));
    h += `</div></div>`;
    // [Tencent] WumingHan -BEGIN: Monthly pass broken-usable comparison box (follows the selected tier and mods)
    h += buildBrokenUsableDetailBox(_detCtx.wEff, qi);
    // [Tencent] WumingHan -END:
    return h;
  }

  html += `<div id="det-q-sections" style="display:contents">`;
  html += buildTierDependentHTML(q);
  html += `</div>`;

  // 3. Firing Configuration
  html += `<div class="detail-box"><h3>Firing Configuration</h3><div class="detail-rows">`;
  html += detailRow('Firing Mode', `<span class="badge badge-blue">${w.FiringMode}</span>`);
  html += detailRow('Burst Size', w.BurstSize);
  html += detailRow('Projectiles / Shot', proj);
  html += detailRow('Critical Dmg Mult', fmt(w.CriticalDamageMultiplier, 2) + 'x' + (cm > 1 ? ` <span style="color:#F0A040;font-size:10px">(${fmt(dmgShot * cm, 1)} dmg/shot)</span>` : ''));
  html += detailBool('Scoped', w.IsScoped);
  html += `</div></div>`;

  // 4. AI Multipliers
  html += `<div class="detail-box"><h3>AI Multipliers</h3><div class="detail-rows">`;
  html += detailRow('Armor Damage', fmt(w.AIArmorDmgMult, 2) + 'x');
  html += detailRow('Armor Propagation', fmt(w.AIArmorPropagationMult, 2) + 'x');
  html += detailRow('Weak Spot Damage', fmt(w.AIWeakSpotDmgMult, 2) + 'x');
  html += `</div></div>`;

  // 5. Mod Slots & Ammo
  html += `<div class="detail-box"><h3>Equipment</h3><div class="detail-rows">`;
  html += `<div class="det-cat-header">Mod Slots</div>`;
  html += detailRow('Total Slots', w.NumModSlots);
  if (w.ModSlotsList.length > 0) {
    w.ModSlotsList.forEach((slot, i) => {
      const slotLabel = modSlotLabel(slot);
      const activeMod = state.mods.length > 0 ? state.mods.find(m => m.Name === (state.details.mods[slot] || '')) : null;
      const slotVal = activeMod
        ? `<span style="color:var(--green)">${activeMod.DisplayName || activeMod.Name}</span>`
        : `<span style="color:var(--muted)">Empty</span>`;
      html += detailRow(slotLabel, slotVal);
    });
  } else {
    html += `<div class="detail-row" style="color:var(--muted);font-size:12px;justify-content:center">No mod slots</div>`;
  }
  html += `<div class="det-cat-header">Ammunition</div>`;
  html += detailRow('Ammo Type', w.AmmoType || '<span style="color:var(--muted)">Universal</span>');
  html += detailRow('Ammo Category', w.ItemCategory || '—');
  html += `</div></div>`;

  // 5a. Economy (own panel, only if loaded)
  if (w._coinValues || w._coinValue != null) {
    const cv = getCoinValue(w, dq);
    html += `<div class="detail-box"><h3>Economy</h3><div class="detail-rows">`;
    if (cv != null) html += detailRow('Sell Value', `<span style="color:#ffd700"> ${cv.toLocaleString()}</span>`);
    if (w._economyEntries) {
      const eEntry = w._economyEntries[dq];
      if (eEntry && eEntry.economyTier) html += detailRow('Economy Tier', eEntry.economyTier);
    }
    if (w._designTier) html += detailRow('Design Tier', w._designTier);
    html += detailBool('Craftable', w._craftable);
    // Show all quality prices as a mini table
    if (w._coinValues && w._coinValues.some(v => v != null)) {
      const QUALITY_LABELS = ['I', 'II', 'III', 'IV'];
      let priceRow = '<span style="display:inline-flex;gap:8px;flex-wrap:wrap">';
      w._coinValues.forEach((val, qi) => {
        if (val != null) {
          const isCurrent = qi === dq;
          priceRow += `<span style="padding:2px 8px;border-radius:4px;font-size:11px;${isCurrent ? 'background:rgba(255,215,0,.15);border:1px solid rgba(255,215,0,.4);color:#ffd700;font-weight:600' : 'background:rgba(255,255,255,.05);color:var(--muted)'}">${QUALITY_LABELS[qi]}: ${val.toLocaleString()}</span>`;
        }
      });
      priceRow += '</span>';
      html += detailRow('All Tiers', priceRow);
    }
    html += `</div></div>`; // close Economy box
  }

  // 5b. Active Mod Effects (shown only when mods are equipped)
  if (activeMods.length > 0) {
    html += `<div class="detail-box"><h3>Active Mod Effects</h3><div class="detail-rows">`;
    // Stat labels and whether higher is better
    const MOD_STAT_INFO = [
      // Combat
      { label: 'Damage',          addKey: 'Dmg_Add',                 amKey: 'Dmg_AddMult',                mKey: 'Dmg_Mult',                higherBetter: true  },
      { label: 'Crit Mult',       addKey: 'CritDmgMult_Add',         amKey: 'CritDmgMult_AddMult',        mKey: 'CritDmgMult_Mult',        higherBetter: true  },
      { label: 'Fire Rate',       addKey: 'FireRate_Add',             amKey: 'FireRate_AddMult',           mKey: 'FireRate_Mult',           higherBetter: true  },
      { label: 'Mag Size',        addKey: 'ClipSize_Add',             amKey: 'ClipSize_AddMult',           mKey: 'ClipSize_Mult',           higherBetter: true  },
      { label: 'Reload Time',     addKey: 'ReloadTime_Add',           amKey: 'ReloadTime_AddMult',         mKey: 'ReloadTime_Mult',         higherBetter: false },
      { label: 'Cooldown Time',   addKey: 'CooldownTime_Add',         amKey: 'CooldownTime_AddMult',       mKey: 'CooldownTime_Mult',       higherBetter: false },
      { label: 'Burn Rate',       addKey: 'BurnRate_Add',             amKey: 'BurnRate_AddMult',           mKey: 'BurnRate_Mult',           higherBetter: false },
      // Recoil
      { label: 'Horiz Recoil',    addKey: 'HorizRecoil_Add',          amKey: 'HorizRecoil_AddMult',        mKey: 'HorizRecoil_Mult',        higherBetter: false },
      { label: 'Vert Recoil',     addKey: 'VertRecoil_Add',           amKey: 'VertRecoil_AddMult',         mKey: 'VertRecoil_Mult',         higherBetter: false },
      { label: 'Recoil Recov',    addKey: 'RecoilRecov_Add',          amKey: 'RecoilRecov_AddMult',        mKey: 'RecoilRecov_Mult',        higherBetter: false },
      { label: 'ADS Recoil',      addKey: 'ZoomRecoilGain_Add',       amKey: 'ZoomRecoilGain_AddMult',     mKey: 'ZoomRecoilGain_Mult',     higherBetter: false },
      { label: 'ADS Recov Scale', addKey: 'ZoomRecoilRecovScale_Add', amKey: 'ZoomRecoilRecovScale_AddMult',mKey: 'ZoomRecoilRecovScale_Mult',higherBetter: false },
      { label: 'Recoil Delay',    addKey: 'RecoilRecovDelay_Add',     amKey: 'RecoilRecovDelay_AddMult',   mKey: 'RecoilRecovDelay_Mult',   higherBetter: false },
      // Spread
      { label: 'Base Dispersion', addKey: 'BaseDisp_Add',             amKey: 'BaseDisp_AddMult',           mKey: 'BaseDisp_Mult',           higherBetter: false },
      { label: 'Disp Gain',       addKey: 'DispGain_Add',             amKey: 'DispGain_AddMult',           mKey: 'DispGain_Mult',           higherBetter: false },
      { label: 'Max Dispersion',  addKey: 'DispMax_Add',              amKey: 'DispMax_AddMult',            mKey: 'DispMax_Mult',            higherBetter: false },
      { label: 'Spread Recov',    addKey: 'DispRecovSpeed_Add',       amKey: 'DispRecovSpeed_AddMult',     mKey: 'DispRecovSpeed_Mult',     higherBetter: true  },
      { label: 'Move Dispersion', addKey: 'VelocDisp_Add',            amKey: 'VelocDisp_AddMult',          mKey: 'VelocDisp_Mult',          higherBetter: false },
      { label: 'Move Disp Recov', addKey: 'VelocDispRecov_Add',       amKey: 'VelocDispRecov_AddMult',     mKey: 'VelocDispRecov_Mult',     higherBetter: true  },
      { label: 'ADS Dispersion',  addKey: 'ZoomDispScale_Add',        amKey: 'ZoomDispScale_AddMult',      mKey: 'ZoomDispScale_Mult',      higherBetter: false },
      { label: 'ADS Disp Recov',  addKey: 'ZoomDispRecovScale_Add',   amKey: 'ZoomDispRecovScale_AddMult', mKey: 'ZoomDispRecovScale_Mult', higherBetter: false },
      // Timing
      { label: 'Equip Time',      addKey: 'EquipTime_Add',            amKey: 'EquipTime_AddMult',          mKey: 'EquipTime_Mult',          higherBetter: false },
      { label: 'Unequip Time',    addKey: 'UnequipTime_Add',          amKey: 'UnequipTime_AddMult',        mKey: 'UnequipTime_Mult',        higherBetter: false },
      { label: 'ADS Speed',       addKey: 'ZoomSpeed_Add',            amKey: 'ZoomSpeed_AddMult',          mKey: 'ZoomSpeed_Mult',          higherBetter: true  },
      // Projectile / range
      { label: 'Proj Speed',      addKey: 'LaunchSpeed_Add',          amKey: 'LaunchSpeed_AddMult',        mKey: 'LaunchSpeed_Mult',        higherBetter: true  },
      { label: 'Falloff Range',   addKey: 'FalloffDist_Add',          amKey: 'FalloffDist_AddMult',        mKey: 'FalloffDist_Mult',        higherBetter: true  },
      // Misc
      { label: 'Loop Reload',     addKey: 'LoopReloadAmt_Add',        amKey: 'LoopReloadAmt_AddMult',      mKey: 'LoopReloadAmt_Mult',      higherBetter: true  },
    ];
    for (const mod of activeMods) {
      html += `<div class="det-cat-header">${mod.DisplayName || mod.Name}</div>`;
      let hadEffect = false;
      for (const si of MOD_STAT_INFO) {
        const add = mod[si.addKey] || 0;
        const am  = (mod[si.amKey] !== undefined && mod[si.amKey] !== null) ? mod[si.amKey] : 1;
        const mul = (mod[si.mKey]  !== undefined && mod[si.mKey]  !== null) ? mod[si.mKey]  : 1;
        const isDefault = Math.abs(add) < 0.00001 && Math.abs(am - 1) < 0.00001 && Math.abs(mul - 1) < 0.00001;
        if (isDefault) continue;
        hadEffect = true;
        let parts = [];
        if (Math.abs(add) >= 0.00001) {
          const good = si.higherBetter ? add > 0 : add < 0;
          parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">${add > 0 ? '+' : ''}${fmt(add, 2)}</span>`);
        }
        if (Math.abs(am - 1) >= 0.00001) {
          const pct = (am - 1) * 100;
          const good = si.higherBetter ? pct > 0 : pct < 0;
          parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">${pct > 0 ? '+' : ''}${fmt(pct, 1)}%</span>`);
        }
        if (Math.abs(mul - 1) >= 0.00001) {
          const good = si.higherBetter ? mul > 1 : mul < 1;
          parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">×${fmt(mul, 3)}</span>`);
        }
        html += detailRow(si.label, parts.join(' <span style="color:var(--muted)">·</span> '));
      }
      // FiringNoiseAI_dB — plain float (dB), negative = quieter = good (silencers)
      const detNoise = mod['FiringNoiseAI_dB'] || 0;
      if (Math.abs(detNoise) >= 0.00001) {
        hadEffect = true;
        const good = detNoise < 0;
        html += detailRow('Sound Level', `<span style="color:${good?'var(--green)':'var(--red)'}">${detNoise > 0 ? '+' : ''}${fmt(detNoise, 2)} dB</span>`);
      }
      if (!hadEffect) html += `<div class="detail-row" style="color:var(--muted);font-size:12px">No stat changes</div>`;
    }
    html += `</div></div>`;
  }

  // 6. Timing & Reload Behavior
  html += `<div class="detail-box"><h3>Timing & Reload</h3><div class="detail-rows">`;
  html += `<div class="det-cat-header">Handling</div>`;
  html += detailRow('Equip Time (base)', fmt(w.EquipTime_s, 3) + 's');
  html += detailRow('Unequip Time (base)', fmt(w.UnequipTime_s, 3) + 's');
  html += `<div class="det-cat-header">Fire Cycle</div>`;
  html += detailRow('Time Between Shots', fmt(60 / (s.fireRate || 1), 4) + 's');
  if (w.FiringMode === 'Burst') {
    const burstCycle = ((w.BurstSize - 1) * (60 / s.fireRate)) + s.cooldownTime;
    html += detailRow('Burst Cycle Time', fmt(burstCycle, 3) + 's');
  }
  html += detailRow('Mag Empty Time', fmt(calcMagDur(wEff, q), 2) + 's');
  html += detailRow('Full Cycle (Mag+Reload)', fmt(calcMagDur(wEff, q) + getEffectiveReloadTime(wEff, q), 2) + 's');
  html += `<div class="det-cat-header">Reload Behavior</div>`;
  html += detailBool('Looping Reloads', w.LoopingReloads);
  html += detailBool('Partial Reload', w.PartialReload);
  html += detailBool('One Ammo Fills Mag', w.OneAmmoReloadsFullClip);
  html += `</div></div>`;

  // 8. Recoil Stats
  html += `<div class="detail-box"><h3>Recoil</h3><div class="detail-rows">`;
  html += `<div class="det-cat-header">Per-Shot Recoil</div>`;
  html += detailRow('Horizontal Recoil', fmt(w.HorizRecoil || 0, 4));
  html += detailRow('Vertical Recoil', fmt(w.VertRecoil || 0, 4));
  html += detailRow('Recoil Magnitude', fmt(Math.sqrt((w.HorizRecoil||0)**2 + (w.VertRecoil||0)**2), 4));
  html += `<div class="det-cat-header">Recovery</div>`;
  html += detailRow('Recovery Speed', fmt(w.RecoilRecov || 0, 4) + 's');
  html += detailRow('Recovery Delay', fmt(w.RecoilRecovDelay || 0, 4) + 's');
  html += `<div class="det-cat-header">ADS Modifiers</div>`;
  html += detailRow('ADS Recoil Gain', fmt(w.ZoomRecoilGain || 0, 4) + '×');
  html += detailRow('ADS Recovery Scale', fmt(w.ZoomRecoilRecovScale || 0, 4) + '×');
  if (w.RecoilProfileName) {
    html += `<div class="det-cat-header">Data Asset</div>`;
    html += detailRow('Recoil Profile', `<span style="color:var(--muted)">${w.RecoilProfileName}</span>`);
  }
  html += `</div></div>`;

  // 9. Dispersion Stats
  html += `<div class="detail-box"><h3>Dispersion</h3><div class="detail-rows">`;
  html += `<div class="det-cat-header">Base Spread</div>`;
  html += detailRow('Base Dispersion', fmt(w.BaseDisp || 0, 4));
  html += detailRow('Dispersion Gain', fmt(w.DispGain || 0, 4) + ' / shot');
  html += detailRow('Max Dispersion', fmt(w.DispMax || 0, 4));
  html += `<div class="det-cat-header">Recovery</div>`;
  html += detailRow('Recovery Speed', fmt(w.DispRecovSpeed || 0, 4) + ' / s');
  html += `<div class="det-cat-header">Movement</div>`;
  html += detailRow('Velocity Dispersion', fmt(w.VelocDisp || 0, 4));
  html += detailRow('Velocity Disp Recovery', fmt(w.VelocDispRecov || 0, 4));
  html += `<div class="det-cat-header">ADS Modifiers</div>`;
  html += detailRow('ADS Dispersion Scale', fmt(w.ZoomDispScale || 0, 4) + '×');
  html += detailRow('ADS Disp Recovery Scale', fmt(w.ZoomDispRecovScale || 0, 4) + '×');
  html += detailRow('ADS Speed', fmt(w.ZoomSpeed || 0, 4) + 's');
  const hasVisualDisp = (w.MinVisualDispersion > 0) || (w.VisualDispersionMult > 0) || (w.ADSVisualDispersionMult > 0);
  if (hasVisualDisp) {
    html += `<div class="det-cat-header">Visual</div>`;
    if (w.MinVisualDispersion > 0) html += detailRow('Min Visual Dispersion', fmt(w.MinVisualDispersion, 4));
    if (w.VisualDispersionMult > 0) html += detailRow('Visual Disp Multiplier', fmt(w.VisualDispersionMult, 4) + '×');
    if (w.ADSVisualDispersionMult > 0) html += detailRow('ADS Visual Disp Mult', fmt(w.ADSVisualDispersionMult, 4) + '×');
  }
  if (w.DispersionProfileName) {
    html += `<div class="det-cat-header">Data Asset</div>`;
    html += detailRow('Dispersion Profile', `<span style="color:var(--muted)">${w.DispersionProfileName}</span>`);
  }
  html += `</div></div>`;

  // 9a. Looping Reload Details (only for weapons with looping reloads)
  if (w.LoopingReloads) {
    html += `<div class="detail-box"><h3>Looping Reload Details</h3><div class="detail-rows">`;
    html += detailRow('Entry Time', fmt(w.LoopingReloadEntryTime || 0, 3) + 's');
    html += detailRow('Loop Time', fmt(w.LoopingReloadLoopTime || 0, 3) + 's');
    html += detailRow('Exit Time', fmt(w.LoopingReloadExitTime || 0, 3) + 's');
    const tierLoopAmt = (s.loopReloadAmt != null ? s.loopReloadAmt : w.LoopingReloadBaseAmount) || 1;
    html += detailRow('Amount per Loop', tierLoopAmt + (tierLoopAmt !== (w.LoopingReloadBaseAmount || 1) ? statDelta(tierLoopAmt, w.LoopingReloadBaseAmount || 1, true) : ''));
    html += detailRow('Auto Reload Delay', fmt(w.AutoReloadDelay || 0, 3) + 's');
    html += detailRow('Reload Grace Time', fmt(w.ReloadGraceTime || 0, 3) + 's');
    const fullReloadTime = getEffectiveReloadTime(wEff, q);
    html += detailRow('Full Reload (empty→full)', fmt(fullReloadTime, 2) + 's');
    if (w.BaseReloadTime_s) {
      html += detailRow('Standard Reload (fallback)', fmt(s.reloadTime, 2) + 's', 'muted');
    }
    html += `</div></div>`;
  }

  html += `</div>`; // close detail-sections

  // ── DAMAGE FALLOFF CURVE (full width, shown when data loaded) ──
  if (w._falloff && w._falloff.hasCurve) {
    html += `<div class="chart-full" style="margin-bottom:20px">`;
    html += `<h3>Damage Falloff Curve</h3>`;
    html += `<canvas id="chart-det-falloff"></canvas>`;
    html += `</div>`;
  }

  // ── QUALITY PROGRESSION TABLE (full width) ──
  if (w.qualityTiers && w.qualityTiers.length > 1 && w.NumQualityLevels > 0) {
    html += `<div class="detail-box detail-full" style="margin-bottom:24px">`;
    html += `<h3>Upgrade Tier Progression</h3>`;
    html += `<div style="overflow-x:auto"><table class="detail-q-table">`;
    html += `<thead><tr><th>Tier</th><th>Damage</th><th>Fire Rate</th><th>Mag Size</th><th>Reload</th><th>Cooldown</th><th>Equip</th><th>Unequip</th><th>DPS</th><th>Sustained DPS</th></tr></thead><tbody>`;
    for (let qi = 0; qi < wEff.qualityTiers.length && qi < w.NumQualityLevels; qi++) {
      const t = wEff.qualityTiers[qi];
      const isActive = qi === q;
      html += `<tr class="${isActive ? 'active-q' : ''}">`;
      html += `<td>${toRoman(qi)}</td>`;
      html += `<td>${fmt(t.damage, 2)}</td>`;
      html += `<td>${fmt(t.fireRate, 1)}</td>`;
      html += `<td>${fmt(t.clipSize, 0)}</td>`;
      html += `<td>${fmt(t.reloadTime, 3)}s</td>`;
      html += `<td>${fmt(t.cooldownTime, 3)}s</td>`;
      html += `<td>${fmt(t.equipTime, 3)}s</td>`;
      html += `<td>${fmt(t.unequipTime, 3)}s</td>`;
      html += `<td style="font-weight:600;color:var(--accent)">${fmt(calcDPS(wEff, qi), 1)}</td>`;
      html += `<td>${fmt(calcSustainedDPS(wEff, qi), 1)}</td>`;
      html += `</tr>`;
    }
    html += `</tbody></table></div></div>`;
  }

  // ── PELLET PATTERN VISUALIZATION (shotguns with MultiShot data) ──
  if (w._multiShotRings && w._multiShotRings.length > 0) {
    // Compute dispersion scale from mods (choke mods reduce BaseDisp → tighter pattern)
    const baseDisp = w.BaseDisp || 1;
    const moddedDisp = wEff.BaseDisp || baseDisp;
    const dispScale = baseDisp > 0 ? moddedDisp / baseDisp : 1;
    const hasDispMod = Math.abs(dispScale - 1) > 0.005;
    html += `<div class="chart-row"><div class="chart-box">`;
    html += `<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap">`;
    html += `<h3 style="margin:0">Pellet Spread Pattern</h3>`;
    html += `<button class="seg-btn" id="det-pellet-sim" style="font-size:11px;padding:4px 12px"> Simulate Shot</button>`;
    html += `<button class="seg-btn" id="det-pellet-reset" style="font-size:11px;padding:4px 10px;color:var(--muted)">Reset</button>`;
    html += `<span id="det-pellet-shot-count" style="font-size:10px;color:var(--muted)"></span>`;
    html += `</div>`;
    if (hasDispMod) {
      const pctChange = (dispScale - 1) * 100;
      const tighter = dispScale < 1;
      html += `<div style="font-size:11px;margin-bottom:6px;text-align:center;color:${tighter ? 'var(--green)' : 'var(--red)'}">`;
      html += `Mods: Dispersion ×${fmt(dispScale,3)} (${pctChange > 0 ? '+' : ''}${fmt(pctChange,1)}% — pattern ${tighter ? 'tighter' : 'wider'})`;
      html += `</div>`;
    }
    html += `<canvas id="chart-det-pellet" width="400" height="400" style="max-width:400px;max-height:400px;margin:0 auto;display:block"></canvas>`;
    html += `<div id="det-pellet-legend" style="margin-top:6px;text-align:center"></div>`;
    html += `<div style="font-size:11px;color:var(--muted);margin-top:4px;text-align:center">`;
    html += `${w._multiShotRings.reduce((s,r) => s + r.projectiles, 0)} pellets across ${w._multiShotRings.length} rings`;
    html += ` · BaseDisp: ${fmt(baseDisp,2)}${hasDispMod ? ` → ${fmt(moddedDisp,2)}` : ''}`;
    html += ` · GrowFrac: ${fmt(w._multiShotGrowDispFrac,2)}`;
    if (w._multiShotPatternMinSize > 0) html += ` · MinSize: ${fmt(w._multiShotPatternMinSize,1)}`;
    html += `</div></div>`;
    // Ring breakdown table
    html += `<div class="chart-box"><h3>Ring Configuration</h3>`;
    html += `<table class="detail-table"><thead><tr><th>Ring</th><th>Pellets</th><th>DistanceFrac</th><th>ExtraDisp</th><th>HalfOffset</th></tr></thead><tbody>`;
    w._multiShotRings.forEach((ring, ri) => {
      html += `<tr><td>${ri}</td><td>${ring.projectiles}</td><td>${fmt(ring.distanceFrac,3)}</td><td>${fmt(ring.extraDispersion,3)}</td><td>${ring.halfOffset ? '✓' : '—'}</td></tr>`;
    });
    html += `</tbody></table></div></div>`;
  }

  // ── RECOIL PATTERN VISUALIZATION ──
  if (w._recoil && w._recoil.samples && w._recoil.samples.length > 0) {
    const hasMods = activeMods.length > 0;
    const hasTiers = (w.qualityTiers || []).length > 1;
    html += `<div class="chart-row"><div class="chart-box">`;
    html += `<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap">`;
    html += `<h3 style="margin:0">Recoil Spray Pattern</h3>`;
    html += `<div class="seg-toggle" id="det-recoil-view">`;
    if (hasTiers) html += `<button class="seg-btn active" data-rv="tiers">Tier Comparison</button>`;
    if (hasMods) html += `<button class="seg-btn${!hasTiers ? ' active' : ''}" data-rv="mods">Mod Comparison</button>`;
    if (!hasTiers && !hasMods) html += `<button class="seg-btn active" data-rv="current">Current</button>`;
    html += `</div>`;
    html += `</div>`;
    html += `<canvas id="chart-det-recoil" width="400" height="400" style="max-width:400px;max-height:400px;margin:0 auto;display:block"></canvas>`;
    html += `<div id="det-recoil-legend" style="margin-top:6px;text-align:center"></div>`;
    const detClipSize = Math.round(getStats(wEff, q).clipSize || 0);
    html += `<div style="font-size:11px;color:var(--muted);margin-top:4px;text-align:center">`;
    html += `${w._recoil.sampleCount} authored shots`;
    if (detClipSize > w._recoil.sampleCount) html += ` + ${detClipSize - w._recoil.sampleCount} procedural (mag: ${detClipSize})`;
    html += ` · Recovery: ${fmt(w._recoil.recoverySpeed,2)}s`;
    if (w._recoil.recoveryDelay > 0) html += ` (${fmt(w._recoil.recoveryDelay,2)}s delay)`;
    html += ` · ADS gain: ${fmt(w._recoil.adsGainMult,2)}×`;
    html += `</div></div>`;
    // Recoil stats table
    html += `<div class="chart-box"><h3>Recoil Profile: ${w._recoil.profileName || '—'}</h3>`;
    html += `<table class="detail-table"><tbody>`;
    html += detailRow('Sample Count', w._recoil.sampleCount);
    html += detailRow('Recovery Speed', fmt(w._recoil.recoverySpeed, 3) + 's');
    html += detailRow('Recovery Delay', fmt(w._recoil.recoveryDelay, 3) + 's');
    html += detailRow('ADS Gain Mult', fmt(w._recoil.adsGainMult, 3) + '×');
    html += detailRow('Lerp Speed', fmt(w._recoil.lerpSpeed, 3));
    html += detailRow('Procedural Swing', fmt(w._recoil.proceduralSwingSpeed, 2) + 's');
    html += detailRow('Yaw Proc. Range', `${fmt(w._recoil.yawProceduralRange[0],3)} → ${fmt(w._recoil.yawProceduralRange[1],3)}`);
    html += detailRow('Pitch Proc. Range', `${fmt(w._recoil.pitchProceduralRange[0],3)} → ${fmt(w._recoil.pitchProceduralRange[1],3)}`);
    // Max cumulative offsets (with quality + mod scaling applied)
    const recoilStats = getStats(wEff, q);
    const baseH = w.HorizRecoil || 1;
    const baseV = w.VertRecoil || 1;
    const effHMult = baseH !== 0 ? (recoilStats.horizRecoil || baseH) / baseH : 1;
    const effVMult = baseV !== 0 ? (recoilStats.vertRecoil || baseV) / baseV : 1;
    const maxYaw = Math.max(...w._recoil.samples.map(s => Math.abs(s.yaw))) * effHMult;
    const maxPitch = Math.max(...w._recoil.samples.map(s => Math.abs(s.pitch))) * effVMult;
    const hasQualityScaling = w.qualityTiers && w.qualityTiers.length > 0;
    html += detailRow('Max Yaw Offset', fmt(maxYaw, 4) + '°' + (hasQualityScaling ? ` <span style="color:var(--muted);font-size:10px">(Tier ${toRoman(q)})</span>` : ''));
    html += detailRow('Max Pitch Offset', fmt(maxPitch, 4) + '°' + (hasQualityScaling ? ` <span style="color:var(--muted);font-size:10px">(Tier ${toRoman(q)})</span>` : ''));
    html += detailRow('H-Recoil Mult', fmt(effHMult, 4) + '×');
    html += detailRow('V-Recoil Mult', fmt(effVMult, 4) + '×');
    html += `</tbody></table></div></div>`;
  }

  // ── QUALITY PROGRESSION CHART ──
  if (w.qualityTiers && w.qualityTiers.length > 1 && w.NumQualityLevels > 0) {
    const qpMetrics = { dps: 'DPS', damage: 'Damage', fireRate: 'Fire Rate', clipSize: 'Mag Size', reloadTime: 'Reload Time' };
    html += `<div class="chart-full">`;
    html += `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">`;
    html += `<h3 style="margin:0">Upgrade Tier Progression Chart</h3>`;
    html += `<div class="seg-toggle" id="det-metric-toggle">`;
    html += Object.entries(qpMetrics).map(([k,v]) => `<button class="seg-btn ${state.details.metric===k?'active':''}" data-m="${k}">${v}</button>`).join('');
    html += `</div></div>`;
    html += `<canvas id="chart-det-quality"></canvas>`;
    html += `</div>`;
  }

  document.getElementById('det-content').innerHTML = html;

  // ── WIRE QUALITY TOGGLE (lightweight — only updates tier-dependent sections) ──
  const qSeg = document.getElementById('det-q-seg');
  if (qSeg) {
    qSeg.querySelectorAll('.seg-btn').forEach(b => {
      b.onclick = () => {
        const newQ = +b.dataset.q;
        state.details.quality = newQ;
        // Update toggle active state in sticky bar
        qSeg.querySelectorAll('.seg-btn').forEach(bb => bb.classList.toggle('active', +bb.dataset.q === newQ));
        // Rebuild only the tier-dependent detail boxes
        const qSections = document.getElementById('det-q-sections');
        if (qSections && typeof buildTierDependentHTML === 'function') qSections.innerHTML = buildTierDependentHTML(newQ);
        // Re-render recoil pattern if present (quality-scaled)
        if (typeof drawRecoilPattern === 'function') drawRecoilPattern(typeof recoilViewMode !== 'undefined' ? recoilViewMode : 'current');
        // Update quality progression chart current-tier marker
        if (state.charts['chart-det-quality']) {
          const ch = state.charts['chart-det-quality'];
          if (ch.options.plugins && ch.options.plugins.annotation) {
            ch.options.plugins.annotation.annotations.currentQ = { type: 'line', xMin: newQ, xMax: newQ, borderColor: 'rgba(255,200,8,.5)', borderWidth: 2, borderDash: [4,4], label: { display: true, content: 'Current: ' + toRoman(newQ), color: '#FFC808', font: { size: 10 } } };
            ch.update();
          }
        }
      };
    });
  }

  // ── WIRE METRIC TOGGLE ──
  const toggle = document.getElementById('det-metric-toggle');
  if (toggle) {
    toggle.querySelectorAll('.seg-btn').forEach(b => {
      b.onclick = () => { state.details.metric = b.dataset.m; renderDetails(); };
    });
  }

  // ── RENDER PELLET PATTERN ──
  if (w._multiShotRings && w._multiShotRings.length > 0) {
    const pelletRingColors = ['rgba(84,200,232,0.9)', 'rgba(255,200,8,0.9)', 'rgba(229,62,65,0.85)', 'rgba(0,206,124,0.85)'];
    const pelletRings = w._multiShotRings;
    const pelletMoveDispFrac = w._multiShotMoveDispFrac || 0;
    // Dispersion scale from mods (computed above in HTML section)
    const pelletBaseDisp = w.BaseDisp || 1;
    const pelletModdedDisp = wEff.BaseDisp || pelletBaseDisp;
    const pelletDispScale = pelletBaseDisp > 0 ? pelletModdedDisp / pelletBaseDisp : 1;
    const pelletHasDispMod = Math.abs(pelletDispScale - 1) > 0.005;

    /** Draw the pellet pattern on the canvas.
     *  simShots: array of previous simulated shot arrays to overlay, or null for ideal-only view.
     *  currentSim: the newest simulated shot pellets, or null. */
    function drawPelletPattern(simShots, currentSim) {
      const canvas = document.getElementById('chart-det-pellet');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W2 = canvas.width, H = canvas.height;
      const cx = W2 / 2, cy = H / 2;
      const margin = 30;
      const maxRadius = Math.min(cx, cy) - margin;
      ctx.clearRect(0, 0, W2, H);

      // Effective scale: dispersion mod scales the entire pattern
      const effScale = pelletDispScale;

      // Outer boundary circle (base = full radius, modded may be smaller/larger)
      ctx.strokeStyle = 'rgba(255,255,255,.12)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, maxRadius, 0, Math.PI * 2); ctx.stroke();

      // If mods affect dispersion, draw the modded boundary
      if (pelletHasDispMod) {
        ctx.strokeStyle = pelletDispScale < 1 ? 'rgba(0,206,124,.25)' : 'rgba(229,62,65,.25)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(cx, cy, maxRadius * effScale, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Concentric ring guides
      ctx.strokeStyle = 'rgba(255,255,255,.06)';
      for (let r = 0.25; r < 1.0; r += 0.25) {
        ctx.beginPath(); ctx.arc(cx, cy, maxRadius * r, 0, Math.PI * 2); ctx.stroke();
      }
      // Crosshair
      ctx.strokeStyle = 'rgba(255,255,255,.1)';
      ctx.beginPath(); ctx.moveTo(cx - maxRadius, cy); ctx.lineTo(cx + maxRadius, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - maxRadius); ctx.lineTo(cx, cy + maxRadius); ctx.stroke();

      const showIdeal = !currentSim; // show ideal ring positions when no simulation active

      // Draw unmodded ring ghost outlines when mods affect dispersion
      if (pelletHasDispMod && showIdeal) {
        pelletRings.forEach((ring, ri) => {
          const ringRadius = maxRadius * ring.distanceFrac; // unscaled = base
          ctx.strokeStyle = 'rgba(255,255,255,.06)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath(); ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        });
      }

      // Draw ring outlines (scaled by dispersion mod)
      pelletRings.forEach((ring, ri) => {
        const ringRadius = maxRadius * ring.distanceFrac * effScale;
        const color = pelletRingColors[ri % pelletRingColors.length];
        ctx.strokeStyle = color.replace(/[\d.]+\)$/, showIdeal ? '0.3)' : '0.12)');
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      });

      if (showIdeal) {
        // Draw unmodded ghost pellets when mods tighten/widen the pattern
        if (pelletHasDispMod) {
          pelletRings.forEach((ring, ri) => {
            const ringRadius = maxRadius * ring.distanceFrac; // unscaled
            const step = (Math.PI * 2) / ring.projectiles;
            const offset = ring.halfOffset ? step * 0.5 : 0;
            for (let i = 0; i < ring.projectiles; i++) {
              const angle = offset + step * i;
              const px = cx + Math.sin(angle) * ringRadius;
              const py = cy - Math.cos(angle) * ringRadius;
              ctx.fillStyle = 'rgba(255,255,255,.08)';
              ctx.beginPath();
              ctx.arc(px, py, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          });
        }
        // Draw ideal (deterministic) pellet positions (scaled)
        pelletRings.forEach((ring, ri) => {
          const ringRadius = maxRadius * ring.distanceFrac * effScale;
          const color = pelletRingColors[ri % pelletRingColors.length];
          const step = (Math.PI * 2) / ring.projectiles;
          const offset = ring.halfOffset ? step * 0.5 : 0;
          for (let i = 0; i < ring.projectiles; i++) {
            const angle = offset + step * i;
            const px = cx + Math.sin(angle) * ringRadius;
            const py = cy - Math.cos(angle) * ringRadius;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(px, py, ring.projectiles <= 1 ? 6 : 5, 0, Math.PI * 2);
            ctx.fill();
            // Extra dispersion halo
            if (ring.extraDispersion > 0) {
              const haloR = maxRadius * ring.extraDispersion * 0.15;
              ctx.strokeStyle = color.replace(/[\d.]+\)$/, '0.2)');
              ctx.lineWidth = 1;
              ctx.beginPath(); ctx.arc(px, py, haloR, 0, Math.PI * 2); ctx.stroke();
            }
          }
        });
      }

      // Draw previous simulated shots as faded dots
      if (simShots && simShots.length > 0) {
        for (let si = 0; si < simShots.length; si++) {
          const shot = simShots[si];
          const isCurrent = (si === simShots.length - 1) && !currentSim;
          const age = currentSim ? (simShots.length - si) : (simShots.length - 1 - si);
          const fadeAlpha = currentSim
            ? Math.max(0.06, 0.3 - age * 0.03)
            : (si === simShots.length - 1 ? 0.9 : Math.max(0.06, 0.3 - age * 0.03));
          for (const p of shot) {
            ctx.fillStyle = p.color.replace(/[\d.]+\)$/, `${fadeAlpha})`);
            ctx.beginPath();
            ctx.arc(cx + p.x * maxRadius, cy + p.y * maxRadius, isCurrent ? 5 : 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw current simulated shot (bright)
      if (currentSim) {
        for (const p of currentSim) {
          // Bright pellet
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(cx + p.x * maxRadius, cy + p.y * maxRadius, 5, 0, Math.PI * 2);
          ctx.fill();
          // Glow
          ctx.strokeStyle = p.color.replace(/[\d.]+\)$/, '0.4)');
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx + p.x * maxRadius, cy + p.y * maxRadius, 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Center dot
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fill();

      // Legend
      ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      pelletRings.forEach((ring, ri) => {
        const color = pelletRingColors[ri % pelletRingColors.length];
        ctx.fillStyle = color;
        ctx.fillRect(8, 8 + ri * 16, 8, 8);
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.fillText(`Ring ${ri}: ${ring.projectiles}p @ ${fmt(ring.distanceFrac,2)}` + (ring.extraDispersion > 0 ? ` ±${fmt(ring.extraDispersion,2)}` : ' (fixed)'), 20, 16 + ri * 16);
      });

      // Mode label
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      ctx.textAlign = 'right';
      ctx.fillText(currentSim || (simShots && simShots.length) ? 'Simulated' : 'Ideal Pattern', W2 - 8, 14);
      if (pelletHasDispMod) {
        ctx.fillStyle = pelletDispScale < 1 ? 'rgba(0,206,124,.6)' : 'rgba(229,62,65,.6)';
        ctx.fillText(`Disp ×${fmt(pelletDispScale,2)}`, W2 - 8, 28);
        ctx.fillStyle = 'rgba(255,255,255,.2)';
        ctx.fillText('Base (ghost)', W2 - 8, 42);
      }

      // HTML legend for mod info
      const legendEl = document.getElementById('det-pellet-legend');
      if (legendEl) {
        if (pelletHasDispMod) {
          const tighter = pelletDispScale < 1;
          legendEl.innerHTML =
            `<span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;margin-right:14px">` +
            `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${tighter ? 'rgba(0,206,124,.7)' : 'rgba(229,62,65,.7)'}"></span>` +
            `<span style="color:var(--text)">With Mods (×${fmt(pelletDispScale,3)})</span></span>` +
            `<span style="display:inline-flex;align-items:center;gap:5px;font-size:11px">` +
            `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.15)"></span>` +
            `<span style="color:var(--muted)">Base (no mods)</span></span>`;
        } else {
          legendEl.innerHTML = '';
        }
      }
    }

    /** Generate one simulated shot — returns array of {x, y, color} in normalized coords (-1 to 1) */
    function simulatePelletShot() {
      const pellets = [];
      const simScale = pelletDispScale; // apply mod dispersion scaling
      // Whole-pattern shift from MovePatternDispersionFrac (also scaled)
      let patternDx = 0, patternDy = 0;
      if (pelletMoveDispFrac > 0) {
        const moveAngle = Math.random() * Math.PI * 2;
        const moveDist = pelletMoveDispFrac * simScale * Math.sqrt(Math.random());
        patternDx = Math.sin(moveAngle) * moveDist;
        patternDy = -Math.cos(moveAngle) * moveDist;
      }
      pelletRings.forEach((ring, ri) => {
        const color = pelletRingColors[ri % pelletRingColors.length];
        const ringRadius = ring.distanceFrac * simScale;
        const step = (Math.PI * 2) / ring.projectiles;
        const offset = ring.halfOffset ? step * 0.5 : 0;
        for (let i = 0; i < ring.projectiles; i++) {
          const angle = offset + step * i;
          let px = Math.sin(angle) * ringRadius;
          let py = -Math.cos(angle) * ringRadius;
          // Per-pellet random jitter from ExtraDispersion (scaled by mod)
          if (ring.extraDispersion > 0) {
            const jitterAngle = Math.random() * Math.PI * 2;
            const jitterDist = ring.extraDispersion * 0.15 * simScale * Math.sqrt(Math.random());
            px += Math.sin(jitterAngle) * jitterDist;
            py += -Math.cos(jitterAngle) * jitterDist;
          }
          pellets.push({ x: px + patternDx, y: py + patternDy, color });
        }
      });
      return pellets;
    }

    // State for simulation history
    const simHistory = [];

    // Initial draw: ideal pattern
    drawPelletPattern(null, null);

    // Wire buttons
    const simBtn = document.getElementById('det-pellet-sim');
    const resetBtn = document.getElementById('det-pellet-reset');
    const shotCountEl = document.getElementById('det-pellet-shot-count');
    if (simBtn) {
      simBtn.onclick = () => {
        const shot = simulatePelletShot();
        simHistory.push(shot);
        drawPelletPattern(simHistory.slice(0, -1), shot);
        if (shotCountEl) shotCountEl.textContent = `Shot ${simHistory.length}`;
      };
    }
    if (resetBtn) {
      resetBtn.onclick = () => {
        simHistory.length = 0;
        drawPelletPattern(null, null);
        if (shotCountEl) shotCountEl.textContent = '';
      };
    }
  }

  // ── RENDER RECOIL PATTERN ──
  if (w._recoil && w._recoil.samples && w._recoil.samples.length > 0) {

    /** Draw a single recoil trace on the canvas.
     *  samples: [{yaw, pitch}], color: path color string, dotColorFn: (t) => fillStyle,
     *  showLabels: show shot numbers, dotRadius: dot size */
    function drawRecoilTrace(ctx, samples, cx, cy, scale, { color, dotColorFn, showLabels, dotRadius, dashPattern, authoredCount }) {
      const authCount = authoredCount || samples.length;
      // Authored path (solid)
      ctx.strokeStyle = color;
      ctx.lineWidth = dashPattern ? 1 : 1.5;
      if (dashPattern) ctx.setLineDash(dashPattern);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let i = 0; i < Math.min(samples.length, authCount); i++) ctx.lineTo(cx + samples[i].yaw * scale, cy - samples[i].pitch * scale);
      ctx.stroke();
      if (dashPattern) ctx.setLineDash([]);

      // Procedural path (dashed) if there are extra shots
      if (samples.length > authCount) {
        ctx.strokeStyle = color.replace(/[\d.]+\)$/, '0.35)');
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx + samples[authCount - 1].yaw * scale, cy - samples[authCount - 1].pitch * scale);
        for (let i = authCount; i < samples.length; i++) ctx.lineTo(cx + samples[i].yaw * scale, cy - samples[i].pitch * scale);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Dots
      samples.forEach((s, i) => {
        const px = cx + s.yaw * scale;
        const py = cy - s.pitch * scale;
        const isProcedural = i >= authCount;
        const t = i / Math.max(1, samples.length - 1);
        ctx.fillStyle = dotColorFn(t);
        if (isProcedural) {
          // Hollow ring for procedural shots
          ctx.strokeStyle = dotColorFn(t);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, (dotRadius || 4) - 0.5, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, dotRadius || 4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (showLabels && (i === 0 || i === samples.length - 1 || i === authCount - 1 || i === authCount || (samples.length <= 25) || (i % 5 === 0))) {
          ctx.fillStyle = isProcedural ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.5)';
          ctx.font = '9px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(i + 1), px, py - 7);
        }
      });
    }

    /** Extend authored recoil samples with procedural continuation for extended magazines.
     *  Mirrors SampleProceduralRecoil from RecoilManager.as */
    function extendWithProceduralSamples(authored, effectiveClipSize, recoilProfile, fireRateRPM) {
      if (effectiveClipSize <= authored.length) return authored;
      const rp = recoilProfile;
      const extraShots = effectiveClipSize - authored.length;
      if (extraShots <= 0 || !rp) return authored;

      const extended = authored.slice(); // copy authored
      const lastAuthored = authored.length > 0 ? authored[authored.length - 1] : { yaw: 0, pitch: 0 };
      let cumYaw = lastAuthored.yaw, cumPitch = lastAuthored.pitch;

      // Procedural sine increment per shot: (2π / shotsPerSecond) / swingSpeed
      const shotsPerSec = fireRateRPM > 0 ? fireRateRPM / 60 : 10;
      const sampleInc = (2 * Math.PI) / shotsPerSec;
      const incSize = sampleInc / Math.max(rp.proceduralSwingSpeed, 0.1);

      // Determine initial sine phase from the last authored delta direction
      const lastDeltaYaw = authored.length >= 2 ? authored[authored.length-1].yaw - authored[authored.length-2].yaw : 0;
      const lastDeltaPitch = authored.length >= 2 ? authored[authored.length-1].pitch - authored[authored.length-2].pitch : 0;
      let yawPhase = lastDeltaYaw >= 0 ? Math.PI - Math.asin(0) : Math.asin(0);
      let pitchPhase = lastDeltaPitch >= 0 ? Math.PI * 1.5 : Math.PI * 0.5;

      const mapRange = (val, min, max) => min + (max - min) * (val + 1) / 2; // map [-1,1] → [min,max]

      for (let i = 0; i < extraShots; i++) {
        yawPhase = ((yawPhase + incSize + Math.PI) % (2 * Math.PI)) - Math.PI;
        pitchPhase = ((pitchPhase + incSize + Math.PI) % (2 * Math.PI)) - Math.PI;

        const yawSample = Math.sin(yawPhase + incSize) - Math.sin(yawPhase);
        const pitchSample = Math.sin(pitchPhase + incSize) - Math.sin(pitchPhase);

        const yawDelta = -mapRange(yawSample, rp.yawProceduralRange[0], rp.yawProceduralRange[1]);
        const pitchDelta = mapRange(pitchSample, rp.pitchProceduralRange[0], rp.pitchProceduralRange[1]);

        cumYaw += yawDelta;
        cumPitch += pitchDelta;
        extended.push({ yaw: cumYaw, pitch: cumPitch, _procedural: true });
      }
      return extended;
    }

    // Tier colors for comparison (up to 4 tiers)
    const TIER_COLORS = [
      { line: 'rgba(84,200,232,0.5)',  dot: (t) => `rgba(84,${Math.round(180+40*(1-t))},232,0.85)`,  label: 'cyan' },
      { line: 'rgba(120,220,120,0.5)', dot: (t) => `rgba(100,${Math.round(200+30*(1-t))},100,0.85)`, label: 'green' },
      { line: 'rgba(255,180,60,0.5)',  dot: (t) => `rgba(255,${Math.round(160+40*(1-t))},60,0.85)`,  label: 'orange' },
      { line: 'rgba(229,62,65,0.5)',   dot: (t) => `rgba(229,${Math.round(62+40*(1-t))},65,0.85)`,   label: 'red' },
    ];
    const CURRENT_DOT = (t) => { const r = Math.round(255*Math.min(1,t*2)); const g = Math.round(255*Math.min(1,(1-t)*2)); return `rgba(${r},${g},60,0.9)`; };
    const GHOST_DOT = (t) => `rgba(84,${Math.round(180+40*(1-t))},232,0.7)`;

    function drawRecoilPattern(mode) {
      const canvas = document.getElementById('chart-det-recoil');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W2 = canvas.width, H = canvas.height;
      const cx = W2 / 2, cy = H - 30;
      const margin = 30;
      ctx.clearRect(0, 0, W2, H);

      const curQ = state.details.quality || 0;
      const curStats = getStats(wEff, curQ);
      const effClipSize = Math.round(curStats.clipSize || 0);
      const authoredCount = w._recoil.sampleCount;
      const fireRate = curStats.fireRate || 600;
      const rawSamples = extendWithProceduralSamples(w._recoil.samples, effClipSize, w._recoil, fireRate);

      // Build all traces we need to draw and find global bounds
      const traces = []; // { samples, color, dotFn, label, showLabels, dotRadius, dashPattern }
      let allYaw = [], allPitch = [];

      if (mode === 'tiers') {
        // Show all tiers, highlight the current one
        const numTiers = (w.qualityTiers || []).length;
        for (let ti = 0; ti < numTiers; ti++) {
          const tStats = getStats(w, ti); // unmodded weapon tiers
          const hm = tStats.horizRecoil || 1, vm = tStats.vertRecoil || 1;
          const samples = rawSamples.map(s => ({ yaw: s.yaw * hm, pitch: s.pitch * vm, _procedural: s._procedural }));
          const isCurrent = ti === curQ;
          const tc = TIER_COLORS[ti % TIER_COLORS.length];
          traces.push({
            samples, authoredCount,
            color: isCurrent ? 'rgba(229,62,65,0.5)' : tc.line.replace(/[\d.]+\)$/, (isCurrent ? '0.5' : '0.3') + ')'),
            dotColorFn: isCurrent ? CURRENT_DOT : (t2) => tc.dot(t2).replace(/[\d.]+\)$/, '0.5)'),
            showLabels: isCurrent,
            dotRadius: isCurrent ? 4 : 3,
            dashPattern: isCurrent ? null : [4, 3],
            label: `Tier ${toRoman(ti)}`,
            hm, vm,
          });
          allYaw.push(...samples.map(s => s.yaw));
          allPitch.push(...samples.map(s => s.pitch));
        }
      } else if (mode === 'mods') {
        // Unmodded at current tier (ghost)
        const baseStats = getStats(w, curQ); // unmodded weapon at current tier
        const baseHm = baseStats.horizRecoil || 1, baseVm = baseStats.vertRecoil || 1;
        const baseSamples = rawSamples.map(s => ({ yaw: s.yaw * baseHm, pitch: s.pitch * baseVm, _procedural: s._procedural }));
        traces.push({
          samples: baseSamples, authoredCount,
          color: 'rgba(84,200,232,0.35)', dotColorFn: GHOST_DOT,
          showLabels: false, dotRadius: 3.5, dashPattern: [4, 3],
          label: 'Unmodded', hm: baseHm, vm: baseVm,
        });
        allYaw.push(...baseSamples.map(s => s.yaw));
        allPitch.push(...baseSamples.map(s => s.pitch));
        // Modded at current tier (current)
        const modHm = curStats.horizRecoil || 1, modVm = curStats.vertRecoil || 1;
        const modSamples = rawSamples.map(s => ({ yaw: s.yaw * modHm, pitch: s.pitch * modVm, _procedural: s._procedural }));
        traces.push({
          samples: modSamples, authoredCount,
          color: 'rgba(229,62,65,0.5)', dotColorFn: CURRENT_DOT,
          showLabels: true, dotRadius: 4, dashPattern: null,
          label: 'Modded', hm: modHm, vm: modVm,
        });
        allYaw.push(...modSamples.map(s => s.yaw));
        allPitch.push(...modSamples.map(s => s.pitch));
      } else {
        // 'current' — just show the current modded+tier pattern
        const hm = curStats.horizRecoil || 1, vm = curStats.vertRecoil || 1;
        const samples = rawSamples.map(s => ({ yaw: s.yaw * hm, pitch: s.pitch * vm, _procedural: s._procedural }));
        traces.push({
          samples, authoredCount,
          color: 'rgba(229,62,65,0.5)', dotColorFn: CURRENT_DOT,
          showLabels: true, dotRadius: 4, dashPattern: null,
          label: 'Current', hm, vm,
        });
        allYaw.push(...samples.map(s => s.yaw));
        allPitch.push(...samples.map(s => s.pitch));
      }

      // Scale from the LARGEST trace so all fit, with padding
      const maxAbsYaw = Math.max(0.001, Math.max(...allYaw.map(Math.abs)));
      const maxAbsPitch = Math.max(0.001, Math.max(...allPitch.map(Math.abs)));
      const scaleX = (W2 / 2 - margin) / (maxAbsYaw * 1.1);
      const scaleY = (H - margin * 2) / (maxAbsPitch * 1.1);
      const scale = Math.min(scaleX, scaleY);

      // Grid
      ctx.strokeStyle = 'rgba(255,255,255,.06)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, margin); ctx.lineTo(cx, H - margin); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(margin, cy); ctx.lineTo(W2 - margin, cy); ctx.stroke();

      // Draw traces (ghost/reference first, highlighted last)
      for (const tr of traces) {
        drawRecoilTrace(ctx, tr.samples, cx, cy, scale, {
          color: tr.color, dotColorFn: tr.dotColorFn,
          showLabels: tr.showLabels, dotRadius: tr.dotRadius,
          dashPattern: tr.dashPattern, authoredCount: tr.authoredCount,
        });
      }

      // Origin crosshair
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();

      // Axis labels
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('← Left    Yaw    Right →', cx, H - 6);
      ctx.save();
      ctx.translate(10, H / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('Pitch (upward) →', 0, 0);
      ctx.restore();

      // Legend
      const legendEl = document.getElementById('det-recoil-legend');
      if (legendEl) {
        let legendHtml = '';
        if (mode === 'tiers') {
          const numTiers = (w.qualityTiers || []).length;
          for (let ti = 0; ti < numTiers; ti++) {
            const tStats = getStats(w, ti);
            const hm = tStats.horizRecoil || 1, vm = tStats.vertRecoil || 1;
            const tc = TIER_COLORS[ti % TIER_COLORS.length];
            const isCurrent = ti === curQ;
            const dotBg = isCurrent ? 'rgba(229,100,60,0.9)' : tc.line;
            legendHtml += `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;margin-right:12px${isCurrent ? ';font-weight:700' : ''}">`;
            legendHtml += `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${dotBg}"></span>`;
            legendHtml += `<span style="color:${isCurrent ? 'var(--text)' : 'var(--muted)'}">${toRoman(ti)}</span>`;
            legendHtml += `<span style="color:var(--muted);font-size:10px">H×${fmt(hm,2)} V×${fmt(vm,2)}</span>`;
            legendHtml += `</span>`;
          }
        } else if (mode === 'mods') {
          const baseStats = getStats(w, curQ);
          const modHm = curStats.horizRecoil || 1, modVm = curStats.vertRecoil || 1;
          const baseHm = baseStats.horizRecoil || 1, baseVm = baseStats.vertRecoil || 1;
          legendHtml += `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;margin-right:12px">`;
          legendHtml += `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:rgba(84,200,232,0.75)"></span>`;
          legendHtml += `Unmodded <span style="color:var(--muted);font-size:10px">H×${fmt(baseHm,2)} V×${fmt(baseVm,2)}</span></span>`;
          legendHtml += `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700">`;
          legendHtml += `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:rgba(229,100,60,0.9)"></span>`;
          legendHtml += `Modded <span style="color:var(--muted);font-size:10px">H×${fmt(modHm,2)} V×${fmt(modVm,2)}</span></span>`;
        } else {
          const hm = curStats.horizRecoil || 1, vm = curStats.vertRecoil || 1;
          legendHtml = `<span style="font-size:11px;color:var(--muted)">Tier ${toRoman(curQ)} · H ×${fmt(hm,3)} · V ×${fmt(vm,3)}</span>`;
        }
        // Procedural extension indicator
        if (effClipSize > authoredCount) {
          legendHtml += `<div style="font-size:10px;color:var(--muted);margin-top:4px">`;
          legendHtml += `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;border:1.5px solid rgba(255,255,255,.4);margin-right:4px;vertical-align:middle"></span>`;
          legendHtml += `Shots ${authoredCount + 1}–${effClipSize} are procedural (mag size: ${effClipSize})`;
          legendHtml += `</div>`;
        }
        legendEl.innerHTML = legendHtml;
      }
    }

    // Determine initial mode
    const hasMods = activeMods.length > 0;
    const hasTiers = (w.qualityTiers || []).length > 1;
    let recoilViewMode = hasTiers ? 'tiers' : (hasMods ? 'mods' : 'current');
    drawRecoilPattern(recoilViewMode);

    // Wire view toggle buttons
    const viewToggle = document.getElementById('det-recoil-view');
    if (viewToggle) {
      viewToggle.querySelectorAll('.seg-btn').forEach(btn => {
        btn.onclick = () => {
          viewToggle.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          recoilViewMode = btn.dataset.rv;
          drawRecoilPattern(recoilViewMode);
        };
      });
    }
  }

  // ── RENDER DAMAGE FALLOFF CHART ──
  if (w._falloff && w._falloff.hasCurve) {
    const foData = w._falloff;
    renderChart('chart-det-falloff', 'line', {
      labels: foData.distances.map(d => (d / 100).toFixed(0) + 'm'),
      datasets: [{
        label: displayName(w),
        data: foData.multipliers,
        borderColor: getColor(w), backgroundColor: getColor(w).replace('0.85','0.15'),
        tension: 0.3, pointRadius: 2, fill: true,
      }]
    }, {
      scales: {
        x: { ...chartScaleColor(), title: { display: true, text: 'Distance', color: '#9A999E' } },
        y: { ...chartScaleColor(), title: { display: true, text: 'Damage Multiplier', color: '#9A999E' }, min: 0, max: Math.max(1.1, ...foData.multipliers) * 1.05 }
      },
      plugins: {
        legend: { display: false },
        annotation: { annotations: { fullDmg: { type: 'line', yMin: 1, yMax: 1, borderColor: 'rgba(255,255,255,.15)', borderWidth: 1, borderDash: [4,4] } } }
      }
    });
  }

  // ── RENDER QUALITY CHART ──
  if (w.qualityTiers && w.qualityTiers.length > 1 && w.NumQualityLevels > 0) {
    const qLabels = [];
    for (let i = 0; i < w.NumQualityLevels; i++) qLabels.push(toRoman(i));
    const qpFn = {
      dps: (qi) => calcDPS(wEff, qi),
      damage: (qi) => getStats(wEff, qi).damage,
      fireRate: (qi) => getStats(wEff, qi).fireRate,
      clipSize: (qi) => getStats(wEff, qi).clipSize,
      reloadTime: (qi) => getStats(wEff, qi).reloadTime,
    }[state.details.metric];
    const metricLabels = { dps: 'DPS', damage: 'Damage', fireRate: 'Fire Rate (RPM)', clipSize: 'Mag Size', reloadTime: 'Reload Time (s)' };
    renderChart('chart-det-quality', 'line', {
      labels: qLabels,
      datasets: [{
        label: displayName(w),
        data: qLabels.map((_,i) => qpFn(i)),
        borderColor: getColor(w), backgroundColor: getColor(w).replace('0.85','0.15'),
        tension: 0.2, pointRadius: state.settings.chartPointSize, pointHoverRadius: state.settings.chartPointSize + 2, fill: true,
      }]
    }, {
      scales: { x: chartScaleColor(), y: { ...chartScaleColor(), title: { display: true, text: metricLabels[state.details.metric], color: '#9A999E' } } },
      plugins: {
        legend: { display: false },
        annotation: q < w.NumQualityLevels ? {
          annotations: { currentQ: { type: 'line', xMin: q, xMax: q, borderColor: 'rgba(255,200,8,.5)', borderWidth: 2, borderDash: [4,4], label: { display: true, content: 'Current: ' + toRoman(q), color: '#FFC808', font: { size: 10 } } } }
        } : undefined
      }
    });
  }
}

/* ════════════════════════════════════════════════════════════════
   TAB: SHIELD DETAILS
   ════════════════════════════════════════════════════════════════ */
function renderShieldDetails() {
  const stickyInfoEl = document.getElementById('det-sticky-info');
  if (!state.shields.length) {
    if (stickyInfoEl) stickyInfoEl.innerHTML = '';
    const sqEl = document.getElementById('det-sticky-quality'); if (sqEl) sqEl.innerHTML = '';
    document.getElementById('det-content').innerHTML = '<div class="no-data">No shield data loaded. Drop an ArmorData CSV to view shield details.</div>';
    return;
  }

  // Populate shield selector
  const sel = document.getElementById('det-shield');
  const opts = state.filteredShields.map((s,i) => `<option value="${i}"${state.details.shield === i ? ' selected' : ''}>${s.DisplayName || s.ArmorType}</option>`);
  sel.innerHTML = opts.join('');
  if (state.details.shield === null || state.details.shield >= state.shields.length) {
    state.details.shield = 0;
    sel.value = '0';
  }
  sel.onchange = () => { state.details.shield = +sel.value; renderDetails(); };

  const si = state.details.shield;
  const shield = state.shields[si];
  if (!shield) return;

  const q = state.details.quality;
  const sq = Math.min(q, (shield.qualityTiers || []).length - 1);
  const ss = getShieldStats(shield, sq);
  const shieldColor = SHIELD_COLORS[shield.ArmorType] || '#888';

  // ── STICKY: Row 1 badge info ──
  if (stickyInfoEl) {
    let badgeHtml = '';
    badgeHtml += `<span class="det-name" style="color:${shieldColor};font-size:15px;font-weight:700;white-space:nowrap"> ${shield.DisplayName || shield.ArmorType}</span>`;
    badgeHtml += `<span class="badge" style="background:${shieldColor}22;border:1px solid ${shieldColor};color:${shieldColor}">${shield.ArmorType}</span>`;
    if (shield.Rarity) badgeHtml += rarityBadge(shield.Rarity);
    stickyInfoEl.innerHTML = badgeHtml;
  }

  // ── STICKY: Row 3 quality tier ──
  const stickyQEl = document.getElementById('det-sticky-quality');
  const maxSQ = Math.max(0, state.shieldMaxQ);
  if (stickyQEl) {
    if (maxSQ > 0) {
      let qHtml = `<div class="q-inline" style="margin:8px 0 0">`;
      qHtml += `<span class="q-label-text">Upgrade Tier</span>`;
      qHtml += `<div class="seg-toggle" id="det-q-seg">`;
      for (let qi = 0; qi <= maxSQ; qi++) qHtml += `<button class="seg-btn${qi===q?' active':''}" data-q="${qi}">${toRoman(qi)}</button>`;
      qHtml += `</div></div>`;
      stickyQEl.innerHTML = qHtml;
    } else {
      stickyQEl.innerHTML = '';
    }
  }

  let html = '';

  // ── SUMMARY CARDS ──
  html += `<div class="summary-cards" style="margin-bottom:20px">`;
  html += statCard('Total Shield HP', fmt(ss.totalHP, 0), `${shield.MaxArmorPlates} plate × ${fmt(ss.totalHP / Math.max(shield.MaxArmorPlates, 1), 1)} HP`);
  html += statCard('Damage Mitigation', fmt(ss.mitigation * 100, 1) + '%', 'damage reduction');
  html += statCard('Effective HP', fmt(ss.mitigation < 1 ? ss.totalHP / (1 - ss.mitigation) : Infinity, 0), 'raw dmg to deplete shield');
  html += statCard('Max Armor Plates', shield.MaxArmorPlates);
  html += statCard('Base Armor Value', fmt(shield.BaseArmorValue, 0));
  html += statCard('Durability Loss', fmt(shield.DurabilityLossFromArmorDamage || 0, 4), 'from armor damage');
  html += statCard('Mobile Repair', shield.AllowMobileRepair ? '<span style="color:var(--green)">Yes</span>' : '<span style="color:var(--muted)">No</span>');
  html += statCard('Mod Slots', shield.NumModSlots || 0);
  html += `</div>`;

  // ── DETAIL SECTIONS (2-column grid) ──
  html += `<div class="detail-sections">`;

  // 1. Base Stats
  html += `<div class="detail-box"><h3>Base Stats</h3><div class="detail-rows">`;
  html += detailRowAccent('Armor Per Plate', fmt(shield.BaseArmorPerPlate, 2));
  html += detailRowAccent('Damage Mitigation', fmt(shield.BaseDamageMitigation * 100, 2) + '%');
  html += detailRow('Max Armor Plates', shield.MaxArmorPlates);
  html += detailRow('Base Armor Value', fmt(shield.BaseArmorValue, 2));
  html += detailRow('Total Shield HP (base)', fmt(shield.BaseArmorPerPlate * shield.MaxArmorPlates, 0));
  html += detailRow('Durability Loss / Hit', fmt(shield.DurabilityLossFromArmorDamage || 0, 4));
  html += detailBool('Mobile Repair', shield.AllowMobileRepair);
  html += `</div></div>`;

  // 2. Quality-Adjusted Stats
  html += `<div class="detail-box"><h3>Tier-Adjusted Stats (${toRoman(sq)})</h3><div class="detail-rows">`;
  const qTier = shield.qualityTiers[sq] || { armorPerPlate: shield.BaseArmorPerPlate, damageMitigation: shield.BaseDamageMitigation };
  const qArmorPerPlate = qTier.armorPerPlate;
  const qMitigation = qTier.damageMitigation;
  html += detailRowAccent('Armor Per Plate', fmt(qArmorPerPlate, 2) + (qArmorPerPlate !== shield.BaseArmorPerPlate ? ` <span style="color:${qArmorPerPlate > shield.BaseArmorPerPlate ? 'var(--green)' : 'var(--red)'}; font-size:10px">(${qArmorPerPlate > shield.BaseArmorPerPlate ? '+' : ''}${fmt(((qArmorPerPlate - shield.BaseArmorPerPlate) / shield.BaseArmorPerPlate) * 100, 1)}%)</span>` : ''));
  html += detailRowAccent('Damage Mitigation', fmt(qMitigation * 100, 2) + '%' + (qMitigation !== shield.BaseDamageMitigation ? ` <span style="color:${qMitigation > shield.BaseDamageMitigation ? 'var(--green)' : 'var(--red)'}; font-size:10px">(${qMitigation > shield.BaseDamageMitigation ? '+' : ''}${fmt(((qMitigation - shield.BaseDamageMitigation) / shield.BaseDamageMitigation) * 100, 1)}%)</span>` : ''));
  html += detailRowAccent('Total Shield HP', fmt(ss.totalHP, 0));
  html += detailRow('Effective HP (raw)', fmt(ss.mitigation < 1 ? ss.totalHP / (1 - ss.mitigation) : Infinity, 0));
  html += `</div></div>`;

  // 3. Mod Slots
  html += `<div class="detail-box"><h3>Mod Slots</h3><div class="detail-rows">`;
  html += detailRow('Total Slots', shield.NumModSlots || 0);
  if (shield.ModSlotsList && shield.ModSlotsList.length > 0) {
    shield.ModSlotsList.forEach((slot, i) => {
      html += detailRow('Slot ' + (i + 1), `<span style="color:var(--text)">${slot}</span>`);
    });
  } else {
    html += `<div class="detail-row" style="color:var(--muted);font-size:12px;justify-content:center">No mod slots</div>`;
  }
  html += `</div></div>`;

  // 4. Survivability Summary
  html += `<div class="detail-box"><h3>Survivability Summary</h3><div class="detail-rows">`;
  const playerHP = getPlayerHP();
  html += detailRow('Player HP', playerHP);
  html += detailRowAccent('Total EHP (Shield + HP)', fmt(playerHP + ss.totalHP, 0));
  html += detailRow('Shield Break Threshold', fmt(ss.totalHP, 0) + ' mitigated dmg');
  html += detailRow('Unmitigated Shield Break', fmt(ss.mitigation < 1 ? ss.totalHP / (1 - ss.mitigation) : Infinity, 0) + ' raw dmg');
  html += `</div></div>`;

  // 5. Economy (only if loaded)
  if (shield._coinValue != null) {
    html += `<div class="detail-box"><h3>Economy</h3><div class="detail-rows">`;
    html += detailRow('Sell Value', `<span style="color:#ffd700"> ${shield._coinValue.toLocaleString()}</span>`);
    if (shield._economyTier) html += detailRow('Economy Tier', shield._economyTier);
    html += detailBool('Craftable', shield._craftable);
    html += `</div></div>`;
  }

  html += `</div>`; // close detail-sections

  // ── WEAPON EFFECTIVENESS TABLE ──
  if (state.weapons.length > 0) {
    const weaponQ = q; // use same quality for weapons
    const sortedW = [...state.filtered].sort((a, b) => {
      const ttkA = calcShieldedTTK(a, playerHP, ss.totalHP, ss.mitigation, weaponQ);
      const ttkB = calcShieldedTTK(b, playerHP, ss.totalHP, ss.mitigation, weaponQ);
      return ttkA - ttkB;
    });

    html += `<div class="detail-box detail-full" style="margin-bottom:24px">`;
    html += `<h3>Weapon Effectiveness vs ${shield.DisplayName || shield.ArmorType} (Tier ${toRoman(sq)})</h3>`;
    html += `<div style="overflow-x:auto"><table class="detail-q-table">`;
    html += `<thead><tr>`;
    html += `<th>#</th><th>Weapon</th><th>Type</th>`;
    html += `<th>TTK (Shielded)</th><th>Shots to Kill</th><th>Shield Break Time</th>`;
    html += `<th>TTK (No Shield)</th><th>TTK Increase</th>`;
    html += `</tr></thead><tbody>`;

    sortedW.forEach((w, idx) => {
      const shTTK = calcShieldedTTK(w, playerHP, ss.totalHP, ss.mitigation, weaponQ);
      const shSTK = calcShotsToKill(w, playerHP, ss.totalHP, ss.mitigation, weaponQ);
      const shBreak = calcShieldedTTK(w, Infinity, ss.totalHP, ss.mitigation, weaponQ);
      const noShieldTTK = calcTTK(w, playerHP, weaponQ);
      const ttkIncrease = shTTK < Infinity && noShieldTTK < Infinity ? shTTK - noShieldTTK : Infinity;
      const pctIncrease = noShieldTTK > 0 && ttkIncrease < Infinity ? (ttkIncrease / noShieldTTK) * 100 : 0;

      const wColor = getColor(w);
      html += `<tr>`;
      html += `<td style="color:var(--muted)">${idx + 1}</td>`;
      html += `<td style="color:${wColor};font-weight:500">${displayName(w)}</td>`;
      html += `<td><span class="badge badge-accent" style="font-size:10px">${w.WeaponType}</span></td>`;
      html += `<td style="font-weight:600;color:var(--accent)">${shTTK < Infinity ? fmt(shTTK, 3) + 's' : '∞'}</td>`;
      html += `<td>${shSTK < Infinity ? shSTK : '∞'}</td>`;
      html += `<td>${shBreak < Infinity ? fmt(shBreak, 3) + 's' : '∞'}</td>`;
      html += `<td>${noShieldTTK < Infinity ? fmt(noShieldTTK, 3) + 's' : '∞'}</td>`;
      html += `<td style="color:var(--red)">${ttkIncrease < Infinity ? '+' + fmt(ttkIncrease, 3) + 's' : '—'}${pctIncrease > 0 ? ` <span style="font-size:10px;color:var(--muted)">(+${fmt(pctIncrease, 0)}%)</span>` : ''}</td>`;
      html += `</tr>`;
    });

    html += `</tbody></table></div></div>`;
  }

  // ── QUALITY PROGRESSION TABLE ──
  if (shield.qualityTiers && shield.qualityTiers.length > 1 && shield.NumQualityLevels > 0) {
    html += `<div class="detail-box detail-full" style="margin-bottom:24px">`;
    html += `<h3>Upgrade Tier Progression</h3>`;
    html += `<div style="overflow-x:auto"><table class="detail-q-table">`;
    html += `<thead><tr><th>Tier</th><th>Armor / Plate</th><th>Mitigation</th><th>Total Shield HP</th><th>Effective HP</th></tr></thead><tbody>`;
    for (let qi = 0; qi < shield.qualityTiers.length && qi < shield.NumQualityLevels; qi++) {
      const t = shield.qualityTiers[qi];
      const isActive = qi === sq;
      const tHP = t.armorPerPlate * shield.MaxArmorPlates;
      const eHP = t.damageMitigation < 1 ? tHP / (1 - t.damageMitigation) : Infinity;
      html += `<tr class="${isActive ? 'active-q' : ''}">`;
      html += `<td>${toRoman(qi)}</td>`;
      html += `<td>${fmt(t.armorPerPlate, 2)}</td>`;
      html += `<td>${fmt(t.damageMitigation * 100, 2)}%</td>`;
      html += `<td style="font-weight:600;color:${shieldColor}">${fmt(tHP, 0)}</td>`;
      html += `<td>${eHP < Infinity ? fmt(eHP, 0) : '∞'}</td>`;
      html += `</tr>`;
    }
    html += `</tbody></table></div></div>`;
  }

  // ── SHIELD BREAK TIME CHART (bar chart: time for each weapon to break this shield) ──
  if (state.filtered.length > 0) {
    const chartH = Math.max(300, state.filtered.length * 24);
    html += `<div class="chart-full">`;
    html += `<h3>Shield Break Time by Weapon</h3>`;
    html += `<div style="height:${chartH}px"><canvas id="chart-shield-break"></canvas></div>`;
    html += `</div>`;
  }

  document.getElementById('det-content').innerHTML = html;

  // ── WIRE QUALITY TOGGLE ──
  const qSeg = document.getElementById('det-q-seg');
  if (qSeg) {
    qSeg.querySelectorAll('.seg-btn').forEach(b => {
      b.onclick = () => { state.details.quality = +b.dataset.q; renderDetails(); };
    });
  }

  // ── RENDER SHIELD BREAK CHART ──
  if (state.filtered.length > 0) {
    const weaponQ = q;
    const sorted = [...state.filtered].sort((a, b) => {
      const tA = calcShieldedTTK(a, Infinity, ss.totalHP, ss.mitigation, weaponQ);
      const tB = calcShieldedTTK(b, Infinity, ss.totalHP, ss.mitigation, weaponQ);
      return tA - tB;
    });
    const labels = sorted.map(w => displayName(w));
    const data = sorted.map(w => {
      const t = calcShieldedTTK(w, Infinity, ss.totalHP, ss.mitigation, weaponQ);
      return t < Infinity ? t : null;
    });
    const colors = sorted.map(w => getColor(w));

    renderChart('chart-shield-break', 'bar', {
      labels,
      datasets: [{
        label: 'Shield Break Time (s)',
        data,
        backgroundColor: colors.map(c => c.replace('0.85', '0.6')),
        borderColor: colors,
        borderWidth: 1,
      }]
    }, {
      indexAxis: 'y',
      scales: {
        x: { ...chartScaleColor(), title: { display: true, text: 'Time (s)', color: '#9A999E' } },
        y: { ...chartScaleColor(), ticks: { ...chartScaleColor().ticks, font: { size: 11 } } }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ctx.raw !== null ? fmt(ctx.raw, 3) + 's' : 'N/A'
          }
        }
      },
      maintainAspectRatio: false,
    });
  }
}

/* ════════════════════════════════════════════════════════════════
   TAB: MOD DETAILS
   ════════════════════════════════════════════════════════════════ */
function renderModDetails() {
  const stickyInfoEl = document.getElementById('det-sticky-info');
  if (!state.mods.length) {
    if (stickyInfoEl) stickyInfoEl.innerHTML = '';
    const sqEl = document.getElementById('det-sticky-quality'); if (sqEl) sqEl.innerHTML = '';
    document.getElementById('det-content').innerHTML = '<div class="no-data">No mod data loaded. Drop a ModData CSV to view mod details.</div>';
    return;
  }

  // Populate mod selector, grouped by slot
  const sel = document.getElementById('det-mod');
  const slotGroups = {};
  state.filteredMods.forEach((m, i) => {
    const slot = modSlotLabel(m.ModSlotAsset);
    if (!slotGroups[slot]) slotGroups[slot] = [];
    slotGroups[slot].push({ m, i });
  });
  let optsHtml = '';
  for (const [slot, entries] of Object.entries(slotGroups).sort((a,b) => a[0].localeCompare(b[0]))) {
    optsHtml += `<optgroup label="${slot}">`;
    for (const { m, i } of entries) {
      optsHtml += `<option value="${i}"${state.details.mod === i ? ' selected' : ''}>${m.DisplayName || m.Name}</option>`;
    }
    optsHtml += `</optgroup>`;
  }
  sel.innerHTML = optsHtml;
  if (state.details.mod === null || state.details.mod >= state.mods.length) {
    state.details.mod = 0;
    sel.value = '0';
  }
  sel.onchange = () => { state.details.mod = +sel.value; renderDetails(); };

  const mi = state.details.mod;
  const mod = state.mods[mi];
  if (!mod) return;

  const slotLabel = modSlotLabel(mod.ModSlotAsset);
  const modColor = '#F0A040'; // orange accent for mods

  // ── STICKY: Row 1 badge info ──
  if (stickyInfoEl) {
    let badgeHtml = '';
    badgeHtml += `<span class="det-name" style="color:${modColor};font-size:15px;font-weight:700;white-space:nowrap"> ${mod.DisplayName || mod.Name}</span>`;
    badgeHtml += `<span class="badge" style="background:${modColor}22;border:1px solid ${modColor};color:${modColor}">${slotLabel}</span>`;
    if (mod.Rarity) badgeHtml += rarityBadge(mod.Rarity);
    stickyInfoEl.innerHTML = badgeHtml;
  }

  // ── STICKY: Clear quality tier (mods don't have tiers) ──
  const stickyQEl = document.getElementById('det-sticky-quality');
  if (stickyQEl) stickyQEl.innerHTML = '';

  let html = '';
  html += `</div>`;

  // ── STAT MODIFIERS ──
  // Reuse the MOD_STAT_INFO structure (same as weapon details Active Mod Effects)
  const MOD_STAT_SECTIONS = [
    { title: 'Combat', stats: [
      { label: 'Damage',          addKey: 'Dmg_Add',                 amKey: 'Dmg_AddMult',                mKey: 'Dmg_Mult',                higherBetter: true  },
      { label: 'Crit Mult',       addKey: 'CritDmgMult_Add',         amKey: 'CritDmgMult_AddMult',        mKey: 'CritDmgMult_Mult',        higherBetter: true  },
      { label: 'Fire Rate',       addKey: 'FireRate_Add',             amKey: 'FireRate_AddMult',           mKey: 'FireRate_Mult',           higherBetter: true  },
      { label: 'Mag Size',        addKey: 'ClipSize_Add',             amKey: 'ClipSize_AddMult',           mKey: 'ClipSize_Mult',           higherBetter: true  },
      { label: 'Reload Time',     addKey: 'ReloadTime_Add',           amKey: 'ReloadTime_AddMult',         mKey: 'ReloadTime_Mult',         higherBetter: false },
      { label: 'Cooldown Time',   addKey: 'CooldownTime_Add',         amKey: 'CooldownTime_AddMult',       mKey: 'CooldownTime_Mult',       higherBetter: false },
      { label: 'Burn Rate',       addKey: 'BurnRate_Add',             amKey: 'BurnRate_AddMult',           mKey: 'BurnRate_Mult',           higherBetter: false },
    ]},
    { title: 'Recoil', stats: [
      { label: 'Horizontal Recoil',  addKey: 'HorizRecoil_Add',          amKey: 'HorizRecoil_AddMult',        mKey: 'HorizRecoil_Mult',        higherBetter: false },
      { label: 'Vertical Recoil',    addKey: 'VertRecoil_Add',           amKey: 'VertRecoil_AddMult',         mKey: 'VertRecoil_Mult',         higherBetter: false },
      { label: 'Recoil Recovery',     addKey: 'RecoilRecov_Add',          amKey: 'RecoilRecov_AddMult',        mKey: 'RecoilRecov_Mult',        higherBetter: false },
      { label: 'ADS Recoil Gain',     addKey: 'ZoomRecoilGain_Add',       amKey: 'ZoomRecoilGain_AddMult',     mKey: 'ZoomRecoilGain_Mult',     higherBetter: false },
      { label: 'ADS Recoil Recov',    addKey: 'ZoomRecoilRecovScale_Add', amKey: 'ZoomRecoilRecovScale_AddMult',mKey: 'ZoomRecoilRecovScale_Mult',higherBetter: false },
      { label: 'Recoil Recov Delay',  addKey: 'RecoilRecovDelay_Add',     amKey: 'RecoilRecovDelay_AddMult',   mKey: 'RecoilRecovDelay_Mult',   higherBetter: false },
    ]},
    { title: 'Dispersion', stats: [
      { label: 'Base Dispersion',     addKey: 'BaseDisp_Add',             amKey: 'BaseDisp_AddMult',           mKey: 'BaseDisp_Mult',           higherBetter: false },
      { label: 'Dispersion Gain',     addKey: 'DispGain_Add',             amKey: 'DispGain_AddMult',           mKey: 'DispGain_Mult',           higherBetter: false },
      { label: 'Max Dispersion',      addKey: 'DispMax_Add',              amKey: 'DispMax_AddMult',            mKey: 'DispMax_Mult',            higherBetter: false },
      { label: 'Dispersion Recovery', addKey: 'DispRecovSpeed_Add',       amKey: 'DispRecovSpeed_AddMult',     mKey: 'DispRecovSpeed_Mult',     higherBetter: true  },
      { label: 'Move Dispersion',     addKey: 'VelocDisp_Add',            amKey: 'VelocDisp_AddMult',          mKey: 'VelocDisp_Mult',          higherBetter: false },
      { label: 'Move Disp Recov',     addKey: 'VelocDispRecov_Add',       amKey: 'VelocDispRecov_AddMult',     mKey: 'VelocDispRecov_Mult',     higherBetter: true  },
      { label: 'ADS Dispersion',      addKey: 'ZoomDispScale_Add',        amKey: 'ZoomDispScale_AddMult',      mKey: 'ZoomDispScale_Mult',      higherBetter: false },
      { label: 'ADS Disp Recov',      addKey: 'ZoomDispRecovScale_Add',   amKey: 'ZoomDispRecovScale_AddMult', mKey: 'ZoomDispRecovScale_Mult', higherBetter: false },
    ]},
    { title: 'Timing & Handling', stats: [
      { label: 'Equip Time',     addKey: 'EquipTime_Add',            amKey: 'EquipTime_AddMult',          mKey: 'EquipTime_Mult',          higherBetter: false },
      { label: 'Unequip Time',   addKey: 'UnequipTime_Add',          amKey: 'UnequipTime_AddMult',        mKey: 'UnequipTime_Mult',        higherBetter: false },
      { label: 'ADS Speed',      addKey: 'ZoomSpeed_Add',            amKey: 'ZoomSpeed_AddMult',          mKey: 'ZoomSpeed_Mult',          higherBetter: true  },
    ]},
    { title: 'Projectile & Range', stats: [
      { label: 'Projectile Speed', addKey: 'LaunchSpeed_Add',          amKey: 'LaunchSpeed_AddMult',        mKey: 'LaunchSpeed_Mult',        higherBetter: true  },
      { label: 'Falloff Range',    addKey: 'FalloffDist_Add',          amKey: 'FalloffDist_AddMult',        mKey: 'FalloffDist_Mult',        higherBetter: true  },
    ]},
    { title: 'Misc', stats: [
      { label: 'Loop Reload Amt',  addKey: 'LoopReloadAmt_Add',        amKey: 'LoopReloadAmt_AddMult',      mKey: 'LoopReloadAmt_Mult',      higherBetter: true  },
    ]},
  ];

  // Helper: format a modifier triplet
  function fmtModValue(si) {
    const add = mod[si.addKey] || 0;
    const am  = (mod[si.amKey] !== undefined && mod[si.amKey] !== null) ? mod[si.amKey] : 1;
    const mul = (mod[si.mKey]  !== undefined && mod[si.mKey]  !== null) ? mod[si.mKey]  : 1;
    const isDefault = Math.abs(add) < 0.00001 && Math.abs(am - 1) < 0.00001 && Math.abs(mul - 1) < 0.00001;
    if (isDefault) return null;
    let parts = [];
    if (Math.abs(add) >= 0.00001) {
      const good = si.higherBetter ? add > 0 : add < 0;
      parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">${add > 0 ? '+' : ''}${fmt(add, 2)} <span style="font-size:10px;opacity:.6">flat</span></span>`);
    }
    if (Math.abs(am - 1) >= 0.00001) {
      const pct = (am - 1) * 100;
      const good = si.higherBetter ? pct > 0 : pct < 0;
      parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">${pct > 0 ? '+' : ''}${fmt(pct, 1)}% <span style="font-size:10px;opacity:.6">add×</span></span>`);
    }
    if (Math.abs(mul - 1) >= 0.00001) {
      const good = si.higherBetter ? mul > 1 : mul < 1;
      parts.push(`<span style="color:${good?'var(--green)':'var(--red)'}">×${fmt(mul, 3)} <span style="font-size:10px;opacity:.6">mult</span></span>`);
    }
    return parts.join(' <span style="color:var(--muted)">·</span> ');
  }

  html += `<div class="detail-sections">`;

  // Stat modifier sections
  let anyEffect = false;
  for (const section of MOD_STAT_SECTIONS) {
    const sectionEffects = [];
    for (const si of section.stats) {
      const val = fmtModValue(si);
      if (val) sectionEffects.push({ label: si.label, val });
    }
    if (sectionEffects.length === 0) continue;
    anyEffect = true;
    html += `<div class="detail-box"><h3>${section.title}</h3><div class="detail-rows">`;
    for (const e of sectionEffects) html += detailRow(e.label, e.val);
    html += `</div></div>`;
  }

  // Sound level
  const noise = mod['FiringNoiseAI_dB'] || 0;
  if (Math.abs(noise) >= 0.00001) {
    anyEffect = true;
    const good = noise < 0;
    html += `<div class="detail-box"><h3>Sound</h3><div class="detail-rows">`;
    html += detailRow('Firing Noise', `<span style="color:${good?'var(--green)':'var(--red)'}">${noise > 0 ? '+' : ''}${fmt(noise, 2)} dB</span>`);
    html += `</div></div>`;
  }

  // Overrides
  const overrides = [];
  if (mod.FiringModeOverride && mod.FiringModeOverride !== '') overrides.push({ label: 'Firing Mode', val: `<span style="color:var(--accent);font-weight:600">${mod.FiringModeOverride}</span>` });
  if (mod.BurstSizeOverride != null && mod.BurstSizeOverride !== 0 && mod.BurstSizeOverride !== '') overrides.push({ label: 'Burst Size', val: `<span style="color:var(--accent);font-weight:600">${mod.BurstSizeOverride}</span>` });
  if (mod.ProjectilesPerShotOverride != null && mod.ProjectilesPerShotOverride !== 0 && mod.ProjectilesPerShotOverride !== '') overrides.push({ label: 'Projectiles / Shot', val: `<span style="color:var(--accent);font-weight:600">${mod.ProjectilesPerShotOverride}</span>` });
  if (mod.FireRateBaseOverride != null && mod.FireRateBaseOverride !== 0 && mod.FireRateBaseOverride !== '') overrides.push({ label: 'Base Fire Rate', val: `<span style="color:var(--accent);font-weight:600">${fmt(mod.FireRateBaseOverride, 1)} RPM</span>` });
  if (overrides.length > 0) {
    anyEffect = true;
    html += `<div class="detail-box"><h3>Overrides</h3><div class="detail-rows">`;
    for (const o of overrides) html += detailRow(o.label, o.val);
    html += `</div></div>`;
  }

  if (!anyEffect) {
    html += `<div class="detail-box"><div class="detail-rows"><div class="detail-row" style="color:var(--muted);font-size:12px;justify-content:center">This mod has no stat modifications</div></div></div>`;
  }

  // ── ECONOMY ──
  if (mod._coinValue != null) {
    html += `<div class="detail-box"><h3>Economy</h3><div class="detail-rows">`;
    html += detailRow('Sell Value', `<span style="color:#ffd700"> ${mod._coinValue.toLocaleString()}</span>`);
    if (mod._economyTier) html += detailRow('Economy Tier', mod._economyTier);
    html += detailBool('Craftable', mod._craftable);
    html += `</div></div>`;
  }

  // ── COMPATIBLE FIREARMS ──
  html += `<div class="detail-box"><h3>Compatible Firearms</h3>`;
  if (state.weapons.length > 0 && mod.ModSlotAsset) {
    const compatible = state.weapons.filter(w => w.ModSlotsList && w.ModSlotsList.includes(mod.ModSlotAsset));
    if (compatible.length > 0) {
      html += `<div style="font-size:11px;color:var(--muted);margin-bottom:8px">${compatible.length} firearm${compatible.length !== 1 ? 's' : ''} with <strong>${slotLabel}</strong> slot</div>`;
      html += `<div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:4px">`;
      for (const w of compatible) {
        const c = getColor(w);
        html += `<div style="display:flex;align-items:center;gap:8px;padding:4px 8px;background:rgba(255,255,255,.03);border-radius:4px">`;
        html += `<span style="color:${c};font-weight:500;font-size:13px">${displayName(w)}</span>`;
        html += `<span class="badge" style="background:${c}22;border:1px solid ${c}44;color:${c};font-size:10px">${w.WeaponType}</span>`;
        html += `</div>`;
      }
      html += `</div>`;
    } else {
      html += `<div style="color:var(--muted);font-size:12px;padding:8px">No firearms have a <strong>${slotLabel}</strong> mod slot</div>`;
    }
  } else if (!state.weapons.length) {
    html += `<div style="color:var(--muted);font-size:12px;padding:8px">Load a firearm CSV to see compatible firearms</div>`;
  } else {
    html += `<div style="color:var(--muted);font-size:12px;padding:8px">No mod slot defined for this mod</div>`;
  }
  html += `</div>`;

  html += `</div>`; // close detail-sections

  document.getElementById('det-content').innerHTML = html;
}

/* ════════════════════════════════════════════════════════════════
   TAB 7: LIVE COMPARISON
   ════════════════════════════════════════════════════════════════ */
// Shared helper: resolve live weapon name → weapon type (or null)
function ldGetType(wn) {
  if (!state.weapons.length) return null;
  const w = state.weapons.find(w => displayName(w).toLowerCase() === wn.toLowerCase());
  return w ? w.WeaponType : null;
}
// Shared helper: weapon type → color for bar chart
function ldColorFor(wn, fallback) {
  if (!state.weapons.length) return fallback || 'rgba(84,200,232,0.7)';
  const w = state.weapons.find(w => displayName(w).toLowerCase() === wn.toLowerCase());
  return w ? getColor(w) : 'rgba(150,150,150,0.6)';
}
// Shared helper: resolve live weapon name → parsed weapon object (or null)
function ldGetWeapon(wn) {
  if (!state.weapons.length) return null;
  return state.weapons.find(w => displayName(w).toLowerCase() === wn.toLowerCase()) || null;
}

// Inline Chart.js plugin: draw value labels at end of horizontal bars
const ldBarLabelPlugin = {
  id: 'ldBarLabels',
  afterDatasetsDraw(chart) {
    if (chart.config.type !== 'bar' || chart.options.indexAxis !== 'y') return;
    const ctx = chart.ctx;
    ctx.save();
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.textBaseline = 'middle';
    chart.data.datasets.forEach((ds, di) => {
      const meta = chart.getDatasetMeta(di);
      if (meta.hidden) return;
      meta.data.forEach((bar, i) => {
        const val = ds.data[i];
        if (val == null || val === 0) return;
        const label = typeof val === 'number' ? (val >= 10 ? val.toFixed(1) : val.toFixed(2)) : String(val);
        const x = bar.x + 6;
        const y = bar.y;
        // Don't draw if label would go off canvas
        if (x + ctx.measureText(label).width < chart.chartArea.right + 50) {
          ctx.fillText(label, x, y);
        }
      });
    });
    ctx.restore();
  }
};

// Shared helper: set chart-box height dynamically based on bar count
function ldSetChartHeight(boxId, barCount, datasetCount = 1) {
  const box = document.getElementById(boxId);
  if (!box) return;
  const canvas = box.querySelector('canvas');
  if (canvas) {
    const perRow = datasetCount > 1 ? 20 * datasetCount + 10 : 28;
    const h = Math.max(180, barCount * perRow + 40);
    canvas.style.maxHeight = h + 'px';
    canvas.style.height = h + 'px';
  }
}

function renderLiveData() {
  const ld = state.liveData;
  const hasAny = ld.pvpTTK || ld.hitShare || ld.bulletHits || ld.damagePerRound || ld.dispersion || ld.encounters;
  document.getElementById('ld-empty').style.display = hasAny ? 'none' : '';
  document.getElementById('ld-loaded').style.display = hasAny ? '' : 'none';
  if (!hasAny) return;
  renderLDStatus();
  renderLDSummary();
  renderLDTTKSeries();
  renderLDHitRate();
  renderLDRange();
  renderLDDmgRound();
  renderLDDispersion();
  renderLDEncounters();
  renderLDTable();
}

function renderLDStatus() {
  const ld = state.liveData;
  const sources = [
    { key: 'pvpTTK', label: 'TTK Time Series', icon: '' },
    { key: 'hitShare', label: 'Hit Rates', icon: '' },
    { key: 'bulletHits', label: 'Range Distribution', icon: '' },
    { key: 'damagePerRound', label: 'Damage/Round', icon: '' },
    { key: 'dispersion', label: 'Dispersion', icon: '' },
    { key: 'encounters', label: 'Encounters', icon: '' },
  ];
  const loaded = sources.filter(s => ld[s.key]);
  let h = `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">`;
  h += `<span style="font-size:12px;font-weight:700;color:var(--accent)">${loaded.length}/${sources.length} Sources</span>`;
  for (const s of sources) {
    const ok = !!ld[s.key];
    h += `<span style="font-size:11px;padding:3px 10px;border-radius:10px;border:1px solid ${ok ? 'var(--green)' : 'var(--border)'};color:${ok ? 'var(--green)' : 'var(--muted)'}">`;
    h += `${s.icon} ${s.label} ${ok ? '✓' : '○'}</span>`;
  }
  if (ld.pvpTTK) {
    h += `<span style="margin-left:auto;font-size:10px;color:var(--muted)">${ld.pvpTTK.dates[0]} → ${ld.pvpTTK.dates[ld.pvpTTK.dates.length-1]} (${ld.pvpTTK.dayCount} days)</span>`;
  }
  h += `</div>`;
  document.getElementById('ld-status').innerHTML = h;
}

function renderLDSummary() {
  const ld = state.liveData;
  const el = document.getElementById('ld-summary');
  if (!ld.pvpTTK && !ld.hitShare && !ld.damagePerRound) { el.style.display = 'none'; return; }
  el.style.display = '';

  const q = state.liveTab.compQ;
  const hasWeapons = state.weapons.length > 0;
  let cards = '';

  if (ld.pvpTTK) {
    const wNames = Object.keys(ld.pvpTTK.weapons);
    const latestVals = wNames.map(w => ld.pvpTTK.weapons[w][ld.pvpTTK.weapons[w].length - 1]);

    // Build comparison pairs when weapon data is available
    if (hasWeapons) {
      const pairs = [];
      let matched = 0;
      for (const wn of wNames) {
        const w = ldGetWeapon(wn);
        const liveTTK = ld.pvpTTK.weapons[wn][ld.pvpTTK.weapons[wn].length - 1];
        if (w) {
          matched++;
          const simTTK = calcSustainedTTK(w, getPlayerHP(), 0, 0, q);
          if (simTTK > 0 && simTTK < Infinity)
            pairs.push({ wn, liveTTK, simTTK, delta: (liveTTK - simTTK) / simTTK });
        }
      }
      cards += statCard('Firearms Matched', `${matched} / ${wNames.length}`, `${ld.pvpTTK.dayCount} days of data`, 'Live firearms matched to firearm data for comparison');

      if (pairs.length >= 2) {
        const liveMedian = pairs.map(p => p.liveTTK).sort((a,b) => a-b)[Math.floor(pairs.length/2)];
        const simMedian = pairs.map(p => p.simTTK).sort((a,b) => a-b)[Math.floor(pairs.length/2)];
        const gapPct = simMedian > 0 ? ((liveMedian - simMedian) / simMedian * 100) : 0;
        const gapSign = gapPct > 0 ? '+' : '';
        cards += statCard('Median TTK Gap', `${gapSign}${fmt(gapPct, 1)}%`,
          `Live ${fmt(liveMedian,2)}s vs Sustained ${fmt(simMedian,2)}s`,
          'Percentage difference between median live and sustained TTK across matched firearms');

        const overPerf = pairs.reduce((best, p) => p.delta < best.delta ? p : best, pairs[0]);
        const underPerf = pairs.reduce((best, p) => p.delta > best.delta ? p : best, pairs[0]);
        cards += statCard('Most Overperforming', overPerf.wn,
          `Live ${fmt(overPerf.liveTTK,2)}s vs Sustained ${fmt(overPerf.simTTK,2)}s (${fmt(overPerf.delta*100,0)}%)`,
          'Weapon with the fastest live TTK relative to its sustained TTK');
        cards += statCard('Most Underperforming', underPerf.wn,
          `Live ${fmt(underPerf.liveTTK,2)}s vs Sustained ${fmt(underPerf.simTTK,2)}s (+${fmt(underPerf.delta*100,0)}%)`,
          'Weapon with the slowest live TTK relative to its sustained TTK');
      }
    } else {
      // Fallback: pure live stats when no weapon data
      const medianTTK = latestVals.slice().sort((a,b)=>a-b)[Math.floor(latestVals.length/2)];
      const fastest = wNames.reduce((best,w) => { const v = ld.pvpTTK.weapons[w][ld.pvpTTK.weapons[w].length-1]; return v < best.v ? { w, v } : best; }, { w: '', v: Infinity });
      const slowest = wNames.reduce((best,w) => { const v = ld.pvpTTK.weapons[w][ld.pvpTTK.weapons[w].length-1]; return v > best.v ? { w, v } : best; }, { w: '', v: -Infinity });
      cards += statCard('Firearms Tracked', wNames.length, `${ld.pvpTTK.dayCount} days of data`, 'Load firearm data for comparison');
      cards += statCard('Median Live TTK', fmt(medianTTK, 2) + 's', 'Latest day', 'Load weapon data to see sim comparison');
      cards += statCard('Fastest TTK', fmt(fastest.v, 2) + 's', fastest.w, '');
      cards += statCard('Slowest TTK', fmt(slowest.v, 2) + 's', slowest.w, '');
    }
  }
  if (ld.hitShare && !ld.pvpTTK) {
    const entries = Object.entries(ld.hitShare).sort((a,b) => b[1] - a[1]);
    const avgHit = entries.reduce((s, e) => s + e[1], 0) / entries.length;
    cards += statCard('Avg Hit Rate', (avgHit * 100).toFixed(1) + '%', `${entries.length} weapons`, 'Mean per-projectile hit rate');
  }
  document.getElementById('ld-summary-cards').innerHTML = cards;
}

/**
 * Reusable per-section filter bar for Live Data charts.
 * @param {string}   containerId  — DOM id for the filter div
 * @param {object}   fState       — per-section filter state { types: Set, sort: string }
 * @param {string[]} weaponNames  — weapon names in this section's data
 * @param {Function} rerenderFn   — called after any filter change
 * @param {object}   [opts]       — { showSort: bool, extraHtml: string }
 */
function ldRenderFilterBar(containerId, fState, weaponNames, rerenderFn, opts = {}) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const types = [...new Set(weaponNames.map(ldGetType).filter(Boolean))].sort();
  const hasSort = opts.showSort !== false && fState.sort !== undefined;
  if (types.length < 2 && !hasSort && !opts.extraHtml) { el.innerHTML = ''; return; }

  const uid = containerId; // unique prefix for data-attrs
  let h = '';

  if (types.length >= 2) {
    let pills = '<div class="filter-pills">';
    for (const t of types) pills += buildPillHTML(t, { active: !fState.types.has(t), dataAttrs: { fbar: uid, ftype: t }, dotColor: WEAPON_COLORS[t] || '#888' });
    pills += '</div>';
    h += buildFilterRow('Type', [
      { text: 'All', dataAttrs: { fbar: uid, faction: 'all' } },
      { text: 'None', dataAttrs: { fbar: uid, faction: 'none' } }
    ], pills);
  }

  if (opts.showSort !== false && fState.sort !== undefined) {
    let seg = '<div class="seg-toggle">';
    seg += `<button class="seg-btn${fState.sort === 'value' ? ' active' : ''}" data-fbar="${uid}" data-fsort="value">By Value</button>`;
    seg += `<button class="seg-btn${fState.sort === 'alpha' ? ' active' : ''}" data-fbar="${uid}" data-fsort="alpha">A → Z</button>`;
    seg += '</div>';
    h += buildFilterRow('Sort', [], seg);
  }

  if (opts.extraHtml) h += opts.extraHtml;
  el.innerHTML = h;

  // Wire
  el.querySelectorAll(`[data-fbar="${uid}"][data-ftype]`).forEach(pill => {
    pill.onclick = () => {
      const t = pill.dataset.ftype;
      if (fState.types.has(t)) fState.types.delete(t); else fState.types.add(t);
      rerenderFn();
    };
  });
  el.querySelectorAll(`[data-fbar="${uid}"][data-faction]`).forEach(btn => {
    btn.onclick = () => {
      if (btn.dataset.faction === 'all') fState.types.clear();
      else types.forEach(t => fState.types.add(t));
      rerenderFn();
    };
  });
  el.querySelectorAll(`[data-fbar="${uid}"][data-fsort]`).forEach(btn => {
    btn.onclick = () => { fState.sort = btn.dataset.fsort; rerenderFn(); };
  });
}
// Helper: filter weapon names by a per-section filter state
function ldFilterByType(names, fState) {
  if (!fState.types.size || !state.weapons.length) return names;
  return names.filter(wn => { const t = ldGetType(wn); return !t || !fState.types.has(t); });
}

function renderLDTTKSeries() {
  const ld = state.liveData;
  const section = document.getElementById('ld-ttk-section');
  if (!ld.pvpTTK) { section.style.display = 'none'; return; }
  section.style.display = '';

  const wNames = Object.keys(ld.pvpTTK.weapons).sort();
  const lt = state.liveTab;
  const fs = lt.f_ttk;
  const q = lt.compQ;
  const hasWeapons = state.weapons.length > 0;

  // === Extra controls: quality selector, sort, highlight ===
  let extraHtml = '';
  const filtered = ldFilterByType(wNames, fs);

  // Quality tier selector (only when weapon data loaded)
  if (hasWeapons) {
    let qSeg = '<div class="seg-toggle">';
    for (let i = 0; i <= state.maxQ; i++) {
      qSeg += `<button class="seg-btn ${q === i ? 'active' : ''}" data-ld-ttk-q="${i}">${toRoman(i)}</button>`;
    }
    qSeg += '</div>';
    extraHtml += buildFilterRow('Upgrade Tier', [{ text: '', hidden: true }], qSeg);

    // Sort selector
    let sortSeg = '<div class="seg-toggle">';
    const sorts = [['delta','Δ%'],['liveTTK','Live'],['simTTK','Sustained'],['alpha','A→Z']];
    for (const [val, lbl] of sorts) {
      sortSeg += `<button class="seg-btn ${lt.ttkSort === val ? 'active' : ''}" data-ld-ttk-sort="${val}">${lbl}</button>`;
    }
    sortSeg += '</div>';
    extraHtml += buildFilterRow('Sort', [{ text: '', hidden: true }], sortSeg);
  }

  ldRenderFilterBar('ld-ttk-filters', fs, wNames, renderLDTTKSeries, { showSort: false, extraHtml });

  // Wire quality tier buttons
  document.querySelectorAll('[data-ld-ttk-q]').forEach(btn => {
    btn.onclick = () => { lt.compQ = parseInt(btn.dataset.ldTtkQ); renderLDTTKSeries(); renderLDSummary(); renderLDDmgRound(); renderLDDispersion(); renderLDTable(); };
  });
  // Wire sort buttons
  document.querySelectorAll('[data-ld-ttk-sort]').forEach(btn => {
    btn.onclick = () => { lt.ttkSort = btn.dataset.ldTtkSort; renderLDTTKSeries(); };
  });
  // Populate & wire highlight dropdown (lives inside the Time Series chart box)
  const hlSel = document.getElementById('ld-ttk-highlight');
  if (hlSel) {
    let hlOpts = '<option value="">Highlight weapon...</option>';
    for (const wn of filtered) hlOpts += `<option value="${wn}" ${lt.ttkHighlight===wn?'selected':''}>${wn}</option>`;
    hlSel.innerHTML = hlOpts;
    hlSel.onchange = () => { lt.ttkHighlight = hlSel.value || null; renderLDTTKSeries(); };
  }

  // === Paired bar chart: Live TTK vs Sustained TTK (when weapon data available) ===
  const compBox = document.getElementById('ld-ttk-comp-box');
  if (hasWeapons) {
    compBox.style.display = '';
    // Build comparison pairs
    const pairs = [];
    for (const wn of filtered) {
      const liveTTK = ld.pvpTTK.weapons[wn][ld.pvpTTK.weapons[wn].length - 1];
      const w = ldGetWeapon(wn);
      let simTTK = null, delta = null;
      if (w) {
        simTTK = calcSustainedTTK(w, getPlayerHP(), 0, 0, q);
        if (simTTK > 0 && simTTK < Infinity) delta = (liveTTK - simTTK) / simTTK;
        else simTTK = null;
      }
      pairs.push({ wn, liveTTK, simTTK, delta });
    }

    // Sort
    if (lt.ttkSort === 'delta') pairs.sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0));
    else if (lt.ttkSort === 'liveTTK') pairs.sort((a, b) => (a.liveTTK ?? Infinity) - (b.liveTTK ?? Infinity));
    else if (lt.ttkSort === 'simTTK') pairs.sort((a, b) => (a.simTTK ?? Infinity) - (b.simTTK ?? Infinity));
    else pairs.sort((a, b) => a.wn.localeCompare(b.wn));

    const labels = pairs.map(p => p.wn);
    const liveData = pairs.map(p => p.liveTTK);
    const simData = pairs.map(p => p.simTTK);
    const deltaLabels = pairs.map(p => p.delta !== null ? `${p.delta > 0 ? '+' : ''}${fmt(p.delta * 100, 0)}%` : '—');
    const deltaColors = pairs.map(p => p.delta !== null ? (p.delta > 0 ? 'rgba(229,62,65,0.9)' : 'rgba(0,206,124,0.9)') : '#888');

    ldSetChartHeight('ld-ttk-comp-box', labels.length, 2);

    // Delta annotation plugin
    const ttkDeltaPlugin = {
      id: 'ttkDelta',
      afterDraw(chart) {
        const ctx = chart.ctx;
        const meta0 = chart.getDatasetMeta(0); // live bars
        const meta1 = chart.getDatasetMeta(1); // sim bars
        ctx.save();
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        for (let i = 0; i < labels.length; i++) {
          const liveBar = meta0.data[i];
          const simBar = meta1.data[i];
          if (!liveBar) continue;
          const rightEdge = Math.max(liveBar.x, simBar ? simBar.x : 0);
          const yCenter = (liveBar.y + (simBar ? simBar.y : liveBar.y)) / 2;
          ctx.fillStyle = deltaColors[i];
          ctx.fillText(deltaLabels[i], rightEdge + 6, yCenter);
        }
        ctx.restore();
      }
    };

    renderChart('chart-ld-ttk-comp', 'bar', {
      labels,
      datasets: [
        {
          label: 'Live TTK',
          data: liveData,
          backgroundColor: labels.map(l => {
            const c = ldColorFor(l, 'rgba(84,200,232,0.7)');
            return c.replace(/[\d.]+\)$/, '0.7)');
          }),
          borderColor: labels.map(l => ldColorFor(l, 'rgba(84,200,232,0.9)')),
          borderWidth: 1,
          borderRadius: 3,
          barThickness: 14,
        },
        {
          label: 'Sustained TTK',
          data: simData,
          backgroundColor: labels.map(l => {
            const c = ldColorFor(l, 'rgba(84,200,232,0.3)');
            return c.replace(/[\d.]+\)$/, '0.3)');
          }),
          borderColor: labels.map(l => {
            const c = ldColorFor(l, 'rgba(84,200,232,0.5)');
            return c.replace(/[\d.]+\)$/, '0.5)');
          }),
          borderWidth: 1,
          borderRadius: 3,
          borderDash: [3, 2],
          barThickness: 14,
        },
      ],
    }, {
      indexAxis: 'y',
      scales: {
        x: { ...chartScaleColor(), title: { display: true, text: 'Time to Kill (s)', color: '#9A999E' },
          afterFit(axis) { axis.paddingRight = 60; } },
        y: { ...chartScaleColor(), ticks: { font: { size: 11 } } },
      },
      plugins: {
        legend: { labels: { color: '#9A999E', font: { size: 11 }, usePointStyle: true, pointStyle: 'rect', boxWidth: 12 } },
        tooltip: {
          callbacks: {
            afterBody: (items) => {
              const idx = items[0]?.dataIndex;
              if (idx === undefined) return '';
              return deltaLabels[idx] !== '—' ? `Δ ${deltaLabels[idx]}` : '';
            },
            label: ctx => `${ctx.dataset.label}: ${ctx.raw !== null ? fmt(ctx.raw, 2) + 's' : '—'}`,
          },
        },
      },
      maintainAspectRatio: false,
    }, [ttkDeltaPlugin]);
  } else {
    compBox.style.display = 'none';
  }

  // === Time series chart (always shown) ===
  const datasets = [];
  for (const wn of filtered) {
    const wType = ldGetType(wn);
    const isHighlight = lt.ttkHighlight === wn;
    const baseColor = wType ? WEAPON_COLORS[wType] : 'rgba(150,150,150,0.7)';
    const color = lt.ttkHighlight && !isHighlight ? baseColor.replace(/[\d.]+\)$/, '0.15)') : baseColor;
    datasets.push({
      label: wn,
      data: ld.pvpTTK.weapons[wn],
      borderColor: color,
      backgroundColor: 'transparent',
      borderWidth: isHighlight ? 3 : 1.5,
      pointRadius: isHighlight ? 3 : 0,
      pointHoverRadius: 4,
      tension: 0.3,
      order: isHighlight ? 0 : 1,
    });
  }

  // Reference line plugin: draw sustained TTK for highlighted weapon
  const ttkRefLinePlugin = {
    id: 'ttkRefLine',
    afterDraw(chart) {
      if (!lt.ttkHighlight || !hasWeapons) return;
      const w = ldGetWeapon(lt.ttkHighlight);
      if (!w) return;
      const refTTK = calcSustainedTTK(w, getPlayerHP(), 0, 0, q);
      if (!refTTK || refTTK === Infinity) return;
      const yScale = chart.scales.y;
      const yPixel = yScale.getPixelForValue(refTTK);
      if (yPixel < chart.chartArea.top || yPixel > chart.chartArea.bottom) return;
      const ctx = chart.ctx;
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,200,8,0.6)';
      ctx.beginPath();
      ctx.moveTo(chart.chartArea.left, yPixel);
      ctx.lineTo(chart.chartArea.right, yPixel);
      ctx.stroke();
      // Label
      ctx.setLineDash([]);
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,200,8,0.85)';
      ctx.textAlign = 'left';
      ctx.fillText(`Sustained TTK: ${fmt(refTTK, 2)}s`, chart.chartArea.left + 6, yPixel - 6);
      ctx.restore();
    }
  };

  // Crosshair plugin: draws vertical + horizontal dashed lines at the hovered point
  const ttkCrosshairPlugin = {
    id: 'ttkCrosshair',
    afterDraw(chart) {
      const tt = chart.tooltip;
      if (!tt || !tt.getActiveElements || !tt.getActiveElements().length) return;
      const active = tt.getActiveElements()[0];
      const { x, y } = active.element;
      const { top, bottom, left, right } = chart.chartArea;
      const ctx = chart.ctx;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,200,8,0.4)';
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
      ctx.restore();
    }
  };

  const resetBtn = document.getElementById('ld-ttk-reset-zoom');
  const chart = renderChart('chart-ld-ttk-series', 'line', {
    labels: ld.pvpTTK.dates.map(d => d.slice(5)), // MM-DD
    datasets,
  }, {
    scales: {
      x: { ...chartScaleColor(), title: { display: true, text: 'Date', color: '#9A999E' } },
      y: { ...chartScaleColor(), title: { display: true, text: 'Median TTK (s)', color: '#9A999E' } },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        mode: 'nearest', intersect: false,
        position: 'topRight',
        xAlign: 'right', yAlign: 'top',
        caretSize: 0,
        callbacks: { label: ctx => `${ctx.dataset.label}: ${fmt(ctx.raw, 2)}s` },
      },
      zoom: {
        pan: { enabled: true, mode: 'xy', modifierKey: null },
        zoom: {
          wheel: { enabled: true, speed: 0.08 },
          pinch: { enabled: true },
          drag: { enabled: false },
          mode: 'xy',
          onZoomComplete: () => { if (resetBtn) resetBtn.style.display = ''; },
        },
        limits: {
          x: { minRange: 3 },
          y: { minRange: 0.05 },
        },
      },
    },
    interaction: { mode: 'nearest', axis: 'x', intersect: false },
    maintainAspectRatio: false,
  }, [ttkCrosshairPlugin, ttkRefLinePlugin]);

  // Wire reset zoom button + double-click to reset
  if (resetBtn && chart) {
    resetBtn.onclick = () => { chart.resetZoom(); resetBtn.style.display = 'none'; };
  }
  const canvas = document.getElementById('chart-ld-ttk-series');
  if (canvas && chart) {
    canvas.ondblclick = () => { chart.resetZoom(); if (resetBtn) resetBtn.style.display = 'none'; };
  }
}

function renderLDHitRate() {
  const ld = state.liveData;
  const section = document.getElementById('ld-hitrate-section');
  if (!ld.hitShare) { section.style.display = 'none'; return; }
  section.style.display = '';

  const fs = state.liveTab.f_hitrate;
  const hasWeapons = state.weapons.length > 0;
  ldRenderFilterBar('ld-hitrate-filters', fs, Object.keys(ld.hitShare), renderLDHitRate);

  let entries = Object.entries(ld.hitShare);
  entries = entries.filter(([wn]) => { const t = ldGetType(wn); return !fs.types.size || !t || !fs.types.has(t); });
  if (fs.sort === 'alpha') entries.sort((a,b) => a[0].localeCompare(b[0]));
  else entries.sort((a,b) => b[1] - a[1]);

  const labels = entries.map(e => e[0]);
  const data = entries.map(e => e[1] * 100);

  // Get BaseDisp for matched weapons (for annotation)
  const baseDispVals = labels.map(wn => {
    if (!hasWeapons) return null;
    const w = ldGetWeapon(wn);
    return w ? (w.BaseDisp || 0) : null;
  });

  ldSetChartHeight('ld-hitrate-box', labels.length);

  // BaseDisp annotation plugin — renders "BaseDisp: X.XX" after each bar
  const dispAnnotPlugin = {
    id: 'hitDispAnnot',
    afterDraw(chart) {
      if (!hasWeapons) return;
      const ctx = chart.ctx;
      const meta = chart.getDatasetMeta(0);
      ctx.save();
      ctx.font = '9px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      for (let i = 0; i < labels.length; i++) {
        if (baseDispVals[i] === null) continue;
        const bar = meta.data[i];
        if (!bar) continue;
        ctx.fillStyle = 'rgba(180,127,224,0.85)';
        ctx.fillText(`BD:${fmt(baseDispVals[i], 2)}`, bar.x + 6, bar.y);
      }
      ctx.restore();
    }
  };

  renderChart('chart-ld-hitrate', 'bar', {
    labels,
    datasets: [{
      data,
      backgroundColor: labels.map(l => ldColorFor(l, 'rgba(84,200,232,0.7)').replace('0.85', '0.6')),
      borderColor: labels.map(l => ldColorFor(l, 'rgba(84,200,232,0.7)')),
      borderWidth: 1,
      borderRadius: 3,
      barThickness: 18,
    }],
  }, {
    indexAxis: 'y',
    scales: {
      x: { ...chartScaleColor(), title: { display: true, text: 'Hit Rate (%)', color: '#9A999E' },
        max: data.length ? Math.ceil(Math.max(...data) / 5) * 5 + 5 : 40,
        afterFit(axis) { if (hasWeapons) axis.paddingRight = 55; } },
      y: { ...chartScaleColor(), ticks: { font: { size: 11 } } },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: ctx => {
            let t = `${ctx.raw.toFixed(1)}% of bullets hit a player`;
            const bd = baseDispVals[ctx.dataIndex];
            if (bd !== null) t += ` · BaseDisp: ${fmt(bd, 2)}`;
            return t;
          },
        },
      },
    },
    maintainAspectRatio: false,
  }, [ldBarLabelPlugin, dispAnnotPlugin]);

  // === Scatter: Hit Rate vs BaseDisp (only when weapon data loaded) ===
  const scatterContainer = document.getElementById('chart-ld-hitrate-scatter')?.parentElement;
  if (hasWeapons && scatterContainer) {
    scatterContainer.style.display = '';
    const scatterData = {};
    const allPts = []; // collect all points for regression
    for (const [wn, hr] of entries) {
      const w = ldGetWeapon(wn);
      if (!w || !w.BaseDisp) continue;
      const wType = ldGetType(wn) || 'None';
      if (!scatterData[wType]) scatterData[wType] = { label: wType, data: [], backgroundColor: WEAPON_COLORS[wType] || '#888', pointRadius: state.settings.chartPointSize, pointHoverRadius: state.settings.chartPointSize + 2 };
      const pt = { x: w.BaseDisp, y: hr * 100, name: wn };
      scatterData[wType].data.push(pt);
      allPts.push(pt);
    }
    // Linear regression trend line
    const datasets = Object.values(scatterData);
    if (allPts.length >= 2) {
      const n = allPts.length;
      let sx = 0, sy = 0, sxy = 0, sxx = 0;
      for (const p of allPts) { sx += p.x; sy += p.y; sxy += p.x * p.y; sxx += p.x * p.x; }
      const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
      const intercept = (sy - slope * sx) / n;
      const xMin = Math.min(...allPts.map(p => p.x));
      const xMax = Math.max(...allPts.map(p => p.x));
      const r2 = (() => { const my = sy / n; let ssTot = 0, ssRes = 0; for (const p of allPts) { ssTot += (p.y - my) ** 2; ssRes += (p.y - (slope * p.x + intercept)) ** 2; } return ssTot > 0 ? 1 - ssRes / ssTot : 0; })();
      datasets.push({
        label: `Trend (R²=${r2.toFixed(2)})`,
        type: 'line',
        data: [{ x: xMin, y: slope * xMin + intercept }, { x: xMax, y: slope * xMax + intercept }],
        borderColor: 'rgba(255,255,255,0.35)',
        borderWidth: 1.5,
        borderDash: [6, 4],
        pointRadius: 0,
        pointHoverRadius: 0,
        fill: false,
        order: 10, // draw behind scatter points
      });
    }
    renderChart('chart-ld-hitrate-scatter', 'scatter', {
      datasets,
    }, {
      scales: {
        x: { ...chartScaleColor(), title: { display: true, text: 'Base Dispersion (stat sheet)', color: '#9A999E' } },
        y: { ...chartScaleColor(), title: { display: true, text: 'Live Hit Rate (%)', color: '#9A999E' } },
      },
      plugins: {
        tooltip: { callbacks: { label: ctx => ctx.raw.name ? `${ctx.raw.name}: ${ctx.raw.y.toFixed(1)}% hit @ ${fmt(ctx.raw.x, 2)} BaseDisp` : '' }, filter: ctx => !!ctx.raw.name },
        legend: { labels: { color: '#9A999E', font: { size: 11 }, usePointStyle: true } },
      },
      maintainAspectRatio: false,
    });
  } else if (scatterContainer) {
    scatterContainer.style.display = 'none';
  }
}

function renderLDRange() {
  const ld = state.liveData;
  const section = document.getElementById('ld-range-section');
  if (!ld.bulletHits) { section.style.display = 'none'; return; }
  section.style.display = '';

  const lt = state.liveTab;
  const fs = lt.f_range;
  const isKBM = lt.rangeInput === 'kbm';

  // KBM/Controller toggle as extra content in filter bar
  let toggleHtml = '<div class="filter-group"><span class="filter-group-label">Input</span><div class="filter-actions"></div>';
  toggleHtml += `<div class="seg-toggle">`;
  toggleHtml += `<button class="seg-btn ${isKBM ? 'active' : ''}" data-ld-input="kbm">KBM</button>`;
  toggleHtml += `<button class="seg-btn ${!isKBM ? 'active' : ''}" data-ld-input="controller">Controller</button>`;
  toggleHtml += `</div></div>`;

  ldRenderFilterBar('ld-range-filters', fs, Object.keys(ld.bulletHits), renderLDRange, { extraHtml: toggleHtml });

  // Wire KBM/Controller toggle (rendered inside the filter bar)
  document.getElementById('ld-range-filters').querySelectorAll('[data-ld-input]').forEach(btn => {
    btn.onclick = () => { lt.rangeInput = btn.dataset.ldInput; renderLDRange(); };
  });

  // Build & filter entries
  let wNames = ldFilterByType(Object.keys(ld.bulletHits), fs);
  if (fs.sort === 'alpha') wNames.sort();
  else {
    // Sort by close-range % descending (dominant range band)
    wNames.sort((a, b) => {
      const ra = ld.bulletHits[a]?.find(r => isKBM ? !r.controller : r.controller);
      const rb = ld.bulletHits[b]?.find(r => isKBM ? !r.controller : r.controller);
      return (rb ? rb.close : 0) - (ra ? ra.close : 0);
    });
  }

  const labels = [], close = [], medium = [], long = [], extreme = [];
  for (const wn of wNames) {
    const rows = ld.bulletHits[wn];
    let row = rows.find(r => isKBM ? !r.controller : r.controller);
    if (!row && rows.length) row = rows[0];
    if (!row) continue;
    labels.push(wn);
    close.push(row.close * 100);
    medium.push(row.medium * 100);
    long.push(row.long * 100);
    extreme.push(row.extreme * 100);
  }

  ldSetChartHeight('ld-range-box', labels.length);

  renderChart('chart-ld-range', 'bar', {
    labels,
    datasets: [
      { label: 'Close (0-20m)', data: close, backgroundColor: 'rgba(229,62,65,0.7)', borderRadius: 0, barThickness: 18 },
      { label: 'Medium (20-70m)', data: medium, backgroundColor: 'rgba(240,160,64,0.7)', borderRadius: 0, barThickness: 18 },
      { label: 'Long (70-150m)', data: long, backgroundColor: 'rgba(84,200,232,0.7)', borderRadius: 0, barThickness: 18 },
      { label: 'Extreme (>150m)', data: extreme, backgroundColor: 'rgba(180,127,224,0.7)', borderRadius: 0, barThickness: 18 },
    ],
  }, {
    indexAxis: 'y',
    scales: {
      x: { ...chartScaleColor(), stacked: true, title: { display: true, text: 'Percentage of Hits', color: '#9A999E' }, max: 100 },
      y: { ...chartScaleColor(), stacked: true, ticks: { font: { size: 11 } } },
    },
    plugins: {
      legend: { labels: { color: '#9A999E', font: { size: 11 }, usePointStyle: true, pointStyle: 'rect', boxWidth: 12 } },
      tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${ctx.raw.toFixed(1)}%` } },
    },
    maintainAspectRatio: false,
  });
}

function renderLDDmgRound() {
  const ld = state.liveData;
  const section = document.getElementById('ld-dmg-section');
  if (!ld.damagePerRound) { section.style.display = 'none'; return; }
  section.style.display = '';

  const fs = state.liveTab.f_dmg;
  const q = state.liveTab.compQ;
  const hasWeapons = state.weapons.length > 0;
  ldRenderFilterBar('ld-dmg-filters', fs, Object.keys(ld.damagePerRound), renderLDDmgRound);

  let entries = Object.entries(ld.damagePerRound);
  entries = entries.filter(([wn]) => { const t = ldGetType(wn); return !fs.types.size || !t || !fs.types.has(t); });
  if (fs.sort === 'alpha') entries.sort((a,b) => a[0].localeCompare(b[0]));
  else entries.sort((a,b) => b[1] - a[1]);

  const labels = entries.map(e => e[0]);
  const data = entries.map(e => e[1]);

  // Compute rank shifts: live dmg/round rank vs sustained DPS rank
  let rankShifts = labels.map(() => null);
  let rankLabels = labels.map(() => '');
  let rankColors = labels.map(() => '#888');
  if (hasWeapons) {
    // Build live rank (sorted desc)
    const liveRanked = entries.map(([wn, dmg]) => ({ wn, dmg }));
    liveRanked.sort((a, b) => b.dmg - a.dmg);
    const liveRankMap = {};
    liveRanked.forEach((e, i) => { liveRankMap[e.wn] = i + 1; });

    // Build sim DPS rank for matched weapons only
    const simPairs = [];
    for (const [wn] of entries) {
      const w = ldGetWeapon(wn);
      if (w) {
        const dps = calcSustainedDPS(w, q);
        simPairs.push({ wn, dps });
      }
    }
    simPairs.sort((a, b) => b.dps - a.dps);
    const simRankMap = {};
    simPairs.forEach((e, i) => { simRankMap[e.wn] = i + 1; });

    rankShifts = labels.map(wn => {
      if (simRankMap[wn] === undefined) return null;
      return simRankMap[wn] - liveRankMap[wn]; // positive = live ranks higher than sim
    });
    rankLabels = rankShifts.map(s => {
      if (s === null) return '';
      if (s === 0) return '—';
      return s > 0 ? `↑${s}` : `↓${Math.abs(s)}`;
    });
    rankColors = rankShifts.map(s => {
      if (s === null) return '#888';
      if (s > 0) return 'rgba(0,206,124,0.9)';
      if (s < 0) return 'rgba(229,62,65,0.9)';
      return '#888';
    });
  }

  ldSetChartHeight('ld-dmg-box', labels.length);

  // Rank shift annotation plugin — draws AFTER the value label from ldBarLabelPlugin
  const rankPlugin = {
    id: 'dmgRankShift',
    afterDraw(chart) {
      if (!hasWeapons) return;
      const ctx = chart.ctx;
      const meta = chart.getDatasetMeta(0);
      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      for (let i = 0; i < labels.length; i++) {
        if (!rankLabels[i]) continue;
        const bar = meta.data[i];
        if (!bar) continue;
        // Measure the value label width to position rank shift after it
        const val = data[i];
        const valLabel = val != null ? (val >= 10 ? val.toFixed(1) : val.toFixed(2)) : '';
        ctx.font = '10px system-ui, sans-serif';
        const valWidth = valLabel ? ctx.measureText(valLabel).width : 0;
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillStyle = rankColors[i];
        ctx.fillText(rankLabels[i], bar.x + 6 + valWidth + 6, bar.y);
      }
      ctx.restore();
    }
  };

  renderChart('chart-ld-dmg-round', 'bar', {
    labels,
    datasets: [{
      data,
      backgroundColor: labels.map(l => ldColorFor(l, 'rgba(0,206,124,0.7)').replace('0.85', '0.6')),
      borderColor: labels.map(l => ldColorFor(l, 'rgba(0,206,124,0.7)')),
      borderWidth: 1,
      borderRadius: 3,
      barThickness: 18,
    }],
  }, {
    indexAxis: 'y',
    scales: {
      x: { ...chartScaleColor(), title: { display: true, text: 'Avg Damage to Players per Round', color: '#9A999E' },
        afterFit(axis) { if (hasWeapons) axis.paddingRight = 70; } },
      y: { ...chartScaleColor(), ticks: { font: { size: 11 } } },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: ctx => {
            let t = `${fmt(ctx.raw, 1)} damage/round`;
            const rs = rankShifts[ctx.dataIndex];
            if (rs !== null) t += ` · Rank shift: ${rankLabels[ctx.dataIndex]}`;
            return t;
          },
        },
      },
    },
    maintainAspectRatio: false,
  }, [ldBarLabelPlugin, rankPlugin]);
}

function renderLDDispersion() {
  const ld = state.liveData;
  const section = document.getElementById('ld-disp-section');
  if (!ld.dispersion) { section.style.display = 'none'; return; }
  section.style.display = '';

  const lt = state.liveTab;
  const fs = lt.f_disp;
  const hasWeapons = state.weapons.length > 0;
  const allNames = Object.keys(ld.dispersion);
  ldRenderFilterBar('ld-disp-filters', fs, allNames, renderLDDispersion);
  const filtered = ldFilterByType(allNames, fs);
  let entries = Object.entries(ld.dispersion).filter(([wn]) => filtered.includes(wn));
  if (fs.sort === 'alpha') entries.sort((a,b) => a[0].localeCompare(b[0]));
  else entries.sort((a,b) => b[1] - a[1]);

  const labels = entries.map(e => e[0]);
  const liveDisp = entries.map(e => e[1]);
  const simDisp = labels.map(wn => {
    if (!hasWeapons) return null;
    const w = ldGetWeapon(wn);
    return w ? (w.BaseDisp || null) : null;
  });
  const deltaLabels = labels.map((_, i) => {
    if (simDisp[i] === null || simDisp[i] === 0) return '—';
    const d = (liveDisp[i] - simDisp[i]) / simDisp[i] * 100;
    return `${d > 0 ? '+' : ''}${fmt(d, 0)}%`;
  });
  const deltaColors = labels.map((_, i) => {
    if (simDisp[i] === null || simDisp[i] === 0) return '#888';
    const d = (liveDisp[i] - simDisp[i]) / simDisp[i];
    return d > 0 ? 'rgba(229,62,65,0.9)' : 'rgba(0,206,124,0.9)'; // higher dispersion = worse
  });

  ldSetChartHeight('ld-disp-bar-box', labels.length, hasWeapons ? 2 : 1);

  const datasets = [{
    label: 'Live Dispersion',
    data: liveDisp,
    backgroundColor: labels.map(l => ldColorFor(l, 'rgba(180,127,224,0.7)').replace('0.85', '0.6')),
    borderColor: labels.map(l => ldColorFor(l, 'rgba(180,127,224,0.7)')),
    borderWidth: 1,
    borderRadius: 3,
    barThickness: hasWeapons ? 14 : 18,
  }];

  if (hasWeapons) {
    datasets.push({
      label: 'BaseDisp (stat sheet)',
      data: simDisp,
      backgroundColor: labels.map(l => {
        const c = ldColorFor(l, 'rgba(180,127,224,0.3)');
        return c.replace(/[\d.]+\)$/, '0.3)');
      }),
      borderColor: labels.map(l => {
        const c = ldColorFor(l, 'rgba(180,127,224,0.5)');
        return c.replace(/[\d.]+\)$/, '0.5)');
      }),
      borderWidth: 1,
      borderRadius: 3,
      borderDash: [3, 2],
      barThickness: 14,
    });
  }

  // Delta annotation plugin for dispersion
  const dispDeltaPlugin = {
    id: 'dispDelta',
    afterDraw(chart) {
      if (!hasWeapons) return;
      const ctx = chart.ctx;
      const meta0 = chart.getDatasetMeta(0);
      const meta1 = chart.getDatasetMeta(1);
      ctx.save();
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      for (let i = 0; i < labels.length; i++) {
        if (deltaLabels[i] === '—') continue;
        const liveBar = meta0.data[i];
        const simBar = meta1.data[i];
        if (!liveBar) continue;
        const rightEdge = Math.max(liveBar.x, simBar ? simBar.x : 0);
        const yCenter = (liveBar.y + (simBar ? simBar.y : liveBar.y)) / 2;
        ctx.fillStyle = deltaColors[i];
        ctx.fillText(deltaLabels[i], rightEdge + 6, yCenter);
      }
      ctx.restore();
    }
  };

  renderChart('chart-ld-dispersion', 'bar', {
    labels,
    datasets,
  }, {
    indexAxis: 'y',
    scales: {
      x: { ...chartScaleColor(), title: { display: true, text: 'Dispersion per Shot', color: '#9A999E' },
        afterFit(axis) { if (hasWeapons) axis.paddingRight = 55; } },
      y: { ...chartScaleColor(), ticks: { font: { size: 11 } } },
    },
    plugins: {
      legend: hasWeapons ? { labels: { color: '#9A999E', font: { size: 11 }, usePointStyle: true, pointStyle: 'rect', boxWidth: 12 } } : { display: false },
      tooltip: {
        callbacks: {
          label: ctx => {
            let t = `${ctx.dataset.label}: ${ctx.raw !== null ? fmt(ctx.raw, 2) : '—'}`;
            if (ctx.datasetIndex === 0 && simDisp[ctx.dataIndex] !== null) t += ` (Δ ${deltaLabels[ctx.dataIndex]})`;
            return t;
          },
        },
      },
    },
    maintainAspectRatio: false,
  }, [hasWeapons ? dispDeltaPlugin : ldBarLabelPlugin]);

  // Scatter: dispersion vs hit rate (if both loaded)
  if (ld.hitShare) {
    const scatterData = {};
    for (const [wn, disp] of Object.entries(ld.dispersion)) {
      if (!filtered.includes(wn)) continue;
      const hr = ld.hitShare[wn];
      if (hr === undefined) continue;
      const wType = ldGetType(wn) || 'None';
      if (!scatterData[wType]) scatterData[wType] = { label: wType + ' (Live)', data: [], backgroundColor: WEAPON_COLORS[wType] || '#888', pointRadius: state.settings.chartPointSize, pointHoverRadius: state.settings.chartPointSize + 2, pointStyle: 'circle' };
      scatterData[wType].data.push({ x: disp, y: hr * 100, name: wn });
    }
    // Add BaseDisp as diamond points if weapon data available
    if (hasWeapons) {
      for (const [wn, hr] of Object.entries(ld.hitShare)) {
        if (!filtered.includes(wn)) continue;
        const w = ldGetWeapon(wn);
        if (!w || !w.BaseDisp) continue;
        const wType = ldGetType(wn) || 'None';
        const key = wType + '_stat';
        if (!scatterData[key]) scatterData[key] = { label: wType + ' (Stat)', data: [], backgroundColor: (WEAPON_COLORS[wType] || '#888').replace(/[\d.]+\)$/, '0.4)'), borderColor: WEAPON_COLORS[wType] || '#888', borderWidth: 1.5, pointRadius: state.settings.chartPointSize, pointHoverRadius: state.settings.chartPointSize + 2, pointStyle: 'rectRot' };
        scatterData[key].data.push({ x: w.BaseDisp, y: hr * 100, name: wn + ' (stat)' });
      }
    }
    renderChart('chart-ld-disp-vs-hit', 'scatter', {
      datasets: Object.values(scatterData),
    }, {
      scales: {
        x: { ...chartScaleColor(), title: { display: true, text: 'Dispersion per Shot', color: '#9A999E' } },
        y: { ...chartScaleColor(), title: { display: true, text: 'Hit Rate (%)', color: '#9A999E' } },
      },
      plugins: {
        tooltip: { callbacks: { label: ctx => `${ctx.raw.name}: ${ctx.raw.y.toFixed(1)}% hit @ ${fmt(ctx.raw.x, 2)} disp` } },
        legend: { labels: { color: '#9A999E', font: { size: 11 }, usePointStyle: true } },
      },
      maintainAspectRatio: false,
    });
  }
}

function renderLDEncounters() {
  const ld = state.liveData;
  const section = document.getElementById('ld-encounters-section');
  if (!section) return;
  if (!ld.encounters) { section.style.display = 'none'; return; }
  section.style.display = '';
  const enc = ld.encounters;

  // ── Filter bar ──
  ldRenderFilterBar('ld-enc-filters', state.liveTab.f_enc, enc.weapons, renderLDEncounters, { showSort: true });
  const fTypes = state.liveTab.f_enc.types;
  const filtered = enc.weapons.filter(w => fTypes.size === 0 || fTypes.has(ldGetType(w)));

  // ── Summary cards ──
  const scEl = document.getElementById('ld-enc-summary-cards');
  if (scEl) {
    // Most dominant weapon (highest killShareDiff in summary)
    let bestW = null, bestKSD = -Infinity;
    for (const w of filtered) {
      const s = enc.summary[w];
      if (s && s.killShareDiff > bestKSD) { bestKSD = s.killShareDiff; bestW = w; }
    }
    // Most lopsided matchup (highest absolute killShareDiff, min 50 encounters)
    let lopA = null, lopB = null, lopKSD = 0;
    // Most balanced matchup (closest to 0, min 50 encounters)
    let balA = null, balB = null, balKSD = Infinity;
    const fSet = new Set(filtered);
    for (const a of filtered) {
      const mu = enc.matchups[a];
      if (!mu) continue;
      for (const b of Object.keys(mu)) {
        if (!fSet.has(b)) continue;
        const m = mu[b];
        if (m.encounters < 50) continue;
        if (Math.abs(m.killShareDiff) > Math.abs(lopKSD)) { lopA = a; lopB = b; lopKSD = m.killShareDiff; }
        if (Math.abs(m.killShareDiff) < Math.abs(balKSD)) { balA = a; balB = b; balKSD = m.killShareDiff; }
      }
    }
    let sc = '';
    sc += statCard('Firearms Tracked', String(filtered.length), `${enc.weapons.length} total in data`, 'Number of unique firearms in encounter data');
    if (bestW) sc += statCard('Most Dominant', bestW, `Kill Δ: ${bestKSD > 0 ? '+' : ''}${fmt(bestKSD * 100, 1)}%`, 'Weapon with highest net kill advantage across all matchups');
    if (lopA) sc += statCard('Most Lopsided', `${lopA} vs ${lopB}`, `Kill Δ: ${lopKSD > 0 ? '+' : ''}${fmt(lopKSD * 100, 1)}%`, 'Matchup with the largest kill rate differential (min 50 encounters)');
    if (balA) sc += statCard('Most Balanced', `${balA} vs ${balB}`, `Kill Δ: ${fmt(balKSD * 100, 1)}%`, 'Matchup with kill rate differential closest to zero (min 50 encounters)');
    scEl.innerHTML = sc;
  }

  // ── Heatmap color helper ──
  function encHeatColor(ksd) {
    if (ksd === null || ksd === undefined) return 'transparent';
    const abs = Math.min(0.5, Math.abs(ksd));
    const alpha = Math.max(0.08, abs * 1.4);
    if (ksd > 0.005) return `rgba(0,206,124,${alpha.toFixed(2)})`;
    if (ksd < -0.005) return `rgba(229,62,65,${alpha.toFixed(2)})`;
    return 'rgba(128,128,128,0.1)';
  }

  // ── Matchup Heatmap ──
  const hmWrap = document.getElementById('ld-enc-heatmap-wrap');
  if (hmWrap) {
    let h = '<div class="heatmap-wrap"><table class="heatmap-table"><thead><tr><th class="item-col">Weapon ↓ vs →</th>';
    for (const w of filtered) h += `<th style="font-size:10px;max-width:60px;overflow:hidden;text-overflow:ellipsis">${w}</th>`;
    h += '</tr></thead><tbody>';
    for (const a of filtered) {
      h += `<tr><td class="item-name">${a}</td>`;
      for (const b of filtered) {
        if (a === b) { h += '<td style="background:rgba(128,128,128,0.05);color:var(--muted);font-size:9px">—</td>'; continue; }
        const mu = enc.matchups[a] && enc.matchups[a][b];
        if (!mu) { h += '<td style="color:var(--muted);font-size:9px">—</td>'; continue; }
        const ksd = mu.killShareDiff;
        const pct = (ksd > 0 ? '+' : '') + fmt(ksd * 100, 1) + '%';
        const tip = `${a} vs ${b}: ${mu.encounters.toLocaleString()} encounters\nKill rate: ${fmt(mu.killedOtherShare*100,1)}% | Death rate: ${fmt(mu.killedShare*100,1)}%\nDmg dealt: ${fmt(mu.damageDealtAvg,1)} | Dmg taken: ${fmt(mu.damageTakenAvg,1)}`;
        h += `<td style="background:${encHeatColor(ksd)};font-size:10px;font-weight:600;font-variant-numeric:tabular-nums;padding:3px 5px" title="${tip}">${pct}</td>`;
      }
      h += '</tr>';
    }
    h += '</tbody></table></div>';
    // Color legend
    h += '<div style="display:flex;align-items:center;gap:12px;margin-top:8px;font-size:10px;color:var(--muted)">';
    h += '<span>Kill rate advantage:</span>';
    h += '<span style="display:inline-flex;align-items:center;gap:4px"><span style="width:14px;height:10px;border-radius:2px;background:rgba(229,62,65,0.5)"></span> Disadvantage</span>';
    h += '<span style="display:inline-flex;align-items:center;gap:4px"><span style="width:14px;height:10px;border-radius:2px;background:rgba(128,128,128,0.15)"></span> Even</span>';
    h += '<span style="display:inline-flex;align-items:center;gap:4px"><span style="width:14px;height:10px;border-radius:2px;background:rgba(0,206,124,0.5)"></span> Advantage</span>';
    h += '</div>';
    hmWrap.innerHTML = h;
  }

  // ── Power Ranking Bar Chart ──
  const powerData = filtered
    .filter(w => enc.summary[w])
    .map(w => ({ name: w, ksd: enc.summary[w].killShareDiff, enc: enc.summary[w].encounters }))
    .sort((a, b) => b.ksd - a.ksd);

  ldSetChartHeight('ld-enc-power-box', powerData.length);
  renderChart('chart-ld-enc-power', 'bar', {
    labels: powerData.map(d => d.name),
    datasets: [{
      data: powerData.map(d => d.ksd * 100),
      backgroundColor: powerData.map(d => ldColorFor(d.name)),
      borderRadius: 3,
      barThickness: 18,
    }],
  }, {
    indexAxis: 'y',
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: ctx => {
            const d = powerData[ctx.dataIndex];
            return `Kill Δ: ${d.ksd > 0 ? '+' : ''}${fmt(d.ksd * 100, 1)}%  (${d.enc.toLocaleString()} encounters)`;
          },
        },
      },
    },
    scales: {
      x: {
        ...chartScaleColor(),
        ticks: { color: '#9A999E', font: { size: 10 }, callback: v => (v > 0 ? '+' : '') + fmt(v, 0) + '%' },
        title: { display: true, text: 'Net Kill Advantage (%)', color: '#9A999E', font: { size: 10 } },
      },
      y: {
        ...chartScaleColor(),
        grid: { display: false },
        ticks: { color: '#E7E7E8', font: { size: 11 } },
      },
    },
  });
}

function renderLDTable() {
  const ld = state.liveData;
  const section = document.getElementById('ld-table-section');
  if (!ld.pvpTTK && !ld.hitShare && !ld.damagePerRound && !ld.dispersion && !ld.encounters) { section.style.display = 'none'; return; }
  section.style.display = '';

  const q = state.liveTab.compQ;
  const hasWeapons = state.weapons.length > 0;

  // Collect all weapon names across all sources
  const allWeapons = new Set();
  if (ld.pvpTTK) Object.keys(ld.pvpTTK.weapons).forEach(w => allWeapons.add(w));
  if (ld.hitShare) Object.keys(ld.hitShare).forEach(w => allWeapons.add(w));
  if (ld.damagePerRound) Object.keys(ld.damagePerRound).forEach(w => allWeapons.add(w));
  if (ld.dispersion) Object.keys(ld.dispersion).forEach(w => allWeapons.add(w));
  if (ld.bulletHits) Object.keys(ld.bulletHits).forEach(w => allWeapons.add(w));
  if (ld.encounters) ld.encounters.weapons.forEach(w => allWeapons.add(w));

  const lt = state.liveTab;
  const fs = lt.f_table;
  const allNames = [...allWeapons];

  // Quality tier selector as extra HTML (only when weapon data loaded)
  let extraHtml = '';
  if (hasWeapons) {
    let qSeg = '<div class="seg-toggle">';
    for (let i = 0; i <= state.maxQ; i++) {
      qSeg += `<button class="seg-btn ${q === i ? 'active' : ''}" data-ld-tbl-q="${i}">${toRoman(i)}</button>`;
    }
    qSeg += '</div>';
    extraHtml += buildFilterRow('Upgrade Tier', [{ text: '', hidden: true }], qSeg);
  }

  ldRenderFilterBar('ld-table-filters', fs, allNames, renderLDTable, { showSort: false, extraHtml });
  const filtered = ldFilterByType(allNames, fs);

  // Wire quality tier buttons
  document.querySelectorAll('[data-ld-tbl-q]').forEach(btn => {
    btn.onclick = () => { lt.compQ = parseInt(btn.dataset.ldTblQ); renderLDSummary(); renderLDTTKSeries(); renderLDDmgRound(); renderLDDispersion(); renderLDTable(); };
  });

  // Pre-compute sustained DPS ranks for rank-shift column
  const simDPSRanks = {};
  const liveDmgRanks = {};
  if (hasWeapons && ld.damagePerRound) {
    const simPairs = [];
    const livePairs = [];
    for (const wn of filtered) {
      const dmg = ld.damagePerRound[wn];
      if (dmg !== undefined) livePairs.push({ wn, dmg });
      const w = ldGetWeapon(wn);
      if (w) simPairs.push({ wn, dps: calcSustainedDPS(w, q) });
    }
    livePairs.sort((a, b) => b.dmg - a.dmg);
    livePairs.forEach((e, i) => { liveDmgRanks[e.wn] = i + 1; });
    simPairs.sort((a, b) => b.dps - a.dps);
    simPairs.forEach((e, i) => { simDPSRanks[e.wn] = i + 1; });
  }

  // Build row data
  const rows = filtered.map(wn => {
    const ttkSeries = ld.pvpTTK ? ld.pvpTTK.weapons[wn] : null;
    const latestTTK = ttkSeries ? ttkSeries[ttkSeries.length - 1] : null;
    const hitRate = ld.hitShare ? ld.hitShare[wn] : null;
    const dmg = ld.damagePerRound ? ld.damagePerRound[wn] : null;
    const disp = ld.dispersion ? ld.dispersion[wn] : null;
    let rangeRow = null;
    if (ld.bulletHits && ld.bulletHits[wn]) {
      const rr = ld.bulletHits[wn];
      rangeRow = rr.find(r => !r.controller) || rr[0];
    }

    const wType = ldGetType(wn) || '';
    const w = hasWeapons ? ldGetWeapon(wn) : null;

    // Computed comparison values
    const simTTK = w ? calcSustainedTTK(w, getPlayerHP(), 0, 0, q) : null;
    const deltaTTK = (latestTTK !== null && simTTK && simTTK > 0 && simTTK < Infinity) ? (latestTTK - simTTK) / simTTK : null;
    const baseDisp = w ? (w.BaseDisp || null) : null;
    const simDisp = baseDisp;
    const deltaDisp = (disp !== null && simDisp && simDisp > 0) ? (disp - simDisp) / simDisp : null;
    const dmgRankShift = (simDPSRanks[wn] !== undefined && liveDmgRanks[wn] !== undefined)
      ? simDPSRanks[wn] - liveDmgRanks[wn] : null; // positive = live outperforms

    const encSummary = ld.encounters ? ld.encounters.summary[wn] : null;
    return { name: wn, type: wType, ttk: latestTTK, simTTK, deltaTTK, ttkSeries, hitRate, baseDisp, dmg, dmgRankShift, disp, simDisp, deltaDisp, range: rangeRow,
      encWinRate: encSummary ? encSummary.killedOtherShare : null, encKillDiff: encSummary ? encSummary.killShareDiff : null, encTotal: encSummary ? encSummary.encounters : null };
  });

  // Sort
  const sortCol = lt.tableSort.col;
  const asc = lt.tableSort.asc;
  rows.sort((a, b) => {
    let va, vb;
    if (sortCol === 'name') { va = a.name.toLowerCase(); vb = b.name.toLowerCase(); }
    else if (sortCol === 'type') { va = a.type; vb = b.type; }
    else if (sortCol === 'ttk') { va = a.ttk ?? Infinity; vb = b.ttk ?? Infinity; }
    else if (sortCol === 'simTTK') { va = a.simTTK ?? Infinity; vb = b.simTTK ?? Infinity; }
    else if (sortCol === 'deltaTTK') { va = Math.abs(a.deltaTTK ?? 0); vb = Math.abs(b.deltaTTK ?? 0); }
    else if (sortCol === 'hitRate') { va = a.hitRate ?? -1; vb = b.hitRate ?? -1; }
    else if (sortCol === 'baseDisp') { va = a.baseDisp ?? Infinity; vb = b.baseDisp ?? Infinity; }
    else if (sortCol === 'dmg') { va = a.dmg ?? -1; vb = b.dmg ?? -1; }
    else if (sortCol === 'dmgRank') { va = Math.abs(a.dmgRankShift ?? 0); vb = Math.abs(b.dmgRankShift ?? 0); }
    else if (sortCol === 'disp') { va = a.disp ?? -1; vb = b.disp ?? -1; }
    else if (sortCol === 'simDisp') { va = a.simDisp ?? Infinity; vb = b.simDisp ?? Infinity; }
    else if (sortCol === 'deltaDisp') { va = Math.abs(a.deltaDisp ?? 0); vb = Math.abs(b.deltaDisp ?? 0); }
    else if (sortCol === 'close') { va = a.range ? a.range.close : -1; vb = b.range ? b.range.close : -1; }
    else if (sortCol === 'encWinRate') { va = a.encWinRate ?? -1; vb = b.encWinRate ?? -1; }
    else if (sortCol === 'encKillDiff') { va = a.encKillDiff ?? -Infinity; vb = b.encKillDiff ?? -Infinity; }
    else if (sortCol === 'encTotal') { va = a.encTotal ?? -1; vb = b.encTotal ?? -1; }
    else { va = 0; vb = 0; }
    if (va < vb) return asc ? -1 : 1;
    if (va > vb) return asc ? 1 : -1;
    return 0;
  });

  // Build columns dynamically based on loaded data
  const cols = [
    { key: 'name', label: 'Weapon' },
    { key: 'type', label: 'Type' },
  ];
  if (ld.pvpTTK) {
    cols.push({ key: 'ttk', label: 'Live TTK' });
    if (hasWeapons) cols.push({ key: 'simTTK', label: 'Sust. TTK' }, { key: 'deltaTTK', label: 'Δ TTK' });
    cols.push({ key: 'trend', label: 'Trend' });
  }
  if (ld.hitShare) {
    cols.push({ key: 'hitRate', label: 'Hit Rate' });
    if (hasWeapons) cols.push({ key: 'baseDisp', label: 'BaseDisp' });
  }
  if (ld.damagePerRound) {
    cols.push({ key: 'dmg', label: 'Dmg/Rnd' });
    if (hasWeapons) cols.push({ key: 'dmgRank', label: 'Rank Δ' });
  }
  if (ld.dispersion) {
    cols.push({ key: 'disp', label: 'Live Disp' });
    if (hasWeapons) cols.push({ key: 'simDisp', label: 'Stat Disp' }, { key: 'deltaDisp', label: 'Δ Disp' });
  }
  if (ld.bulletHits) cols.push({ key: 'close', label: 'Close %' }, { key: 'med', label: 'Med %' }, { key: 'long', label: 'Long %' });
  if (ld.encounters) cols.push({ key: 'encWinRate', label: 'Win Rate' }, { key: 'encKillDiff', label: 'Kill Δ' }, { key: 'encTotal', label: 'Encounters' });

  // Conditional formatting helpers
  const deltaClass = (val, threshold_bad, threshold_good) => {
    if (val === null) return '';
    if (val > threshold_bad) return ' style="color:rgba(229,62,65,0.95);font-weight:600"';
    if (val < threshold_good) return ' style="color:rgba(0,206,124,0.95);font-weight:600"';
    return '';
  };

  // Build table HTML
  // Fixed column widths to prevent layout shift on sort
  const colW = { name: 130, type: 80, ttk: 72, simTTK: 78, deltaTTK: 64, trend: 68, hitRate: 70, baseDisp: 74, dmg: 72, dmgRank: 60, disp: 72, simDisp: 74, deltaDisp: 64, close: 64, med: 64, long: 64, encWinRate: 72, encKillDiff: 64, encTotal: 84 };
  const sortIcon = key => sortCol === key ? (asc ? ' ▲' : ' ▼') : '';
  let h = '<table class="prog-table" style="table-layout:fixed"><colgroup>';
  for (const c of cols) h += `<col style="width:${colW[c.key] || 72}px">`;
  h += '</colgroup><thead><tr>';
  for (const c of cols) {
    const sortable = c.key !== 'trend' ? ` data-ld-sort="${c.key}" style="cursor:pointer"` : '';
    h += `<th${sortable}>${c.label}${c.key !== 'trend' ? sortIcon(c.key) : ''}</th>`;
  }
  h += '</tr></thead><tbody>';

  for (const r of rows) {
    const typeColor = r.type ? (WEAPON_COLORS[r.type] || '#888') : '#888';
    h += '<tr>';
    for (const c of cols) {
      if (c.key === 'name') h += `<td style="font-weight:600">${r.name}</td>`;
      else if (c.key === 'type') h += `<td><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${typeColor};margin-right:5px"></span>${r.type || '—'}</td>`;
      else if (c.key === 'ttk') h += `<td>${r.ttk !== null ? fmt(r.ttk, 2) : '—'}</td>`;
      else if (c.key === 'simTTK') h += `<td>${r.simTTK && r.simTTK < Infinity ? fmt(r.simTTK, 2) : '—'}</td>`;
      else if (c.key === 'deltaTTK') {
        // For TTK: positive delta means live is slower (worse), so red; negative means live is faster (better), so green
        const cls = deltaClass(r.deltaTTK, 0.30, -0.10);
        const val = r.deltaTTK !== null ? `${r.deltaTTK > 0 ? '+' : ''}${fmt(r.deltaTTK * 100, 1)}%` : '—';
        h += `<td${cls}>${val}</td>`;
      }
      else if (c.key === 'trend') h += `<td>${r.ttkSeries ? sparkSVG(r.ttkSeries, 60, 16) : '—'}</td>`;
      else if (c.key === 'hitRate') h += `<td>${r.hitRate !== null ? (r.hitRate * 100).toFixed(1) + '%' : '—'}</td>`;
      else if (c.key === 'baseDisp') h += `<td style="color:rgba(180,127,224,0.85)">${r.baseDisp !== null ? fmt(r.baseDisp, 2) : '—'}</td>`;
      else if (c.key === 'dmg') h += `<td>${r.dmg !== null ? fmt(r.dmg, 1) : '—'}</td>`;
      else if (c.key === 'dmgRank') {
        if (r.dmgRankShift === null) h += '<td>—</td>';
        else if (r.dmgRankShift === 0) h += '<td style="color:#888">—</td>';
        else if (r.dmgRankShift > 0) h += `<td style="color:rgba(0,206,124,0.95);font-weight:600">↑${r.dmgRankShift}</td>`;
        else h += `<td style="color:rgba(229,62,65,0.95);font-weight:600">↓${Math.abs(r.dmgRankShift)}</td>`;
      }
      else if (c.key === 'disp') h += `<td>${r.disp !== null ? fmt(r.disp, 2) : '—'}</td>`;
      else if (c.key === 'simDisp') h += `<td>${r.simDisp !== null ? fmt(r.simDisp, 2) : '—'}</td>`;
      else if (c.key === 'deltaDisp') {
        // For dispersion: positive delta means live is more dispersed (worse), so red; negative means better, so green
        const cls = deltaClass(r.deltaDisp, 0.30, -0.10);
        const val = r.deltaDisp !== null ? `${r.deltaDisp > 0 ? '+' : ''}${fmt(r.deltaDisp * 100, 1)}%` : '—';
        h += `<td${cls}>${val}</td>`;
      }
      else if (c.key === 'close') h += `<td>${r.range ? (r.range.close * 100).toFixed(1) + '%' : '—'}</td>`;
      else if (c.key === 'med') h += `<td>${r.range ? (r.range.medium * 100).toFixed(1) + '%' : '—'}</td>`;
      else if (c.key === 'long') h += `<td>${r.range ? (r.range.long * 100).toFixed(1) + '%' : '—'}</td>`;
      else if (c.key === 'encWinRate') h += `<td>${r.encWinRate !== null ? fmt(r.encWinRate * 100, 1) + '%' : '—'}</td>`;
      else if (c.key === 'encKillDiff') {
        const v = r.encKillDiff;
        const cls = v !== null ? (v > 0.05 ? ' style="color:rgba(0,206,124,0.95);font-weight:600"' : v < -0.05 ? ' style="color:rgba(229,62,65,0.95);font-weight:600"' : '') : '';
        h += `<td${cls}>${v !== null ? (v > 0 ? '+' : '') + fmt(v * 100, 1) + '%' : '—'}</td>`;
      }
      else if (c.key === 'encTotal') h += `<td>${r.encTotal !== null ? r.encTotal.toLocaleString() : '—'}</td>`;
    }
    h += '</tr>';
  }
  h += '</tbody></table>';
  document.getElementById('ld-table-wrap').innerHTML = h;

  // Wire sort headers
  document.querySelectorAll('[data-ld-sort]').forEach(th => {
    th.onclick = () => {
      const col = th.dataset.ldSort;
      if (lt.tableSort.col === col) lt.tableSort.asc = !lt.tableSort.asc;
      else { lt.tableSort.col = col; lt.tableSort.asc = true; }
      renderLDTable();
    };
  });
}

/* ════════════════════════════════════════════════════════════════
   CALCULATIONS TAB
   ════════════════════════════════════════════════════════════════ */

function renderCalculations() {
  const cs = state.calculations;
  const body = document.getElementById('calc-body');
  if (!body) return;

  // ── Auto-select first weapon if none chosen ──
  const calcWeapons = state.filtered.length ? state.filtered : state.weapons;
  if (!cs.weapon && calcWeapons.length > 0) {
    cs.weapon = calcWeapons[0].Name;
  }

  // ── Weapon selector (respects global dev filter) ──
  const wSel = document.getElementById('calc-weapon');
  if (wSel) {
    wSel.innerHTML = '';
    calcWeapons.forEach(w => {
      wSel.innerHTML += `<option value="${w.Name}" ${w.Name === cs.weapon ? 'selected' : ''}>${displayName(w)}</option>`;
    });
    wSel.onchange = () => { cs.weapon = wSel.value || null; renderCalculations(); };
  }

  // ── No weapons loaded ──
  if (!cs.weapon) {
    body.innerHTML = `<div class="calc-empty"><div class="calc-empty-icon"></div>Load weapon data to see calculations.</div>`;
    return;
  }

  const w = calcWeapons.find(w => w.Name === cs.weapon) || state.weapons.find(w => w.Name === cs.weapon);
  if (!w) { body.innerHTML = `<div class="calc-empty">Weapon not found.</div>`; return; }

  // Use Tier I (base) quality, no shield, 100% accuracy — keeps the tab focused on illustrating the formulas
  const q = 0;
  const ctx = {
    hp: getPlayerHP(),
    shieldHP: 0,
    mitigation: 0,
    accuracy: 1,
    formulaVariants: {},
  };

  let html = '';

  // ── Base Stats summary (read-only, for context) ──
  const s = getStats(w, q);
  const proj = w.ProjectilesPerShot || 1;
  const cm = getCritMult(w);
  html += `<div class="calc-group"><div class="calc-group-title">Base Stats (Tier I)</div><div class="calc-grid">`;
  const baseStats = [
    ['Damage / Shot', fmt(s.damage, 2)],
    ['Projectiles / Shot', proj],
    ['Fire Rate', fmt(s.fireRate, 1) + ' RPM'],
    ['Mag Size', s.clipSize],
    ['Reload Time', fmt(s.reloadTime, 2) + 's'],
    ['Cooldown', fmt(s.cooldownTime, 3) + 's'],
    ['Equip Time', fmt(s.equipTime, 3) + 's'],
    ['Burst Size', w.BurstSize || 1],
    ['Crit Multiplier', fmt(cm, 2) + 'x'],
    ['Firing Mode', w.FiringMode || '—'],
  ];
  for (const [label, value] of baseStats) {
    html += `<div class="calc-card" style="padding:6px 10px">`;
    html += `<div class="calc-card-header"><span class="calc-card-label">${label}</span><span class="calc-card-value" style="font-size:14px">${value}</span></div>`;
    html += `</div>`;
  }
  html += `</div></div>`;

  // ── Calculation groups ──
  for (const group of CALC_DEFS) {
    if (group.calcs.length === 0) continue;
    const tipHtml = group.tooltip ? `<div style="font-size:11px;color:var(--muted);line-height:1.5;margin-bottom:10px;max-width:900px">${group.tooltip}</div>` : '';
    html += `<div class="calc-group"><div class="calc-group-title">${group.group}</div>${tipHtml}<div class="calc-grid">`;
    for (const calc of group.calcs) {
      let value;
      try { value = calc.fn(w, q, ctx); } catch(e) { value = NaN; }

      // Format value
      let formatted;
      if (value === Infinity || value === -Infinity) formatted = '∞';
      else if (isNaN(value)) formatted = '—';
      else if (calc.key.includes('ttk') || calc.key.includes('TTK') || calc.key.includes('ettk') || calc.key === 'magDur') formatted = fmt(value, 2) + 's';
      else if (calc.key.includes('Pen') || calc.key.includes('Advantage') || calc.key === 'hsAdvantage') formatted = fmt(value, 1) + '%';
      else if (Number.isInteger(value) || calc.key.includes('stk') || calc.key.includes('STK') || calc.key === 'killsPerMag') formatted = String(Math.round(value));
      else formatted = fmt(value, 2);

      html += `<div class="calc-card">`;
      html += `<div class="calc-card-header"><span class="calc-card-label">${calc.label}</span><span class="calc-card-value">${formatted}</span></div>`;
      html += `<div class="calc-card-formula">${calc.formula}</div>`;
      html += `<div class="calc-card-desc">${calc.desc}</div>`;
      html += `</div>`;
    }
    html += `</div></div>`;
  }

  body.innerHTML = html;
}

/* ════════════════════════════════════════════════════════════════
   TAB SWITCHING & RENDERING
   ════════════════════════════════════════════════════════════════ */
function renderActiveTab() {
  if (state.activeTab === 'details') renderDetails();
  else if (state.activeTab === 'comparison') renderComparison();
  else if (state.activeTab === 'balance') renderBalance();
  else if (state.activeTab === 'simulation') renderSimulation();
  else if (state.activeTab === 'datatable') renderDataTable();
  else if (state.activeTab === 'livedata') renderLiveData();
  else if (state.activeTab === 'sandbox') renderSandbox();
  else if (state.activeTab === 'calculations') renderCalculations();
  renderContextNav();
}

