/* ════════════════════════════════════════════════════════════════
   firearm-ui.js — File loading, event wiring, settings modal,
   and scroll/gesture handling
   Extracted from firearm-analysis.html
   ════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════
   FILE LOADING
   ════════════════════════════════════════════════════════════════ */
function onLiveDataLoaded() {
  updateSidebar();
  // Ensure the view is visible even without weapon data
  document.getElementById('empty').style.display = 'none';
  document.getElementById('view-data').style.display = '';
  // Auto-switch to the Live Data tab if no weapon data loaded (nothing else to show)
  if (!state.weapons.length) {
    document.querySelectorAll('#tabs-main .tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('#view-data .tab-panel').forEach(p => p.classList.remove('active'));
    const ldBtn = document.querySelector('#tabs-main .tab-btn[data-tab="livedata"]');
    if (ldBtn) ldBtn.classList.add('active');
    const ldPanel = document.getElementById('tab-livedata');
    if (ldPanel) ldPanel.classList.add('active');
    state.activeTab = 'livedata';
  }
  renderActiveTab();
}

function showImportWarning(csvLabel, filtered) {
  if (!filtered || !filtered.length) return;
  // During batch loading, collect warnings instead of showing modals
  if (state._batchLoading) {
    state._batchWarnings = state._batchWarnings || [];
    state._batchWarnings.push({ csv: csvLabel, count: filtered.length });
    return;
  }
  const availLabels = {
    EditorOnly:    'Editor-only — not a gameplay item',
    DeveloperOnly: 'Developer-only — excluded from live builds',
  };
  document.getElementById('import-warning-title').textContent = `Import Warning — ${csvLabel}`;
  document.getElementById('import-warning-message').textContent =
    `${filtered.length} item${filtered.length !== 1 ? 's were' : ' was'} skipped because ` +
    `${filtered.length !== 1 ? 'they are' : 'it is'} not scheduled for release (empty ReleaseTag, ` +
    `or legacy DevelopmentAvailability != "UserFacing" when no ReleaseTag column exists). ` +
    `These items have been excluded from the analysis.`;
  document.getElementById('import-warning-list').innerHTML = filtered.map(f => {
    const reason = availLabels[f.availability] || f.availability;
    return `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;` +
      `padding:5px 8px;background:rgba(245,158,11,.07);border:1px solid rgba(245,158,11,.2);` +
      `border-radius:4px;font-size:12px">` +
      `<code style="color:var(--text);word-break:break-all">${f.name}</code>` +
      `<span style="white-space:nowrap;color:#f59e0b;flex-shrink:0">${reason}</span></div>`;
  }).join('');
  document.getElementById('import-warning-overlay').style.display = 'flex';
}

/* ════════════════════════════════════════════════════════════════
   EVENT WIRING
   ════════════════════════════════════════════════════════════════ */

/** Programmatic tab switch — used by ue-bridge.js and internal code */
function switchTab(tabName) {
  document.querySelectorAll('#tabs-main .tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('#view-data .tab-panel').forEach(p => p.classList.remove('active'));
  const tabBtn = document.querySelector(`#tabs-main .tab-btn[data-tab="${tabName}"]`);
  if (tabBtn) tabBtn.classList.add('active');
  const panel = document.getElementById('tab-' + tabName);
  if (panel) panel.classList.add('active');
  state.activeTab = tabName;
  renderActiveTab();
}

document.querySelectorAll('#tabs-main .tab-btn').forEach(btn => {
  btn.onclick = () => switchTab(btn.dataset.tab);
});

// Sidebar collapse (inline button) and expand (external tab)
function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  sb.classList.toggle('collapsed');
}
document.getElementById('sidebar-collapse-btn').onclick = toggleSidebar;
document.getElementById('sidebar-toggle').onclick = toggleSidebar;

const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
dropZone.onclick = () => fileInput.click();
fileInput.onchange = e => { for (const f of e.target.files) loadFile(f); };
dropZone.ondragover = e => { e.preventDefault(); dropZone.classList.add('drag-over'); };
dropZone.ondragleave = () => dropZone.classList.remove('drag-over');
dropZone.ondrop = e => { e.preventDefault(); dropZone.classList.remove('drag-over'); for (const f of e.dataTransfer.files) loadFile(f); };

const folderInput = document.getElementById('folder-input');
document.getElementById('load-folder-btn').onclick = () => folderInput.click();

// UE Export Log toggle (in sidebar — always available)
(function() {
  const logToggle = document.getElementById('sb-ue-log-toggle');
  const logHeader = document.querySelector('.sb-ue-log-header');
  if (logToggle && logHeader) {
    logHeader.onclick = () => {
      const body = document.getElementById('sb-ue-log-body');
      if (body) {
        body.classList.toggle('collapsed');
        logToggle.textContent = body.classList.contains('collapsed') ? '▶' : '▼';
      }
    };
  }
})();
folderInput.onchange = e => {
  const files = [...e.target.files].filter(f => f.name.toLowerCase().endsWith('.csv'));
  if (!files.length) return;
  loadFileBatch(files);
  folderInput.value = ''; // reset so same folder can be re-selected
};

document.getElementById('dt-search').oninput = () => renderDataTable();
document.getElementById('dt-col-btn').onclick = () => { state.dt.showPanel = !state.dt.showPanel; renderDataTable(); };
document.getElementById('dt-export-btn').onclick = () => {
  const W = state.filtered, q = state.qualityLevel;
  const visCols = DT_COLS.filter(c => !state.dt.hiddenCols.has(c.key));
  let csv = visCols.map(c => c.label).join(',') + '\n';
  W.forEach(w => {
    csv += visCols.map(c => {
      if (c.type === 'd') { const dv = c.fn(w,q); return dv != null ? fmt(dv, 4) : ''; }
      if (c.type === 'n') { const nv = w[c.key]; return nv != null ? nv : ''; }
      if (c.type === 'b') return w[c.key] ? 'true' : 'false';
      const v = (w[c.key]||'').toString();
      return v.includes(',') ? `"${v}"` : v;
    }).join(',') + '\n';
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'firearm_analysis_export.csv'; a.click(); URL.revokeObjectURL(a.href);
};
function toggleCrBreakdown(btn) { btn.classList.toggle('open'); btn.nextElementSibling.classList.toggle('open'); }

/** Open the Glossary modal and scroll to a specific entry by matching the label text.
 *  Stat card labels can call this to deep-link into the glossary. */
function openGlossary(term) {
  const modal = document.getElementById('cr-modal');
  if (!modal) return;
  modal.style.display = 'flex';
  // Search cr-label elements for a match (case-insensitive, ignoring tags inside the label)
  const normalTerm = term.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim();
  const labels = modal.querySelectorAll('.cr-label');
  // Score each label: exact match > label starts with term > term starts with label > partial
  let bestRow = null, bestScore = -1;
  for (const lbl of labels) {
    const labelText = lbl.textContent.toLowerCase()
      .replace(/\s*(full-auto|single|burst|bolt-action|body|headshot|special case|estimate)\s*/gi, ' ')
      .replace(/\s+/g, ' ').trim();
    let score = -1;
    if (labelText === normalTerm) score = 4;                    // exact
    else if (labelText.startsWith(normalTerm)) score = 3;       // label starts with search
    else if (normalTerm.startsWith(labelText)) score = 1;       // search starts with label (loose — "sustained ttk" starts with "ttk" is bad)
    else if (labelText.includes(normalTerm)) score = 2;         // label contains search
    if (score > bestScore) { bestScore = score; bestRow = lbl.closest('.cr-row'); }
  }
  if (bestRow) {
    // Scroll within the modal's dialog body, not the page
    const dialogBody = modal.querySelector('.cr-dialog-body');
    if (dialogBody) {
      setTimeout(() => {
        const bodyRect = dialogBody.getBoundingClientRect();
        const rowRect = bestRow.getBoundingClientRect();
        dialogBody.scrollTop += rowRect.top - bodyRect.top - bodyRect.height / 3;
      }, 50);
    }
    // Brief highlight
    bestRow.style.transition = 'background .3s';
    bestRow.style.background = 'rgba(255,200,8,.15)';
    bestRow.style.borderRadius = 'var(--radius)';
    setTimeout(() => { bestRow.style.background = ''; }, 2500);
  }
}

// Map of stat card label text → glossary search term (for labels that don't match directly)
const GLOSSARY_MAP = {
  'burst dps': 'burst dps',
  'sustained dps': 'sustained dps',
  'headshot dps': 'headshot dps',
  'headshot dmg': 'headshot dps',
  'ttk': 'ttk',
  'sustained ttk': 'sustained ttk',
  'theoretical ttk': 'theoretical ttk',
  'engagement ttk': 'from holster ttk',
  'from holster ttk': 'from holster ttk',
  'dmg/mag': 'dmg / mag',
  'mag duration': 'mag duration',
  'shots to fire': 'shots to kill',
  'shots to kill': 'shots to kill',
  'kills/mag': 'mag duration',
  'durability': 'total shots before destruction',
  'burst damage': 'burst damage',
  'theo. ttk': 'theoretical ttk',
  'theo ttk': 'theoretical ttk',
  'theoretical ttk': 'theoretical ttk',
  'theo. sustained ttk': 'theoretical ttk',
  'theo sustained ttk': 'theoretical ttk',
  'theoretical sustained ttk': 'theoretical ttk',
  'shielded ttk': 'shielded ttk',
  'accuracy': 'accuracy scaling',
  'responsiveness': 'accuracy scaling',
};

/* ════════════════════════════════════════════════════════════════
   SETTINGS — CSV DROP ZONE
   ════════════════════════════════════════════════════════════════ */
(function() {
  const dropZone = document.getElementById('settings-drop-zone');
  const fileInput = document.getElementById('settings-file-input');
  const dropLog = document.getElementById('settings-drop-log');
  if (!dropZone || !fileInput) return;

  function handleFiles(files) {
    if (!files || !files.length) return;
    let loaded = 0;
    const log = [];
    for (const file of files) {
      if (!file.name.endsWith('.csv')) { log.push(`⚠ Skipped ${file.name} (not a CSV)`); continue; }
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result;
        const csvType = detectCSVType(text);
        if (csvType === 'unknown') {
          log.push(`⚠ ${file.name} — unrecognized format`);
        } else {
          processFileText(text, csvType);
          log.push(` ${file.name} → ${csvType}`);
          loaded++;
        }
        if (dropLog) {
          dropLog.style.display = 'block';
          dropLog.innerHTML = log.join('<br>');
        }
      };
      reader.readAsText(file);
    }
  }

  // Click to browse
  dropZone.onclick = () => fileInput.click();
  fileInput.onchange = () => { handleFiles(fileInput.files); fileInput.value = ''; };

  // Drag & drop
  dropZone.ondragover = (e) => { e.preventDefault(); dropZone.style.borderColor = 'var(--accent)'; dropZone.style.background = 'rgba(255,200,8,.05)'; };
  dropZone.ondragleave = () => { dropZone.style.borderColor = 'var(--border)'; dropZone.style.background = ''; };
  dropZone.ondrop = (e) => {
    e.preventDefault();
    dropZone.style.borderColor = 'var(--border)';
    dropZone.style.background = '';
    handleFiles(e.dataTransfer.files);
  };
})();

/* ════════════════════════════════════════════════════════════════
   LIVE DATA TAB — INLINE EMPTY-STATE DROP ZONE
   Mirrors the settings drop-zone behavior so users can load
   telemetry CSVs without leaving the Live Comparison tab.
   ════════════════════════════════════════════════════════════════ */
(function() {
  const dropZone = document.getElementById('ld-drop-zone');
  const fileInput = document.getElementById('ld-file-input');
  const dropLog = document.getElementById('ld-drop-log');
  if (!dropZone || !fileInput) return;

  function handleFiles(files) {
    if (!files || !files.length) return;
    const log = [];
    for (const file of files) {
      if (!file.name.endsWith('.csv')) { log.push(`⚠ Skipped ${file.name} (not a CSV)`); continue; }
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result;
        const csvType = detectCSVType(text);
        if (csvType === 'unknown') {
          log.push(`⚠ ${file.name} — unrecognized format`);
        } else {
          processFileText(text, csvType);
          log.push(` ${file.name} → ${csvType}`);
        }
        if (dropLog) {
          dropLog.style.display = 'block';
          dropLog.innerHTML = log.join('<br>');
        }
      };
      reader.readAsText(file);
    }
  }

  dropZone.onclick = () => fileInput.click();
  fileInput.onchange = () => { handleFiles(fileInput.files); fileInput.value = ''; };

  dropZone.ondragover = (e) => { e.preventDefault(); dropZone.style.borderColor = 'var(--accent)'; dropZone.style.background = 'rgba(255,200,8,.05)'; };
  dropZone.ondragleave = () => { dropZone.style.borderColor = 'var(--border)'; dropZone.style.background = ''; };
  dropZone.ondrop = (e) => {
    e.preventDefault();
    dropZone.style.borderColor = 'var(--border)';
    dropZone.style.background = '';
    handleFiles(e.dataTransfer.files);
  };
})();

/* ════════════════════════════════════════════════════════════════
   ADAPTIVE SCROLL WHEEL — redirect vertical wheel to horizontal
   when a container only overflows horizontally.
   ════════════════════════════════════════════════════════════════ */
document.addEventListener('wheel', function(e) {
  // Only redirect vertical wheel (deltaY) — leave horizontal wheel (deltaX, shift+wheel) alone
  if (e.deltaY === 0) return;
  // Walk up from the event target to find the nearest scrollable container
  let el = e.target;
  while (el && el !== document.body) {
    const hasHScroll = el.scrollWidth > el.clientWidth + 1;
    const hasVScroll = el.scrollHeight > el.clientHeight + 1;
    if (hasHScroll && !hasVScroll) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
      return;
    }
    // If we hit a container that scrolls vertically, let the browser handle it normally
    if (hasVScroll) return;
    el = el.parentElement;
  }
}, { passive: false });

/* ════════════════════════════════════════════════════════════════
   SETTINGS MODAL EVENT HANDLERS
   ════════════════════════════════════════════════════════════════ */

  // Close modals on Escape
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      const m = document.getElementById('cr-modal');
      if (m) m.style.display = 'none';
      const bm = document.getElementById('bal-ref-modal');
      if (bm) bm.style.display = 'none';
      const sm = document.getElementById('settings-modal');
      const smWasOpen = sm && sm.style.display !== 'none';
      if (sm) sm.style.display = 'none';
      if (smWasOpen) renderActiveTab();
    }
  });

  // Hamburger → open settings
  document.getElementById('hamburger-btn').onclick = () => {
    document.getElementById('settings-modal').style.display = 'flex';
    // Populate all fields from state
    document.getElementById('settings-player-hp').value = state.settings.playerMaxHP;
    document.getElementById('settings-default-quality').value = state.settings.defaultQuality;
    document.getElementById('settings-include-dev').checked = state.settings.includeDeveloperOnly;
    document.getElementById('settings-pvp-target-ttk').value = state.settings.pvpTargetTTK;
    document.getElementById('settings-outlier-sigma').value = state.settings.outlierSigma;
    document.getElementById('settings-rarity-sigma').value = state.settings.raritySigma;
    document.getElementById('settings-value-sigma').value = state.settings.valueSigma;
    document.getElementById('settings-combo-ttk').value = state.settings.comboTtkThreshold;
    document.getElementById('settings-combo-dps').value = state.settings.comboDpsThreshold;
    document.getElementById('settings-default-range').value = state.settings.defaultRange;
    document.getElementById('settings-point-size').value = state.settings.chartPointSize;
    // Refresh archive count + limit from UE every time the modal opens.
    if (typeof window.__ue_send === 'function') {
      window.__ue_send('queryArchive', '');
    }
  };

  // ── CSV Archive controls (UE host only — section hidden in standalone) ──
  const archiveLimitInput = document.getElementById('settings-archive-limit');
  if (archiveLimitInput) {
    archiveLimitInput.onchange = () => {
      const raw = parseInt(archiveLimitInput.value, 10);
      const clamped = isFinite(raw) && raw >= 1 ? raw : 1;
      archiveLimitInput.value = String(clamped);
      if (typeof window.__ue_send === 'function') {
        window.__ue_send('setArchiveLimit', clamped);
      }
    };
  }
  const archiveOpenBtn = document.getElementById('settings-archive-open-btn');
  if (archiveOpenBtn) {
    archiveOpenBtn.onclick = () => {
      if (typeof window.__ue_send === 'function') {
        window.__ue_send('openArchive', '');
      }
    };
  }
  const archiveClearBtn = document.getElementById('settings-archive-clear-btn');
  if (archiveClearBtn) {
    archiveClearBtn.onclick = () => {
      const countEl = document.getElementById('settings-archive-count');
      const n = countEl ? countEl.textContent : '?';
      if (!confirm(`Delete ${n} archived CSV file(s)? This cannot be undone.`)) return;
      if (typeof window.__ue_send === 'function') {
        window.__ue_send('clearArchive', '');
      }
    };
  }

  // ── Refresh from Assets button ──
  const refreshBtn = document.getElementById('settings-refresh-btn');
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      if (typeof window.__ue_send === 'function') {
        window.__ue_send('refreshFromAssets', '');
        document.getElementById('settings-modal').style.display = 'none';
      } else {
        // Browser mode — no UE backend, just reload the page
        location.reload();
      }
    };
  }

  // ── Combat settings ──
  document.getElementById('settings-player-hp').onchange = () => {
    const v = Math.max(1, +(document.getElementById('settings-player-hp').value) || 100);
    state.settings.playerMaxHP = v;
    document.getElementById('settings-player-hp').value = v;
    saveSettings(); renderActiveTab();
  };

  // Headshot Hit Rate moved to Simulation tab → Combat Scenario panel

  // ── Data settings ──
  document.getElementById('settings-default-quality').onchange = () => {
    const v = +document.getElementById('settings-default-quality').value;
    state.settings.defaultQuality = v;
    saveSettings();
  };

  document.getElementById('settings-include-dev').onchange = () => {
    state.settings.includeDeveloperOnly = document.getElementById('settings-include-dev').checked;
    saveSettings();
    // Dev items are always in state.weapons — the global setting controls applyFilters() visibility
    // for non-Tuning tabs. No need to re-parse CSVs.
    applyFilters();
    updateSidebar();
    renderActiveTab();
  };

  // ── Balance & Outlier Detection settings ──
  document.getElementById('settings-pvp-target-ttk').onchange = () => {
    const v = Math.min(10.0, Math.max(0.5, +(document.getElementById('settings-pvp-target-ttk').value) || 2.5));
    state.settings.pvpTargetTTK = v;
    document.getElementById('settings-pvp-target-ttk').value = v;
    saveSettings(); renderActiveTab();
  };

  document.getElementById('settings-outlier-sigma').onchange = () => {
    const v = Math.min(5.0, Math.max(1.0, +(document.getElementById('settings-outlier-sigma').value) || 3.0));
    state.settings.outlierSigma = v;
    document.getElementById('settings-outlier-sigma').value = v;
    saveSettings(); renderActiveTab();
  };

  document.getElementById('settings-rarity-sigma').onchange = () => {
    const v = Math.min(3.0, Math.max(0.5, +(document.getElementById('settings-rarity-sigma').value) || 1.5));
    state.settings.raritySigma = v;
    document.getElementById('settings-rarity-sigma').value = v;
    saveSettings(); renderActiveTab();
  };

  document.getElementById('settings-value-sigma').onchange = () => {
    const v = Math.min(4.0, Math.max(1.0, +(document.getElementById('settings-value-sigma').value) || 2.0));
    state.settings.valueSigma = v;
    document.getElementById('settings-value-sigma').value = v;
    saveSettings(); renderActiveTab();
  };

  document.getElementById('settings-combo-ttk').onchange = () => {
    const v = Math.min(3.0, Math.max(0.1, +(document.getElementById('settings-combo-ttk').value) || 0.5));
    state.settings.comboTtkThreshold = v;
    document.getElementById('settings-combo-ttk').value = v;
    saveSettings(); renderActiveTab();
  };

  document.getElementById('settings-combo-dps').onchange = () => {
    const v = Math.min(2000, Math.max(100, +(document.getElementById('settings-combo-dps').value) || 500));
    state.settings.comboDpsThreshold = v;
    document.getElementById('settings-combo-dps').value = v;
    saveSettings(); renderActiveTab();
  };

  // ── Display settings ──
  document.getElementById('settings-default-range').onchange = () => {
    state.settings.defaultRange = document.getElementById('settings-default-range').value;
    saveSettings();
  };

  document.getElementById('settings-point-size').onchange = () => {
    const v = Math.min(10, Math.max(3, Math.round(+(document.getElementById('settings-point-size').value) || 6)));
    state.settings.chartPointSize = v;
    document.getElementById('settings-point-size').value = v;
    saveSettings(); renderActiveTab();
  };

