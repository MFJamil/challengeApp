'use strict';

// Math generators and the active 30-question round.
let round = [],
  index = 0,
  remedy = null,
  perfect = true,
  errors = 0,
  waiting = false;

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
  if (mode === 2) {
    const addend = random(11, 29);
    return {
      prompt: `${a} × ${b} + ${addend} = ?`,
      ans: a * b + addend,
      tip: 'Punktrechnung vor Strichrechnung.',
    };
  }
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

/**
 * Resume a saved math round or start a new one after checking the daily
 * requirements.
 */
function startMath(type) {
  challengeLog('info', 'Activity', 'Math challenge selected', { type });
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

/**
 * Finalize a math round, award trophies, apply level changes, and display the
 * player’s result.
 */
function finish() {
  challengeLog('info', 'Activity', 'Math round completed', {
    type: currentType,
    perfect,
    errors,
  });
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
