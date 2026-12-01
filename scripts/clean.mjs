import { readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const targets = ['dist', 'frontend/dist', 'frontend/node_modules/.cache'];

function remove(target) {
  try {
    rmSync(target, { recursive: true, force: true });
    console.log(`removed ${target}`);
  } catch {
    // already gone or locked; ignore
  }
}

for (const target of targets) {
  remove(target);
}

function removePycache(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry === 'node_modules' || entry === '.git') continue;

    const full = join(dir, entry);
    let stat;
    try {
      stat = statSync(full);
    } catch {
      continue;
    }

    if (stat.isDirectory()) {
      if (entry === '__pycache__') {
        remove(full);
      } else {
        removePycache(full);
      }
    }
  }
}

removePycache('.');
