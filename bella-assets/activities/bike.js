// Earlier SVG illustrations, retained alongside the current photograph.
const art = {
  bike: '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><circle cx="78" cy="137" r="39"/><circle cx="233" cy="137" r="39"/><path d="M78 137L130 65L175 137H78L137 65L233 137L206 63H183M130 65h-24M205 63h25"/></g></svg>',
  zebra:
    '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><path d="M12 110h296M12 175h296"/><path d="M55 120v45M92 120v45M129 120v45M166 120v45M203 120v45M240 120v45" stroke-width="17"/></g></svg>',
  ' turn': '',
  turn: '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><path d="M50 168h100V70h110"/><path d="M223 35l38 35-38 35"/></g></svg>',
  stop: '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><polygon points="115,24 205,24 271,90 271,160 205,226 115,226 49,160 49,90" fill="#d83336" stroke="#fff" stroke-width="9"/><text x="160" y="143" text-anchor="middle" fill="white" stroke="none" font-size="53" font-weight="bold">STOP</text></g></svg>',
  yield:
    '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><polygon points="160,219 38,35 282,35" fill="white" stroke="#d83336" stroke-width="19"/></g></svg>',
  cycle:
    '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><circle cx="160" cy="122" r="108" fill="#2371ce" stroke="white" stroke-width="5"/><g stroke="white"><circle cx="112" cy="160" r="30"/><circle cx="219" cy="160" r="30"/><path d="M112 160l36-65 29 65h-65l39-65 68 65"/></g></g></svg>',
  oneway:
    '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><rect x="65" y="20" width="190" height="205" rx="10" fill="#2371ce"/><path d="M160 39l-55 67h32v97h46v-97h32z" fill="white" stroke="none"/></g></svg>',
  cross:
    '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><path d="M20 125h280M160 18v214" stroke="#858e99" stroke-width="55"/><path d="M20 125h280M160 18v214" stroke="white" stroke-width="3" stroke-dasharray="15 15"/><path d="M224 94l-28 27 28 27" stroke="#f6d24a" stroke-width="9"/></g></svg>',
  door: '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><rect x="45" y="90" width="210" height="70" rx="18"/><circle cx="95" cy="170" r="22"/><circle cx="216" cy="170" r="22"/><path d="M165 95l67-55 36 55" stroke="#d95544" stroke-width="8"/></g></svg>',
  light:
    '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><rect x="114" y="15" width="92" height="210" rx="20" fill="#222"/><circle cx="160" cy="62" r="25" fill="#ef3d3d" stroke="none"/><circle cx="160" cy="121" r="25" fill="#8a712a" stroke="none"/><circle cx="160" cy="180" r="25" fill="#2b5636" stroke="none"/></g></svg>',
  truck:
    '<svg viewBox="0 0 320 250" role="img" aria-label="Verkehrsillustration" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#273e62" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><rect x="25" y="90" width="175" height="85" rx="5"/><path d="M200 115h55l35 35v25h-90z"/><circle cx="85" cy="185" r="22"/><circle cx="241" cy="185" r="22"/></g></svg>',
};
/**
 * Bind the iframe controls for one player and question version. Restore their
 * checkpoint when its version and position are compatible.
 */
function initializeBikeQuiz({ id: playerId, questionVersion, questionRevision }, questions) {
  let i = 0,
    score = 0,
    answered = false,
    legacyCheckpoint = false;
  const BIKE_KEY = 'bike-checkpoint-' + playerId;
  try {
    const cp = JSON.parse(localStorage.getItem(BIKE_KEY) || 'null');
    if (
      cp &&
      (cp.questionVersion == null || cp.questionVersion === questionVersion) &&
      (cp.questionRevision ?? null) === questionRevision &&
      cp.i >= 0 &&
      cp.i < questions.length
    ) {
      i = cp.i;
      score = cp.score || 0;
      answered = cp.answered ?? score > i;
      legacyCheckpoint = cp.questionVersion == null;
    }
  } catch (e) {}
  /**
   * Persist the bicycle position and whether the current question has already
   * been answered.
   */
  const bikeSave = () => {
    try {
      localStorage.setItem(
        BIKE_KEY,
        JSON.stringify({ questionVersion, questionRevision, i, score, answered }),
      );
    } catch (e) {}
  };
  if (legacyCheckpoint) bikeSave();
  /** Look up a control inside the bicycle iframe document. */
  const $ = (id) => document.getElementById(id);
  /**
   * Render the current bicycle question and restore the answered state so an
   * accepted answer is counted only once.
   */
  function show() {
    const q = questions[i];
    $('game').classList.remove('hidden');
    $('progress').textContent =
      q.stage +
      ' · Frage ' +
      (i + 1) +
      ' von ' +
      questions.length +
      ' · Richtig: ' +
      score;
    $('heading').textContent = q.heading;
    // Relative paths in the srcdoc iframe resolve against the parent page.
    $('art').innerHTML =
      q.illustration === 'bike'
        ? '<img class=\"scene-img\" alt=\"Zwei Kinder kontrollieren ihr Fahrrad vor der Fahrt\" src=\"bella-assets/images/bike-scene.jpg\">'
        : '<img alt="Bella und Zac kontrollieren ihr Fahrrad" style="width:100%;max-height:300px;object-fit:cover;border-radius:20px" src="bella-assets/images/bike-scene.jpg">';
    $('lesson').textContent = q.lesson;
    $('question').textContent = q.question;
    $('answers').replaceChildren();
    $('feedback').className = answered ? 'good' : '';
    $('feedback').textContent = answered ? 'Richtig! ' + q.explanation : '';
    $('next').classList.toggle('hidden', !answered);
    q.options.forEach((a, n) => {
      const b = document.createElement('button');
      b.textContent = a;
      b.disabled = answered;
      // Wrong answers allow another try. An accepted answer is saved at once.
      b.onclick = () => {
        if (answered) return;
        if (n !== q.correctAnswerIndex) {
          $('feedback').className = 'bad';
          $('feedback').textContent =
            'Noch nicht. ' + q.explanation + ' Versuch es noch einmal.';
          return;
        }
        answered = true;
        score++;
        bikeSave();
        $('feedback').className = 'good';
        $('feedback').textContent = 'Richtig! ' + q.explanation;
        [...$('answers').children].forEach((x) => (x.disabled = true));
        $('next').classList.remove('hidden');
      };
      $('answers').append(b);
    });
  }
  // Show the first or last saved question when this player starts.
  $('start').onclick = () => {
    show();
    $('game').scrollIntoView({ behavior: 'smooth' });
  };
  // Save the next position or notify the parent once the mission is complete.
  $('next').onclick = () => {
    if (!answered) return;
    answered = false;
    i++;
    if (i < questions.length) {
      bikeSave();
      show();
    } else {
      try {
        localStorage.removeItem(BIKE_KEY);
      } catch {}
      $('start').disabled = true;
      window.parent.postMessage(
        { kind: 'bikeMissionCompleted', challenge: 'bike', playerId },
        '*',
      );
      $('game').innerHTML =
        '<h2>🏅 Mission geschafft!</h2><p>Du hast alle ' +
        questions.length +
        ' Verkehrsfragen richtig gelöst. Dein Fahrrad-Pokal wird unten mitgezählt!</p>';
    }
  };
}

const bikeStartButton = document.getElementById('start');
const bikeGameTemplate = document.getElementById('game').cloneNode(true);
let activeBikePlayerId;
bikeStartButton.disabled = true;
/**
 * Switch the iframe to a different player by rebuilding the original question
 * markup and installing fresh handlers.
 */
window.setBikePlayer = function (player, questions) {
  if (activeBikePlayerId === player.id) return;
  activeBikePlayerId = player.id;
  document.getElementById('game').replaceWith(bikeGameTemplate.cloneNode(true));
  document.getElementById('bikePlayerName').textContent = player.name;
  initializeBikeQuiz(player, questions);
  bikeStartButton.disabled = false;
};
window.parent.configureBikeFrame?.();
