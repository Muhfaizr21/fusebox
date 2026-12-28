#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmBin = isWin ? 'npm.cmd' : 'npm';
const includeLanding = !process.argv.includes('--no-landing');

const colors = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

function prefixPipe(stream, label, color, target) {
  let buf = '';
  stream.on('data', (chunk) => {
    buf += chunk.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? '';
    for (const line of lines) {
      if (line.length > 0) {
        target.write(`${color}[${label}]${colors.reset} ${line}\n`);
      }
    }
  });
  stream.on('end', () => {
    if (buf.length > 0) {
      target.write(`${color}[${label}]${colors.reset} ${buf}\n`);
    }
  });
}

function runOnce(cmd, args, cwd, label, color) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    prefixPipe(child.stdout, label, color, process.stdout);
    prefixPipe(child.stderr, label, color, process.stderr);
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} exited with code ${code}`));
    });
  });
}

// Ensure embedded dashboard assets exist before running `go run` (fresh clone safety)
async function ensureWebDist() {
  const distIndex = path.join(rootDir, 'web', 'dist', 'index.html');
  if (!existsSync(distIndex)) {
    console.log(`${colors.yellow}[setup]${colors.reset} Building web/dist for go:embed...`);
    await runOnce(npmBin, ['run', 'build'], path.join(rootDir, 'web'), 'setup', colors.yellow);
  }
}

async function ensureNodeModules(dirName) {
  const nm = path.join(rootDir, dirName, 'node_modules');
  if (!existsSync(nm)) {
    console.log(`${colors.yellow}[setup]${colors.reset} Installing dependencies in ${dirName}/...`);
    await runOnce(
      npmBin,
      ['install', '--no-audit', '--no-fund'],
      path.join(rootDir, dirName),
      `setup:${dirName}`,
      colors.yellow,
    );
  }
}

const services = [
  {
    name: 'backend',
    color: colors.red,
    cmd: 'go',
    args: ['run', './cmd/fusebox', 'start'],
    cwd: rootDir,
  },
  {
    name: 'console',
    color: colors.green,
    cmd: npmBin,
    args: ['run', 'dev'],
    cwd: path.join(rootDir, 'web'),
  },
  ...(includeLanding
    ? [
        {
          name: 'landing',
          color: colors.cyan,
          cmd: npmBin,
          args: ['run', 'dev'],
          cwd: path.join(rootDir, 'frontend'),
        },
      ]
    : []),
];

const children = [];
let shuttingDown = false;

function killChildTree(child, signal) {
  if (!child || child.exitCode !== null || child.killed) return;
  try {
    if (isWin) {
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    } else {
      // Negative PID signals the entire detached process group (catches `go run` child binary & vite)
      process.kill(-child.pid, signal);
    }
  } catch {
    try {
      child.kill(signal);
    } catch {
      // already exited
    }
  }
}

function shutdown(signal = 'SIGTERM') {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${colors.dim}Stopping all fusebox dev services (${signal})...${colors.reset}`);
  for (const child of children) {
    killChildTree(child, signal);
  }
  const forceTimer = setTimeout(() => {
    for (const child of children) {
      killChildTree(child, 'SIGKILL');
    }
    process.exit(0);
  }, 4000);
  forceTimer.unref();

  let remaining = children.filter((c) => c.exitCode === null).length;
  if (remaining === 0) {
    process.exit(0);
  }
  for (const child of children) {
    if (child.exitCode === null) {
      child.once('exit', () => {
        remaining -= 1;
        if (remaining <= 0) {
          clearTimeout(forceTimer);
          process.exit(0);
        }
      });
    }
  }
}

async function main() {
  await ensureNodeModules('web');
  await ensureWebDist();
  if (includeLanding) {
    await ensureNodeModules('frontend');
  }

  console.log('\nfusebox dev stack starting:');
  console.log(`  ${colors.red}Backend + Proxy${colors.reset} : http://127.0.0.1:8080  (console w/ auto-auth: http://127.0.0.1:8080/ui/)`);
  console.log(`  ${colors.green}Console HMR${colors.reset}     : http://localhost:5173/ui/  (token: .fusebox/admin.token)`);
  if (includeLanding) {
    console.log(`  ${colors.cyan}Landing & Docs${colors.reset}  : http://localhost:5174`);
  }
  console.log(`${colors.dim}Press Ctrl+C to stop all services cleanly.${colors.reset}\n`);

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  for (const svc of services) {
    const child = spawn(svc.cmd, svc.args, {
      cwd: svc.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: !isWin,
      env: process.env,
    });
    children.push(child);
    prefixPipe(child.stdout, svc.name, svc.color, process.stdout);
    prefixPipe(child.stderr, svc.name, svc.color, process.stderr);

    child.on('error', (err) => {
      console.error(`${svc.color}[${svc.name}]${colors.reset} failed to start: ${err.message}`);
    });
    child.on('exit', (code, sig) => {
      if (!shuttingDown && code !== 0 && code !== null) {
        console.error(
          `${svc.color}[${svc.name}]${colors.reset} exited unexpectedly (code=${code}, signal=${sig ?? 'none'})`,
        );
      }
    });
  }
}

main().catch((err) => {
  console.error(`dev launcher error: ${err.message}`);
  process.exit(1);
});
