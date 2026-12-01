import { spawn } from 'node:child_process';

const services = [
  {
    name: 'backend',
    color: '\x1b[36m',
    command: 'python',
    args: [
      '-m',
      'uvicorn',
      'app.main:app',
      '--app-dir',
      'backend',
      '--host',
      '0.0.0.0',
      '--port',
      '8000',
    ],
  },
  {
    name: 'frontend',
    color: '\x1b[35m',
    command: 'npm',
    args: ['--prefix', 'frontend', 'run', 'dev'],
  },
];

const children = [];

function log(name, color, data) {
  const label = `${color}[${name}]\x1b[0m`;
  for (const line of data.toString().split(/\r?\n/)) {
    if (line.trim()) process.stdout.write(`${label} ${line}\n`);
  }
}

for (const service of services) {
  const child = spawn(service.command, service.args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });

  child.stdout.on('data', (data) => log(service.name, service.color, data));
  child.stderr.on('data', (data) => log(service.name, service.color, data));
  child.on('exit', (code) => log(service.name, service.color, `exited with code ${code}`));

  children.push(child);
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
