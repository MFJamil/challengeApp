'use strict';

/** Toggle the progress backup controls. Passing true opens them explicitly. */
function toggleAdmin(force) {
  if (force === true) $('admin').classList.remove('hide');
  else $('admin').classList.toggle('hide');
}
/** Download the local progress snapshot as JSON for a later restore. */
function exportData() {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = 'zac-bella-challenges-sicherung.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/**
 * Read a progress backup, ensure current player profiles exist, and reconcile
 * the active player’s question version.
 */
function importData(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  f.text()
    .then((t) => {
      const x = JSON.parse(t);
      if (
        !x.profiles ||
        typeof x.profiles !== 'object' ||
        Array.isArray(x.profiles)
      )
        throw Error('Format');
      ensurePlayerProfiles(x);
      data = x;
      if (who) preparePlayerQuestionVersion(challengeUsers.get(who));
      save();
      $('adminMsg').textContent = 'Sicherung geladen.';
      updateStats();
    })
    .catch(
      () =>
        ($('adminMsg').textContent =
          'Diese Datei konnte nicht geladen werden.'),
    );
}

/**
 * Download the current progress snapshot in the versioned Bella backup format.
 */
function bellaBackup() {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          format: 'bella-challenge-backup-v1',
          savedAt: new Date().toISOString(),
          data,
        },
        null,
        2,
      ),
    ],
    { type: 'application/json' },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download =
    'Bella_Pokale_Sicherung_' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
/**
 * Read a Bella backup and merge its verified progress without reducing existing
 * trophy totals.
 */
function bellaRestoreBackup(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (
        parsed.format !== 'bella-challenge-backup-v1' ||
        !parsed.data?.profiles?.Bella
      )
        throw Error('Keine gueltige Bella-Sicherung');
      if (
        !confirm(
          'Bella-Sicherung importieren? Vorhandene Pokale bleiben mindestens erhalten.',
        )
      )
        return;
      const incoming = parsed.data.profiles.Bella;
      const current = (data.profiles.Bella ||= {});
      for (const [k, v] of Object.entries(incoming)) {
        if (
          !v ||
          typeof v !== 'object' ||
          Array.isArray(v) ||
          !('trophies' in v)
        )
          continue;
        const existing = (current[k] ||= { trophies: 0, perfect: 0, level: 1 });
        existing.trophies = Math.max(
          Number(existing.trophies) || 0,
          Number(v.trophies) || 0,
        );
        existing.perfect = Math.max(
          Number(existing.perfect) || 0,
          Number(v.perfect) || 0,
        );
      }
      restoreBellaVerified205();
      save();
      updateStats();
      alert('Pokalstaende importiert.');
    } catch (err) {
      alert('Sicherung konnte nicht eingelesen werden: ' + err.message);
    }
  };
  reader.readAsText(file);
}
/**
 * Insert and wire the dedicated Bella backup controls once after the page is
 * ready.
 */
function bellaBackupControls() {
  if (document.getElementById('bellaBackupTools')) return;
  const div = document.createElement('div');
  div.id = 'bellaBackupTools';
  div.style.cssText =
    'margin:16px auto;padding:14px;border:2px solid #7453c9;border-radius:16px;background:#f2ecff;max-width:680px;text-align:center';
  div.innerHTML =
    '<strong>🔐 Bellas Pokale sichern</strong><p>Stand aus den Screenshots: mindestens 205 Pokale. Nach jeder Lerneinheit Sicherung herunterladen.</p><button type="button" id="bellaExportBtn" style="padding:12px;margin:5px">📥 Sicherung herunterladen</button><label style="display:inline-block;padding:12px;margin:5px;background:white;border-radius:8px">📤 Sicherung importieren <input id="bellaImportFile" type="file" accept=".json,application/json" style="display:block;max-width:220px"></label>';
  const stats = document.getElementById('stats');
  if (stats) stats.parentNode.insertBefore(div, stats);
  document
    .getElementById('bellaExportBtn')
    .addEventListener('click', bellaBackup);
  document
    .getElementById('bellaImportFile')
    .addEventListener('change', (e) => bellaRestoreBackup(e.target.files[0]));
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bellaBackupControls);
} else {
  bellaBackupControls();
}

// Attach local progress export and import controls when this script loads.
(function () {
  const box = document.createElement('section');
  box.className = 'panel';
  box.style.marginTop = '16px';
  box.innerHTML =
    '<h3>🛟 Pokale & Fortschritt sichern</h3><p>Die Daten bleiben auf diesem Gerät. Hier kannst du eine Sicherungsdatei speichern oder eine frühere Sicherung wieder einlesen.</p><button type="button" id="backupZB">📥 Daten sichern</button> <label style="display:inline-block;padding:12px;border:1px solid #aaa;border-radius:12px">📤 Sicherung einlesen<input type="file" id="restoreZB" accept="application/json,.json" style="display:block;max-width:220px"></label><p id="backupMsgZB" style="font-size:14px"></p>';
  document.querySelector('main').appendChild(box);
  // Download the current browser snapshot as a backup file.
  document.getElementById('backupZB').onclick = function () {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) throw Error('Keine gespeicherten Daten gefunden');
      const blob = new Blob([raw], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Bella_Pokale_Sicherung.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      document.getElementById('backupMsgZB').textContent =
        'Sicherung erstellt. Bitte Datei aufbewahren.';
      challengeLog('info', 'Activity', 'Progress backup downloaded');
    } catch (e) {
      challengeLog('warn', 'Storage', 'Progress backup failed');
      document.getElementById('backupMsgZB').textContent = e.message;
    }
  };
  // Validate a backup and confirm replacement before reloading the page.
  document.getElementById('restoreZB').onchange = async function () {
    try {
      const file = this.files[0];
      if (!file) return;
      const obj = JSON.parse(await file.text());
      if (
        !obj.profiles ||
        Array.isArray(obj.profiles) ||
        typeof obj.profiles !== 'object'
      )
        throw Error('Keine gültige Sicherung für dieses Kind');
      if (
        !confirm(
          'Aktuelle Daten durch diese Sicherung ersetzen? Bitte zuerst aktuelle Daten sichern.',
        )
      )
        return;
      ensurePlayerProfiles(obj);
      obj.supabaseRevision = data.supabaseRevision;
      localStorage.setItem(KEY, JSON.stringify(obj));
      challengeLog('info', 'Activity', 'Progress backup restored');
      location.reload();
    } catch (e) {
      challengeLog('warn', 'Storage', 'Progress restore failed');
      document.getElementById('backupMsgZB').textContent =
        'Wiederherstellung fehlgeschlagen: ' + e.message;
    }
  };
})();
