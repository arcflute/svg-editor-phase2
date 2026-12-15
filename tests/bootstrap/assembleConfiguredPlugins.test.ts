import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { assembleCodePlugins } from '../../src/bootstrap/assembleCodePlugins.js';
import { readPluginConfig } from '../../src/bootstrap/readPluginConfig.js';
import { PluginHost } from '../../src/host/PluginHost.js';
import { PluginRegistry } from '../../src/registry/PluginRegistry.js';
import { TestPlugin, type Extensions } from '../host/TestPlugin.js';
import { TestCommand } from '../registry/fixtures/TestCommand.js';
import type { TestShape } from '../registry/fixtures/TestShape.js';

const requireNative = createRequire(import.meta.url);
let output: string;
let assembleConfiguredPlugins: typeof import('../../src/bootstrap/assembleConfiguredPlugins.js').assembleConfiguredPlugins;

// Exercise native ESM resolution (including # and % in file URLs), outside Vite's import transform.
beforeAll(() => {
  output = mkdtempSync(join(tmpdir(), 'loader-build-'));
  writeFileSync(join(output, 'package.json'), '{"type":"module"}');
  execFileSync(process.execPath, [
    requireNative.resolve('typescript/bin/tsc'), '-p', 'tsconfig.build.json', '--outDir', output,
  ]);
  assembleConfiguredPlugins = requireNative(join(output, 'bootstrap/assembleConfiguredPlugins.js')).assembleConfiguredPlugins;
  return () => rmSync(output, { recursive: true, force: true });
});

function setup() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'loader # % 中文 ')));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const registry = new PluginRegistry<Extensions>();
  const host = new PluginHost<Extensions>(registry, {
    commands: (v): v is TestCommand => typeof v === 'object' && v !== null && 'execute' in v && typeof v.execute === 'function',
    shapes: (v): v is TestShape => typeof v === 'object' && v !== null && 'create' in v && typeof v.create === 'function',
    attributes: (_): _ is Extensions['attributes'] => false,
    decorators: (_): _ is Extensions['decorators'] => false,
  });
  function write(file: string, content: string) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    return path;
  }
  function pkg(dir: string, name: string, contributes: unknown, source: string, fields: Record<string, unknown> = {}) {
    write(dir + '/package.json', JSON.stringify({ name, contributes, main: 'dist/main.mjs', ...fields }));
    return write(dir + '/dist/main.mjs', source);
  }
  function config(...plugins: unknown[]) {
    return readPluginConfig(write('plugins.json', JSON.stringify({ plugins })));
  }
  return { root, host, registry, write, pkg, config };
}

function plugin(body: string) {
  return `export default new class {
    #id = 'active';
    activate(ctx, options) {
      if (this.#id !== 'active') throw Error('receiver');
      ${body}
    }
  }`;
}

function command(key: string) {
  return plugin(`ctx.register('commands', '${key}', { execute() { return '${key}'; } });`);
}

describe('configured plugins', () => {
  it('pairs local directories, files and bare or scoped import exports with their own manifests', async () => {
    const { host, registry, config, pkg, write } = setup();
    write('package.json', JSON.stringify({ name: 'consumer', contributes: { commands: ['wrong'] } }));
    pkg('普通 # %', 'local-name', { commands: ['z'] }, command('z'));
    const file = pkg('other', 'file-name', { commands: ['a'] }, command('a'));
    pkg('node_modules/pkg', 'pkg', { shapes: ['z'] },
      plugin("ctx.register('shapes', 'z', { create() { return 'shape'; } });"), {
        exports: { '.': { require: './wrong.cjs', import: './dist/main.mjs' } },
      });
    write('node_modules/pkg/wrong.cjs', "throw Error('require entry')");
    pkg('node_modules/@scope/renamed', '@scope/renamed', { commands: ['b'] }, command('b'), {
      exports: { './public': './dist/main.mjs' },
    });
    pkg('conditional', 'via-self', { commands: ['c'] }, command('c'), {
      main: 'wrong.cjs', exports: { import: './dist/main.mjs' },
    });
    const activate = vi.spyOn(host, 'activate');
    const entries = ['./普通 # %', file, 'pkg', '@scope/renamed/public', './conditional'];
    const result = await assembleConfiguredPlugins(host, config(...entries.map(module => ({ module }))));
    expect(result).toEqual([]);
    expect(activate.mock.calls.map(([name]) => name)).toEqual([
      'local-name', 'file-name', 'pkg', '@scope/renamed', 'via-self',
    ]);
    expect(registry.names('commands')).toEqual(['z', 'a', 'b', 'c']);
    expect(registry.get('shapes', 'z')?.create()).toBe('shape');
  });

  it('never evaluates an invalid list or disabled item and finishes each activation before the next import', async () => {
    const { host, pkg, config, write } = setup();
    const events = write('events', '');
    const record = `import {appendFileSync} from 'node:fs';
      const log = value => appendFileSync(${JSON.stringify(events)}, value + ' ');`;
    for (const name of ['P', 'R']) {
      pkg(name, name, {}, `${record} log('load-${name}');
        await new Promise(resolve => setImmediate(resolve)); ${plugin("log('run-" + name + "');")}`);
    }
    pkg('D', 'D', {}, `${record} log('D'); throw Error('disabled');`);
    const p = { module: './P' };
    const r = { module: './R' };
    expect(await assembleConfiguredPlugins(host, readPluginConfig())).toEqual([]);
    expect(await assembleConfiguredPlugins(host, config())).toEqual([]);
    expect(await assembleConfiguredPlugins(host, config(p, { module: 1 }, r))).toEqual(['error: invalid plugin config']);
    expect(readFileSync(events, 'utf8')).toBe('');
    expect(await assembleConfiguredPlugins(host, config(p, { module: './D', enabled: false }, r))).toEqual([]);
    expect(readFileSync(events, 'utf8')).toBe('load-P run-P load-R run-R ');
  });

  it('reuses Node evaluation but activates once per item with the exact options and receiver', async () => {
    const { host, pkg, config, write } = setup();
    const marker = write('loads', '');
    pkg('repeat', 'repeat', {}, `
      import {appendFileSync} from 'node:fs';
      appendFileSync(${JSON.stringify(marker)}, 'x');
      ${plugin('this.received = [...(this.received ?? []), options];')}
    `);
    const module = './repeat';
    const values = [null, false, 0, '', { nested: [0, { a: false }] }];
    const list = config({ module }, ...values.map(options => ({ module, options })));
    const activate = vi.spyOn(host, 'activate');
    expect(await assembleConfiguredPlugins(host, list)).toEqual([]);
    expect(readFileSync(marker, 'utf8')).toBe('x');
    expect(activate).toHaveBeenCalledTimes(6);
    const instance = activate.mock.calls[0]?.[1];
    expect(instance).toHaveProperty('received', [undefined, ...values]);
    for (const [i, call] of activate.mock.calls.entries()) {
      expect(call[1]).toBe(instance);
      expect(call[3]).toBe(list.plugins[i]?.options);
    }
  });

  it('separates missing targets from dependency and evaluation failures and continues after each', async () => {
    const { host, registry, pkg, write, config } = setup();
    pkg('dependency', 'nested', {}, "import './absent.mjs';");
    pkg('evaluation', 'top', {}, "throw Object.assign(Error('not found'), {code:'ERR_MODULE_NOT_FOUND'});");
    pkg('node_modules/transitive', 'transitive', {}, "import './throw.mjs';");
    write('node_modules/transitive/dist/throw.mjs', "throw Error('dependency');");
    pkg('no-default', 'named', {}, 'export const named = true;');
    const failures = ['./missing', '@missing/top', './dependency', './evaluation', 'transitive', './no-default'];
    const items = failures.flatMap((module, index) => {
      const name = 'ok' + index;
      pkg(name, name, { commands: [name] }, command(name));
      return [{ module }, { module: './' + name }];
    });
    const errors = await assembleConfiguredPlugins(host, config(...items));
    expect(errors).toEqual([
      'error: plugin not found: ./missing',
      'error: plugin not found: @missing/top',
      'error: plugin failed to load: ./dependency',
      'error: plugin failed to load: ./evaluation',
      'error: plugin failed to load: transitive',
      'error: plugin has no default export: ./no-default',
    ]);
    expect(Object.isFrozen(errors)).toBe(true);
    expect(registry.names('commands')).toEqual(['ok0', 'ok1', 'ok2', 'ok3', 'ok4', 'ok5']);
  });

  it('rejects bad instances, broken manifests or entries and unexported subpaths before the next success', async () => {
    const { host, registry, pkg, write, config } = setup();
    pkg('invalid', 'invalid', {}, 'export default {activate: false};');
    write('bad/package.json', '{');
    write('broken/package.json', JSON.stringify({ name: 'broken', main: './missing.mjs', contributes: {} }));
    pkg('node_modules/closed', 'closed', {}, plugin(''), { exports: './dist/main.mjs' });
    pkg('R', 'R', { commands: ['ok'] }, command('ok'));
    const names = ['./invalid', './bad', './broken', 'closed/dist/main.mjs', './R'];
    expect(await assembleConfiguredPlugins(host, config(...names.map(module => ({ module }))))).toEqual([
      'error: plugin failed to load: ./invalid',
      'error: plugin failed to load: ./bad',
      'error: plugin failed to load: ./broken',
      'error: plugin failed to load: closed/dist/main.mjs',
    ]);
    expect(registry.names('commands')).toEqual(['ok']);
  });

  it('does not mistake broken links or a malformed main for an absent top-level package', async () => {
    const { root, host, pkg, config } = setup();
    pkg('local', 'bad', {}, plugin(''), { main: './dist/main.mjs/' });
    mkdirSync(join(root, 'node_modules'));
    symlinkSync('missing', join(root, 'node_modules/dangling'), 'dir');
    symlinkSync('missing.mjs', join(root, 'dangling.mjs'));
    const items = ['dangling', './dangling.mjs', './local', '@missing/real', './absent'];
    expect(await assembleConfiguredPlugins(host, config(...items.map(module => ({ module }))))).toEqual([
      'error: plugin failed to load: dangling',
      'error: plugin failed to load: ./dangling.mjs',
      'error: plugin failed to load: ./local',
      'error: plugin not found: @missing/real',
      'error: plugin not found: ./absent',
    ]);
  });

  it('uses each configuration directory for the same bare name without falling back to host metadata', async () => {
    for (const name of ['one', 'two']) {
      const { host, registry, config, pkg } = setup();
      pkg('node_modules/shared', name, { commands: [name] }, command(name));
      const file = join(output, 'bootstrap/assembleCodePlugins.js');
      const list = config({ module: file }, { module: 'shared' });
      expect(await assembleConfiguredPlugins(host, list)).toEqual(['error: plugin failed to load: ' + file]);
      expect(registry.names('commands')).toEqual([name]);
    }
  });

  it('matches code assembly diagnostics and state, preserving P while R reclaims discarded names', async () => {
    const { host, registry, pkg, config } = setup();
    const other = setup();
    const saved = new TestCommand();
    for (const h of [host, other.host]) {
      const p = new TestPlugin(ctx => ctx.register('commands', 'saved', saved));
      expect(h.activate('P', p, { commands: ['saved'] })).toBeUndefined();
    }
    const commands = ['temp'];
    const shapes = ['part'];
    const both = { commands, shapes };
    const partial = `ctx.register('commands', 'temp', { execute() { return 'temp'; } });
      ctx.register('shapes', 'part', { create() { return 'part'; } });`;
    const duplicate = "ctx.register('commands', 'saved', { execute() {} });";
    const fixtures = [
      { name: 'wrong', contributes: { commands: ['promised'] }, source: command('temp') },
      { name: 'Q', contributes: both, source: plugin(partial + "throw Error('error: broken');") },
      { name: 'duplicate', contributes: both, source: plugin(partial + duplicate) },
      { name: 'caught', contributes: both, source: plugin(partial + 'try {' + duplicate + '} catch {}') },
      { name: 'R', contributes: both, source: plugin(partial) },
    ];
    const items = fixtures.map(({ name, contributes, source }, i) => {
      pkg('fixture' + i, name, contributes, source);
      return { module: './fixture' + i };
    });
    const activate = vi.spyOn(host, 'activate');
    const diagnostics = await assembleConfiguredPlugins(host, config(...items));
    expect(diagnostics).toEqual([
      'error: plugin manifest mismatch: wrong (declared: {"shapes":[],"commands":["promised"],"attributes":[],"decorators":[]}, registered: {"shapes":[],"commands":["temp"],"attributes":[],"decorators":[]})',
      'error: plugin failed to activate: Q (broken)',
      'error: duplicate registration: commands/saved',
      'error: duplicate registration: commands/saved',
    ]);
    expect(activate).toHaveBeenCalledTimes(fixtures.length);
    const entries = fixtures.map((manifest, index) => {
      const call = activate.mock.calls[index];
      if (!call) throw new Error('Missing activation for ' + manifest.name);
      return { plugin: call[1], manifest };
    });
    expect(assembleCodePlugins(other.host, entries)).toEqual(diagnostics);
    for (const table of [registry, other.registry]) {
      expect(table.names('commands')).toEqual(['saved', 'temp']);
      expect(table.get('commands', 'saved')).toBe(saved);
      expect(table.get('commands', 'temp')?.execute()).toBe('temp');
      expect(table.names('shapes')).toEqual(['part']);
      expect(table.get('shapes', 'part')?.create()).toBe('part');
    }
  });

  it('rejects native promises without re-reading values, leaking late writes or losing the next item', async () => {
    const { host, registry, pkg, config, write } = setup();
    const events = write('events', '');
    const record = `import {appendFileSync} from 'node:fs';
      const log = value => appendFileSync(${JSON.stringify(events)}, value);`;
    const register = "ctx.register('commands', 'temp', { execute() {} });";
    pkg('promise', 'async-Q', { commands: ['temp'] }, record + plugin(register + `
      const value = {};
      const promise = Promise.resolve(value);
      Object.defineProperty(value, 'then', {get() {log('read');}});
      return promise;
    `));
    pkg('late', 'late-Q', { commands: ['temp'] }, record + plugin(register + `
      return Promise.resolve().then(() => {
        try { ctx.register('commands', 'late', { execute() {} }); }
        catch (error) { log(error.message); }
        throw Error('rejected');
      });
    `));
    pkg('R', 'R', { commands: ['temp'] }, command('temp'));
    const list = config({ module: './promise' }, { module: './late' }, { module: './R' });
    expect(await assembleConfiguredPlugins(host, list)).toEqual([
      'error: plugin failed to activate: async-Q (asynchronous activation is not supported)',
      'error: plugin failed to activate: late-Q (asynchronous activation is not supported)',
    ]);
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(readFileSync(events, 'utf8')).toBe('registration closed');
    expect(registry.names('commands')).toEqual(['temp']);
    expect(registry.get('commands', 'temp')?.execute()).toBe('temp');
  });

  const commandPlugin = (key: string) => plugin(`
    globalThis.calls.push('${key}');
    ctx.register('commands', '${key}', { execute() { return '${key}'; } });
  `);
  const missing = ['error: plugin has no default export: ./q'];
  it.each([
    {
      scenario: 'control without default',
      source: 'export function helper() {}',
      messages: missing, names: ['p', 'r'],
    },
    {
      scenario: 'then without default',
      source: 'export function then() { globalThis.thenCalls++; }',
      messages: missing, names: ['p', 'r'],
    },
    {
      scenario: 'then resolving a different value',
      source: commandPlugin('q') + '; export function then(done) { globalThis.thenCalls++; done(42); }',
      messages: [], names: ['p', 'q', 'r'],
    },
    {
      scenario: 'throwing then',
      source: commandPlugin('q') + "; export function then() { globalThis.thenCalls++; throw Error('unexpected'); }",
      messages: [], names: ['p', 'q', 'r'],
    },
    {
      scenario: 're-exported then with top-level await and a repeated entry',
      source: `import { ready } from './dep.mjs';
        export { then } from './dep.mjs';
        globalThis.calls.push(await ready);
        ${commandPlugin('q')}`,
      repeat: true,
      messages: ['error: duplicate registration: commands/q'], names: ['p', 'q', 'r'],
    },
  ])('never calls a named then export: $scenario', ({ source, messages, names, repeat }) => {
    const { pkg, write } = setup();
    pkg('p', 'p', { commands: ['p'] }, commandPlugin('p'));
    pkg('q', 'q', { commands: ['q'] }, source);
    pkg('r', 'r', { commands: ['r'] }, commandPlugin('r'));
    write('q/dist/dep.mjs', `
      export const ready = new Promise(resolve => setImmediate(() => resolve('load-q')));
      export function then() { globalThis.thenCalls++; }
    `);
    const modules = repeat ? ['./p', './q', './q', './r'] : ['./p', './q', './r'];
    const file = write('plugins.json', JSON.stringify({ plugins: modules.map(module => ({ module })) }));

    // Isolate an unsettled top-level await so it cannot stall the test runner.
    const consumer = `
      import { readPluginConfig } from './bootstrap/readPluginConfig.js';
      import { assembleConfiguredPlugins } from './bootstrap/assembleConfiguredPlugins.js';
      import { PluginHost } from './host/PluginHost.js';
      import { PluginRegistry } from './registry/PluginRegistry.js';
      const table = new PluginRegistry();
      const host = new PluginHost(table, { commands: v => typeof v.execute === 'function' });
      globalThis.calls = [];
      globalThis.thenCalls = 0;
      const errors = await assembleConfiguredPlugins(host, readPluginConfig(process.argv[1]));
      const result = table.get('commands', 'r').execute();
      console.log(JSON.stringify([errors, table.names('commands'), globalThis.calls, globalThis.thenCalls, result]));
    `;
    const child = spawnSync(process.execPath, [
      '--unhandled-rejections=strict', '--input-type=module', '-e', consumer, file,
    ], { cwd: output, encoding: 'utf8', timeout: 6000 });
    expect(child.error).toBeUndefined();
    expect(child.status, child.stderr).toBe(0);
    expect(child.stderr).toBe('');
    const calls = repeat ? ['p', 'load-q', 'q', 'q', 'r'] : names;
    expect(child.stdout).toBe(JSON.stringify([messages, names, calls, 0, 'r']) + '\n');
  });

  it('returns control to a strict Node consumer in different working directories with one error outlet', () => {
    const { root, pkg, write } = setup();
    pkg('P', 'P', { commands: ['p'] }, command('p'));
    pkg('node_modules/@demo/R', '@demo/R', { commands: ['r'] }, command('r'), {
      exports: { import: './dist/main.mjs' },
    });
    pkg('async', 'async', {}, plugin("return Promise.reject(Error('unsupported'));"));
    const file = write('plugins.json', JSON.stringify({ plugins: [
      { module: './P' }, { module: './async' }, { module: '@demo/R' },
    ] }));
    const url = (file: string) => JSON.stringify(pathToFileURL(join(output, file)).href);
    const consumer = `
      import { readPluginConfig } from ${url('bootstrap/readPluginConfig.js')};
      import { assembleConfiguredPlugins } from ${url('bootstrap/assembleConfiguredPlugins.js')};
      import { PluginHost } from ${url('host/PluginHost.js')};
      import { PluginRegistry } from ${url('registry/PluginRegistry.js')};
      const table = new PluginRegistry();
      const stage = table.begin();
      stage.context.register('commands', 'builtin', { execute() { return 'ready'; } });
      stage.commit();
      const host = new PluginHost(table, { commands: v => typeof v.execute === 'function' });
      const diagnostics = await assembleConfiguredPlugins(host, readPluginConfig(process.argv[1]));
      for (const message of diagnostics) console.error(message);
      await new Promise(resolve => setImmediate(resolve));
      console.log(table.names('commands').map(key => table.get('commands', key).execute()).join(' '));
    `;
    for (const cwd of [root, output]) {
      const result = spawnSync(process.execPath, [
        '--unhandled-rejections=strict', '--input-type=module', '-e', consumer, file,
      ], { cwd, encoding: 'utf8', timeout: 5000 });
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout).toBe('ready p r\n');
      expect(result.stderr).toBe('error: plugin failed to activate: async (asynchronous activation is not supported)\n');
    }
  });
});
