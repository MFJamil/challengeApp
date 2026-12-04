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
let who = null;
let currentType = null;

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

// Player selection and the daily requirements for unlocking topics.

/**
 * Build the player buttons from users.json. Logo paths are relative to the
 * images folder.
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
    logo.src = new URL('images/' + player.logo, questionBankAsset).href;
    logo.alt = '';
    const label = document.createElement('span');
    label.textContent = player.name;
    button.append(logo, label);
    picker.append(button);
  }
}
/**
 * A saved question index is valid only for the same assignment and publication.
 * Keep cumulative trophies, daily totals, and generated math progress.
 */
function preparePlayerQuestionVersion(player) {
  const profile = data.profiles[player.id];
  if (
    (profile.questionVersion && profile.questionVersion !== player.questionVersion) ||
    (profile.questionRevision ?? null) !== player.questionRevision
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
  profile.questionRevision = player.questionRevision;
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

// Shared result screen for math and topic quizzes.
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

/** Route result-screen repeats and math tiles through the same entry point. */
function start(type) {
  if (topicQuestions(type)) return startQuiz(type);
  return startMath(type);
}
