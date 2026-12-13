const path = require('path');
const readline = require('readline');
const bcrypt = require('bcrypt');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const sequelize = require('../config/database');
const Staff = require('../models/Staff');

function askLine(promptText) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(promptText, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function askPassword(promptText) {
  if (!process.stdin.isTTY) {
    return askLine(promptText);
  }

  return new Promise((resolve) => {
    process.stdout.write(promptText);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let password = '';

    function cleanup() {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
    }

    function onData(chunk) {
      for (const ch of chunk) {
        if (ch === '\u0003') {
          cleanup();
          process.stdout.write('\nCancelled.\n');
          process.exit(1);
        }
        if (ch === '\r' || ch === '\n') {
          cleanup();
          process.stdout.write('\n');
          resolve(password);
          return;
        }
        if (ch === '\u0008' || ch === '\u007f') {
          if (password.length > 0) {
            password = password.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        if (ch >= ' ') {
          password += ch;
          process.stdout.write('*');
        }
      }
    }

    stdin.on('data', onData);
  });
}

async function createStaffUser() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();

    const rawUsername = await askLine('Enter staff username: ');
    const username = rawUsername.trim();
    if (!username) {
      console.error('Username cannot be empty.');
      process.exitCode = 1;
      return;
    }

    const existing = await Staff.findOne({ where: { username } });
    if (existing) {
      console.error(`Staff user "${username}" already exists.`);
      process.exitCode = 1;
      return;
    }

    const password = await askPassword('Enter staff password (min 6 characters): ');
    if (!password || password.length < 6) {
      console.error('Password must be at least 6 characters long.');
      process.exitCode = 1;
      return;
    }

    const confirmPassword = await askPassword('Confirm staff password: ');
    if (password !== confirmPassword) {
      console.error('Passwords do not match.');
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const staff = await Staff.create({ username, passwordHash });

    console.log(`Staff user "${staff.username}" created successfully (id: ${staff.id}).`);
  } catch (error) {
    console.error('Failed to create staff user:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

createStaffUser();
