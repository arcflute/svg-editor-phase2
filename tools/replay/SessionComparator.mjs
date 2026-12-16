import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { ByteDiff } from './ByteDiff.mjs';

function canonicalizePath(targetPath) {
  let current = resolve(targetPath);
  const trailing = [];
  while (true) {
    try {
      const real = realpathSync.native(current);
      return trailing.length === 0 ? real : join(real, ...trailing.reverse());
    } catch {
      const parent = dirname(current);
      if (parent === current) return resolve(targetPath);
      trailing.push(basename(current));
      current = parent;
    }
  }
}

export function isPathInsideOrEqual(candidatePath, basePath) {
  const candidate = canonicalizePath(candidatePath);
  const base = canonicalizePath(basePath);
  const rel = relative(base, candidate);
  return rel === '' || (!rel.startsWith(`..${sep}`) && rel !== '..' && !isAbsolute(rel));
}

export function splitCommandLine(commandLine) {
  if (typeof commandLine !== 'string') throw new TypeError('command line must be a string');
  const tokens = [];
  let cursor = 0;

  while (cursor < commandLine.length) {
    while (cursor < commandLine.length && /\s/u.test(commandLine[cursor])) cursor++;
    if (cursor >= commandLine.length) break;

    let current = '';
    while (cursor < commandLine.length && !/\s/u.test(commandLine[cursor])) {
      const ch = commandLine[cursor];
      if (ch === "'") {
        cursor++;
        let closed = false;
        while (cursor < commandLine.length) {
          if (commandLine[cursor] === "'") {
            cursor++;
            closed = true;
            break;
          }
          current += commandLine[cursor++];
        }
        if (!closed) throw new SyntaxError('unterminated single quote in command');
      } else if (ch === '"') {
        cursor++;
        let closed = false;
        while (cursor < commandLine.length) {
          const inner = commandLine[cursor++];
          if (inner === '"') {
            closed = true;
            break;
          }
          if (inner === '\\') {
            if (cursor >= commandLine.length) throw new SyntaxError('unterminated escape in command');
            const next = commandLine[cursor++];
            current += next === '"' || next === '\\' ? next : `\\${next}`;
          } else {
            current += inner;
          }
        }
        if (!closed) throw new SyntaxError('unterminated double quote in command');
      } else if (ch === '\\') {
        cursor++;
        if (cursor >= commandLine.length) throw new SyntaxError('trailing backslash in command');
        current += commandLine[cursor++];
      } else {
        current += commandLine[cursor++];
      }
    }
    tokens.push(current);
  }

  if (tokens.length === 0) throw new Error('command must not be empty');
  return Object.freeze(tokens);
}

function assertDirectory(dirPath, label) {
  let stats;
  try {
    stats = statSync(dirPath);
  } catch {
    throw new Error(`${label} does not exist: ${dirPath}`);
  }
  if (!stats.isDirectory()) {
    throw new Error(`${label} is not a directory: ${dirPath}`);
  }
}

function normalizeCommand(cmd, label) {
  if (!Array.isArray(cmd) || cmd.length === 0 || cmd.some(part => typeof part !== 'string') || cmd[0].length === 0) {
    throw new Error(`${label} must be a non-empty array of command strings`);
  }
  return [...cmd];
}

function runCommand(argv, cwd, inputBuffer, timeoutMs) {
  const result = spawnSync(argv[0], argv.slice(1), {
    cwd,
    input: inputBuffer,
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  return Object.freeze({
    argv: Object.freeze([...argv]),
    cwd,
    status: result.status,
    signal: result.signal,
    error: result.error ? result.error.message : null,
    stdout: Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from(result.stdout ?? ''),
    stderr: Buffer.isBuffer(result.stderr) ? result.stderr : Buffer.from(result.stderr ?? ''),
  });
}

/** Runs two black-box commands with identical input and checks raw exit status, stdout, and stderr bytes. */
export class SessionComparator {
  compare(options) {
    const argvA = normalizeCommand(options.cmdA, 'cmdA');
    const argvB = normalizeCommand(options.cmdB, 'cmdB');
    const timeoutMs = options.timeoutMs ?? 15_000;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new Error('timeoutMs must be a positive finite number');
    }

    const inputBuffer = Buffer.isBuffer(options.input)
      ? options.input
      : Buffer.from(options.input ?? '', 'utf8');

    const baseCwd = resolve(options.cwd ?? process.cwd());
    const fixtureDir = options.fixtureDir !== undefined ? resolve(options.fixtureDir) : undefined;
    if (fixtureDir !== undefined) {
      assertDirectory(fixtureDir, 'fixtureDir');
    } else {
      assertDirectory(baseCwd, 'cwd');
    }

    const tempWorkDirs = [];
    let workA = baseCwd;
    let workB = baseCwd;

    try {
      if (fixtureDir !== undefined) {
        workA = mkdtempSync(join(tmpdir(), 'svg-replay-work-a-'));
        workB = mkdtempSync(join(tmpdir(), 'svg-replay-work-b-'));
        tempWorkDirs.push(workA, workB);
        cpSync(fixtureDir, workA, { recursive: true });
        cpSync(fixtureDir, workB, { recursive: true });
      }

      let logDir;
      if (options.logDir !== undefined) {
        logDir = resolve(options.logDir);
        if (isPathInsideOrEqual(logDir, baseCwd) ||
            (fixtureDir !== undefined && isPathInsideOrEqual(logDir, fixtureDir)) ||
            isPathInsideOrEqual(logDir, workA) ||
            isPathInsideOrEqual(logDir, workB)) {
          const err = new Error(`log directory must be outside cwd: ${logDir}`);
          err.code = 'INVALID_LOG_DIR';
          throw err;
        }
        mkdirSync(logDir, { recursive: true });
      } else {
        logDir = mkdtempSync(join(tmpdir(), 'svg-replay-logs-'));
      }

      const runA = runCommand(argvA, workA, inputBuffer, timeoutMs);
      const runB = runCommand(argvB, workB, inputBuffer, timeoutMs);

      writeFileSync(join(logDir, 'a.stdout.bin'), runA.stdout);
      writeFileSync(join(logDir, 'b.stdout.bin'), runB.stdout);
      writeFileSync(join(logDir, 'a.stderr.bin'), runA.stderr);
      writeFileSync(join(logDir, 'b.stderr.bin'), runB.stderr);

      const stdoutDiff = ByteDiff.compare(runA.stdout, runB.stdout, 'stdout');
      const stderrDiff = ByteDiff.compare(runA.stderr, runB.stderr, 'stderr');
      const statusEqual = runA.status === runB.status;
      const signalEqual = runA.signal === runB.signal;
      const spawnFailed = runA.error !== null || runB.error !== null;
      const equal = !spawnFailed && statusEqual && signalEqual && stdoutDiff.equal && stderrDiff.equal;
      const exitCode = spawnFailed ? 2 : (equal ? 0 : 1);

      const report = Object.freeze({
        exitCode,
        equal,
        spawnFailed,
        statusEqual,
        signalEqual,
        logDir,
        inputLength: inputBuffer.length,
        a: Object.freeze({
          argv: runA.argv,
          cwd: runA.cwd,
          status: runA.status,
          signal: runA.signal,
          error: runA.error,
        }),
        b: Object.freeze({
          argv: runB.argv,
          cwd: runB.cwd,
          status: runB.status,
          signal: runB.signal,
          error: runB.error,
        }),
        stdoutDiff,
        stderrDiff,
      });

      writeFileSync(join(logDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
      return report;
    } finally {
      if (options.keepTemp !== true) {
        for (const dir of tempWorkDirs) {
          rmSync(dir, { recursive: true, force: true });
        }
      }
    }
  }
}
