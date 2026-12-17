import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ByteDiff } from './ByteDiff.mjs';
import { isPathInsideOrEqual, SessionComparator, splitCommandLine } from './SessionComparator.mjs';

const compareScript = fileURLToPath(new URL('./compare.mjs', import.meta.url));
const cleanupDirs = [];

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  cleanupDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of cleanupDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function nodeInlineCommand(source) {
  return [process.execPath, '--input-type=module', '-e', source];
}

test('ByteDiff detects single-space, trailing-space, and newline differences with exact byte offsets', () => {
  const same = ByteDiff.compare('[DIR]  docs\n', '[DIR]  docs\n', 'stdout');
  assert.equal(same.equal, true);
  assert.equal(same.mismatch, null);

  const spaceDiff = ByteDiff.compare('[FILE] demo.svg\n', '[FILE]  demo.svg\n', 'stdout');
  assert.equal(spaceDiff.equal, false);
  assert.equal(spaceDiff.mismatch.offset, 7);
  assert.equal(spaceDiff.mismatch.line, 1);
  assert.equal(spaceDiff.mismatch.column, 8);
  assert.equal(spaceDiff.mismatch.leftByte, '0x64');
  assert.equal(spaceDiff.mismatch.rightByte, '0x20');

  const secondSpace = ByteDiff.compare('a b\n', 'a  b\n', 'stdout');
  assert.equal(secondSpace.equal, false);
  assert.equal(secondSpace.mismatch.offset, 2);
  assert.equal(secondSpace.mismatch.leftByte, '0x62');
  assert.equal(secondSpace.mismatch.rightByte, '0x20');

  const trailingSpace = ByteDiff.compare('ok\n', 'ok \n', 'stdout');
  assert.equal(trailingSpace.equal, false);
  assert.equal(trailingSpace.mismatch.offset, 2);

  const crlfVsLf = ByteDiff.compare('line1\r\nline2\n', 'line1\nline2\n', 'stdout');
  assert.equal(crlfVsLf.equal, false);
  assert.equal(crlfVsLf.mismatch.offset, 5);
  assert.equal(crlfVsLf.mismatch.leftByte, '0x0d');
  assert.equal(crlfVsLf.mismatch.rightByte, '0x0a');
});

test('SessionComparator returns exitCode 0 on identical runs and writes logs outside cwd', () => {
  const workDir = makeTempDir('replay-work-');
  const logDir = makeTempDir('replay-logs-');
  writeFileSync(join(workDir, 'keep.txt'), 'fixed');

  const cmd = nodeInlineCommand("process.stdout.write('[DIR]  docs\\n'); process.stderr.write('');");
  const report = new SessionComparator().compare({
    cmdA: cmd,
    cmdB: cmd,
    cwd: workDir,
    logDir,
  });

  assert.equal(report.equal, true);
  assert.equal(report.exitCode, 0);
  assert.equal(report.statusEqual, true);
  assert.equal(report.stdoutDiff.equal, true);
  assert.equal(report.stderrDiff.equal, true);
  assert.deepEqual(readdirSync(workDir), ['keep.txt']);
  assert.equal(existsSync(join(logDir, 'report.json')), true);
  assert.equal(readFileSync(join(logDir, 'a.stdout.bin'), 'utf8'), '[DIR]  docs\n');
});

test('SessionComparator detects single-space stdout diff, stderr diff, and exit status mismatch', () => {
  const workDir = makeTempDir('replay-diff-work-');
  const logDir1 = makeTempDir('replay-diff-logs1-');
  const logDir2 = makeTempDir('replay-diff-logs2-');
  const logDir3 = makeTempDir('replay-diff-logs3-');
  const comparator = new SessionComparator();

  const stdoutDiffReport = comparator.compare({
    cmdA: nodeInlineCommand("process.stdout.write('[FILE] demo.svg\\n');"),
    cmdB: nodeInlineCommand("process.stdout.write('[FILE]  demo.svg\\n');"),
    cwd: workDir,
    logDir: logDir1,
  });
  assert.equal(stdoutDiffReport.equal, false);
  assert.equal(stdoutDiffReport.exitCode, 1);
  assert.equal(stdoutDiffReport.stdoutDiff.equal, false);
  assert.equal(stdoutDiffReport.stdoutDiff.mismatch.offset, 7);

  const stderrDiffReport = comparator.compare({
    cmdA: nodeInlineCommand("process.stderr.write('error: bad\\n');"),
    cmdB: nodeInlineCommand("process.stderr.write('error:  bad\\n');"),
    cwd: workDir,
    logDir: logDir2,
  });
  assert.equal(stderrDiffReport.equal, false);
  assert.equal(stderrDiffReport.exitCode, 1);
  assert.equal(stderrDiffReport.stderrDiff.equal, false);
  assert.equal(stderrDiffReport.stderrDiff.mismatch.offset, 7);

  const statusDiffReport = comparator.compare({
    cmdA: nodeInlineCommand("process.stdout.write('same\\n'); process.exitCode = 0;"),
    cmdB: nodeInlineCommand("process.stdout.write('same\\n'); process.exitCode = 1;"),
    cwd: workDir,
    logDir: logDir3,
  });
  assert.equal(statusDiffReport.equal, false);
  assert.equal(statusDiffReport.exitCode, 1);
  assert.equal(statusDiffReport.statusEqual, false);
  assert.equal(statusDiffReport.stdoutDiff.equal, true);
});

test('SessionComparator rejects logDir inside or equal to cwd and isolates fixtureDir writes', () => {
  const workDir = makeTempDir('replay-guard-work-');
  const fixtureDir = makeTempDir('replay-fixture-');
  const externalLogs = makeTempDir('replay-fixture-logs-');
  writeFileSync(join(fixtureDir, 'initial.svg'), '<svg/>');

  const comparator = new SessionComparator();
  assert.equal(isPathInsideOrEqual(join(workDir, 'logs'), workDir), true);
  assert.equal(isPathInsideOrEqual(externalLogs, workDir), false);

  assert.throws(
    () => comparator.compare({
      cmdA: nodeInlineCommand('process.exit(0)'),
      cmdB: nodeInlineCommand('process.exit(0)'),
      cwd: workDir,
      logDir: join(workDir, 'nested-logs'),
    }),
    { code: 'INVALID_LOG_DIR' },
  );
  assert.deepEqual(readdirSync(workDir), []);

  const isolatedReport = comparator.compare({
    cmdA: nodeInlineCommand("import { readdirSync, writeFileSync } from 'node:fs'; writeFileSync('only-a.svg', '<svg/>'); process.stdout.write(readdirSync('.').sort().join(','));"),
    cmdB: nodeInlineCommand("import { readdirSync } from 'node:fs'; process.stdout.write(readdirSync('.').sort().join(','));"),
    fixtureDir,
    logDir: externalLogs,
  });
  assert.equal(isolatedReport.equal, false);
  assert.equal(isolatedReport.exitCode, 1);
  assert.deepEqual(readdirSync(fixtureDir), ['initial.svg']);
});

test('compare.mjs CLI handles matching runs, single-space diffs, and invalid options cleanly', () => {
  const workDir = makeTempDir('replay-cli-work-');
  const logDirMatch = makeTempDir('replay-cli-logs-ok-');
  const logDirDiff = makeTempDir('replay-cli-logs-diff-');
  const inputFile = join(makeTempDir('replay-cli-in-'), 'session.txt');
  writeFileSync(inputFile, 'hello  world\n');

  const echoStdin = JSON.stringify([
    process.execPath,
    '--input-type=module',
    '-e',
    "import { readFileSync } from 'node:fs'; process.stdout.write(readFileSync(0));",
  ]);
  const spaceExtra = JSON.stringify([
    process.execPath,
    '--input-type=module',
    '-e',
    "import { readFileSync } from 'node:fs'; process.stdout.write(readFileSync(0).toString('utf8').replace('  ', ' '));",
  ]);

  const ok = spawnSync(process.execPath, [
    compareScript,
    '--cmd-a-json', echoStdin,
    '--cmd-b-json', echoStdin,
    '--input', inputFile,
    '--cwd', workDir,
    '--log-dir', logDirMatch,
    '--json',
  ], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  const okJson = JSON.parse(ok.stdout);
  assert.equal(okJson.equal, true);
  assert.deepEqual(readdirSync(workDir), []);

  const diff = spawnSync(process.execPath, [
    compareScript,
    '--cmd-a-json', echoStdin,
    '--cmd-b-json', spaceExtra,
    '--input', inputFile,
    '--cwd', workDir,
    '--log-dir', logDirDiff,
  ], { encoding: 'utf8' });
  assert.equal(diff.status, 1);
  assert.match(diff.stdout, /stdout: MISMATCH/);
  assert.match(diff.stdout, /byte offset 6/);

  const badLog = spawnSync(process.execPath, [
    compareScript,
    '--cmd-a-json', echoStdin,
    '--cmd-b-json', echoStdin,
    '--empty-input',
    '--cwd', workDir,
    '--log-dir', workDir,
  ], { encoding: 'utf8' });
  assert.equal(badLog.status, 2);
  assert.match(badLog.stderr, /log directory must be outside cwd/);

  assert.deepEqual(
    splitCommandLine('node dist/bootstrap/main.js --config "my plugins.config.json"'),
    ['node', 'dist/bootstrap/main.js', '--config', 'my plugins.config.json'],
  );
});
