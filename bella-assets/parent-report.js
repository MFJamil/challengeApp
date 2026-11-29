/**
 * Build a plain-text report from the selected player’s local daily awards,
 * totals, and unfinished rounds.
 */
function buildParentReport() {
  const child = playerName();
  const profile = data.profiles[who];
  const d = new Date();
  const day =
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0');
  const today = (profile.daily || {})[day] || {};
  const labels = {
    times: '1×1 & Geteilt',
    school: 'Schul-Mathe',
    plus: 'Plus & Minus',
    clock: 'Uhrzeit',
    de: 'Deutsch',
    sach: 'Sachkunde',
    en: 'Englisch',
    lang: 'Sprachen',
    learn: 'Lernen lernen',
    history: 'Wissen & Geschichte',
    latin: 'Latein',
    spanish: 'Spanisch',
    etiquette: 'Knigge',
  };
  const lines = [
    '📊 Lernbericht – ' + child,
    'Datum: ' + d.toLocaleDateString('de-DE'),
    '',
    'Heute abgeschlossene Challenges / Pokale:',
  ];
  const done = Object.entries(today).filter(([k, v]) => Number(v) > 0);
  if (done.length)
    done.forEach(([k, v]) =>
      lines.push('• ' + (labels[k] || k) + ': ' + v + ' 🏆'),
    );
  else lines.push('Noch keine heute abgeschlossene Challenge gespeichert.');
  lines.push('', 'Gesamtpokale und Fortschritt:');
  Object.entries(labels)
    .filter(([k]) => playerHasClock() || k !== 'clock')
    .forEach(([k, label]) => {
      const st = profile[k] || {};
      if (!st.trophies && !st.inProgress) return;
      let line = '• ' + label + ': ' + (st.trophies || 0) + ' Pokale';
      if (st.inProgress) {
        const q = st.inProgress;
        const i = q.kind === 'quiz' ? q.qi : q.index;
        line += '; laufende Runde: ' + (Number(i || 0) + 1) + '. Aufgabe';
      }
      lines.push(line);
    });
  lines.push(
    '',
    'Hinweis: Einzelne falsche Antworten und genaue Übungszeiten werden von der bisherigen Challenge nicht vollständig protokolliert. Dieser Bericht enthält nur lokal gespeicherte Angaben.',
  );
  return lines.join('\n');
}
/**
 * Offer to share the report, then try copying it, then download it when neither
 * browser feature is available.
 */
async function sendParentReport() {
  if (!who) return;
  const child = playerName();
  const msg = buildParentReport();
  const status = document.getElementById('parentReportStatus');
  try {
    if (navigator.share) {
      await navigator.share({
        title: 'Lernbericht ' + child,
        text: msg,
      });
      status.textContent = 'Bericht zum Teilen geöffnet.';
      return;
    }
  } catch (e) {
    if (e.name === 'AbortError') {
      status.textContent = 'Teilen abgebrochen.';
      return;
    }
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(msg);
      status.textContent =
        'Bericht kopiert. Jetzt in WhatsApp oder E-Mail an Mama einfügen.';
      return;
    }
  } catch (e) {}
  const blob = new Blob([msg], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Lernbericht_' + child + '.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent =
    'Bericht als Textdatei gespeichert. Bitte an Mama schicken.';
}
