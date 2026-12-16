import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const compareScript = fileURLToPath(new URL('../../../tools/replay/compare.mjs', import.meta.url));
const tsxLoaderUrl = new URL('../../../node_modules/tsx/dist/loader.mjs', import.meta.url).href;
const mainEntry = fileURLToPath(new URL('../../../src/bootstrap/main.ts', import.meta.url));
const harnessEntry = fileURLToPath(new URL('./replayHarness.ts', import.meta.url));
const sessionsRoot = fileURLToPath(new URL('../../../tools/replay/sessions/', import.meta.url));

const PHASE1_EXPECTED_STDOUT_SHA256 = 'bac2812f71d13d18d60fd5870f18b37a9214ebfddf53dd729997317302893da2';
const PHASE1_EXPECTED_STDERR_SHA256 = 'fafb518382996d2465b20b0cc5d08906277464707621725505b4368bf26f1f89';

const ALLOWED_SESSION_COMMANDS = new Set([
  'init', 'read', 'save', 'canvas', 'create', 'delete', 'move', 'scale', 'set',
  'group', 'ungroup', 'addto', 'front', 'back', 'tree', 'show', 'help', 'undo', 'redo',
  'stats', 'dir',
]);

const cleanupDirs: string[] = [];

afterEach(() => {
  for (const dir of cleanupDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function createTempLogDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  cleanupDirs.push(dir);
  return dir;
}

function runComparator(args: readonly string[]) {
  return spawnSync(process.execPath, [compareScript, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    timeout: 20_000,
  });
}

describe('Three replay session fixtures in tools/replay/sessions (C06)', () => {
  it('stores pure command/comment inputs separated from prompts, fixtures, and expected outputs', () => {
    const suiteNames = ['phase1-basic', 'box-workflow', 'new-commands'] as const;
    for (const suite of suiteNames) {
      const suiteDir = join(sessionsRoot, suite);
      const inputText = readFileSync(join(suiteDir, 'input.txt'), 'utf8');
      expect(inputText.length).toBeGreaterThan(0);
      expect(inputText).not.toMatch(/(?:^|\s)svg>/u);

      const commandLines = inputText
        .split(/\r?\n/u)
        .map(line => line.trim())
        .filter(line => line.length > 0 && !line.startsWith('#'));
      expect(commandLines.length).toBeGreaterThan(0);

      for (const line of commandLines) {
        const commandWord = line.split(/\s+/u)[0]!;
        expect(ALLOWED_SESSION_COMMANDS.has(commandWord)).toBe(true);
      }

      const entries = readdirSync(suiteDir);
      expect(entries).toContain('fixture');
      expect(entries).toContain('expected.md');
    }
  });

  it('matches final Phase 1 output byte-for-byte on phase1-basic when optional plugins are disabled', () => {
    const suiteDir = join(sessionsRoot, 'phase1-basic');
    const fixtureDir = join(suiteDir, 'fixture');
    const logDir = createTempLogDir('replay-c06-phase1-');

    const cmdMain = JSON.stringify([process.execPath, '--import', tsxLoaderUrl, mainEntry]);
    const cmdDisabledHarness = JSON.stringify([
      process.execPath, '--import', tsxLoaderUrl, harnessEntry, '--disable-plugins',
    ]);

    const result = runComparator([
      '--cmd-a-json', cmdMain,
      '--cmd-b-json', cmdDisabledHarness,
      '--input', join(suiteDir, 'input.txt'),
      '--fixture-dir', fixtureDir,
      '--log-dir', logDir,
      '--json',
    ]);

    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout) as {
      readonly equal: boolean;
      readonly a: { readonly status: number };
      readonly b: { readonly status: number };
      readonly stdoutDiff: { readonly equal: boolean; readonly leftSha256: string };
      readonly stderrDiff: { readonly equal: boolean; readonly leftSha256: string };
    };
    expect(report.equal).toBe(true);
    expect(report.a.status).toBe(0);
    expect(report.b.status).toBe(0);
    expect(report.stdoutDiff.equal).toBe(true);
    expect(report.stderrDiff.equal).toBe(true);
    expect(report.stdoutDiff.leftSha256).toBe(PHASE1_EXPECTED_STDOUT_SHA256);
    expect(report.stderrDiff.leftSha256).toBe(PHASE1_EXPECTED_STDERR_SHA256);

    const capturedStdout = readFileSync(join(logDir, 'a.stdout.bin'));
    const capturedStderr = readFileSync(join(logDir, 'a.stderr.bin'));
    expect(capturedStdout.equals(readFileSync(join(suiteDir, 'expected.stdout.txt')))).toBe(true);
    expect(capturedStderr.equals(readFileSync(join(suiteDir, 'expected.stderr.txt')))).toBe(true);
    expect(readdirSync(fixtureDir)).toEqual(['other.svg']);
  });

  it('exercises box-workflow with stub entrypoints and detects single-space tree label deltas', () => {
    const suiteDir = join(sessionsRoot, 'box-workflow');
    const inputPath = join(suiteDir, 'input.txt');
    const fixtureDir = join(suiteDir, 'fixture');

    const logMatch = createTempLogDir('replay-c06-box-match-');
    const stubOk = JSON.stringify([process.execPath, '-e', "process.stdout.write('g#n1 (box)\\n');"]);
    const matchRun = runComparator([
      '--cmd-a-json', stubOk,
      '--cmd-b-json', stubOk,
      '--input', inputPath,
      '--fixture-dir', fixtureDir,
      '--log-dir', logMatch,
      '--json',
    ]);
    expect(matchRun.status).toBe(0);

    const logDiff = createTempLogDir('replay-c06-box-diff-');
    const stubExtraSpace = JSON.stringify([process.execPath, '-e', "process.stdout.write('g#n1  (box)\\n');"]);
    const diffRun = runComparator([
      '--cmd-a-json', stubOk,
      '--cmd-b-json', stubExtraSpace,
      '--input', inputPath,
      '--fixture-dir', fixtureDir,
      '--log-dir', logDiff,
      '--json',
    ]);
    expect(diffRun.status).toBe(1);
    const diffReport = JSON.parse(diffRun.stdout) as {
      readonly equal: boolean;
      readonly stdoutDiff: {
        readonly mismatch: { readonly offset: number; readonly line: number; readonly column: number };
      };
    };
    expect(diffReport.equal).toBe(false);
    expect(diffReport.stdoutDiff.mismatch.offset).toBe(5);
    expect(diffReport.stdoutDiff.mismatch.line).toBe(1);
    expect(diffReport.stdoutDiff.mismatch.column).toBe(6);
  });

  it('replays new-commands with real stats/dir plugins, keeps fixture clean, and places auto logs outside cwd', () => {
    const suiteDir = join(sessionsRoot, 'new-commands');
    const inputPath = join(suiteDir, 'input.txt');
    const fixtureDir = join(suiteDir, 'fixture');
    const expectedEntries = ['.hidden-note', 'demo.svg', 'docs', 'plugins'];

    const cmdModeA = JSON.stringify([process.execPath, '--import', tsxLoaderUrl, harnessEntry, '--mode', 'a']);
    const cmdModeB = JSON.stringify([process.execPath, '--import', tsxLoaderUrl, harnessEntry, '--mode', 'b']);

    // Omit --log-dir and run directly with --cwd fixtureDir to prove logs go outside cwd and never pollute dir.
    const autoLogResult = runComparator([
      '--cmd-a-json', cmdModeA,
      '--cmd-b-json', cmdModeB,
      '--input', inputPath,
      '--cwd', fixtureDir,
      '--json',
    ]);

    expect(autoLogResult.status).toBe(0);
    const report = JSON.parse(autoLogResult.stdout) as {
      readonly equal: boolean;
      readonly logDir: string;
      readonly a: { readonly status: number };
      readonly b: { readonly status: number };
      readonly stdoutDiff: { readonly equal: boolean };
      readonly stderrDiff: { readonly equal: boolean };
    };
    cleanupDirs.push(report.logDir);

    expect(report.equal).toBe(true);
    expect(report.a.status).toBe(0);
    expect(report.b.status).toBe(0);
    expect(report.stdoutDiff.equal).toBe(true);
    expect(report.stderrDiff.equal).toBe(true);
    expect(readdirSync(fixtureDir).sort()).toEqual(expectedEntries);

    const outText = readFileSync(join(report.logDir, 'a.stdout.bin'), 'utf8');
    const errText = readFileSync(join(report.logDir, 'a.stderr.bin'), 'utf8');

    expect(errText).toBe("error: no document. use 'init' or 'read' first\n");
    expect(outText).toContain('  stats — show shape statistics');
    expect(outText).toContain('  dir — list current directory');

    const expectedDirBlock = [
      '[DIR]  docs',
      '[DIR]  plugins',
      '[FILE]  .hidden-note',
      '[FILE]  demo.svg',
    ].join('\n');
    expect(outText.split(expectedDirBlock).length - 1).toBe(3);

    const statsLines = outText
      .split(/\r?\n/u)
      .filter(line => line.includes('(total '));
    expect(statsLines).toEqual([
      'svg> (total 0, containers 0)',
      'svg> circle: 1  text: 1  rect: 2  (total 4, containers 2)',
      'svg> circle: 1  text: 1  rect: 1  (total 3, containers 2)',
      'svg> circle: 1  text: 1  rect: 2  (total 4, containers 2)',
      'svg> circle: 1  text: 1  rect: 1  (total 3, containers 2)',
      'svg> rect: 1  text: 1  circle: 1  (total 3, containers 1)',
    ]);
  });
});
