const fs = require('node:fs');
const path = require('node:path');

// Run this after editing either JSON file. The generated classic script lets
// browsers open the page from disk, where fetch cannot read the local files.
const dataDirectory = path.join(__dirname, '../bella-assets/data');
const questions = JSON.parse(
  fs.readFileSync(path.join(dataDirectory, 'questions.json'), 'utf8'),
);
const players = JSON.parse(
  fs.readFileSync(path.join(dataDirectory, 'users.json'), 'utf8'),
);
fs.writeFileSync(
  path.join(dataDirectory, 'questions.offline.js'),
  '// Generated from questions.json and users.json by sync-questions.cjs.\n' +
    'const offlineChallengeConfig = ' +
    JSON.stringify({ questions, players }, null, 2) +
    ';\n',
);
