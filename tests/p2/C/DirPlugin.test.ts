import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import type { CommandProvider } from '../../../src/application/CommandProvider.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { InputError } from '../../../src/application/InputError.js';
import { registerDefaultCommands } from '../../../src/application/defaultCommands.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { FileDocumentStore } from '../../../src/infrastructure/FileDocumentStore.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';
import dirPlugin, { type DirPluginOptions } from '../../../plugins/dir/src/index.js';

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

function setupEditor(options: {
  readonly enableDir?: boolean;
  readonly pluginOptions?: DirPluginOptions;
} = {}) {
  const factory = new ShapeFactory();
  const session = new EditorSession(factory, new FileDocumentStore(), new XmlSvgCodec(factory));
  const commands: CommandProvider[] = [];

  registerDefaultCommands((_name, provider) => {
    commands.push(provider);
  }, session, factory);

  if (options.enableDir !== false) {
    dirPlugin.activate({
      register(category, name, implementation) {
        expect(category).toBe('commands');
        expect(name).toBe('dir');
        commands.push(implementation);
      },
    }, options.pluginOptions);
  }

  const dispatcher = new CommandDispatcher(session, factory, commands);
  const tokenizer = new Tokenizer();
  const run = (line: string) => dispatcher.execute(tokenizer.tokenize(line));
  return { session, dispatcher, run };
}

describe('dir command plugin integration (C04)', () => {
  it('declares commands: ["dir"] in package.json and updates help dynamically when enabled or disabled', () => {
    const manifest = JSON.parse(
      readFileSync(new URL('../../../plugins/dir/package.json', import.meta.url), 'utf8'),
    ) as { readonly contributes?: { readonly commands?: readonly string[] } };
    expect(manifest.contributes).toEqual({ commands: ['dir'] });

    const enabled = setupEditor({ enableDir: true });
    expect(enabled.dispatcher.has('dir')).toBe(true);
    expect(enabled.run('help')).toContain('  dir — list current directory');

    const disabled = setupEditor({ enableDir: false });
    expect(disabled.dispatcher.has('dir')).toBe(false);
    expect(disabled.run('help').some(line => line.includes('  dir '))).toBe(false);
    expect(() => disabled.run('dir')).toThrow(new InputError('unknown command: dir'));
  });

  it('runs without an initialized SVG document and ignores read/save directory changes', () => {
    const workDir = createTempDir('svg-dir-work-');
    const svgDir = createTempDir('svg-dir-docs-');
    mkdirSync(join(workDir, 'plugins'));
    mkdirSync(join(workDir, 'docs'));
    writeFileSync(join(workDir, 'package.json'), '{}');
    writeFileSync(join(workDir, 'demo.svg'), '<svg/>');

    const { run, session } = setupEditor({ pluginOptions: { cwd: workDir } });
    const expectedListing = [
      '[DIR]  docs',
      '[DIR]  plugins',
      '[FILE]  demo.svg',
      '[FILE]  package.json',
    ];

    expect(run('dir')).toEqual(expectedListing);

    const savedPath = join(svgDir, 'saved.svg');
    expect(run('init 400 300')).toEqual(['canvas 400x300 created']);
    expect(run('create rect r1 10 20 30 40 red')).toEqual(['rect#r1 created']);
    expect(run(`save "${savedPath}"`)).toEqual([`saved to ${savedPath} (1 elements)`]);
    expect(run(`read "${savedPath}"`)).toEqual([`read ${savedPath} (1 elements)`]);

    expect(run('dir')).toEqual(expectedListing);
    expect(session.readDefaultPath()).toBe(savedPath);
  });

  it('preserves document state, undo/redo stacks, and IO barriers across both successful and failing dir calls', () => {
    const workDir = createTempDir('svg-dir-state-');
    writeFileSync(join(workDir, '.hidden'), 'h');
    writeFileSync(join(workDir, 'alpha.svg'), '<svg/>');

    let currentDir = workDir;
    const { run, session } = setupEditor({ pluginOptions: { cwd: () => currentDir } });

    run('init 800 600');
    run('create rect r1 0 0 10 10 red');
    run('move r1 5 5');

    const treeBefore = session.readTree();
    const historyBefore = session.readHistoryStatus();

    expect(run('dir')).toEqual(['[FILE]  .hidden', '[FILE]  alpha.svg']);
    expect(session.readTree()).toEqual(treeBefore);
    expect(session.readHistoryStatus()).toEqual(historyBefore);

    const missingDir = join(workDir, 'does-not-exist');
    currentDir = missingDir;
    expect(() => run('dir')).toThrow(`cannot read directory: ${missingDir}`);
    expect(() => run('dir extra')).toThrow('usage: dir');
    expect(session.readTree()).toEqual(treeBefore);
    expect(session.readHistoryStatus()).toEqual(historyBefore);

    expect(run('undo')).toEqual(['undone: move r1 by (5,5)']);
    currentDir = workDir;
    expect(run('dir')).toEqual(['[FILE]  .hidden', '[FILE]  alpha.svg']);
    expect(run('redo')).toEqual(['rect#r1 moved by (5,5)']);

    const svgDir = createTempDir('svg-dir-io-');
    const file = join(svgDir, 'barrier.svg');
    run(`save "${file}"`);
    expect(run('dir')).toEqual(['[FILE]  .hidden', '[FILE]  alpha.svg']);
    expect(() => run('undo')).toThrow('undo not allowed after io command');
  });
});
