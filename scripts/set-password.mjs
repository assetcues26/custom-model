// Usage: npm run set-password
// Asks for the UI password and saves only a hash of it in src/config/access.js.
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const ITERATIONS = 600000; // must match src/utils/access.js
const MIN_LENGTH = 10;
const target = fileURLToPath(new URL('../src/config/access.js', import.meta.url));

function fail(message) {
  console.error(`${message} Nothing was changed.`);
  process.exit(1);
}

/** Reads one line without showing it. */
function askHidden(question) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    let value = '';
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u0003') {
          stdin.setRawMode(false);
          stdout.write('\n');
          fail('Cancelled.');
        } else if (char === '\u007f' || char === '\b') {
          value = [...value].slice(0, -1).join('');
        } else if (char >= ' ') {
          value += char;
        }
      }
    };
    stdin.on('data', onData);
  });
}

async function readPasswords() {
  if (process.stdin.isTTY) {
    console.log('Nothing appears while you type. That is normal.');
    return [await askHidden('New password: '), await askHidden('Type it again: ')];
  }
  const lines = [];
  for await (const line of createInterface({ input: process.stdin })) lines.push(line);
  return lines;
}

const [password = '', again = ''] = await readPasswords();
if (password !== again) fail('The two passwords are different.');
if (password.length < MIN_LENGTH) fail(`Use at least ${MIN_LENGTH} characters.`);

const salt = randomBytes(16).toString('hex');
const hash = pbkdf2Sync(password.normalize('NFC'), salt, ITERATIONS, 32, 'sha256').toString('hex');
writeFileSync(
  target,
  `// Written by "npm run set-password". Holds only a scrambled (hashed) password, never the password itself.
// This is a soft lock: it keeps casual visitors out, but it is not real security.
export const ACCESS_SALT = '${salt}';
export const ACCESS_HASH = '${hash}';
`,
);
console.log('Password saved (as a hash only).');
