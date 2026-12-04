'use strict';

// Checkpoint formats are shared with backups and the parent report.
/**
 * Save the active math or topic round to the selected player’s progress. Remove
 * finished checkpoints.
 */
function checkpoint() {
  if (!who || !currentType) return;
  const st = state(currentType);
  const isMath = MATH_TYPES.includes(currentType);
  if (isMath && index >= 30) {
    delete st.inProgress;
    save();
    return;
  }
  if (qt === currentType && !quizRetry && qi >= 25 && !quizMissed.length) {
    delete st.inProgress;
    save();
    return;
  }
  if (isMath || currentType === 'clock') {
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

// Flush the active round when the page is hidden or put into the back/forward cache.
function saveOnPageExit() {
  try {
    checkpoint();
    save();
  } catch {
    // save() logs storage errors. Leaving the page must still work.
  }
}

window.addEventListener('pagehide', saveOnPageExit);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveOnPageExit();
});
