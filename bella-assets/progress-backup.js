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

const MM_BUSINESSES = questionBank.millionMission.businesses;
/**
 * Resolve the active question pool by player, Million Mission level, and
 * business.
 */
function missionQuestions(business) {
  return playerQuestionPool(who, 'millionMission', 'levels', mmLevel, business);
}
let mmLevel = 0;
const MM_INTROS = {
  hotdog: {
    kosten:
      '📙 Kapitel 1: KOSTEN. Kaspar muss Geld ausgeben, bevor die Firma Geld verdient. Dazu gehören Würstchen, Standgebühr und Brötchen und Senf. Merke: Kosten = Ausgaben der Firma.',
    umsatz:
      '📘 Kapitel 2: UMSATZ. Kaspar verkauft jetzt Hotdogs. Alles Geld, das die Kunden dafür bezahlen, ist Umsatz. Die Kosten werden dabei noch nicht abgezogen.',
    gewinn:
      '📗 Kapitel 3: GEWINN. Jetzt vergleichen wir Einnahmen und Ausgaben. Gewinn = Umsatz − alle Kosten. Sind die Kosten höher, macht die Firma Verlust.',
  },
  schreiner: {
    kosten:
      '📙 Kapitel 1: KOSTEN. Mia muss Geld ausgeben, bevor die Firma Geld verdient. Dazu gehören Holz und Schrauben für ein Regal, Werkstattmiete und Werkzeug und Strom. Merke: Kosten = Ausgaben der Firma.',
    umsatz:
      '📘 Kapitel 2: UMSATZ. Mia verkauft jetzt Regale. Alles Geld, das die Kunden dafür bezahlen, ist Umsatz. Die Kosten werden dabei noch nicht abgezogen.',
    gewinn:
      '📗 Kapitel 3: GEWINN. Jetzt vergleichen wir Einnahmen und Ausgaben. Gewinn = Umsatz − alle Kosten. Sind die Kosten höher, macht die Firma Verlust.',
  },
  pflege: {
    kosten:
      '📙 Kapitel 1: KOSTEN. Samira muss Geld ausgeben, bevor die Firma Geld verdient. Dazu gehören Arbeitszeit und Fahrtkosten für einen Betreuungstermin, Büromiete und Fortbildungen und Versicherungen. Merke: Kosten = Ausgaben der Firma.',
    umsatz:
      '📘 Kapitel 2: UMSATZ. Samira verkauft jetzt Betreuungstermine. Alles Geld, das die Kunden dafür bezahlen, ist Umsatz. Die Kosten werden dabei noch nicht abgezogen.',
    gewinn:
      '📗 Kapitel 3: GEWINN. Jetzt vergleichen wir Einnahmen und Ausgaben. Gewinn = Umsatz − alle Kosten. Sind die Kosten höher, macht die Firma Verlust.',
  },
  hotel: {
    kosten:
      '📙 Kapitel 1: KOSTEN. Leo muss Geld ausgeben, bevor die Firma Geld verdient. Dazu gehören Reinigung, Wäsche und Frühstück für ein Zimmer, Hotelmiete und Personal, Strom und Heizung. Merke: Kosten = Ausgaben der Firma.',
    umsatz:
      '📘 Kapitel 2: UMSATZ. Leo verkauft jetzt Zimmernächte. Alles Geld, das die Kunden dafür bezahlen, ist Umsatz. Die Kosten werden dabei noch nicht abgezogen.',
    gewinn:
      '📗 Kapitel 3: GEWINN. Jetzt vergleichen wir Einnahmen und Ausgaben. Gewinn = Umsatz − alle Kosten. Sind die Kosten höher, macht die Firma Verlust.',
  },
};
let mmStage = 'choose',
  mmBusiness = '',
  mmIndex = 0,
  mmMistakes = 0,
  mmCorrect = false;
/**
 * Create a text-only element under the Million Mission panel and return it for
 * styling or events.
 */
function mmNode(tag, text, klass) {
  const e = document.createElement(tag);
  e.textContent = text || '';
  if (klass) e.className = klass;
  document.getElementById('mmContent').appendChild(e);
  return e;
}
/**
 * Check the daily requirements and open Million Mission at the business picker.
 */
function millionStart() {
  if (!who) {
    alert('Bitte zuerst eine Person wählen.');
    return;
  }
  if (!mathUnlocked()) {
    alert('Zuerst die täglichen Pflichtaufgaben erledigen.');
    return;
  }
  challengeLog('info', 'Activity', 'Million Mission opened');
  currentType = 'million';
  mmStage = 'choose';
  mmIndex = 0;
  show('million');
  mmRender();
}
/**
 * Select a business and restore progress only when the saved level and business
 * match.
 */
function mmSelectBusiness(key) {
  if (!MM_BUSINESSES[key]) return;
  mmBusiness = key;
  mmStage = 'business';
  const saved = state('million').missionProgress;
  if (saved && saved.business === key && saved.level === mmLevel) {
    mmIndex = Math.max(
      0,
      Math.min(missionQuestions(key).length - 1, Number(saved.index) || 0),
    );
    mmMistakes = Number(saved.mistakes) || 0;
  } else {
    mmIndex = 0;
    mmMistakes = 0;
  }
  mmRender();
}
/**
 * Persist the selected player’s business, difficulty, question position, and
 * mistakes.
 */
function mmSaveProgress() {
  if (who && mmStage === 'business' && mmBusiness) {
    state('million').missionProgress = {
      business: mmBusiness,
      level: mmLevel,
      index: mmIndex,
      mistakes: mmMistakes,
    };
    save();
  }
}
/**
 * Render the business and level picker or the current question, then bind
 * answer and advance controls.
 */
function mmRender() {
  const root = document.getElementById('mmContent');
  if (!root) return;
  root.replaceChildren();
  if (mmStage === 'choose') {
    mmNode('h3', '🏪 Welche Firma möchtest du gründen?');
    mmNode(
      'p',
      'Wähle zuerst ein Level. Jede Firma hat Fragen zu Kosten, Umsatz und Gewinn. Je größer die Firma und je höher das Level, desto mehr Mitarbeiter, Ausgaben und Entscheidungen.',
    );
    ['Anfänger', 'Easy', 'Halber Pro', 'Pro'].forEach((name, i) => {
      const lb = mmNode(
        'button',
        (mmLevel === i ? '✓ ' : '') + name,
        'secondary',
      );
      lb.type = 'button';
      lb.style.cssText = 'margin:5px;min-height:50px';
      lb.addEventListener('click', () => {
        mmLevel = i;
        mmRender();
      });
    });
    Object.keys(MM_BUSINESSES).forEach((key) => {
      const b = mmNode('button', MM_BUSINESSES[key].name + ' →', 'primary');
      b.type = 'button';
      b.style.cssText =
        'display:block;width:100%;margin:12px 0;min-height:64px';
      b.addEventListener('click', () => mmSelectBusiness(key));
    });
    return;
  }
  mmSaveProgress();
  const arr = missionQuestions(mmBusiness);
  if (mmIndex >= arr.length) {
    mmFinish();
    return;
  }
  const q = arr[mmIndex];
  mmCorrect = false;
  mmNode(
    'p',
    '🏆 ' +
      MM_BUSINESSES[mmBusiness].name +
      ' · Frage ' +
      (mmIndex + 1) +
      ' von ' +
      arr.length,
    'tag',
  );
  if (mmIndex === 0) mmNode('p', MM_INTROS[mmBusiness].kosten);
  if (mmIndex === 10) mmNode('p', MM_INTROS[mmBusiness].umsatz);
  if (mmIndex === 20) mmNode('p', MM_INTROS[mmBusiness].gewinn);
  mmNode('h3', q.heading);
  mmNode('p', q.question);
  const feedback = mmNode('p', '', 'feedback');
  feedback.style.display = 'none';
  const buttons = [];
  q.options.forEach((answer, i) => {
    const b = mmNode('button', answer, 'secondary');
    b.type = 'button';
    b.style.cssText =
      'display:block;width:100%;margin:10px 0;min-height:60px;text-align:left;white-space:normal';
    buttons.push(b);
    // Keep retries on this question and advance only after a correct answer.
    b.addEventListener('click', () => {
      if (mmCorrect) return;
      if (i !== q.correctAnswerIndex) {
        mmMistakes++;
        feedback.style.display = 'block';
        feedback.textContent =
          '💡 Noch nicht. ' + q.explanation + ' Versuch es erneut!';
        return;
      }
      mmCorrect = true;
      feedback.style.display = 'block';
      feedback.textContent = '🎉 Super! ' + q.explanation;
      buttons.forEach((x) => (x.disabled = true));
      const next = mmNode('button', 'Weiter →', 'primary');
      next.style.cssText =
        'display:block;width:100%;margin:15px 0;min-height:60px';
      next.addEventListener('click', () => {
        mmIndex++;
        mmRender();
      });
    });
  });
}
/**
 * Clear the mission checkpoint, award both business and overall trophies, and
 * render the result.
 */
function mmFinish() {
  challengeLog('info', 'Activity', 'Million Mission completed');
  const st = state('million');
  delete st.missionProgress;
  st.businessTrophies ||= {};
  st.businessTrophies[mmBusiness] =
    (Number(st.businessTrophies[mmBusiness]) || 0) + 1;
  st.trophies = (Number(st.trophies) || 0) + 1;
  if (mmMistakes === 0) st.perfect = (Number(st.perfect) || 0) + 1;
  awardDaily('million');
  save();
  const root = document.getElementById('mmContent');
  root.replaceChildren();
  mmNode('h2', '🏆 Geschafft! ' + MM_BUSINESSES[mmBusiness].name);
  mmNode(
    'p',
    playerName() +
      ', das ist dein ' +
      st.businessTrophies[mmBusiness] +
      '. Pokal für diese Firma! Insgesamt ' +
      st.trophies +
      ' Millionen-Mission-Pokale.',
  );
  mmNode(
    'p',
    mmMistakes === 0
      ? '🌟 Perfekt! Alles beim ersten Mal richtig!'
      : '🌟 Toll durchgehalten! Du hast aus Fehlern gelernt.',
  );
  const again = mmNode('button', 'Eine andere Firma gründen →', 'primary');
  again.addEventListener('click', () => {
    mmStage = 'choose';
    mmRender();
  });
  if (typeof updateStats === 'function') updateStats();
}
