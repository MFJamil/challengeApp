/** Resolve the selected player’s Money Journey pool for a difficulty level. */
function moneyQuestions(level) {
  return playerQuestionPool(who, 'moneyJourney', level);
}
const MONEY_CHAPTERS = {
  beginner: [
    [
      0,
      '💼 1. Geld verdienen und Berufe',
      'Mila und Zac erkunden, wie Menschen mit ihrer Arbeit Geld verdienen.',
    ],
    [
      4,
      '🏡 2. Geld im Alltag',
      'Bevor Wünsche erfüllt werden, braucht die Familie Geld für Wohnen, Essen und wichtige Rechnungen.',
    ],
    [
      8,
      '🐷 3. Sparen für Wünsche und Zukunft',
      'Auch fünf Euro können ein Anfang sein. Wir sparen für schöne Dinge, große Pläne und die Zeit nach dem Arbeitsleben.',
    ],
    [
      16,
      '🌱 4. Geld anlegen',
      'Sparen ist nicht dasselbe wie Investieren. Geldanlagen können wachsen, aber auch Verluste machen.',
    ],
    [
      20,
      '🌭 5. Unser Hotdog-Stand',
      'Kaspar eröffnet mit den Kindern einen Stand. Wir merken uns: Umsatz = Kundengeld; Gewinn = Umsatz minus Kosten; Verlust = Kosten größer als Umsatz.',
    ],
    [
      25,
      '🪚 6. Vier echte Unternehmen',
      'Wir besuchen eine Schreinerei, einen Pflegedienst und ein Hotel. Jede Firma hat andere Kosten.',
    ],
  ],
  other: [
    [
      0,
      '💼 1. So wird Geld verdient',
      'Wir vergleichen verschiedene Berufe und Einkommen.',
    ],
    [
      2,
      '🏡 2. Familienbudget',
      'Einnahmen und Ausgaben müssen zusammenpassen.',
    ],
    [
      4,
      '🐷 3. Sparziele und Zukunft',
      'Fahrrad, Urlaub, Auto und Altersvorsorge: Wie plant man?',
    ],
    [
      9,
      '🌱 4. Geld anlegen',
      'Erträge sind möglich, Verluste auch. Niemand kann sichere Gewinne versprechen.',
    ],
    [
      15,
      '🌭 5. Kaspars Hotdog-Stand',
      'Wir rechnen mit echten Einkaufspreisen, verkauften Hotdogs, Gebühren und Gewinn oder Verlust.',
    ],
    [
      20,
      '🪚 6. Schreinerei, Pflege und Hotel',
      'Größere Firmen brauchen Material, Mitarbeitende und Räume. Mehr Umsatz heißt nicht automatisch mehr Gewinn.',
    ],
  ],
};
let moneyAwardedThisRun = false;
let moneyLevel = '',
  moneyIndex = 0,
  moneyErrors = 0,
  moneyAnswered = false;
/**
 * Check the player and daily prerequisites, then open Money Journey at its
 * level picker.
 */
function moneyStart() {
  if (!who) {
    alert('Bitte zuerst ein Kind auswählen.');
    return;
  }
  if (!mathUnlocked()) {
    alert('Zuerst die Pflicht-Challenges abschließen.');
    return;
  }
  currentType = 'moneyjourney';
  show('moneyJourney');
  moneyLevel = '';
  moneyRender();
}
/**
 * Render the level picker, resume checkpoint, active question, or completion
 * screen from the current run state.
 */
function moneyRender() {
  const root = document.getElementById('moneyContent');
  root.replaceChildren();
  /** Create a text-only element and append it to the Money Journey panel. */
  const add = (tag, txt, cl) => {
    const e = document.createElement(tag);
    e.textContent = txt;
    if (cl) e.className = cl;
    root.appendChild(e);
    return e;
  };
  if (!moneyLevel) {
    add('h3', 'Wähle deine Geldreise');
    add(
      'p',
      'Erst Geld verstehen, dann sparen und anlegen, danach den Hotdog-Stand gründen und weitere Firmen besuchen. Jede Stufe hat eigene Fälle.',
    );
    for (const [k, name] of [
      ['beginner', '🌱 Anfänger'],
      ['easy', '⭐ Easy'],
      ['half', '🚀 Halber Pro'],
      ['pro', '🏆 Pro'],
    ]) {
      const b = add(
        'button',
        name + ' · ' + moneyQuestions(k).length + ' Fragen',
        'secondary',
      );
      b.style.cssText =
        'display:block;width:100%;margin:10px 0;text-align:left';
      // Resume a saved question only when the selected level matches.
      b.onclick = () => {
        moneyLevel = k;
        const p = state('moneyJourney').inProgress;
        moneyIndex =
          p && p.level === k
            ? Math.max(
                0,
                Math.min(moneyQuestions(k).length - 1, Number(p.index) || 0),
              )
            : 0;
        moneyErrors = p && p.level === k ? Number(p.errors) || 0 : 0;
        moneyAwardedThisRun = false;
        moneyRender();
      };
    }
    return;
  }
  const qs = moneyQuestions(moneyLevel);
  state('moneyJourney').inProgress = {
    level: moneyLevel,
    index: moneyIndex,
    errors: moneyErrors,
  };
  save();
  if (moneyIndex >= qs.length) {
    if (!moneyAwardedThisRun) {
      moneyAwardedThisRun = true;
      const st = state('moneyJourney');
      delete st.inProgress;
      st.trophies = (Number(st.trophies) || 0) + 1;
      if (moneyErrors === 0) st.perfect = (Number(st.perfect) || 0) + 1;
      awardDaily('moneyJourney');
      save();
      updateStats();
    }
    add('h2', '🏆 Geldreise geschafft!');
    add(
      'p',
      'Du hast ' +
        qs.length +
        ' Fragen zu Berufen, Sparen, Geldanlagen und Unternehmen durchgespielt. Fehler beim ersten Versuch: ' +
        moneyErrors,
    );
    add(
      'p',
      'Umsatz ist alles Geld von Kunden. Gewinn bleibt nach allen Kosten. Verlust entsteht, wenn Kosten größer sind als der Umsatz.',
    );
    const b = add('button', 'Andere Stufe wählen', 'primary');
    // Compare the original option index so display order cannot alter grading.
    b.onclick = () => {
      moneyLevel = '';
      moneyRender();
    };
    return;
  }
  const ch = (
    moneyLevel === 'beginner' ? MONEY_CHAPTERS.beginner : MONEY_CHAPTERS.other
  )
    .filter((x) => x[0] <= moneyIndex)
    .slice(-1)[0];
  add(
    'p',
    (moneyLevel === 'beginner'
      ? '🌱 Anfänger'
      : moneyLevel === 'easy'
        ? '⭐ Easy'
        : moneyLevel === 'half'
          ? '🚀 Halber Pro'
          : '🏆 Pro') +
      ' · Frage ' +
      (moneyIndex + 1) +
      ' von ' +
      qs.length,
    'tag',
  );
  add('h3', ch[1]);
  if (ch[0] === moneyIndex) add('p', ch[2], 'moneyIntro');
  const q = qs[moneyIndex];
  add('p', q.story, 'moneyStory');
  add('h3', q.question);
  const fb = add('p', '', 'moneyFeedback');
  fb.style.display = 'none';
  moneyAnswered = false;
  let choices = q.options.map((v, i) => ({ v, i }));
  const rot =
    (moneyIndex + ['beginner', 'easy', 'half', 'pro'].indexOf(moneyLevel)) %
    choices.length;
  choices = choices.slice(rot).concat(choices.slice(0, rot));
  const buttons = [];
  for (const item of choices) {
    const b = add('button', item.v, 'secondary');
    b.style.cssText =
      'display:block;width:100%;margin:10px 0;text-align:left;min-height:58px';
    buttons.push(b);
    b.onclick = () => {
      if (moneyAnswered) return;
      fb.style.display = 'block';
      if (item.i !== q.correctAnswerIndex) {
        moneyErrors++;
        state('moneyJourney').inProgress = {
          level: moneyLevel,
          index: moneyIndex,
          errors: moneyErrors,
        };
        save();
        fb.textContent =
          '💡 Noch nicht. ' + q.explanation + ' Versuch es noch einmal.';
        return;
      }
      moneyAnswered = true;
      fb.textContent = '🎉 Richtig! ' + q.explanation;
      buttons.forEach((x) => (x.disabled = true));
      const n = add(
        'button',
        moneyIndex === qs.length - 1 ? '🏆 Ergebnis ansehen' : 'Weiter →',
        'primary',
      );
      n.style.marginTop = '12px';
      // Save the next position before rendering the next screen.
      n.onclick = () => {
        moneyIndex++;
        state('moneyJourney').inProgress = {
          level: moneyLevel,
          index: moneyIndex,
          errors: moneyErrors,
        };
        save();
        moneyRender();
      };
    };
  }
}
