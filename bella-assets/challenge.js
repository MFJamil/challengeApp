'use strict';
const KEY = progressStorageKey;

// Saved progress and compatibility with earlier versions of this page.
/**
 * Create a fresh progress record. The legacy player IDs match existing browser
 * saves and backups.
 */
const defaultData = () => ({
  profiles: { Zac: {}, Bella: {} },
});
let data;
try {
  data = JSON.parse(localStorage.getItem(KEY));
  challengeLog('info', 'Storage', data ? 'Browser progress loaded' : 'No browser progress found');
} catch {
  challengeLog('warn', 'Storage', 'Browser progress could not be read');
  data = null;
}
if (!data || typeof data !== 'object' || Array.isArray(data)) data = defaultData();
/**
 * Create missing progress records for configured and legacy players while
 * retaining saved profiles.
 */
function ensurePlayerProfiles(snapshot) {
  if (
    !snapshot.profiles ||
    typeof snapshot.profiles !== 'object' ||
    Array.isArray(snapshot.profiles)
  ) {
    snapshot.profiles = {};
  }
  for (const id of new Set(['Bella', 'Zac', ...challengeUsers.keys()])) {
    if (
      !snapshot.profiles[id] ||
      typeof snapshot.profiles[id] !== 'object' ||
      Array.isArray(snapshot.profiles[id])
    ) {
      snapshot.profiles[id] = {};
    }
  }
}
ensurePlayerProfiles(data);
if (publishedChallengeProgress && data.supabaseRevision !== publishedChallengeProgress.revision) {
  const { revision, profiles } = publishedChallengeProgress;
  for (const id of challengeUsers.keys()) {
    if (Object.hasOwn(profiles, id)) data.profiles[id] = profiles[id];
  }
  data.supabaseRevision = revision;
  challengeLog('info', 'Storage', 'Supabase snapshot applied');
} else {
  challengeLog('info', 'Storage', 'Using browser progress', {
    snapshotAlreadyApplied: Boolean(publishedChallengeProgress),
  });
}
// Zac: je ein Startpokal fuer Lernen lernen und Wissen & Geschichte, nicht Englisch.
for (const category of ['learn', 'history']) {
  const record = (data.profiles.Zac[category] ||= {
    trophies: 0,
    perfect: 0,
    level: 1,
  });
  record.trophies = Math.max(1, Number(record.trophies) || 0);
}
// Korrigiere die irrtuemliche Englisch-Startgutschrift aus der vorigen Version.
if (data.zacStarterAwards20261030 && !data.zacEnglishAwardCorrection20261030) {
  const record = data.profiles.Zac.en;
  if (record && Number(record.trophies) === 1) record.trophies = 0;
  data.zacEnglishAwardCorrection20261030 = true;
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    challengeLog('debug', 'Storage', 'Browser progress saved');
  } catch (error) {
    challengeLog('error', 'Storage', 'Browser progress could not be saved');
    throw error;
  }
}

try {
  save();
} catch {
  // Keep the app available when browser storage is unavailable.
}
let who = null,
  currentType = null,
  round = [],
  index = 0,
  remedy = null,
  firstTry = true,
  perfect = true,
  errors = 0,
  waiting = false;
/** Look up a challenge element by ID. */
const $ = (id) => document.getElementById(id),
  /** Generate an integer in the inclusive range from a to b. */
  random = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a,
  /**
   * Select one item from a nonempty array using the shared random generator.
   */
  pick = (a) => a[random(0, a.length - 1)],
  /** Randomize the order of the supplied array in place. */
  shuffle = (a) => a.sort(() => Math.random() - 0.5);
const titles = {
  clock: 'Uhrzeit',
  times: '1×1 & Geteilt',
  school: 'Schul-Mathe',
  plus: 'Plus & Minus bis 1000',
  de: 'Deutsch',
  sach: 'Sachkunde',
  en: 'Englisch',
  lang: 'Sprachen',
  learn: 'Lernen lernen',
  history: 'Wissen & Geschichte',
  latin: 'Latein – Abenteuer in Rom',
  spanish: 'Spanisch – ¡Vamos!',
  etiquette: '🕵️ Mission Knigge: Chaos-Agenten',
  million: '💰 Millionen-Mission',
  moneyJourney: '💸 Geldreise',
  bike: '🚲 Fahrradführerschein',
};
/**
 * Get the selected player’s configured display name. Storage uses the player ID
 * separately.
 */
function playerName() {
  return challengeUsers.get(who)?.name ?? '';
}
/**
 * Check whether the selected player enabled the clock challenge in users.json.
 */
function playerHasClock() {
  return challengeUsers.get(who)?.clock === true;
}
/**
 * Return the progress record for a challenge and player, initializing its
 * trophy counters on first use.
 */
function state(t, playerId = who) {
  return (data.profiles[playerId][t] ||= { trophies: 0, perfect: 0, level: 1 });
}
/**
 * Open the bicycle panel and record the selected player so the iframe can
 * initialize even if it is still loading.
 */
function bikeStart() {
  if (!who) return;
  challengeLog('info', 'Activity', 'Bicycle challenge opened');
  $('bikeFrame').dataset.playerId = who;
  configureBikeFrame();
  show('bikePanel');
  document.getElementById('bikePanel').scrollIntoView();
}
/**
 * Pass the selected player and their versioned bicycle pool to the iframe when
 * it is ready.
 */
function configureBikeFrame() {
  const frame = $('bikeFrame');
  const id = frame.dataset.playerId;
  const player = challengeUsers.get(id);
  if (player)
    frame.contentWindow?.setBikePlayer?.(
      player,
      playerQuestionPool(id, 'bike'),
    );
}
/**
 * Show one challenge panel and hide the other panels managed by this function.
 */
function show(id) {
  challengeLog('debug', 'Activity', 'Panel opened', { panel: id });
  [
    'home',
    'game',
    'result',
    'quiz',
    'million',
    'moneyJourney',
    'bikePanel',
    'clockSection',
  ].forEach((x) => $(x).classList.toggle('hide', x !== id));
}
/**
 * Restore missing Bella addition and subtraction awards for November 1, 2026. A
 * marker prevents repeat adjustments.
 */
function correctBellaPlusToday() {
  // Einmalige Nachbuchung für die zwei am 01.11.2026 absolvierten Plus/Minus-Runden.
  if (localDay() !== '2026-11-01') return;
  const p = data.profiles.Bella;
  if (!p || p.bellaPlusCorrectionNov1) return;
  p.daily ||= {};
  p.daily['2026-11-01'] ||= {};
  const old = Math.max(0, Number(p.daily['2026-11-01'].plus) || 0);
  const missing = Math.max(0, 2 - old);
  p.daily['2026-11-01'].plus = old + missing;
  p.plus ||= { trophies: 0, perfect: 0, level: 1 };
  p.plus.trophies = (Number(p.plus.trophies) || 0) + missing;
  p.bellaPlusCorrectionNov1 = true;
  save();
}
/**
 * Apply the verified November 8 trophy totals as minimums so higher saved
 * totals survive.
 */
function restoreVerifiedTrophies20261108() {
  const p = (data.profiles.Bella ||= {});
  const baseline = { times: 14, school: 10, plus: 8, de: 10, en: 12, lang: 44 };
  for (const [key, count] of Object.entries(baseline)) {
    p[key] ||= { trophies: 0, perfect: 0, level: 1 };
    p[key].trophies = Math.max(Number(p[key].trophies) || 0, count);
  }
  p.baselineRestored20261108 = true;
  save();
}
restoreVerifiedTrophies20261108();
// Einmalige Nachbuchung der von Mama bestätigten Tagespokale (08.11.2026).
// MAX statt Addition verhindert Doppelbuchung beim erneuten Öffnen.
/**
 * Restore the verified November 8 daily and cumulative totals using minimum
 * counts.
 */
function restoreBellaToday20261108() {
  const p = (data.profiles.Bella ||= {});
  const counts = { times: 1, school: 2, plus: 2, de: 1, sach: 1 };
  const totals = {
    times: 15,
    school: 12,
    plus: 10,
    de: 11,
    sach: 1,
    en: 12,
    lang: 44,
  };
  p.daily ||= {};
  p.daily['2026-11-08'] ||= {};
  for (const [k, n] of Object.entries(counts)) {
    p.daily['2026-11-08'][k] = Math.max(
      Number(p.daily['2026-11-08'][k]) || 0,
      n,
    );
  }
  for (const [k, n] of Object.entries(totals)) {
    p[k] ||= { trophies: 0, perfect: 0, level: 1 };
    p[k].trophies = Math.max(Number(p[k].trophies) || 0, n);
  }
  p.bellaTodayRestored20261108 = true;
  save();
}
restoreBellaToday20261108();
/**
 * On November 8, record the confirmed daily minimum for Bella’s required
 * challenges once.
 */
function confirmBellaCompletedAllRequiredToday() {
  const p = (data.profiles.Bella ||= {});
  const day = '2026-11-08';
  if (localDay() !== day || p.bellaRequiredCompletedConfirmedNov08) return;
  p.daily ||= {};
  p.daily[day] ||= {};
  for (const t of ['times', 'school', 'plus', 'de'])
    p.daily[day][t] = Math.max(2, Number(p.daily[day][t]) || 0);
  p.bellaRequiredCompletedConfirmedNov08 = true;
  save();
}
confirmBellaCompletedAllRequiredToday();
/**
 * Recover Bella’s November 9 daily completions and add only the missing awards.
 */
function recoverBellaCompletedToday() {
  const p = (data.profiles.Bella ||= {});
  const today = localDay();
  const marker = 'bellaMandatoryRecovered_2026_11_09';
  if (today !== '2026-11-09' || p[marker]) return;
  const types = ['times', 'school', 'plus', 'de'];
  p.daily ||= {};
  p.daily[today] ||= {};
  const day = p.daily[today];
  const totalTypes = [
    'times',
    'school',
    'plus',
    'clock',
    'de',
    'sach',
    'en',
    'lang',
    'learn',
    'history',
    'latin',
    'spanish',
    'etiquette',
    'million',
  ];
  const total = totalTypes.reduce(
    (n, t) => n + (Number(p[t]?.trophies) || 0),
    0,
  );
  if (total === 0) {
    const baseline = {
      times: 15,
      school: 12,
      plus: 10,
      de: 11,
      sach: 1,
      en: 12,
      lang: 44,
    };
    for (const [type, n] of Object.entries(baseline)) {
      p[type] ||= { trophies: 0, perfect: 0, level: 1 };
      p[type].trophies = n;
    }
  }
  for (const type of types) {
    const old = Math.max(0, Number(day[type]) || 0);
    const missing = Math.max(0, 2 - old);
    p[type] ||= { trophies: 0, perfect: 0, level: 1 };
    p[type].trophies = (Number(p[type].trophies) || 0) + missing;
    day[type] = Math.max(2, old);
  }
  p[marker] = true;
  p.manualUnlockDate = today;
  save();
}
recoverBellaCompletedToday();
// Von Mama am 10.11.2026 bestaetigt: Bella hat alle vier Pflichtfaecher je zweimal abgeschlossen.
// Fehlende Tagesdurchgaenge nur einmal nachtragen; vorhandene Pokale nie reduzieren.
/**
 * Recover Bella’s confirmed November 10 completions once and retain any higher
 * scores.
 */
(function restoreBellaNov10() {
  const today = localDay(),
    marker = 'bellaMamaConfirmed_2026_11_10_v1';
  if (today !== '2026-11-10') return;
  const p = (data.profiles.Bella ||= {});
  p.daily ||= {};
  p.daily[today] ||= {};
  if (p[marker]) return;
  const types = ['times', 'school', 'plus', 'de'];
  const all = [
    'times',
    'school',
    'plus',
    'de',
    'sach',
    'en',
    'lang',
    'learn',
    'history',
    'latin',
    'spanish',
    'etiquette',
    'million',
  ];
  const total = all.reduce((n, t) => n + (Number(p[t]?.trophies) || 0), 0);
  // Nur wenn diese Datei keinerlei Pokale sieht, letzten bestaetigten Stand wiederherstellen.
  if (total === 0) {
    const baseline = {
      times: 15,
      school: 12,
      plus: 10,
      de: 11,
      sach: 1,
      en: 12,
      lang: 44,
    };
    for (const [type, n] of Object.entries(baseline)) {
      p[type] ||= { trophies: 0, perfect: 0, level: 1 };
      p[type].trophies = Math.max(Number(p[type].trophies) || 0, n);
    }
  }
  for (const type of types) {
    const already = Math.max(0, Number(p.daily[today][type]) || 0);
    const missing = Math.max(0, 2 - already);
    p[type] ||= { trophies: 0, perfect: 0, level: 1 };
    p[type].trophies = (Number(p[type].trophies) || 0) + missing;
    p.daily[today][type] = Math.max(2, already);
  }
  p.manualUnlockDate = today;
  p[marker] = true;
  save();
})();
// Player selection and the daily requirements for unlocking topics.

/**
 * Build the player buttons from users.json. Logo paths are relative to the
 * assets folder.
 */
function renderPlayerPicker() {
  const picker = $('players');
  picker.replaceChildren();
  for (const player of challengeUsers.values()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary player-button';
    button.dataset.playerId = player.id;
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => choose(player.id);

    const logo = document.createElement('img');
    logo.className = 'player-icon';
    logo.src = new URL(player.logo, questionBankAsset).href;
    logo.alt = '';
    const label = document.createElement('span');
    label.textContent = player.name;
    button.append(logo, label);
    picker.append(button);
  }
}
/**
 * Clear position-based progress when a player changes versions. Keep cumulative
 * trophies, daily totals, and other profile data.
 */
function preparePlayerQuestionVersion(player) {
  const profile = data.profiles[player.id];
  if (
    profile.questionVersion &&
    profile.questionVersion !== player.questionVersion
  ) {
    for (const topic of Object.keys(questionBank.topics)) {
      const progress = profile[topic];
      if (!progress) continue;
      for (const key of [
        'inProgress',
        'deck',
        'lastRound',
        'streaks',
        'masteryCycles',
        'poolReady',
      ]) {
        delete progress[key];
      }
    }
    if (profile.school) {
      delete profile.school.inProgress;
      delete profile.school.recentQuestions;
    }
    if (profile.moneyJourney) delete profile.moneyJourney.inProgress;
    if (profile.million) delete profile.million.missionProgress;
  }
  profile.questionVersion = player.questionVersion;
}

/**
 * Select a player by stable ID, reset the active round context, and refresh the
 * picker, available topics, and scores.
 */
function choose(id) {
  const player = challengeUsers.get(id);
  if (!player || id === who) return;
  challengeLog('info', 'Activity', 'Player selected');
  currentType = null;
  qt = null;
  who = id;
  preparePlayerQuestionVersion(player);
  if (id === 'Bella') correctBellaPlusToday();
  save();
  for (const button of $('players').children) {
    const selected = button.dataset.playerId === id;
    button.classList.toggle('active', selected);
    button.classList.toggle('secondary', !selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  $('clockTile').classList.toggle('hide', !playerHasClock());
  $('welcome').textContent =
    'Hallo ' + playerName() + '! Such dir eine Challenge aus.';
  closeMath();
  $('stats').classList.remove('hide');
  $('dailyStats').classList.remove('hide');
  $('parentReportPanel').classList.remove('hide');
  $('parentReportStatus').textContent = '';
  updateStats();
}
/**
 * Format the date in the device’s local time zone for daily progress buckets.
 */
function localDay() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const MATH_TYPES = ['times', 'school', 'plus'];
/**
 * Return the required math topics for this player, including the clock when
 * enabled.
 */
function requiredMathTypes() {
  return playerHasClock() ? [...MATH_TYPES, 'clock'] : MATH_TYPES;
}
/**
 * Read today’s required math completion counts and cap each displayed count at
 * two.
 */
function mathCounts() {
  const day = ((data.profiles[who] || {}).daily || {})[localDay()] || {};
  return requiredMathTypes().map((t) => Math.min(2, Number(day[t] || 0)));
}
/**
 * Check whether the player finished each required math topic and German twice
 * today.
 */
function mathUnlocked() {
  if (!who) return false;
  const d = ((data.profiles[who] || {}).daily || {})[localDay()] || {};
  return [...requiredMathTypes(), 'de'].every((t) => (Number(d[t]) || 0) >= 2);
}
/**
 * Allow required topics and science immediately. Return home with an
 * explanation when another topic is locked.
 */
function checkMathGate(type) {
  if ([...requiredMathTypes(), 'de', 'sach'].includes(type) || mathUnlocked())
    return true;
  alert(
    '🔒 Zuerst heute alle Pflicht-Challenges zweimal abschließen: Mathe und Deutsch. Danach werden alle anderen Fächer automatisch freigeschaltet.',
  );
  goHome();
  return false;
}
/**
 * Refresh the daily requirements and hide topic buttons that are still locked.
 */
function refreshMathGate() {
  if (!who) return;
  const day = ((data.profiles[who] || {}).daily || {})[localDay()] || {};
  const done = mathUnlocked();
  const required = [
    ['times', '✖️ 1×1'],
    ['school', '🎒 Schul-Mathe'],
    ['plus', '➕ Plus & Minus'],
    ...(playerHasClock() ? [['clock', '🕒 Uhrzeit']] : []),
    ['de', '📖 Deutsch'],
  ];
  const box = $('mathGate');
  box.classList.remove('hide');
  box.innerHTML =
    '<strong>' +
    (done
      ? '🎉 Alle Pflicht-Challenges geschafft! Die anderen Fächer sind freigeschaltet.'
      : '🔒 Zuerst 2× jedes Pflichtfach: Mathe und Deutsch') +
    '</strong><div>' +
    required
      .map(
        ([t, label]) => label + ': ' + Math.min(2, Number(day[t]) || 0) + '/2',
      )
      .join(' · ') +
    '</div><small>Jeden Tag neu · Fortschritt pro Person gespeichert</small>';
  document.querySelectorAll('#tiles > button').forEach((b) => {
    const click = b.getAttribute('onclick') || '';
    const allowed =
      click.includes('openMath(') ||
      click.includes("startQuiz('de')") ||
      click.includes("startQuiz('sach')");
    b.classList.toggle('hide', !done && !allowed);
    b.classList.toggle('locked-subject', !done && !allowed);
    b.setAttribute('aria-hidden', String(!done && !allowed));
  });
}
/**
 * Increment the current date’s award for a player and persist the updated
 * progress.
 */
function awardDaily(type, playerId = who) {
  const p = data.profiles[playerId];
  p.daily ||= {};
  const day = localDay();
  p.daily[day] ||= {};
  p.daily[day][type] = (p.daily[day][type] || 0) + 1;
  save();
}
// Rekonstruktion anhand der von Mama am 16.11.2026 gezeigten Fach-Screenshots.
// MAX statt Addition: keine doppelten Pokale, vorhandene hoehere Werte bleiben erhalten.
/**
 * Raise Bella’s lifetime trophy and perfect-round counters to the verified
 * November 16 minimums.
 */
function restoreBellaVerified205() {
  const p = (data.profiles.Bella ||= {});
  const verified = {
    times: [22, 2],
    school: [18, 0],
    plus: [16, 0],
    de: [19, 5],
    sach: [3, 1],
    en: [12, 8],
    lang: [46, 30],
    learn: [18, 10],
    history: [35, 28],
    latin: [5, 2],
    spanish: [2, 0],
    etiquette: [2, 1],
    million: [5, 4],
    moneyJourney: [0, 0],
    bike: [2, 1],
  };
  for (const [k, [cups, perfect]] of Object.entries(verified)) {
    const r = (p[k] ||= { trophies: 0, perfect: 0, level: 1 });
    r.trophies = Math.max(Number(r.trophies) || 0, cups);
    r.perfect = Math.max(Number(r.perfect) || 0, perfect);
  }
  p.verifiedBellaScreenshot20261116 = true;
  save();
}
restoreBellaVerified205();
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
/**
 * Render the selected player’s daily awards, lifetime total, and per-topic
 * progress.
 */
function updateStats() {
  if (!who) return;
  refreshMathGate();
  const day = (data.profiles[who].daily || {})[localDay()] || {};
  const dailyTotal = Object.values(day).reduce(
    (a, b) => a + (Number(b) || 0),
    0,
  );
  $('dailyStats').innerHTML =
    `<strong>📅 HEUTE INSGESAMT: ${dailyTotal} Pokal${dailyTotal === 1 ? '' : 'e'}</strong><p style="margin:6px 0">${Object.entries(
      titles,
    )
      .filter(([k]) => k !== 'clock' || playerHasClock())
      .map(([k, v]) => `${v}: ${day[k] || 0}`)
      .join(
        ' · ',
      )}</p><small>Gesamtpokale stehen weiterhin darunter. Die Tagesanzeige beginnt für neu abgeschlossene Challenges und zählt nach dem Datum dieses Geräts.</small>`;
  const grandTotal = [
    'times',
    'school',
    'plus',
    ...(playerHasClock() ? ['clock'] : []),
    'de',
    'sach',
    'en',
    'lang',
    'learn',
    'history',
    'latin',
    'spanish',
    'etiquette',
    'million',
    'moneyJourney',
    'bike',
  ].reduce((sum, t) => sum + (Number(state(t).trophies) || 0), 0);
  $('stats').innerHTML =
    `<div style="position:sticky;top:0;z-index:3;background:linear-gradient(120deg,#6b35c7,#a34ce0);color:white;padding:18px 14px;border-radius:20px;margin:14px 0;text-align:center;box-shadow:0 5px 16px #50319b44"><div style="font-size:1.1rem">🏆 <span id="statsPlayerName"></span> – ALLE POKALE INSGESAMT</div><div style="font-size:2.5rem;font-weight:900">${grandTotal} 🏆</div><div>📅 Heute verdient: ${dailyTotal} 🏆</div></div>` +
    [
      'times',
      'school',
      'plus',
      ...(playerHasClock() ? ['clock'] : []),
      'de',
      'sach',
      'en',
      'lang',
      'learn',
      'history',
      'latin',
      'spanish',
      'etiquette',
      'million',
      'moneyJourney',
      'bike',
    ]
      .map((t) => {
        const s = state(t);
        return `<p class="stat"><strong>${titles[t]}</strong><br>🏆 ${s.trophies} Pokale · ✨ ${s.perfect} fehlerfreie Challenges${t === 'plus' ? ` · Stufe ${s.level} (${Math.min(s.perfect, 20)}/20 bis Stufe 2)` : ''}</p>`;
      })
      .join('');
  $('statsPlayerName').textContent = playerName().toUpperCase();
}
// Math problem generation, round checkpoints, and answer handling.

/**
 * Generate a multiplication or division exercise at Bella’s current level. Some
 * prompts include multiple operations.
 */
function makeBellaTimes() {
  const level = Math.max(2, Number(data.profiles.Bella?.times?.level) || 2);
  const a = random(3, 12),
    b = random(4, 12),
    mode = random(0, level >= 3 ? 5 : 4);
  if (mode === 0)
    return {
      prompt: `${a} × ? = ${a * b}`,
      ans: b,
      tip: `Teile ${a * b} durch ${a}.`,
    };
  if (mode === 1)
    return {
      prompt: `${a * b} : ${a} + ${b} = ?`,
      ans: 2 * b,
      tip: 'Erst teilen, dann addieren.',
    };
  if (mode === 2)
    return {
      prompt: `${a} × ${b} + ${random(11, 29)} = ?`,
      ans: 0,
      tip: '',
      _fix: true,
    };
  if (mode === 3)
    return {
      prompt: `(${a} × ${b}) − ${a} = ?`,
      ans: a * b - a,
      tip: 'Erst die Klammer berechnen.',
    };
  if (mode === 4)
    return {
      prompt: `${a * b} : ? = ${a}`,
      ans: b,
      tip: 'Welche Zahl mal ' + a + ' ergibt ' + a * b + '?',
    };
  return {
    prompt: `${a} × (${b} + 2) = ?`,
    ans: a * (b + 2),
    tip: 'Erst die Klammer, dann malnehmen.',
  };
}
const oldMakeBellaTimes = makeBellaTimes;
/**
 * Fill in the answer and feedback for the generated
 * multiplication-plus-addition prompt before returning it.
 */
makeBellaTimes = function () {
  let q = oldMakeBellaTimes();
  if (q._fix) {
    let m = q.prompt.match(/(\d+) × (\d+) \+ (\d+)/);
    q.ans = Number(m[1]) * Number(m[2]) + Number(m[3]);
    q.tip = 'Punktrechnung vor Strichrechnung.';
    delete q._fix;
  }
  return q;
};
/**
 * Generate a multiplication or division problem using the standard number
 * range.
 */
function makeTimes() {
  // Neue Aufgaben pro Durchgang, gleichbleibender Schwierigkeitsgrad 2–12.
  const a = random(2, 12),
    b = random(2, 12);
  const mode = random(0, 3);
  if (mode === 0) return { a, b, op: '×', ans: a * b };
  if (mode === 1) return { a: a * b, b: a, op: '÷', ans: b };
  if (mode === 2)
    return {
      prompt: `${a} × ? = ${a * b}`,
      ans: b,
      tip: `Überlege, welche Zahl mal ${a} gleich ${a * b} ist.`,
    };
  return {
    prompt: `${a * b} ÷ ? = ${a}`,
    ans: b,
    tip: `Welche Zahl passt als Teiler?`,
  };
}
/**
 * Generate an addition or subtraction problem using the number ranges for the
 * requested level.
 */
function makePlus(level) {
  let a,
    b,
    op = Math.random() < 0.5 ? '+' : '−';
  if (level === 1) {
    if (op === '+') {
      a = random(1, 80) * 10;
      b = random(1, Math.min(15, Math.floor((1000 - a) / 10))) * 10;
    } else {
      a = random(2, 99) * 10;
      b = random(1, Math.floor(a / 10)) * 10;
    }
  } else if (level === 2) {
    if (op === '+') {
      a = random(100, 850);
      b = random(10, 1000 - a);
    } else {
      a = random(100, 999);
      b = random(10, a);
    }
  } else {
    if (op === '+') {
      a = random(100, 900);
      b = random(10, 1000 - a);
    } else {
      a = random(100, 999);
      b = random(10, a);
    }
  }
  return { a, b, op, ans: op === '+' ? a + b : a - b };
}
/**
 * Read the selected version’s authored school exercises and apply the existing
 * profile-specific exclusions.
 */
function makeSchoolRound() {
  const questions = playerQuestionPool(who, 'school').filter((q) => !q.skip);
  return questions
    .filter(
      (q) => who !== 'Zac' || !/Uhr|Minuten|Unterricht beginnt/.test(q.prompt),
    )
    .map((q) => ({ ...q, op: 'school' }));
}
/**
 * Generate a school exercise and its answer from one of the supported
 * arithmetic or reasoning patterns.
 */
function makeSchoolVariant() {
  const kind = random(0, 10),
    a = random(2, 12),
    b = random(11, 99);
  if (kind === 0) return { a, b, op: '×', ans: a * b };
  if (kind === 1) return { a: a * b, b: a, op: '÷', ans: b };
  if (kind === 2) {
    let x = random(200, 899),
      y = random(101, x - 1);
    return { a: x, b: y, op: '−', ans: x - y };
  }
  if (kind === 3) {
    let x = random(100, 500),
      y = random(20, 199),
      z = random(100, 250);
    return {
      prompt: `${x} + ${y} + ${z} = ?`,
      ans: x + y + z,
      tip: 'Addiere erst die Hunderter und dann die restlichen Zahlen.',
    };
  }
  if (kind === 4) {
    let n = random(10000, 999999);
    return {
      prompt: `Wie heißt der Nachfolger von ${n}?`,
      ans: n + 1,
      tip: 'Ein Schritt weiter bedeutet plus eins.',
    };
  }
  if (kind === 5) {
    let n = random(10000, 999999);
    return {
      prompt: `Wie heißt der Vorgänger von ${n}?`,
      ans: n - 1,
      tip: 'Ein Schritt zurück bedeutet minus eins.',
    };
  }
  if (kind === 6) {
    let n = random(10001, 999998),
      unit = pick([1000, 10000, 100000]),
      lo = Math.floor(n / unit) * unit;
    return {
      prompt: `Welcher volle ${unit === 1000 ? 'Tausender' : unit === 10000 ? 'Zehntausender' : 'Hunderttausender'} liegt direkt UNTER ${n}?`,
      ans: lo,
      tip: 'Suche die nächstkleinere volle Stellenwertzahl.',
    };
  }
  if (kind === 7) {
    let n = random(10001, 999998),
      unit = pick([1000, 10000, 100000]),
      hi = Math.ceil(n / unit) * unit;
    return {
      prompt: `Welcher volle ${unit === 1000 ? 'Tausender' : unit === 10000 ? 'Zehntausender' : 'Hunderttausender'} liegt direkt ÜBER ${n}?`,
      ans: hi,
      tip: 'Suche die nächstgrößere volle Stellenwertzahl.',
    };
  }
  if (kind === 8) {
    let n = random(2000, 8999),
      place = pick([1, 10, 100]),
      from = place === 1 ? 10 : place === 10 ? 100 : 1000;
    let count = random(1, Math.min(2, Math.floor(n / from) % 10 || 1));
    if (Math.floor(n / from) % 10 < count) count = 1;
    if (Math.floor(n / from) % 10 === 0) return makeSchoolVariant();
    return {
      prompt: `Ausgangszahl ${n}: Verschiebe ${count} Plättchen von der ${from === 10 ? 'Zehner' : from === 100 ? 'Hunderter' : 'Tausender'}stelle zur ${place === 1 ? 'Einer' : place === 10 ? 'Zehner' : 'Hunderter'}stelle. Welche Zahl entsteht?`,
      ans: n - count * from + count * place,
      tip: `Ziehe ${count * from} ab und addiere ${count * place}.`,
    };
  }
  if (kind === 9) {
    let x = random(10000, 999999),
      y = Math.random() < 0.33 ? x : Math.max(1, x + random(-2000, 2000));
    return {
      prompt: `${x} __ ${y}: Tippe <, > oder =`,
      ans: x < y ? '<' : x > y ? '>' : '=',
      tip: 'Vergleiche die Zahlen von links nach rechts.',
    };
  }
  let h = random(6, 8),
    m = pick([0, 5, 10, 15, 20, 25, 30, 35, 40]),
    d = random(10, 75),
    start = h * 60 + m;
  return {
    prompt: `Von ${h}:${String(m).padStart(2, '0')} Uhr bis ${Math.floor((start + d) / 60)}:${String((start + d) % 60).padStart(2, '0')} Uhr: Wie viele Minuten vergehen?`,
    ans: d,
    tip: 'Zähle erst bis zur vollen Stunde und dann weiter.',
  };
}
/**
 * Build a question key from its prompt or operands so nearby rounds can avoid
 * duplicates.
 */
function signature(q) {
  return q.prompt || `${q.a}${q.op}${q.b}`;
}
/**
 * Build a 30-question math round and record question signatures used for future
 * variety.
 */
function makeRound(type) {
  let s = state(type),
    recent = new Set(s.recentQuestions || []),
    used = new Set(),
    out = [];
  const schoolBase = type === 'school' ? shuffle(makeSchoolRound()) : [];
  let attempts = 0;
  while (out.length < 30 && attempts++ < 3000) {
    let q =
      type === 'times'
        ? who === 'Bella'
          ? makeBellaTimes()
          : makeTimes()
        : type === 'plus'
          ? makePlus(s.level)
          : type === 'school' && out.length < 18 && schoolBase.length
            ? schoolBase.pop()
            : makeSchoolVariant();
    let sig = signature(q);
    if (used.has(sig) || recent.has(sig)) continue;
    used.add(sig);
    out.push(q);
  }
  while (out.length < 30) {
    let q =
      type === 'times'
        ? who === 'Bella'
          ? makeBellaTimes()
          : makeTimes()
        : type === 'plus'
          ? makePlus(s.level)
          : makeSchoolVariant();
    if (!used.has(signature(q))) {
      used.add(signature(q));
      out.push(q);
    }
  }
  s.recentQuestions = [...recent, ...used].slice(-240);
  save();
  return shuffle(out);
}
window.addEventListener('pagehide', () => {
  try {
    checkpoint();
  } catch (e) {}
});
window.addEventListener('pagehide', () => {
  try {
    checkpoint();
    save();
  } catch (e) {}
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    try {
      checkpoint();
      save();
    } catch (e) {}
  }
});
/**
 * Save the active math or topic round to the selected player’s progress. Remove
 * finished checkpoints.
 */
function checkpoint() {
  if (!who || !currentType) return;
  const st = state(currentType);
  if (['times', 'school', 'plus'].includes(currentType) && index >= 30) {
    delete st.inProgress;
    save();
    return;
  }
  if (qt === currentType && !quizRetry && qi >= 25 && !quizMissed.length) {
    delete st.inProgress;
    save();
    return;
  }
  if (['times', 'school', 'plus', 'clock'].includes(currentType)) {
    st.inProgress = {
      kind: 'math',
      round,
      index,
      remedy,
      perfect,
      errors,
      waiting,
    };
  } else if (qt === currentType) {
    st.inProgress = {
      kind: 'quiz',
      qorder,
      qi,
      qwrong,
      quizMissed,
      quizRetry,
      quizUsed: [...quizUsed],
      qready,
    };
  }
  save();
}
/**
 * Restore a saved round and redraw it. Discard quiz checkpoints with indexes
 * outside the current pool.
 */
function restoreProgress(type) {
  const st = state(type),
    p = st.inProgress;
  if (!p) return false;
  currentType = type;
  if (p.kind === 'math' && Array.isArray(p.round) && p.round.length === 30) {
    if (Number(p.index) >= 30) {
      delete st.inProgress;
      save();
      return false;
    }
    round = p.round;
    index = p.index || 0;
    remedy = p.remedy || null;
    perfect = p.perfect !== false;
    errors = p.errors || 0;
    waiting = false;
    $('gameWho').textContent = playerName();
    $('gameTitle').textContent = titles[type];
    $('difficulty').textContent = 'Fortsetzen';
    show('game');
    render();
    return true;
  }
  if (p.kind === 'quiz' && Array.isArray(p.qorder) && p.qorder.length) {
    const pool = topicQuestions(type);
    if (
      !pool ||
      ![...p.qorder, ...(p.quizMissed || [])].every(
        (i) => Number.isInteger(i) && i >= 0 && i < pool.length,
      )
    ) {
      delete st.inProgress;
      save();
      return false;
    }
    qt = type;
    qi = p.qi || 0;
    qwrong = p.qwrong || 0;
    quizMissed = p.quizMissed || [];
    quizRetry = !!p.quizRetry;
    quizUsed = new Set(p.quizUsed || []);
    qorder = p.qorder.slice();
    qready = false;
    $('quizTitle').textContent = titles[type];
    show('quiz');
    quizRender();
    if (p.qready) {
      qready = true;
      $('quizNext').classList.remove('hide');
      $('quizFeedback').textContent =
        'Antwort bereits gespeichert. Tippe auf Weiter.';
    }
    return true;
  }
  return false;
}
/**
 * Resume a saved math round or start a new one after checking the daily
 * requirements.
 */
function start(type) {
  document
    .querySelector('#result button.primary')
    .setAttribute('onclick', 'start(currentType)');
  if (!who) {
    alert('Wähle zuerst eine Person.');
    return;
  }
  if (restoreProgress(type)) return;
  if (!checkMathGate(type)) return;
  currentType = type;
  round = makeRound(type);
  index = 0;
  remedy = null;
  firstTry = true;
  perfect = true;
  errors = 0;
  waiting = false;
  $('gameWho').textContent = playerName();
  $('gameTitle').textContent = titles[type];
  $('difficulty').textContent =
    type === 'plus' ? `Stufe ${state(type).level}` : '30 neue Aufgaben';
  show('game');
  render();
  checkpoint();
}
/**
 * Use a custom prompt when available or format a generated arithmetic
 * expression.
 */
function display(q) {
  return q.prompt || `${q.a} ${q.op} ${q.b} = ?`;
}
/**
 * Draw the current math question or practice problem and select the appropriate
 * input control.
 */
function render() {
  if (index >= 30) {
    finish();
    return;
  }
  $('count').textContent =
    `Aufgabe ${index + 1} von 30${remedy ? ' · Übung' : ''}`;
  $('bar').style.width = `${(index / 30) * 100}%`;
  $('question').textContent = display(remedy || round[index]);
  let isCompare = ['<', '>', '='].includes((remedy || round[index]).ans);
  $('compareArea').classList.toggle('hide', !isCompare);
  $('inputArea').classList.toggle('hide', isCompare);
  $('answer').type = 'number';
  $('answer').setAttribute(
    'inputmode',
    $('answer').type === 'text' ? 'text' : 'numeric',
  );
  $('answer').value = '';
  $('answer').disabled = false;
  $('feedback').classList.add('hide');
  $('next').classList.add('hide');
  if (!isCompare) $('inputArea').classList.remove('hide');
  waiting = false;
  if (!isCompare) $('answer').focus();
}
/**
 * Use the exercise’s authored hint or build feedback from the arithmetic
 * operation.
 */
function explanation(q) {
  if (q.tip) return q.tip;
  if (q.op === '×')
    return `${q.a} mal ${q.b}: Du kannst ${q.a} insgesamt ${q.b}-mal zusammenzählen.`;
  if (q.op === '÷')
    return `Teile ${q.a} in ${q.b} gleich große Gruppen. In jeder Gruppe liegen ${q.ans}. Denk an die passende Malaufgabe: ${q.b} × ${q.ans} = ${q.a}.`;
  if (q.op === '+')
    return `Rechne in Schritten: ${q.a} plus ${q.b}. Du kannst zuerst die Hunderter, dann die Zehner und Einer addieren.`;
  return `Rechne in Schritten: Von ${q.a} ziehst du ${q.b} ab. Beginne mit Hundertern, dann Zehnern und Einern.`;
}
/** Choose a follow-up practice problem after an incorrect math answer. */
function similar(q) {
  if (q.prompt)
    return currentType === 'school'
      ? makeSchoolVariant()
      : { ...q, prompt: 'Übung: ' + q.prompt };
  if (currentType === 'times')
    return who === 'Bella' ? makeBellaTimes() : makeTimes();
  if (currentType === 'plus') return makePlus(state('plus').level);
  if (q.op === '×' || q.op === '÷') return makeTimes();
  let op = q.op,
    a = Math.max(10, q.a + pick([-20, -10, 10, 20])),
    b = Math.max(1, q.b + pick([-10, -5, 5, 10]));
  if (op === '+' && a + b > 1000) {
    a = 500;
    b = 100;
  }
  if (op === '−' && a < b) [a, b] = [b, a];
  return { a, b, op, ans: op === '+' ? a + b : a - b };
}
/**
 * Grade a comparison symbol and update the practice, feedback, and saved round
 * state.
 */
function submitCompare(symbol) {
  if (waiting) return;
  const q = remedy || round[index];
  if (!['<', '>', '='].includes(q.ans)) return;
  const fb = $('feedback');
  fb.classList.remove('hide');
  challengeLog('debug', 'Activity', 'Math answer graded', { type: currentType, correct: symbol === q.ans });
  if (symbol === q.ans) {
    fb.className = 'feedback';
    fb.textContent = 'Richtig! ⭐ Weiter geht’s!';
    waiting = true;
    $('compareArea').classList.add('hide');
    $('next').classList.add('hide');
    checkpoint();
    setTimeout(() => nextQuestion(), 850);
  } else {
    errors++;
    perfect = false;
    checkpoint();
    fb.className = 'feedback wrong';
    fb.textContent =
      'Noch nicht richtig. ' + explanation(q) + ' Versuche es noch einmal.';
  }
}
/**
 * Grade a numeric answer, show the worked feedback, and save the resulting
 * round state.
 */
function submitAnswer() {
  if (waiting) return;
  let raw = $('answer').value.trim();
  if (!raw) return;
  let q = remedy || round[index],
    v = typeof q.ans === 'string' ? raw : Number(raw);
  $('feedback').classList.remove('hide');
  challengeLog('debug', 'Activity', 'Math answer graded', { type: currentType, correct: v === q.ans });
  if (v === q.ans) {
    $('feedback').className = 'feedback';
    $('feedback').textContent = remedy
      ? 'Richtig! Super geübt! 🌟 Jetzt geht es weiter.'
      : 'Richtig! Stark gemacht! ⭐';
    $('answer').disabled = true;
    $('inputArea').classList.add('hide');
    $('compareArea').classList.add('hide');
    $('next').classList.remove('hide');
    waiting = true;
    checkpoint();
  } else {
    errors++;
    perfect = false;
    checkpoint();
    $('feedback').className = 'feedback wrong';
    $('feedback').textContent =
      `Noch nicht richtig. ${explanation(q)} Jetzt bekommst du eine ähnliche Aufgabe.`;
    remedy = similar(q);
    $('question').textContent = display(remedy);
    $('answer').value = '';
    let cmp = ['<', '>', '='].includes(remedy.ans);
    $('compareArea').classList.toggle('hide', !cmp);
    $('inputArea').classList.toggle('hide', cmp);
    if (!cmp) $('answer').focus();
  }
}
/**
 * Advance to the next math task after the answer is accepted and save the new
 * position.
 */
function nextQuestion() {
  if (!waiting) return;
  remedy = null;
  index++;
  if (index >= 30) {
    finish();
    return;
  }
  render();
  checkpoint();
}
const zacMathMotivations = [
  'Zac, du bist drangeblieben, auch wenn eine Aufgabe geknifflig war – und nächstes Mal hast du eine 3 eingetütet!',
  'Dein Kopf trainiert wie ein Muskel: Heute hast du ihn wieder stärker gemacht – und nächstes Mal hast du eine 3 eingetütet!',
  'Du hast gerechnet, ausprobiert und dazugelernt. Genau so wächst dein Können – und nächstes Mal hast du eine 3 eingetütet!',
  'Ein echter Mathe-Profi gibt bei schwierigen Aufgaben nicht auf. Du hast weitergemacht – und nächstes Mal hast du eine 3 eingetütet!',
  'Jede gelöste Aufgabe ist ein kleiner Sieg. Sammle sie weiter – und nächstes Mal hast du eine 3 eingetütet!',
  'Du hast heute wieder einen Schritt nach vorne gemacht. Darauf kannst du stolz sein – und nächstes Mal hast du eine 3 eingetütet!',
  'Mit Geduld, Übung und Mut werden auch große Zahlen leichter – und nächstes Mal hast du eine 3 eingetütet!',
  'Zac, dein Einsatz zählt! Du hast dich durch die Aufgaben gearbeitet – und nächstes Mal hast du eine 3 eingetütet!',
];
/**
 * Rotate through Zac’s existing math encouragement messages and persist the
 * rotation index.
 */
function zacMathMotivation() {
  const profile = data.profiles.Zac;
  profile.mathMotivationIndex = (Number(profile.mathMotivationIndex) || 0) + 1;
  const i = (profile.mathMotivationIndex - 1) % zacMathMotivations.length;
  return zacMathMotivations[i];
}
const motivationRegular = [
  'Fantastisch drangeblieben! Jeder Versuch macht dich stärker. 🚀',
  'Du hast dich durchgebissen – darauf kannst du stolz sein! 🦁',
  'Heute hast du deinem Können ein neues Kapitel hinzugefügt! 📖',
  'Mit Mut und Neugier kommst du immer weiter! 🌈',
  'Eine ganze Challenge geschafft – was für eine Leistung! ⭐',
  'Du hast heute wieder gezeigt, was in dir steckt! 💪',
  'Ein Pokal mehr auf deiner Abenteuerreise! 🏆',
  'Dein Fleiß zahlt sich aus – weiter so! 🎯',
];
const motivationPerfect = [
  'FEHLERFREI! Du bist heute ein echter Wissens-Champion! 👑✨',
  'Alle Antworten auf Anhieb richtig – sensationell! 🌟🏆',
  'Eine perfekte Runde! Das ist ein goldener Sternenmoment! ⭐🎉',
  'Wow, ohne einen einzigen Fehler – Meisterleistung! 🥇',
  'Heute hat wirklich alles gepasst. Superpräzise! 💎',
];
/**
 * Select the player’s next encouragement message based on whether the round was
 * perfect.
 */
function challengeMotivation(isPerfect) {
  const p = data.profiles[who];
  p.motivationSequence = (Number(p.motivationSequence) || 0) + 1;
  const arr = isPerfect ? motivationPerfect : motivationRegular;
  let line = arr[(p.motivationSequence - 1) % arr.length];
  if (
    who === 'Zac' &&
    ['times', 'school', 'plus', 'clock'].includes(currentType)
  ) {
    line += ' und nächstes Mal hast du eine 3 eingetütet!';
  }
  return line;
}
/**
 * Replace the encouragement message on the result screen and save its rotation
 * index.
 */
function showChallengeMotivation(isPerfect) {
  document.getElementById('challengeMotivation')?.remove();
  const el = document.createElement('p');
  el.id = 'challengeMotivation';
  el.style.cssText =
    'font-size:1.25rem;font-weight:800;text-align:center;line-height:1.5;padding:12px;color:#6a2ab5';
  el.textContent = challengeMotivation(isPerfect);
  document.getElementById('resultText').insertAdjacentElement('afterend', el);
  save();
}

/**
 * Draw the shared trophy and add the first character of the player’s display
 * name as text.
 */
function renderPlayerTrophy() {
  const trophy = document.querySelector('#result .trophy');
  trophy.innerHTML =
    '<span class="trophy-cup">🏆<b class="cup-letter"></b></span>';
  trophy.querySelector('.cup-letter').textContent =
    [...playerName().trim()][0] ?? '';
}

/**
 * Finalize a math round, award trophies, apply level changes, and display the
 * player’s result.
 */
function finish() {
  challengeLog('info', 'Activity', 'Math round completed', { type: currentType });
  delete state(currentType).inProgress;
  renderPlayerTrophy();
  const s = state(currentType);
  s.trophies++;
  awardDaily(currentType);
  if (perfect) s.perfect++;
  if (currentType === 'times' && who === 'Bella') {
    s.level = Math.max(2, Number(s.level) || 2);
    if (perfect && s.level < 3) s.level = 3;
  }
  if (currentType === 'plus' && s.level === 1 && s.perfect >= 20) s.level = 2;
  save();
  $('resultTitle').textContent =
    `${playerName()}, das ist dein ${s.trophies}. ${titles[currentType]}-Pokal!`;
  $('resultText').textContent =
    `30 Aufgaben geschafft! ${perfect ? 'Fehlerfrei – großartig! 🌟' : `Du hast fleißig geübt (${errors} Fehlversuche).`} ${currentType === 'plus' ? `Plus/Minus: ${s.perfect} fehlerfreie Challenges insgesamt. ${s.level === 2 ? 'Stufe 2 ist freigeschaltet! 🎉' : `Noch ${20 - s.perfect} fehlerfreie Challenges bis zur schwierigeren Stufe.`}` : ''}`;
  document.getElementById('zacMathMotivation')?.remove();
  showChallengeMotivation(perfect);
  show('result');
  updateStats();
}
/**
 * Checkpoint an active round when appropriate and return to the player’s main
 * challenge menu.
 */
function goHome() {
  if (!document.getElementById('result').classList.contains('hide')) {
    currentType = null;
  } else if (currentType !== 'million') {
    checkpoint();
  }
  show('home');
  closeMath();
  updateStats();
}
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
/** Swap the main topic menu for the math challenge buttons. */
function openMath() {
  $('tiles').classList.add('hide');
  $('mathTiles').classList.remove('hide');
  $('mathBack').classList.remove('hide');
}
/**
 * Hide the math challenge buttons and restore the main menu when a player is
 * selected.
 */
function closeMath() {
  $('mathTiles').classList.add('hide');
  $('mathBack').classList.add('hide');
  if (who) $('tiles').classList.remove('hide');
}
// Topic quiz selection, answer handling, and follow-up practice.

/** Get the selected player’s question pool for the requested topic. */
function topicQuestions(type) {
  return playerQuestionPool(who, 'topics', type);
}
let qt,
  qi = 0,
  qorder = [],
  qwrong = 0,
  qready = false,
  quizMissed = [],
  quizRetry = false,
  quizUsed = new Set();
/**
 * Restore a topic quiz or prepare its 25-question order. Topic rules affect
 * selection, but answers stay tied to their pool indexes.
 */
function startQuiz(type) {
  if (!who) return;
  currentType = type;
  if (!checkMathGate(type)) return;
  if (restoreProgress(type)) return;
  qt = type;
  qi = 0;
  qwrong = 0;
  quizMissed = [];
  quizRetry = false;
  quizUsed = new Set();
  const st = state(type),
    size = topicQuestions(type).length;
  st.streaks ||= {};
  if (type === 'de' && st.dePoolVersion !== 2) {
    st.deck = [];
    st.lastRound = [];
    st.dePoolVersion = 2;
  }
  if (type === 'etiquette' && st.agentBankVersion !== 3) {
    st.deck = [];
    st.lastRound = [];
    st.agentBankVersion = 3;
  }
  st.masteryCycles ||= 0;
  let deck = (st.deck || []).filter(
    (i) => Number.isInteger(i) && i >= 0 && i < size,
  );
  if (!deck.length) deck = shuffle(Array.from({ length: size }, (_, i) => i));
  // Do not immediately repeat questions from the previous completed round.
  const previous = new Set(st.lastRound || []);
  let fresh = deck.filter((i) => !previous.has(i));
  if (fresh.length < 25) {
    const extras = shuffle(
      Array.from({ length: size }, (_, i) => i).filter(
        (i) => !previous.has(i) && !fresh.includes(i),
      ),
    );
    fresh.push(...extras);
  }
  if (fresh.length < 25) fresh.push(...deck.filter((i) => !fresh.includes(i)));
  qorder =
    type === 'sach'
      ? Array.from({ length: Math.min(25, size) }, (_, i) => i)
      : fresh.slice(0, 25);
  if (type === 'etiquette') {
    const angerQuestionStart = Math.max(0, size - 12);
    // Four everyday social dilemmas per round, blended into the regular missions.
    const angerIndices = Array.from(
      { length: size - angerQuestionStart },
      (_, i) => angerQuestionStart + i,
    );
    const angerDeck = shuffle(angerIndices.filter((i) => !previous.has(i)));
    const selected = angerDeck
      .concat(shuffle(angerIndices.filter((i) => previous.has(i))))
      .slice(0, 4);
    const other = shuffle(
      fresh
        .filter((i) => i < angerQuestionStart)
        .concat(
          deck.filter((i) => i < angerQuestionStart && !fresh.includes(i)),
        ),
    );
    qorder = shuffle([...selected, ...other.slice(0, 21)]);
  }
  if (type === 'spanish') {
    // 25 questions: greeting -> useful words -> sentences -> recap.
    const lessonOrder = [
      0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38,
      40, 42, 44, 46, 48,
    ];
    const offset = Math.floor((st.trophies || 0) / 10) % 2;
    qorder = lessonOrder.map((i) => Math.min(size - 1, i + offset));
  }
  if (qorder.length < 25) {
    const all = Array.from({ length: size }, (_, i) => i);
    while (qorder.length < 25) qorder.push(all[qorder.length % all.length]);
  }
  st.deck = deck.filter((i) => !qorder.includes(i));
  st.lastRound = qorder.slice();
  save();
  $('quizTitle').textContent = titles[type];
  const miniLessons = {
    de: 'Heute trainierst du Zeitformen, Satzglieder, vier Fälle und Bindewörter. Lies genau und überlege vor dem Tippen. Auch Wasser und Wetter kommen vor.',
    en:
      who === 'Bella'
        ? 'Grammar tip: Yesterday = past tense. After does or doesn’t, use the basic verb. Read carefully!'
        : 'I am, she is, we are. Yesterday bedeutet gestern. Lies die Frage genau!',
    lang: 'Spanisch: agua = Wasser, libro = Buch, perro = Hund. Englisch: careful = vorsichtig.',
    learn:
      'Lerne in kleinen Schritten. Erkläre dir die Lösung selbst und wiederhole schwierige Dinge später.',
    latin:
      'Salve heißt Hallo! Aqua ist Wasser, sol die Sonne und luna der Mond. V bedeutet 5 und X bedeutet 10.',
    history: [
      'Auf einer Ritterburg lebten und arbeiteten viele Menschen. Eine Zugbrücke schützte den Eingang.',
      'Im Mittelalter fertigte ein Schmied Dinge aus Metall. Ein Töpfer arbeitete mit Ton.',
      'Eine Burg hatte Vorräte für schwierige Zeiten. Auf Märkten tauschten und kauften Menschen Waren.',
    ],
  };
  const lesson =
    type === 'history'
      ? miniLessons.history[(st.trophies || 0) % miniLessons.history.length]
      : miniLessons[type];
  $('quizStory').textContent =
    '📖 Kurz lesen: ' +
    (type === 'etiquette'
      ? 'Lies zuerst die drei Sätze. Überlege dann, was höflich ist und warum.'
      : lesson);
  show('quiz');
  quizRender();
  checkpoint();
  checkpoint();
}
const sachTopics = [
  {
    icon: '🌧️',
    title: 'Der verschwundene Regentropfen',
    story:
      'Nach dem Regen verschwindet eine Pfütze. Die Sonne lässt Wasser verdunsten. In kühler Luft wird Wasserdampf wieder zu Tröpfchen. Aus schweren Wolken fällt Regen. Ein Teil versickert und wird Grundwasser.',
    pics: [
      ['☀️', 'Verdunstung'],
      ['☁️', 'Abkühlung'],
      ['💧', 'Versickerung'],
    ],
  },
  {
    icon: '🌱',
    title: 'Das Pflanzenlabor',
    story:
      'Lina stellt zwei gleiche Pflanzen auf: eine ans Fenster, eine in den dunklen Schrank. Beide bekommen Wasser. Die Fensterpflanze wächst besser: Blätter brauchen Licht, Wasser und Kohlendioxid, um Zucker zu bilden. Wurzeln nehmen Wasser auf.',
    pics: [
      ['🌞', 'Licht'],
      ['🌿', 'Blätter'],
      ['🪴', 'Wurzeln'],
    ],
  },
  {
    icon: '🌍',
    title: 'Weltraum-Detektive',
    story:
      'In 24 Stunden dreht sich die Erde einmal um ihre Achse: So wechseln Tag und Nacht. In etwa einem Jahr umrundet sie die Sonne. Die geneigte Erdachse sorgt dabei für die Jahreszeiten. Der Mond umrundet die Erde.',
    pics: [
      ['🌍', 'Erdrotation'],
      ['☀️', 'Sonnenumlauf'],
      ['🌙', 'Mondumlauf'],
    ],
  },
  {
    icon: '⛈️',
    title: 'Gewitter-Alarm',
    story:
      'Beim Gewitter sieht Amir zuerst den Blitz und hört später den Donner. Licht ist schneller als Schall. Ein Thermometer misst die Temperatur, nicht den Wind. Wolken enthalten winzige Wassertröpfchen oder Eiskristalle. Wind ist bewegte Luft.',
    pics: [
      ['⚡', 'Blitz'],
      ['🌡️', 'Temperatur'],
      ['🌬️', 'Wind'],
    ],
  },
];
/**
 * Render the science story and illustrations for the chapter containing the
 * current question.
 */
function sachShowAdventure() {
  const el = $('sachAdventure');
  if (qt !== 'sach') {
    el.classList.add('hide');
    return;
  }
  el.classList.remove('hide');
  const t =
    sachTopics[
      Math.min(3, Math.floor((quizRetry ? quizMissed[0] : qorder[qi]) / 6))
    ];
  el.innerHTML =
    '<h3>' +
    t.icon +
    ' ' +
    t.title +
    '</h3><div class="sach-pics">' +
    t.pics
      .map(
        (x) =>
          '<div class="sach-pic"><span class="art">' +
          x[0] +
          '</span><b>' +
          x[1] +
          '</b></div>',
      )
      .join('') +
    '</div><p>' +
    t.story +
    '</p><p class="sach-quest">🔎 Detektiv-Auftrag: Schau dir die Bilder an und löse die Frage!</p>';
}

// SEGeL: Mein Ziel – Mein Lernweg – Mein Ergebnis; separate daily record per child.
/**
 * Lazily create the learning-plan panel before the question and return its
 * element.
 */
function segelPanel() {
  let el = document.getElementById('segelPanel');
  if (!el) {
    el = document.createElement('div');
    el.id = 'segelPanel';
    el.style.cssText =
      'background:#f5efff;border:2px solid #a887ed;border-radius:18px;padding:16px;margin:16px 0;text-align:left;line-height:1.5';
    document
      .getElementById('quizQuestion')
      .insertAdjacentElement('beforebegin', el);
  }
  return el;
}
/**
 * Store one learning-plan field in the selected player’s record for the local
 * day.
 */
function saveSegel(field, value) {
  const p = data.profiles[who];
  p.segelDaily ||= {};
  p.segelDaily[localDay()] ||= {};
  p.segelDaily[localDay()][field] = value;
  save();
}
/**
 * Show the current day’s editable learning plan for the learning topic and bind
 * its input listeners.
 */
function showSegelPlan() {
  const el = segelPanel();
  if (qt !== 'learn') {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'block';
  const day = (data.profiles[who].segelDaily || {})[localDay()] || {};
  /**
   * Escape text characters that could break out of a quoted input attribute.
   */
  const safe = (t) =>
    String(t || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('"', '&quot;');
  el.innerHTML = `<h3 style="margin:0 0 6px">🧭 Mein SEGeL-Lernkompass</h3>
 <p style="margin:4px 0">Du bestimmst deinen Lernweg. Die Missionen und Fragen kommen danach – hier planst du selbst.</p>
 <label><b>🎯 1. Mein Ziel (2 Min.)</b><br>Was möchte ich heute schaffen?<br><input id="segelGoal" placeholder="Mein Lernziel heute …" value="${safe(day.goal)}" style="width:100%;padding:10px;margin:5px 0"></label>
 <label><b>🗺️ 2. Mein Lernweg (2 Min.)</b><br>Wie gehe ich vor? Was brauche ich?<br><input id="segelWay" placeholder="So gehe ich vor …" value="${safe(day.way)}" style="width:100%;padding:10px;margin:5px 0"></label>
 <p style="margin:7px 0"><b>🧠 3. Selbstständig üben (8 Min.)</b><br>Probiere deinen Plan aus. Wenn etwas schwierig wird: erst selbst einen anderen Weg versuchen.</p>
 <label><b>🌟 4. Mein Ergebnis (3 Min.)</b><br>Was hat funktioniert? Was probiere ich morgen?<br><input id="segelResult" placeholder="Das habe ich gelernt …" value="${safe(day.result)}" style="width:100%;padding:10px;margin:5px 0"></label>
 <p style="margin:5px 0;font-size:.9em">Dein Plan wird für heute gespeichert. Die Lern-Challenge und ihre Pokale bleiben wie bisher.</p>`;
  [
    ['segelGoal', 'goal'],
    ['segelWay', 'way'],
    ['segelResult', 'result'],
  ].forEach(([id, k]) =>
    el
      .querySelector('#' + id)
      .addEventListener('input', (e) => saveSegel(k, e.target.value)),
  );
}

/**
 * Draw the current quiz or retry question, topic-specific context, and shuffled
 * answer buttons.
 */
function quizRender() {
  showSegelPlan();
  qready = false;
  if (qt === 'sach') sachShowAdventure();
  else $('sachAdventure').classList.add('hide');
  const idx = quizRetry ? quizMissed[0] : qorder[qi];
  const q = topicQuestions(qt)[idx];
  $('quizCount').textContent = quizRetry
    ? `Wiederholungsfrage ${quizUsed.size + 1} · Fehler üben`
    : `Frage ${qi + 1} von 25`;
  if (qt === 'etiquette')
    $('quizStory').textContent = '🕵️ GEHEIMAKTE · Lies die 3 Sätze: ' + q.story;
  $('quizQuestion').textContent = q.question;
  if (qt === 'sach')
    $('quizQuestion').insertAdjacentHTML(
      'afterbegin',
      '<div class="sach-question-art">' +
        sachTopics[Math.min(3, Math.floor(idx / 6))].icon +
        '</div>',
    );
  $('quizFeedback').textContent = '';
  $('quizNext').classList.add('hide');
  if (['spanish', 'en', 'latin'].includes(qt)) {
    const sections = [
      '👋 Begrüßen',
      '🗣️ Erste Wörter',
      '🏠 Dinge im Alltag',
      '💬 Kleine Sätze',
      '🔁 Wiederholung',
    ];
    const section = Math.min(4, Math.floor(qi / 5));
    const review =
      qi >= 20
        ? ' Jetzt wiederholen wir Wörter aus den ersten Kapiteln.'
        : ' Wir lernen erst die Wörter, dann verwenden wir sie in Sätzen.';
    $('quizStory').textContent = sections[section] + ' · ' + review;
    let audio = document.getElementById('spanishAudio');
    if (!audio) {
      audio = document.createElement('button');
      audio.id = 'spanishAudio';
      audio.type = 'button';
      audio.className = 'secondary';
      $('quizQuestion').insertAdjacentElement('afterend', audio);
    }
    audio.style.display = 'block';
    audio.textContent =
      qt === 'spanish'
        ? '🔊 Spanisch anhören'
        : qt === 'en'
          ? '🔊 Englisch anhören'
          : '🔊 Latein anhören';
    audio.onclick = () => {
      if (!('speechSynthesis' in window)) {
        alert('Auf diesem Gerät ist keine Sprachausgabe verfügbar.');
        return;
      }
      // Bei Deutsch -> Spanisch darf niemals das deutsche Fragewort vorgelesen werden.
      const quoted = (q.question.match(/„([^“]+)“/) || [])[1] || '';
      const spanishAnswer = q.options[q.correctAnswerIndex];
      const isGermanToSpanish = /Wie heißt|auf Spanisch|auf Spanisch\?/i.test(
        q.question,
      );
      const knownSpanish = spanishWords.some(
        (pair) => pair[0].toLowerCase() === quoted.toLowerCase(),
      );
      const phrase =
        qt === 'spanish'
          ? isGermanToSpanish
            ? spanishAnswer
            : knownSpanish
              ? quoted
              : spanishAnswer
          : qt === 'en'
            ? /[A-Za-z][a-z]+/.test(spanishAnswer)
              ? spanishAnswer
              : quoted || spanishAnswer
            : spanishAnswer;
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.lang =
        qt === 'spanish' ? 'es-ES' : qt === 'en' ? 'en-GB' : 'la';
      utterance.rate = 0.82;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    };
  } else {
    const audio = document.getElementById('spanishAudio');
    if (audio) audio.style.display = 'none';
  }
  const opts = shuffle(q.options.map((v, i) => ({ v, i })));
  $('quizOptions').replaceChildren();
  for (const o of opts) {
    let b = document.createElement('button');
    b.className = 'tile';
    b.textContent = o.v;
    b.onclick = () => quizAnswer(o.i);
    $('quizOptions').appendChild(b);
  }
}
/**
 * Grade the original answer index, update its streak, and queue incorrect
 * answers for another attempt.
 */
function quizAnswer(i) {
  if (qready) return;
  const idx = quizRetry ? quizMissed[0] : qorder[qi],
    q = topicQuestions(qt)[idx];
  const st = state(qt);
  st.streaks ||= {};
  const key = String(idx);
  challengeLog('debug', 'Activity', 'Quiz answer graded', { type: qt, correct: i === q.correctAnswerIndex });
  if (i !== q.correctAnswerIndex) {
    st.streaks[key] = 0;
    qwrong++;
    if (!quizMissed.includes(idx)) quizMissed.push(idx);
    $('quizFeedback').textContent =
      `Noch nicht richtig. Die richtige Antwort ist: ${q.options[q.correctAnswerIndex]}. ${qt === 'etiquette' ? q.explanation : ''} Wir üben das später noch einmal. 💜`;
  } else {
    st.streaks[key] = Math.min(10, (st.streaks[key] || 0) + 1);
    $('quizFeedback').textContent =
      (qt === 'etiquette' ? 'Richtig! ⭐ ' + q.explanation : 'Richtig! ⭐') +
      ' · ' +
      st.streaks[key] +
      '/10 richtig hintereinander';
  }
  save();
  qready = true;
  checkpoint();
  $('quizNext').classList.remove('hide');
}
/**
 * Advance through the main quiz and then the missed questions before completing
 * the round.
 */
function quizAdvance() {
  if (!qready) return;
  if (quizRetry) {
    const idx = quizMissed.shift();
    quizUsed.add(idx);
  } else qi++;
  if (!quizRetry && qi >= 25) {
    if (quizMissed.length) {
      quizRetry = true;
      quizRender();
      return;
    }
    return quizFinish();
  }
  if (quizRetry && !quizMissed.length) return quizFinish();
  quizRender();
  checkpoint();
}
/**
 * Finish the topic round, update mastery and trophy totals, and render the
 * result.
 */
function quizFinish() {
  challengeLog('info', 'Activity', 'Quiz round completed', { type: qt });
  delete state(qt).inProgress;
  document.getElementById('zacMathMotivation')?.remove();
  const st = state(qt);
  const size = topicQuestions(qt).length;
  if (
    size &&
    Array.from({ length: size }, (_, i) => i).every(
      (i) => (st.streaks || {})[i] >= 10,
    )
  ) {
    st.masteryCycles = (st.masteryCycles || 0) + 1;
    st.poolReady = true;
  }
  st.trophies++;
  awardDaily(qt);
  if (qwrong === 0) st.perfect++;
  save();
  $('resultTitle').textContent =
    `${playerName()}, dein ${st.trophies}. ${titles[qt]}-Pokal!`;
  renderPlayerTrophy();
  $('resultText').textContent =
    `25 Fragen geschafft! ${qwrong === 0 ? 'Alles beim ersten Versuch richtig!' : 'Du hast deine Fehler noch einmal geübt!'}`;
  currentType = qt;
  showChallengeMotivation(qwrong === 0);
  show('result');
  updateStats();
}
const oldStart = start;
/**
 * Dispatch topic quizzes through startQuiz and send all other topics to the
 * original math entry point.
 */
start = function (type) {
  challengeLog('info', 'Activity', 'Challenge selected', { type });
  if (topicQuestions(type)) return startQuiz(type);
  return oldStart(type);
};
