#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { argv, stdin, stdout, stderr } from 'node:process';
import { SessionComparator, splitCommandLine } from './SessionComparator.mjs';

function usage() {
  return [
    'Usage: node tools/replay/compare.mjs --cmd-a <cmd> --cmd-b <cmd> [options]',
    '',
    'Options:',
    '  --cmd-a <command>         Command A string (or use --cmd-a-json)',
    '  --cmd-a-json <json-array> Command A argv JSON array',
    '  --cmd-b <command>         Command B string (or use --cmd-b-json)',
    '  --cmd-b-json <json-array> Command B argv JSON array',
    '  --input <file>            Session input file path (defaults to stdin unless --empty-input)',
    '  --empty-input             Send 0-byte stdin instead of reading fd 0',
    '  --cwd <dir>               Working directory for both runs',
    '  --fixture-dir <dir>       Copy fixture directory into isolated temp workdirs per run',
    '  --log-dir <dir>           External log directory (must be outside cwd)',
    '  --timeout <ms>            Per-command timeout in ms (default 15000)',
    '  --json                    Print JSON comparison report',
    '  --help                    Show help',
  ].join('\n');
}

function takeValue(args, index, flag) {
  if (index + 1 >= args.length) throw new Error(`missing value for ${flag}`);
  return args[index + 1];
}

function parseJsonArgv(raw, flag) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`invalid JSON for ${flag}`);
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.some(item => typeof item !== 'string')) {
    throw new Error(`${flag} must be a non-empty JSON string array`);
  }
  return parsed;
}

function parseArgs(rawArgs) {
  let cmdA;
  let cmdB;
  let inputFile;
  let emptyInput = false;
  let cwd;
  let fixtureDir;
  let logDir;
  let timeoutMs;
  let json = false;
  let help = false;

  for (let i = 0; i < rawArgs.length; i++) {
    const flag = rawArgs[i];
    switch (flag) {
      case '--help':
      case '-h':
        help = true;
        break;
      case '--cmd-a':
        cmdA = splitCommandLine(takeValue(rawArgs, i++, flag));
        break;
      case '--cmd-a-json':
        cmdA = parseJsonArgv(takeValue(rawArgs, i++, flag), flag);
        break;
      case '--cmd-b':
        cmdB = splitCommandLine(takeValue(rawArgs, i++, flag));
        break;
      case '--cmd-b-json':
        cmdB = parseJsonArgv(takeValue(rawArgs, i++, flag), flag);
        break;
      case '--input':
        inputFile = takeValue(rawArgs, i++, flag);
        break;
      case '--empty-input':
        emptyInput = true;
        break;
      case '--cwd':
        cwd = takeValue(rawArgs, i++, flag);
        break;
      case '--fixture-dir':
        fixtureDir = takeValue(rawArgs, i++, flag);
        break;
      case '--log-dir':
        logDir = takeValue(rawArgs, i++, flag);
        break;
      case '--timeout': {
        const rawTimeout = takeValue(rawArgs, i++, flag);
        const parsedTimeout = Number(rawTimeout);
        if (!Number.isFinite(parsedTimeout) || parsedTimeout <= 0) {
          throw new Error(`invalid timeout: ${rawTimeout}`);
        }
        timeoutMs = parsedTimeout;
        break;
      }
      case '--json':
        json = true;
        break;
      default:
        throw new Error(`unknown option: ${flag}`);
    }
  }

  return { cmdA, cmdB, inputFile, emptyInput, cwd, fixtureDir, logDir, timeoutMs, json, help };
}

function formatStreamMismatch(diff) {
  if (diff.equal) {
    return `${diff.stream}: MATCH (${diff.leftLength} bytes, sha256=${diff.leftSha256})`;
  }
  const m = diff.mismatch;
  return [
    `${diff.stream}: MISMATCH (${diff.leftLength} vs ${diff.rightLength} bytes)`,
    `  first diff at byte offset ${m.offset} (line ${m.line}, col ${m.column}): ${m.leftByte} vs ${m.rightByte}`,
    `  left : ${m.leftSnippet}`,
    `  right: ${m.rightSnippet}`,
  ].join('\n');
}

function formatTextReport(report) {
  const lines = [
    `result: ${report.equal ? 'MATCH' : (report.spawnFailed ? 'EXECUTION_ERROR' : 'MISMATCH')}`,
    `logDir: ${report.logDir}`,
    `status: ${report.a.status} vs ${report.b.status} (signal: ${report.a.signal ?? 'none'} vs ${report.b.signal ?? 'none'})`,
    formatStreamMismatch(report.stdoutDiff),
    formatStreamMismatch(report.stderrDiff),
  ];
  if (report.a.error) lines.push(`cmdA error: ${report.a.error}`);
  if (report.b.error) lines.push(`cmdB error: ${report.b.error}`);
  return `${lines.join('\n')}\n`;
}

function main() {
  const options = parseArgs(argv.slice(2));
  if (options.help) {
    stdout.write(`${usage()}\n`);
    return;
  }
  if (!options.cmdA || !options.cmdB) {
    throw new Error('both --cmd-a and --cmd-b are required');
  }
  const inputBuffer = options.inputFile !== undefined
    ? readFileSync(options.inputFile)
    : (options.emptyInput || stdin.isTTY ? Buffer.alloc(0) : readFileSync(0));

  const comparator = new SessionComparator();
  const report = comparator.compare({
    cmdA: options.cmdA,
    cmdB: options.cmdB,
    input: inputBuffer,
    cwd: options.cwd,
    fixtureDir: options.fixtureDir,
    logDir: options.logDir,
    timeoutMs: options.timeoutMs,
  });

  stdout.write(options.json ? `${JSON.stringify(report, null, 2)}\n` : formatTextReport(report));
  process.exitCode = report.exitCode;
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  stderr.write(`error: ${message}\n`);
  process.exitCode = 2;
}
