'use strict';

function challengeLog(level, area, message, details = {}) {
  console[level]('[Challenge-Welt][' + area + '] ' + message, details);
}

window.addEventListener('error', () => {
  challengeLog('error', 'App', 'Unhandled browser error');
});
window.addEventListener('unhandledrejection', () => {
  challengeLog('error', 'App', 'Unhandled promise rejection');
});

async function fetchSupabase(operation, endpoint, options) {
  const start = performance.now();
  challengeLog('info', 'Supabase', 'Request started', { operation });
  try {
    const response = await fetch(endpoint, options);
    challengeLog(response.ok ? 'info' : 'warn', 'Supabase', 'HTTP response', {
      operation,
      status: response.status,
      durationMs: Math.round(performance.now() - start),
    });
    return response;
  } catch (error) {
    challengeLog('warn', 'Supabase', 'Request failed before an HTTP response', {
      operation,
      timedOut: error instanceof DOMException && error.name === 'TimeoutError',
      durationMs: Math.round(performance.now() - start),
    });
    throw error;
  }
}

/**
 * Configuration and startup
 *
 * users.json lists id, name, logo, questionVersion, and optional clock.
 * Keep id stable because it keys the player's saved progress. The logo path
 * is relative to bella-assets. Set clock to true to enable the clock topic.
 *
 * questions.json holds shared pools at the top level. Under versions, each
 * named version can replace pools at the same paths. For example, a version's
 * topics.en replaces the whole English array. Omitted pools use shared data.
 * correctAnswerIndex is zero-based. School questions use prompt, ans, and
 * optional tip. Keep positions stable within a version when editing wording.
 *
 * Publish both files for HTTP hosting. For file URLs, run
 * node bella-assets/sync-questions.cjs after changing either JSON file.
 * Scores and checkpoints use the browser save for the current account.
 * The bicycle iframe stores its checkpoint separately by player ID.
 */
const questionBankAsset = new URL('.', document.currentScript.src);
let questionBank;
let challengeUsers;

/**
 * Resolve a question pool for a player. A pool in the assigned version replaces
 * the shared pool at the same path.
 */
function playerQuestionPool(playerId, ...path) {
  /**
   * Walk the keys of a pool path. Missing intermediate sections allow the
   * caller to use the shared pool.
   */
  const lookup = (bank) => path.reduce((value, key) => value?.[key], bank);
  const version = challengeUsers.get(playerId)?.questionVersion;
  return lookup(questionBank.versions[version]) ?? lookup(questionBank);
}

/**
 * Load a classic script into the page and resolve only after its script tag
 * finishes loading.
 */
function loadQuestionBankScript(name) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(name, questionBankAsset).href;
    script.onload = resolve;
    script.onerror = () => {
      challengeLog('error', 'App', 'Script failed to load', { script: name });
      reject(new Error('Could not load ' + name));
    };
    document.head.append(script);
  });
}

/**
 * Check the shared pools and each version override before any challenge code
 * uses them.
 */
function validateQuestionBank(data) {
  /**
   * Require a nonempty multiple-choice pool with string options and a valid
   * zero-based answer index.
   */
  function checkPool(pool, name) {
    if (
      !Array.isArray(pool) ||
      pool.length === 0 ||
      pool.some(
        (entry) =>
          typeof entry?.question !== 'string' ||
          !Array.isArray(entry.options) ||
          entry.options.length < 2 ||
          entry.options.some((option) => typeof option !== 'string') ||
          !Number.isInteger(entry.correctAnswerIndex) ||
          entry.correctAnswerIndex < 0 ||
          entry.correctAnswerIndex >= entry.options.length,
      )
    ) {
      throw new Error('Invalid question pool: ' + name);
    }
  }

  if (data?.schemaVersion !== 1) throw new Error('Unsupported question schema');
  const topics = [
    'de',
    'en',
    'lang',
    'learn',
    'history',
    'latin',
    'spanish',
    'etiquette',
    'sach',
  ];
  for (const topic of topics) {
    checkPool(data.topics?.[topic], topic);
  }
  for (const level of ['beginner', 'easy', 'half', 'pro']) {
    checkPool(data.moneyJourney?.[level], 'moneyJourney.' + level);
  }
  for (const business of ['hotdog', 'schreiner', 'pflege', 'hotel']) {
    if (typeof data.millionMission?.businesses?.[business]?.name !== 'string') {
      throw new Error('Invalid Million Mission business: ' + business);
    }
    for (let level = 0; level < 4; level++) {
      checkPool(
        data.millionMission.levels?.[level]?.[business],
        'millionMission.' + level + '.' + business,
      );
    }
  }
  /**
   * Validate authored school problems with either a numeric answer or a
   * comparison symbol.
   */
  function checkSchool(pool) {
    if (
      !Array.isArray(pool) ||
      pool.some(
        (entry) =>
          typeof entry?.prompt !== 'string' ||
          !(Number.isFinite(entry.ans) || ['<', '>', '='].includes(entry.ans)),
      )
    ) {
      throw new Error('Invalid school math questions');
    }
  }
  checkSchool(data.school);
  checkPool(data.bike, 'bike');
  if (
    !data.versions ||
    typeof data.versions !== 'object' ||
    Array.isArray(data.versions)
  ) {
    throw new Error('The question bank needs versions');
  }
  for (const [version, overrides] of Object.entries(data.versions)) {
    if (
      !overrides ||
      typeof overrides !== 'object' ||
      Array.isArray(overrides)
    ) {
      throw new Error('Invalid question version: ' + version);
    }
    for (const [topic, pool] of Object.entries(overrides?.topics ?? {})) {
      if (!topics.includes(topic)) throw new Error('Unknown topic: ' + topic);
      checkPool(pool, version + '.topics.' + topic);
    }
    for (const [level, pool] of Object.entries(overrides?.moneyJourney ?? {})) {
      if (!Object.hasOwn(data.moneyJourney, level))
        throw new Error('Unknown Money Journey level: ' + level);
      checkPool(pool, version + '.moneyJourney.' + level);
    }
    for (const [level, businesses] of Object.entries(
      overrides?.millionMission?.levels ?? {},
    )) {
      if (!Object.hasOwn(data.millionMission.levels, level))
        throw new Error('Unknown Million Mission level: ' + level);
      for (const [business, pool] of Object.entries(businesses)) {
        if (!Object.hasOwn(data.millionMission.businesses, business))
          throw new Error('Unknown business: ' + business);
        checkPool(pool, version + '.millionMission.' + level + '.' + business);
      }
    }
    if (overrides?.school !== undefined) checkSchool(overrides.school);
    if (overrides?.bike !== undefined)
      checkPool(overrides.bike, version + '.bike');
  }
}

/**
 * Require unique player IDs and verify that each player points to an existing
 * question version.
 */
function validateChallengeUsers(config, versions) {
  if (
    config?.schemaVersion !== 1 ||
    !Array.isArray(config.users) ||
    !config.users.length
  ) {
    throw new Error('Invalid users.json');
  }
  const ids = new Set();
  for (const user of config.users) {
    if (
      typeof user?.id !== 'string' ||
      !/^[A-Za-z0-9_-]+$/.test(user.id) ||
      user.id in Object.prototype ||
      ids.has(user.id) ||
      typeof user.name !== 'string' ||
      !user.name.trim() ||
      typeof user.logo !== 'string' ||
      !user.logo.trim()
    ) {
      throw new Error('Invalid or duplicate player');
    }
    if (
      typeof user.questionVersion !== 'string' ||
      !Object.hasOwn(versions, user.questionVersion)
    ) {
      throw new Error(
        'Unknown question version for ' + user.id + ': ' + user.questionVersion,
      );
    }
    ids.add(user.id);
  }
}

/**
 * Fetch one JSON file without using the browser HTTP cache so a reload sees
 * published changes.
 */
async function readStaticConfig(name) {
  const response = await fetch(new URL(name, questionBankAsset), {
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(name + ' HTTP ' + response.status);
  return response.json();
}

async function readSupabaseConfig() {
  try {
    const configResponse = await fetch(new URL('supabase.json', questionBankAsset), {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (configResponse.status === 404) {
      challengeLog('info', 'Supabase', 'Configuration file unavailable', { status: 404 });
      return null;
    }
    if (!configResponse.ok) {
      throw new Error('supabase.json HTTP ' + configResponse.status);
    }
    const config = await configResponse.json();
    if (!config.url && !config.publishableKey) {
      challengeLog('info', 'Supabase', 'Database access is disabled in configuration');
      return null;
    }
    const url = new URL(config.url);
    if (url.protocol !== 'https:' || !config.publishableKey?.startsWith('sb_publishable_')) {
      throw new Error('Supabase requires an HTTPS URL and a publishable key');
    }
    challengeLog('info', 'Supabase', 'Configuration loaded', { loadProgress: config.loadProgress === true });
    return { ...config, url: url.origin };
  } catch {
    challengeLog('warn', 'Supabase', 'Configuration could not be loaded or validated');
    return null;
  }
}

async function readPublishedRow(config, table, filters, accessToken) {
  const endpoint = new URL('/rest/v1/' + table, config.url);
  endpoint.search = new URLSearchParams(filters);
  const headers = { apikey: config.publishableKey };
  if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
  const response = await fetchSupabase(table + ' read', endpoint, {
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error('Supabase HTTP ' + response.status);
  const [row] = await response.json();
  challengeLog('info', 'Supabase', row ? 'Row returned' : 'No row returned', { table });
  return row;
}

async function readHostedQuestions(players, config) {
  try {
    if (config) {
      const { questions } = (await readPublishedRow(config, 'challenge_question_bank', {
        id: 'eq.current', select: 'questions',
      })) ?? {};
      validateQuestionBank(questions);
      validateChallengeUsers(players, questions.versions);
      challengeLog('info', 'App', 'Using questions from Supabase');
      return questions;
    }
  } catch {
    challengeLog('warn', 'Supabase', 'Question bank could not be read or validated');
  }
  challengeLog('info', 'App', 'Loading bundled questions');
  return readStaticConfig('questions.json');
}

async function readHostedProgress(config, session) {
  if (!session) return null;
  try {
    const row = await readPublishedRow(config, 'challenge_progress', {
      user_id: 'eq.' + session.user.id,
      select: 'revision,profiles',
    }, session.access_token);
    if (!row) return null;
    const { revision, profiles } = row;
    if (
      typeof revision !== 'string' || !revision ||
      !profiles || typeof profiles !== 'object' || Array.isArray(profiles) ||
      !Object.values(profiles).every(
        (profile) => profile && typeof profile === 'object' && !Array.isArray(profile),
      )
    ) {
      throw new Error('Invalid Supabase progress snapshot');
    }
    return { revision, profiles };
  } catch {
    challengeLog('warn', 'Supabase', 'Progress snapshot could not be read or validated');
    return null;
  }
}

function progressSessionKey(config) {
  return 'challenge-progress-session:' + config.url;
}

async function requestProgressSession(config, grant, credentials) {
  const endpoint = new URL('/auth/v1/token', config.url);
  endpoint.searchParams.set('grant_type', grant);
  const operation = grant === 'password' ? 'Sign in' : 'Refresh session';
  const response = await fetchSupabase(operation, endpoint, {
    method: 'POST',
    headers: { apikey: config.publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Supabase Auth HTTP ' + response.status);
  const { user, access_token, refresh_token, expires_at, expires_in } = await response.json();
  if (!user?.id || !access_token || !refresh_token) {
    throw new Error('Invalid Supabase session');
  }
  const session = {
    user: { id: user.id },
    access_token,
    refresh_token,
    expires_at: expires_at ?? Math.floor(Date.now() / 1000) + expires_in,
  };
  sessionStorage.setItem(progressSessionKey(config), JSON.stringify(session));
  challengeLog('info', 'Supabase', 'Session saved in browser', { operation });
  return session;
}

async function readProgressSession(config) {
  if (config?.loadProgress !== true) return null;
  try {
    const session = JSON.parse(sessionStorage.getItem(progressSessionKey(config)));
    if (!session) return null;
    if (session.expires_at * 1000 > Date.now() + 30000) return session;
    return await requestProgressSession(config, 'refresh_token', {
      refresh_token: session.refresh_token,
    });
  } catch {
    challengeLog('warn', 'Supabase', 'Saved session could not be read or refreshed');
    return null;
  }
}

function renderProgressLogin(config, session) {
  if (config?.loadProgress !== true) return;
  const panel = document.getElementById('progressAccount');
  const form = panel.querySelector('form');
  const signOut = document.getElementById('progressSignOut');
  const status = document.getElementById('progressStatus');
  panel.hidden = false;
  form.hidden = Boolean(session);
  signOut.hidden = !session;
  if (session) {
    status.textContent = publishedChallengeProgress
      ? 'Supabase-Spielstand geladen.'
      : 'Kein Supabase-Spielstand verfügbar. Dieser Browser wird verwendet.';
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fields = new FormData(form);
    const button = form.querySelector('button');
    button.disabled = true;
    challengeLog('info', 'Activity', 'Sign-in submitted');
    status.textContent = 'Anmeldung läuft …';
    try {
      await requestProgressSession(config, 'password', {
        email: fields.get('email').trim(),
        password: fields.get('password'),
      });
      location.reload();
    } catch {
      challengeLog('warn', 'Activity', 'Sign-in failed');
      status.textContent = 'Anmeldung fehlgeschlagen. Bitte prüfe deine Zugangsdaten und Verbindung.';
      button.disabled = false;
    } finally {
      form.elements.password.value = '';
    }
  });
  signOut.addEventListener('click', () => {
    sessionStorage.removeItem(progressSessionKey(config));
    challengeLog('info', 'Activity', 'Signed out');
    location.reload();
  });
}

let publishedChallengeProgress = null;
let progressStorageKey = 'zb-challenge-v2';

/**
 * Load the hosted configuration or the generated copy when opened from disk.
 */
async function readChallengeConfig() {
  challengeLog('info', 'App', 'Startup began');
  if (questionBankAsset.protocol === 'file:') {
    challengeLog('info', 'App', 'Loading offline question bank');
    await loadQuestionBankScript('questions.offline.js');
    return offlineChallengeConfig;
  }
  const [players, config] = await Promise.all([
    readStaticConfig('users.json'),
    readSupabaseConfig(),
  ]);
  const [questions, { session, progress }] = await Promise.all([
    readHostedQuestions(players, config),
    readProgressSession(config).then(async (session) => ({
      session,
      progress: await readHostedProgress(config, session),
    })),
  ]);
  return { questions, players, progress, config, session };
}

const challengeDomReady = new Promise((resolve) => {
  document.addEventListener('DOMContentLoaded', resolve, { once: true });
});

// Validate before loading the ordered classic scripts. Each script can use
// globals set by earlier scripts and the picker stays disabled until startup.
Promise.all([readChallengeConfig(), challengeDomReady])
  .then(async ([{ questions, players, progress, config, session }]) => {
    validateQuestionBank(questions);
    validateChallengeUsers(players, questions.versions);
    questionBank = questions;
    challengeUsers = new Map(players.users.map((user) => [user.id, user]));
    publishedChallengeProgress = progress ?? null;
    if (session) progressStorageKey += ':' + config.url + ':' + session.user.id;
    for (const name of [
      'challenge.js',
      'clock.js',
      'parent-report.js',
      'progress-backup.js',
      'money-journey.js',
      'extra-trophies.js',
    ]) {
      await loadQuestionBankScript(name);
    }
    renderPlayerPicker();
    renderProgressLogin(config, session);
    document.querySelector('main').inert = false;
    document.getElementById('questionBankStatus').hidden = true;
    challengeLog('info', 'App', 'Startup complete');
  })
  .catch(() => {
    challengeLog('error', 'App', 'Startup failed');
    challengeDomReady.then(() => {
      document.getElementById('questionBankStatus').textContent =
        'Die Spieler oder Fragen konnten nicht geladen werden. Bitte lade die Seite neu.';
    });
  });
