'use strict';

// Historical trophy adjustments run after the browser or Supabase save is loaded.
// Keep the dated markers and minimum counts compatible with existing backups.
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
