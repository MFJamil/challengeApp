// Keep the task and round counters private. Expose only the HTML entry points.
(function () {
  const NAMES = [
    'Analoge Uhr lesen',
    'Analog und digital verbinden',
    'Digitale Uhr lesen',
    'Mit Uhrzeiten rechnen',
  ];
  let task = null,
    clockRound = 0,
    clockRoundErrors = 0,
    clockRoundStage = 0;
  /** Look up a clock challenge element by ID. */
  const $c = (id) => document.getElementById(id);
  /**
   * Read or initialize the selected player’s clock training stage and streak.
   */
  function clockState() {
    const p = data.profiles[who];
    return (p.clockTraining ||= { stage: 0, streak: 0, correct: 0 });
  }
  /** Format the hour and a two-digit minute value for a clock answer. */
  function fmt(h, m) {
    return `${h}:${String(m).padStart(2, '0')}`;
  }
  /** Draw an SVG clock using the given time to calculate the hand angles. */
  function analog(h, m) {
    let a = (h % 12) * 30 + m / 2,
      b = m * 6;
    let ticks = '';
    for (let i = 1; i <= 12; i++) {
      let angle = (i * Math.PI) / 6;
      ticks += `<text x="${140 + 92 * Math.sin(angle)}" y="${146 - 92 * Math.cos(angle)}" font-size="20" font-weight="700" text-anchor="middle" fill="#30224b">${i}</text>`;
    }
    return `<svg class="clock-visual" viewBox="0 0 280 280" role="img" aria-label="Analoge Uhr mit Stunden- und Minutenzeiger"><circle cx="140" cy="140" r="132" fill="#f7f4ff" stroke="#7653c7" stroke-width="7"/>${ticks}<line x1="140" y1="140" x2="140" y2="61" stroke="#e48a38" stroke-width="9" stroke-linecap="round" transform="rotate(${a} 140 140)"/><line x1="140" y1="140" x2="140" y2="37" stroke="#226bd0" stroke-width="6" stroke-linecap="round" transform="rotate(${b} 140 140)"/><circle cx="140" cy="140" r="7" fill="#30224b"/></svg>`;
  }
  /** Return a random integer from zero up to n, excluding n. */
  function rnd(n) {
    return Math.floor(Math.random() * n);
  }
  /** Build four distinct time choices and randomize their display order. */
  function options(correct, others) {
    let v = [correct, ...others.filter((x) => x !== correct)];
    v = [...new Set(v)];
    while (v.length < 4) v.push(fmt(1 + rnd(12), rnd(12) * 5));
    return v.sort(() => Math.random() - 0.5).slice(0, 4);
  }
  /** Render the clock and explain how to read the minute and hour hands. */
  function explanation(h, m) {
    let mark = m / 5;
    return `${analog(h, m)}<div><b>Blau = Minutenzeiger.</b> Er steht auf der ${mark === 0 ? '12' : mark}. Das bedeutet <b>${m} Minuten nach der Stunde</b>.</div><div><b>Orange = Stundenzeiger.</b> Er steht ${m === 0 ? 'auf' : 'nach'} der ${h % 12 || 12}. Also ist es <b>${fmt(h, m)} Uhr</b>.</div>`;
  }
  /**
   * Start a fresh clock round at the selected player’s saved training stage if
   * enabled.
   */
  window.openClock = function () {
    if (!playerHasClock()) return;
    currentType = null;
    clockRound = 0;
    clockRoundErrors = 0;
    clockRoundStage = clockState().stage;
    show('clockSection');
    clockNew();
    challengeLog('info', 'Activity', 'Clock challenge opened');
  };
  /** Leave the clock challenge and reopen the math menu. */
  window.clockExit = function () {
    show('home');
    openMath();
  };
  /**
   * Generate a time task for the current stage or finish after 25 answered
   * tasks.
   */
  window.clockNew = function () {
    if (clockRound >= 25) {
      clockFinish();
      return;
    }
    let st = clockState(),
      stage = Math.min(3, clockRoundStage);
    let h = 1 + rnd(12),
      m = rnd(12) * 5,
      answer = fmt(h, m),
      other = [];
    let prompt = 'Wie spät ist es?',
      pic = analog(h, m),
      correct = answer,
      detail = explanation(h, m);
    if (stage === 1) {
      prompt = 'Welche digitale Uhrzeit passt zur analogen Uhr?';
      other = [
        fmt(h, (m + 5) % 60),
        fmt(h, (m + 15) % 60),
        fmt((h % 12) + 1, m),
      ];
    } else if (stage === 2) {
      prompt = `Auf der Digitaluhr steht ${answer}. Welche Zeit ist das?`;
      pic = `<div style="font-size:3rem;background:#24233d;color:#baf9df;border-radius:18px;padding:16px;margin:10px auto;max-width:240px">${answer}</div>`;
      correct = `${h} Uhr ${m === 0 ? '' : m + ' Minuten'}`.trim();
      other = [
        `${h} Uhr ${(m + 10) % 60} Minuten`,
        `${(h % 12) + 1} Uhr ${m} Minuten`,
        `${h} Uhr ${(m + 30) % 60} Minuten`,
      ];
      detail = `${explanation(h, m)}<p>Auf der Digitaluhr stehen links die <b>Stunden</b> und rechts die <b>Minuten</b>.</p>`;
    } else if (stage === 3) {
      let start = 6 + rnd(5),
        sm = rnd(8) * 5,
        delta = (2 + rnd(9)) * 5,
        end = start * 60 + sm + delta;
      let eh = Math.floor(end / 60),
        em = end % 60;
      prompt = `Lia beginnt um ${fmt(start, sm)} Uhr. Um ${fmt(eh, em)} Uhr geht sie los. Wie viele Minuten sind vergangen?`;
      pic = `<div style="display:flex;gap:10px;justify-content:center;align-items:center"><div style="width:48%">${analog(start, sm)}<small>Beginn</small></div><div style="width:48%">${analog(eh, em)}<small>Ende</small></div></div>`;
      correct = `${delta} Minuten`;
      other = [
        `${delta + 5} Minuten`,
        `${Math.max(5, delta - 5)} Minuten`,
        `${delta + 10} Minuten`,
      ];
      detail = `<div style="display:flex;gap:8px"><div style="width:50%">${analog(start, sm)}</div><div style="width:50%">${analog(eh, em)}</div></div><p>Von ${fmt(start, sm)} bis ${fmt(eh, em)} vergehen <b>${delta} Minuten</b>. Zähle in 5-Minuten-Schritten weiter.</p>`;
    } else {
      other = [
        fmt(h, (m + 5) % 60),
        fmt(h, (m + 15) % 60),
        fmt((h % 12) + 1, m),
      ];
    }
    task = { correct, detail };
    $c('clockStage').textContent = `Stufe ${stage + 1}/4 · ${NAMES[stage]}`;
    $c('clockProgress').textContent =
      `Aufgabe ${clockRound + 1} von 25 · ${st.streak} von 100 richtigen Antworten hintereinander`;
    $c('clockBar').style.width = `${(clockRound / 25) * 100}%`;
    $c('clockPrompt').textContent = prompt;
    $c('clockPicture').innerHTML = pic;
    $c('clockFeedback').classList.add('hide');
    $c('clockNext').classList.add('hide');
    let wrap = $c('clockOptions');
    wrap.innerHTML = '';
    options(correct, other).forEach((o) => {
      let b = document.createElement('button');
      b.textContent = o;
      b.onclick = () => clockAnswer(o);
      wrap.appendChild(b);
    });
  };
  /**
   * Check the answer, update the training streak and stage, and show feedback
   * for the task.
   */
  function clockAnswer(value) {
    if (!task) return;
    let st = clockState(),
      good = value === task.correct;
    Array.from($c('clockOptions').children).forEach((b) => (b.disabled = true));
    let feedback = $c('clockFeedback');
    feedback.classList.remove('hide');
    if (good) {
      st.streak++;
      st.correct++;
      feedback.innerHTML = '<b>Richtig! 🌟</b><p>Gut abgelesen!</p>';
      if (st.streak >= 100) {
        st.stage = Math.min(3, st.stage + 1);
        st.streak = 0;
        feedback.innerHTML +=
          '<p><b>100-mal hintereinander richtig! Die nächste Stufe ist freigeschaltet! 🏆</b></p>';
      }
    } else {
      clockRoundErrors++;
      st.streak = 0;
      feedback.innerHTML =
        '<b>Schau dir die Uhr noch einmal an:</b>' +
        task.detail +
        '<p>Die richtige Antwort lautet: <b>' +
        task.correct +
        '</b>. Deine Serie beginnt wieder bei 0.</p>';
    }
    clockRound++;
    save();
    $c('clockNext').classList.remove('hide');
    $c('clockProgress').textContent =
      `${clockRound} von 25 Aufgaben · ${st.streak} von 100 richtigen Antworten hintereinander`;
    $c('clockBar').style.width = `${(clockRound / 25) * 100}%`;
    task = null;
  }
  /** Award the clock trophy and display the selected player’s round result. */
  function clockFinish() {
    challengeLog('info', 'Activity', 'Clock round completed');
    const st = state('clock');
    st.trophies++;
    if (clockRoundErrors === 0) st.perfect++;
    awardDaily('clock');
    save();
    $c('clockSection').classList.add('hide');
    show('result');
    renderPlayerTrophy();
    $('resultTitle').textContent =
      `${playerName()}, das ist dein ${st.trophies}. Uhrzeit-Pokal!`;
    $('resultText').textContent =
      `25 Uhrenaufgaben geschafft! ${clockRoundErrors === 0 ? 'Fehlerfrei!' : 'Du hast fleißig geübt!'} ${who === 'Zac' ? zacMathMotivation() : ''}`;
    document
      .querySelector('#result button.primary')
      .setAttribute('onclick', 'openClock()');
    updateStats();
  }
})();
