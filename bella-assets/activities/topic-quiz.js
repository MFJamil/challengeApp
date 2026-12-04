'use strict';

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
  challengeLog('info', 'Activity', 'Topic quiz selected', { type });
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
  challengeLog('info', 'Activity', 'Quiz round completed', {
    type: qt,
    mistakes: qwrong,
  });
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
