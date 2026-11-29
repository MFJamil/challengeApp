'use strict';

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
 * Scores and checkpoints live in browser storage under zb-challenge-v2.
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
    script.onerror = () => reject(new Error('Could not load ' + name));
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

/**
 * Load the hosted JSON files in parallel or the generated configuration when
 * opened from disk.
 */
async function readChallengeConfig() {
  if (questionBankAsset.protocol === 'file:') {
    await loadQuestionBankScript('questions.offline.js');
    return offlineChallengeConfig;
  }
  const [questions, players] = await Promise.all([
    readStaticConfig('questions.json'),
    readStaticConfig('users.json'),
  ]);
  return { questions, players };
}

const challengeDomReady = new Promise((resolve) => {
  document.addEventListener('DOMContentLoaded', resolve, { once: true });
});

// Validate before loading the ordered classic scripts. Each script can use
// globals set by earlier scripts and the picker stays disabled until startup.
Promise.all([readChallengeConfig(), challengeDomReady])
  .then(async ([{ questions, players }]) => {
    validateQuestionBank(questions);
    validateChallengeUsers(players, questions.versions);
    questionBank = questions;
    challengeUsers = new Map(players.users.map((user) => [user.id, user]));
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
    document.querySelector('main').inert = false;
    document.getElementById('questionBankStatus').hidden = true;
  })
  .catch((error) => {
    console.error(error);
    challengeDomReady.then(() => {
      document.getElementById('questionBankStatus').textContent =
        'Die Spieler oder Fragen konnten nicht geladen werden. Bitte lade die Seite neu.';
    });
  });
