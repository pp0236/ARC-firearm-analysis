// UE <-> JS bridge for CombatTuningWebPanel
// This file is loaded at runtime by GetBridgeScript() in CombatTuningWebPanel.as.
// It sets up the communication layer between the embedded CEF browser and the editor.

// In-page notification banner (replaces alert() which gets cut off in CEF)
window.__ue_notify = function(message, type) {
  type = type || 'info'; // 'info', 'success', 'error'
  var existing = document.getElementById('ue-notify-banner');
  if (existing) existing.remove();
  var colors = {
    info: { bg: '#2d5f8a', border: '#4a9eff' },
    success: { bg: '#2d6a3f', border: '#5cb85c' },
    error: { bg: '#8a2d2d', border: '#d9534f' }
  };
  var c = colors[type] || colors.info;
  var banner = document.createElement('div');
  banner.id = 'ue-notify-banner';
  banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:10001;background:' + c.bg + ';border-bottom:2px solid ' + c.border + ';color:#fff;padding:12px 20px;font-size:13px;white-space:pre-wrap;line-height:1.5;box-shadow:0 4px 12px rgba(0,0,0,0.4);display:flex;align-items:flex-start;gap:12px;';
  var text = document.createElement('div');
  text.style.flex = '1';
  text.textContent = message;
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'background:none;border:none;color:#fff;font-size:16px;cursor:pointer;padding:0 4px;opacity:0.7;';
  closeBtn.onclick = function() { banner.remove(); };
  banner.appendChild(text);
  banner.appendChild(closeBtn);
  document.body.appendChild(banner);
  // Auto-dismiss success after 5s
  if (type === 'success') setTimeout(function() { if (banner.parentNode) banner.remove(); }, 5000);
};

// Known CSV types accepted by processFileText. Keep in sync with detectCSVType()
// branches in firearm-data.js — adding a new type to the parser requires adding it here.
var __UE_KNOWN_CSV_TYPES = ['firearm','armor','mod','economy','falloff','recoil',
  'live_pvp_ttk','live_hit_share','live_bullet_hits','live_damage_per_round','live_dispersion'];

window.__ue_receive = function(event, payload) {
  if (event === 'loadCSV') {
    if (!payload || typeof payload.text !== 'string') {
      console.warn('ue-bridge: loadCSV called with missing/non-string payload.text');
      return;
    }
    if (typeof processFileText !== 'function') {
      console.warn('ue-bridge: loadCSV received before processFileText is defined');
      return;
    }
    if (!payload.type) {
      console.warn('ue-bridge: loadCSV missing payload.type, CSV ignored');
      return;
    }
    if (__UE_KNOWN_CSV_TYPES.indexOf(payload.type) < 0) {
      console.warn('ue-bridge: loadCSV unknown payload.type "' + payload.type + '" — add to __UE_KNOWN_CSV_TYPES if this is a new format');
      return;
    }
    try {
      processFileText(payload.text, payload.type);
      console.log('ue:csvLoaded:' + payload.type);
    } catch(e) { console.log('ue:error:' + e.message); }
  } else if (event === 'loadWeapon') {
    if (typeof state !== 'undefined' && payload && payload.Name) {
      if (!state.overrides) state.overrides = { weapons: {}, shields: {}, mods: {} };
      state.overrides.weapons[payload.Name] = payload.overrides || {};
      state.sandbox.selectedWeapon = payload.Name;
      state.sandbox.subTab = 'weapons';
      if (typeof switchTab === 'function') switchTab('sandbox');
      if (typeof renderSandbox === 'function') renderSandbox();
      console.log('ue:loaded:' + payload.Name);
    }
  }
};
window.__ue_send = function(event, payload) {
  console.log('ue:' + event + ':' + JSON.stringify(payload));
};
// Hook saveSandbox lazily — poll until it exists, then wrap it
window.__ue_hookSave = function() {
  if (typeof saveSandbox === 'function' && !window.__ue_saveHooked) {
    window.__ue_saveHooked = true;
    var _orig = saveSandbox;
    saveSandbox = function() {
      _orig();
      if (state && state.overrides && state.overrides.weapons) {
        window.__ue_send('sandboxSaved', state.overrides.weapons);
      }
      // Auto-save session data to disk via UE
      if (state && state.overrides) {
        window.__ue_send('sessionChanged', {
          overrides: state.overrides,
          customItems: state.customItems || { weapons: [], shields: [], mods: [] },
          timestamp: new Date().toISOString()
        });
      }
    };
    console.log('ue:saveHooked:');
  }
};
// Also listen for input changes on the sandbox tab via event delegation
document.addEventListener('change', function(e) {
  var inp = e.target;
  if (inp && inp.dataset && inp.dataset.field && inp.dataset.weapon) {
    window.__ue_send('valueChanged', {
      weapon: inp.dataset.weapon,
      field: inp.dataset.field,
      value: inp.value
    });
  }
  window.__ue_hookSave();
});
// Also listen for blur (text inputs commit on blur)
document.addEventListener('blur', function(e) {
  var inp = e.target;
  if (inp && inp.dataset && inp.dataset.field && inp.dataset.weapon) {
    window.__ue_send('valueChanged', {
      weapon: inp.dataset.weapon,
      field: inp.dataset.field,
      value: inp.value
    });
  }
  window.__ue_hookSave();
}, true);
// Session restore UI — called from UE when a previous session file is found
window.__ue_showSessionRestore = function(sessionData) {
  // Remove any existing notification banner so the restore bar is clearly visible
  var existingNotify = document.getElementById('ue-notify-banner');
  if (existingNotify) existingNotify.remove();

  // Remove any existing restore bar
  var existing = document.getElementById('ue-session-restore-bar');
  if (existing) existing.remove();

  // Count weapon changes
  var changeCount = 0;
  if (sessionData && sessionData.overrides && sessionData.overrides.weapons) {
    var weapons = sessionData.overrides.weapons;
    for (var wName in weapons) {
      var ov = weapons[wName];
      if (ov && typeof ov === 'object') {
        for (var k in ov) {
          if (ov[k] !== undefined && ov[k] !== null && ov[k] !== '') {
            changeCount++;
            break;
          }
        }
      }
    }
  }

  var bar = document.createElement('div');
  bar.id = 'ue-session-restore-bar';
  bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:10000;background:#f0ad4e;color:#333;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;font-weight:bold;box-shadow:0 2px 8px rgba(0,0,0,0.3);';

  var text = document.createElement('span');
  text.textContent = 'Unsaved tuning session found: ' + changeCount + ' firearm(s) with pending changes (not yet exported to UE assets)';

  var btnGroup = document.createElement('span');

  var restoreBtn = document.createElement('button');
  restoreBtn.textContent = 'Restore Session';
  restoreBtn.style.cssText = 'margin-left:12px;padding:4px 14px;background:#5cb85c;color:#fff;border:none;border-radius:3px;cursor:pointer;font-weight:bold;';
  restoreBtn.addEventListener('click', function() {
    console.log('ue:restoreSession:');
    bar.remove();
  });

  var discardBtn = document.createElement('button');
  discardBtn.textContent = 'Discard Session';
  discardBtn.style.cssText = 'margin-left:8px;padding:4px 14px;background:#d9534f;color:#fff;border:none;border-radius:3px;cursor:pointer;font-weight:bold;';
  discardBtn.addEventListener('click', function() {
    console.log('ue:discardSession:');
    bar.remove();
  });

  btnGroup.appendChild(restoreBtn);
  btnGroup.appendChild(discardBtn);
  bar.appendChild(text);
  bar.appendChild(btnGroup);
  document.body.appendChild(bar);
};

// Sanitize an overrides bucket so non-numeric strings or invalid values from a corrupt
// session file can't reach the pipe protocol or AS parser downstream.
function __ue_sanitizeOverrides(bucket) {
  if (!bucket || typeof bucket !== 'object') return {};
  var cleaned = {};
  var droppedKeys = [];
  for (var name in bucket) {
    var ov = bucket[name];
    if (!ov || typeof ov !== 'object') continue;
    var safe = {};
    for (var field in ov) {
      var v = ov[field];
      if (v === undefined || v === null || v === '') continue;
      var n = parseFloat(v);
      if (isFinite(n)) {
        safe[field] = n;
      } else {
        droppedKeys.push(name + '.' + field);
      }
    }
    if (Object.keys(safe).length > 0) cleaned[name] = safe;
  }
  if (droppedKeys.length > 0) {
    console.warn('ue-bridge: dropped non-numeric override field(s):', droppedKeys.join(', '));
  }
  return cleaned;
}

// Sanitize a customItems array — each item has a name + numeric field values.
// We keep string fields (Name, DisplayName) and coerce numeric fields to finite numbers.
function __ue_sanitizeCustomItemArray(arr) {
  if (!Array.isArray(arr)) return [];
  var droppedFields = [];
  return arr.filter(function(item) {
    return item && typeof item === 'object' && typeof item.Name === 'string';
  }).map(function(item) {
    var safe = {};
    for (var k in item) {
      var v = item[k];
      if (v === undefined || v === null) continue;
      if (typeof v === 'string' || typeof v === 'boolean') {
        safe[k] = v;
      } else if (typeof v === 'number' && isFinite(v)) {
        safe[k] = v;
      } else {
        var n = parseFloat(v);
        if (isFinite(n)) safe[k] = n;
        else droppedFields.push(item.Name + '.' + k);
      }
    }
    return safe;
  });
}

// Apply a restored session — called from UE after user clicks Restore
window.__ue_applySession = function(sessionData) {
  if (!sessionData) return;
  if (sessionData.overrides && typeof sessionData.overrides === 'object') {
    state.overrides = {
      weapons: __ue_sanitizeOverrides(sessionData.overrides.weapons),
      shields: __ue_sanitizeOverrides(sessionData.overrides.shields),
      mods:    __ue_sanitizeOverrides(sessionData.overrides.mods),
    };
  }
  // customItems is an array of item objects rather than a map; sanitize each item's
  // numeric fields so a crafted file can't inject non-numeric values into the sandbox.
  var ci = sessionData.customItems;
  state.customItems = {
    weapons: __ue_sanitizeCustomItemArray(ci && ci.weapons),
    shields: __ue_sanitizeCustomItemArray(ci && ci.shields),
    mods:    __ue_sanitizeCustomItemArray(ci && ci.mods),
  };
  if (typeof applyOverrides === 'function') applyOverrides();
  if (typeof saveSandbox === 'function') saveSandbox();
  if (typeof updateSandboxBadge === 'function') updateSandboxBadge();
  if (typeof renderSandbox === 'function') renderSandbox();
  console.log('ue:sessionRestored:');
};

// Sanitize a string for the pipe-delimited protocol (strips colons and pipes).
// Asset names in Pioneer are typically like "DA_Item_HandCannon_SingleAction_01"
// and don't contain special characters, but custom items with user-entered names might.
function sanitizeForProtocol(str) {
  return String(str).replace(/[:|]/g, '_');
}

// Inject "Save to UE Assets" button after CSVs are loaded
window.__ue_saveButtonInjected = false;
window.__ue_injectSaveToUEButton = function() {
  if (window.__ue_saveButtonInjected) return;
  var sandboxTab = document.getElementById('tab-sandbox');
  if (!sandboxTab) return;
  window.__ue_saveButtonInjected = true;
  var btn = document.createElement('button');
  btn.textContent = 'Save to UE Assets';
  btn.className = 'sb-tool-btn';
  btn.id = 'sb-save-to-ue';
  btn.style.cssText = 'font-weight:600;color:#4a9eff;border-color:rgba(74,158,255,.4);';
  btn.addEventListener('click', function() {
    if (btn.disabled) return;
    if (!state || !state.overrides || (!state.overrides.weapons && !state.overrides.shields)) {
      alert('No overrides to save.'); return;
    }
    btn.disabled = true;
    var SAVEABLE = ['BaseDamage','BaseFireRate_RPM','BaseClipSize','BaseReloadTime_s',
      'BaseCooldownTime_s','BaseBurnRate','BaseFirePower','LaunchSpeed','BurstSize',
      'ProjectilesPerShot','AIArmorDmgMult','AIArmorPropagationMult',
      'AIWeakSpotDmgMult','CriticalDamageMultiplier',
      'EquipTime_s','UnequipTime_s',
      'BaseDisp','DispMax','VelocDisp','VelocDispRecov',
      'ZoomDispScale','ZoomDispRecovScale','ZoomSpeed'];
    var count = 0;
    var weapons = state.overrides.weapons || {};
    for (var wName in weapons) {
      var ov = weapons[wName];
      if (!ov || typeof ov !== 'object') continue;
      var parts = [wName];
      for (var i = 0; i < SAVEABLE.length; i++) {
        var f = SAVEABLE[i];
        if (ov[f] !== undefined && ov[f] !== null && ov[f] !== '') {
          parts.push(f + '=' + ov[f]);
        }
      }
      if (parts.length > 1) count++;
    }
    var shieldPreCount = 0;
    var shieldsCheck = (state.overrides.shields || {});
    for (var scName in shieldsCheck) {
      var scov = shieldsCheck[scName];
      if (!scov || typeof scov !== 'object') continue;
      var SHIELD_PRE_CHECK = ['MaxArmorPlates','BaseArmorValue','DurabilityLossFromArmorDamage'];
      for (var sci = 0; sci < SHIELD_PRE_CHECK.length; sci++) {
        var scf = SHIELD_PRE_CHECK[sci];
        if (scov[scf] !== undefined && scov[scf] !== null && scov[scf] !== '') { shieldPreCount++; break; }
      }
    }
    var preTotal = count + shieldPreCount;
    if (preTotal === 0) { alert('No saveable overrides found.'); btn.disabled = false; return; }
    // Build detailed diff for the confirm dialog
    var details = [];
    for (var dName in weapons) {
      var dov = weapons[dName];
      if (!dov || typeof dov !== 'object') continue;
      var dOrig = (state._originals && state._originals.weapons) ? state._originals.weapons.find(function(o){ return o.Name === dName; }) : null;
      for (var di = 0; di < SAVEABLE.length; di++) {
        var df = SAVEABLE[di];
        if (dov[df] !== undefined && dov[df] !== null && dov[df] !== '') {
          var origVal = dOrig ? dOrig[df] : '?';
          details.push(dName + ': ' + df + ' ' + origVal + ' \u2192 ' + dov[df]);
        }
      }
    }
    var SHIELD_DETAIL = ['MaxArmorPlates','BaseArmorValue','DurabilityLossFromArmorDamage'];
    for (var sdName in shieldsCheck) {
      var sdov = shieldsCheck[sdName];
      if (!sdov || typeof sdov !== 'object') continue;
      var sdOrig = (state._originals && state._originals.shields) ? state._originals.shields.find(function(o){ return o.Name === sdName; }) : null;
      for (var sdi = 0; sdi < SHIELD_DETAIL.length; sdi++) {
        var sdf = SHIELD_DETAIL[sdi];
        if (sdov[sdf] !== undefined && sdov[sdf] !== null && sdov[sdf] !== '') {
          var sdOrigVal = sdOrig ? sdOrig[sdf] : '?';
          details.push(sdName + ': ' + sdf + ' ' + sdOrigVal + ' \u2192 ' + sdov[sdf]);
        }
      }
    }
    // Show custom confirmation modal instead of native confirm() (which is tiny in CEF)
    var _resolveSave;
    var modal = document.getElementById('ue-save-confirm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ue-save-confirm-modal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:10000;align-items:flex-start;justify-content:center;padding-top:60px';
      modal.innerHTML =
        '<div style="background:var(--panel,#1e1e2e);border:1px solid rgba(74,158,255,.4);border-radius:10px;padding:24px 28px;max-width:640px;width:90%;max-height:70vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.6)">'
        + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-shrink:0"><span style="font-size:20px">Save</span><h3 id="ue-save-title" style="margin:0;font-size:15px;color:#4a9eff">Save to UE Assets</h3></div>'
        + '<div id="ue-save-body" style="overflow-y:auto;flex:1;min-height:0;margin-bottom:18px;font-family:monospace;font-size:12px;line-height:1.8;color:#ccc;white-space:pre-wrap;padding:12px;background:rgba(0,0,0,.25);border-radius:6px;border:1px solid rgba(255,255,255,.06)"></div>'
        + '<div style="display:flex;gap:10px;justify-content:flex-end;flex-shrink:0">'
        + '<button id="ue-save-cancel" style="padding:8px 22px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.15);border-radius:6px;color:#ccc;font:inherit;font-size:13px;cursor:pointer">Cancel</button>'
        + '<button id="ue-save-ok" style="padding:8px 22px;background:rgba(74,158,255,.15);border:1px solid rgba(74,158,255,.5);border-radius:6px;color:#4a9eff;font:inherit;font-size:13px;font-weight:600;cursor:pointer">Save</button>'
        + '</div></div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', function(e) { if (e.target === modal && _resolveSave) _resolveSave(false); });
      document.getElementById('ue-save-cancel').addEventListener('click', function() { if (_resolveSave) _resolveSave(false); });
      document.getElementById('ue-save-ok').addEventListener('click', function() { if (_resolveSave) _resolveSave(true); });
    }
    document.getElementById('ue-save-body').textContent = details.join('\n');
    modal.style.display = 'flex';
    _resolveSave = function(confirmed) {
      _resolveSave = null;
      modal.style.display = 'none';
      if (!confirmed) { btn.disabled = false; return; }
      doSave();
    };
    function doSave() {
    // Coerce override values to finite numbers before joining into the pipe protocol.
    // Strings with '|' or '=' would otherwise corrupt the AS parser; non-numeric strings
    // would reach AS as garbage. Drop fields that don't coerce (with a single warn log).
    var skippedFields = [];
    function pushNumericField(parts, name, field, val) {
      var n = parseFloat(val);
      if (isFinite(n)) {
        parts.push(field + '=' + n);
        return true;
      }
      skippedFields.push(name + '.' + field);
      return false;
    }
    count = 0;
    for (var wName2 in weapons) {
      var ov2 = weapons[wName2];
      if (!ov2 || typeof ov2 !== 'object') continue;
      var parts2 = [sanitizeForProtocol(wName2)];
      for (var j = 0; j < SAVEABLE.length; j++) {
        var f2 = SAVEABLE[j];
        if (ov2[f2] !== undefined && ov2[f2] !== null && ov2[f2] !== '') {
          pushNumericField(parts2, wName2, f2, ov2[f2]);
        }
      }
      if (parts2.length > 1) {
        console.log('ue:applyToUE:' + parts2.join('|'));
        count++;
      }
    }
    // Also save shield overrides
    // NOTE: BaseArmorPerPlate and BaseDamageMitigation are protected on UArmorItemBase
    // and cannot be written from AngelScript — excluded from save list.
    var SHIELD_SAVEABLE = ['MaxArmorPlates','BaseArmorValue','DurabilityLossFromArmorDamage'];
    var shieldCount = 0;
    if (state.overrides && state.overrides.shields) {
      var shields = state.overrides.shields;
      for (var sName in shields) {
        var sov = shields[sName];
        if (!sov || typeof sov !== 'object') continue;
        var sparts = [sanitizeForProtocol(sName)];
        for (var si = 0; si < SHIELD_SAVEABLE.length; si++) {
          var sf = SHIELD_SAVEABLE[si];
          if (sov[sf] !== undefined && sov[sf] !== null && sov[sf] !== '') {
            pushNumericField(sparts, sName, sf, sov[sf]);
          }
        }
        if (sparts.length > 1) {
          console.log('ue:applyToShield:' + sparts.join('|'));
          shieldCount++;
        }
      }
    }
    if (skippedFields.length > 0) {
      console.warn('ue-bridge: skipped non-numeric override field(s) during save:', skippedFields.join(', '));
    }
    var totalCount = count + shieldCount;
    if (totalCount === 0) window.__ue_notify('No saveable overrides found.', 'error');
    else {
      btn.textContent = 'Saved ' + count + ' firearm(s), ' + shieldCount + ' shield(s)!';
      console.log('ue:clearSession:');
      // Clear undo stacks for saved items since they're now the baseline
      if (typeof state !== 'undefined' && state.sandbox && state.sandbox.undoStack) {
        for (var wName3 in weapons) {
          var wKey = 'weapons:' + wName3;
          if (state.sandbox.undoStack[wKey]) delete state.sandbox.undoStack[wKey];
        }
        if (state.overrides && state.overrides.shields) {
          for (var sName2 in state.overrides.shields) {
            var sKey = 'shields:' + sName2;
            if (state.sandbox.undoStack[sKey]) delete state.sandbox.undoStack[sKey];
          }
        }
      }
    }
    setTimeout(function(){ btn.textContent = 'Save to UE Assets'; btn.disabled = false; }, 3000);
    } // end doSave
  });
  // Insert into the save slot in the toolbar
  var saveSlot = document.getElementById('sb-save-slot');
  if (saveSlot) {
    saveSlot.appendChild(btn);
  } else {
    // Fallback: append to toolbar
    var toolbar = sandboxTab.querySelector('.sb-toolbar');
    if (toolbar) toolbar.appendChild(btn);
    else sandboxTab.insertBefore(btn, sandboxTab.firstChild);
  }
};
// Dev items are always parsed into state arrays with _isDev flag.
// The Tuning tab has its own independent "Show Dev/Editor Only" toggle.
// The global Settings "Include Developer-Only Items" defaults to off.

// Hide file dialogs that don't work in embedded CEF, and show UE-native alternatives.
// Deferred: DOM may not be ready when bridge is first injected.
function __ue_hideFileDialogs() {
  var dropZone = document.getElementById('drop-zone');
  if (dropZone) dropZone.style.display = 'none';
  var folderBtn = document.getElementById('load-folder-btn');
  if (folderBtn) folderBtn.style.display = 'none';
  var fileInput = document.getElementById('file-input');
  if (fileInput) fileInput.style.display = 'none';
  var folderInput = document.getElementById('folder-input');
  if (folderInput) folderInput.style.display = 'none';
  // Settings modal: hide browser drop zone, show UE button
  var settingsDropZone = document.getElementById('settings-drop-zone');
  if (settingsDropZone) settingsDropZone.style.display = 'none';
  var settingsUeLoad = document.getElementById('settings-ue-load');
  if (settingsUeLoad) settingsUeLoad.style.display = 'block';
  // Live Data tab empty state: swap sidebar-tip for Settings-tip,
  // and drop the click-to-browse hint (CEF can't open the OS file picker).
  var ldTipBrowser = document.getElementById('ld-tip-browser');
  if (ldTipBrowser) ldTipBrowser.style.display = 'none';
  var ldTipUe = document.getElementById('ld-tip-ue');
  if (ldTipUe) ldTipUe.style.display = '';
  var ldDropHint = document.getElementById('ld-drop-zone-hint');
  if (ldDropHint) ldDropHint.style.display = 'none';
  // CSV Archive section is UE-only — no archive concept in standalone browser mode.
  var archiveSection = document.getElementById('settings-archive-section');
  if (archiveSection) archiveSection.style.display = '';
  // Wire the UE load button to send the path to the editor
  var settingsUeBtn = document.getElementById('settings-ue-load-btn');
  var settingsUePath = document.getElementById('settings-ue-path');
  if (settingsUeBtn && settingsUePath && !settingsUeBtn._wired) {
    settingsUeBtn._wired = true;
    var doLoad = function() {
      var path = settingsUePath.value.trim();
      if (!path) return;
      if (typeof window.__ue_send === 'function') {
        window.__ue_send('browseCSV', path);
      }
    };
    settingsUeBtn.onclick = doLoad;
    settingsUePath.onkeydown = function(e) { if (e.key === 'Enter') doLoad(); };
  }
}

// Receives {count, limit} from UE after queryArchive / setArchiveLimit / clearArchive.
window.__ue_archiveInfo = function(info) {
  if (!info) return;
  var countEl = document.getElementById('settings-archive-count');
  if (countEl && typeof info.count === 'number') {
    countEl.textContent = String(info.count);
  }
  var limitEl = document.getElementById('settings-archive-limit');
  if (limitEl && typeof info.limit === 'number' && document.activeElement !== limitEl) {
    // Only overwrite the input if the user isn't currently editing it,
    // so a UE-driven refresh doesn't yank the cursor mid-type.
    limitEl.value = String(info.limit);
  }
};
// Try immediately, and also after DOM is ready
__ue_hideFileDialogs();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', __ue_hideFileDialogs);
} else {
  // DOM already loaded — try again after a short delay (CEF timing)
  setTimeout(__ue_hideFileDialogs, 500);
  setTimeout(__ue_hideFileDialogs, 2000);
}
// Auto-switch to Tuning tab after page is fully loaded (retry with delays)
function __ue_switchToTuning() {
  if (typeof switchTab === 'function') {
    switchTab('sandbox');
  }
}
setTimeout(__ue_switchToTuning, 1000);
setTimeout(__ue_switchToTuning, 3000);
setTimeout(__ue_switchToTuning, 5000);

// TODO: Change history log — track per-field edit history in window.__ue_sessionHistory
// for audit trail and undo breadcrumbs. Push {time, weapon, field, value} on each override change.

// TODO: Balance score inline — show balance outlier indicators in sandbox weapon rows
// if the balance analysis functions are available.

console.log('ue:bridgeReady:');
