import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const compareScript = fileURLToPath(new URL('../../../tools/replay/compare.mjs', import.meta.url));
const tsxLoaderUrl = new URL('../../../node_modules/tsx/dist/loader.mjs', import.meta.url).href;
const mainEntry = fileURLToPath(new URL('../../../src/bootstrap/main.ts', import.meta.url));

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function createTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function runComparator(args: readonly string[]) {
  return spawnSync(process.execPath, [compareScript, ...args], {
    encoding: 'utf8',
    timeout: 15_000,
  });
}

describe('Black-box byte comparator in tools/replay (C05)', () => {
  it('exits 0 on byte-identical fake entrypoints and keeps logs outside cwd', () => {
    const workDir = createTempDir('replay-vitest-work-');
    const logDir = createTempDir('replay-vitest-logs-');
    const inputPath = join(createTempDir('replay-vitest-in-'), 'input.txt');
    writeFileSync(join(workDir, 'sample.svg'), '<svg/>');
    writeFileSync(inputPath, 'ping\n');

    const cmd = JSON.stringify([
      process.execPath,
      '--input-type=module',
      '-e',
      "import { readdirSync, readFileSync } from 'node:fs'; process.stdout.write(readFileSync(0, 'utf8') + readdirSync('.').join(','));",
    ]);

    const result = runComparator([
      '--cmd-a-json', cmd,
      '--cmd-b-json', cmd,
      '--input', inputPath,
      '--cwd', workDir,
      '--log-dir', logDir,
      '--json',
    ]);

    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout) as {
      readonly equal: boolean;
      readonly stdoutDiff: { readonly equal: boolean };
      readonly stderrDiff: { readonly equal: boolean };
    };
    expect(report.equal).toBe(true);
    expect(report.stdoutDiff.equal).toBe(true);
    expect(report.stderrDiff.equal).toBe(true);
    expect(readdirSync(workDir)).toEqual(['sample.svg']);
    expect(existsSync(join(logDir, 'report.json'))).toBe(true);
  });

  it('exits 1 on a single-space stdout difference and reports the exact byte offset', () => {
    const workDir = createTempDir('replay-space-work-');
    const logDir = createTempDir('replay-space-logs-');

    const cmdA = JSON.stringify([process.execPath, '-e', "process.stdout.write('[FILE] demo.svg\\n');"]);
    const cmdB = JSON.stringify([process.execPath, '-e', "process.stdout.write('[FILE]  demo.svg\\n');"]);

    const result = runComparator([
      '--cmd-a-json', cmdA,
      '--cmd-b-json', cmdB,
      '--empty-input',
      '--cwd', workDir,
      '--log-dir', logDir,
      '--json',
    ]);

    expect(result.status).toBe(1);
    const report = JSON.parse(result.stdout) as {
      readonly equal: boolean;
      readonly stdoutDiff: {
        readonly equal: boolean;
        readonly mismatch: { readonly offset: number; readonly line: number; readonly column: number };
      };
    };
    expect(report.equal).toBe(false);
    expect(report.stdoutDiff.equal).toBe(false);
    expect(report.stdoutDiff.mismatch.offset).toBe(7);
    expect(report.stdoutDiff.mismatch.line).toBe(1);
    expect(report.stdoutDiff.mismatch.column).toBe(8);
  });

  it('exits 1 when exit status differs and exits 2 when logDir is inside cwd', () => {
    const workDir = createTempDir('replay-status-work-');
    const logDir = createTempDir('replay-status-logs-');

    const statusZero = JSON.stringify([process.execPath, '-e', "process.stdout.write('ok\\n'); process.exit(0);"]);
    const statusOne = JSON.stringify([process.execPath, '-e', "process.stdout.write('ok\\n'); process.exit(1);"]);

    const statusMismatch = runComparator([
      '--cmd-a-json', statusZero,
      '--cmd-b-json', statusOne,
      '--empty-input',
      '--cwd', workDir,
      '--log-dir', logDir,
      '--json',
    ]);
    expect(statusMismatch.status).toBe(1);
    const report = JSON.parse(statusMismatch.stdout) as {
      readonly statusEqual: boolean;
      readonly stdoutDiff: { readonly equal: boolean };
    };
    expect(report.statusEqual).toBe(false);
    expect(report.stdoutDiff.equal).toBe(true);

    const invalidLog = runComparator([
      '--cmd-a-json', statusZero,
      '--cmd-b-json', statusZero,
      '--empty-input',
      '--cwd', workDir,
      '--log-dir', join(workDir, 'inside'),
    ]);
    expect(invalidLog.status).toBe(2);
    expect(invalidLog.stderr).toContain('log directory must be outside cwd');
    expect(readdirSync(workDir)).toEqual([]);
  });

  it('compares real CLI entrypoints deterministically with matching stdout SHA-256', () => {
    const workDir = createTempDir('replay-real-work-');
    const logDir = createTempDir('replay-real-logs-');
    const inputPath = join(createTempDir('replay-real-in-'), 'session.txt');
    writeFileSync(inputPath, ['init', 'create rect r1 10 20 100 50 red', 'tree', 'undo', 'tree', 'redo', 'tree'].join('\n') + '\n');

    const realCli = JSON.stringify([process.execPath, '--import', tsxLoaderUrl, mainEntry]);
    const result = runComparator([
      '--cmd-a-json', realCli,
      '--cmd-b-json', realCli,
      '--input', inputPath,
      '--cwd', workDir,
      '--log-dir', logDir,
      '--json',
    ]);

    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout) as {
      readonly equal: boolean;
      readonly stdoutDiff: { readonly leftSha256: string; readonly rightSha256: string };
      readonly stderrDiff: { readonly leftLength: number };
    };
    expect(report.equal).toBe(true);
    expect(report.stderrDiff.leftLength).toBe(0);
    expect(report.stdoutDiff.leftSha256).toBe('011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334');
    expect(report.stdoutDiff.rightSha256).toBe(report.stdoutDiff.leftSha256);
  });
});
