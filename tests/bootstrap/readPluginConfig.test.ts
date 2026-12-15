import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { assembleCodePlugins } from '../../src/bootstrap/assembleCodePlugins.js';
import { readPluginConfig, type PluginConfig } from '../../src/bootstrap/readPluginConfig.js';
import { PluginHost } from '../../src/host/PluginHost.js';
import { PluginRegistry } from '../../src/registry/PluginRegistry.js';
import { TestPlugin, type Extensions } from '../host/TestPlugin.js';
import { TestCommand } from '../registry/fixtures/TestCommand.js';

function workspace(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'plugin config ')));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function write(directory: string, data: unknown): string {
  mkdirSync(directory, { recursive: true });
  const file = join(directory, 'plugins.config.json');
  writeFileSync(file, JSON.stringify(data));
  return file;
}

const invalid = { kind: 'invalid', plugins: [], diagnostic: 'error: invalid plugin config' };

// Test-only pairing with known instances. No CLI wiring or module lookup.
function consume(config: PluginConfig) {
  const registry = new PluginRegistry<Extensions>();
  const host = new PluginHost<Extensions>(registry, {
    commands: v => v instanceof TestCommand,
    shapes: (_): _ is Extensions['shapes'] => false,
    attributes: (_): _ is Extensions['attributes'] => false,
    decorators: (_): _ is Extensions['decorators'] => false,
  });
  const builtin = new TestCommand();
  const stage = registry.begin();
  stage.context.register('commands', 'builtin', builtin);
  stage.commit();

  const calls: string[] = [];
  const received: unknown[] = [];
  const diagnostics: string[] = config.kind === 'invalid' ? [config.diagnostic] : [];
  const entries = config.plugins.map(item => ({
    manifest: { name: item.module, contributes: { commands: [item.module] } },
    plugin: new TestPlugin((ctx, options) => {
      calls.push(item.module);
      received.push(options);
      ctx.register('commands', item.module, new TestCommand());
      if (item.module === 'broken') throw new Error('failed');
    }),
    options: item.options,
  }));
  diagnostics.push(...assembleCodePlugins(host, entries));
  const retained = registry.get('commands', 'builtin');
  expect(retained).toBe(builtin);
  expect(retained?.execute()).toBe('command');
  return { calls, received, diagnostics, names: registry.names('commands') };
}

describe('plugin configuration', () => {
  it('distinguishes no file, an empty list, all disabled and explicit read failures across calls', () => {
    const root = workspace();
    const file = write(root, { plugins: [] });
    const empty = { kind: 'valid', directory: root, plugins: [] };
    expect(readPluginConfig(file)).toStrictEqual(empty);
    write(root, { plugins: [{ enabled: false }, { enabled: false, module: 42, options: null }] });
    expect(readPluginConfig(file)).toStrictEqual(empty);
    writeFileSync(file, '{"plugins":[{"enabled":false,}]}');
    expect(readPluginConfig(undefined, root)).toStrictEqual({ kind: 'absent', plugins: [] });
    expect(readPluginConfig(file)).toStrictEqual(invalid);
    expect(readPluginConfig('missing.json', root)).toStrictEqual(invalid);
    expect(readPluginConfig(root)).toStrictEqual(invalid);
    expect(readPluginConfig(write(root, { plugins: [] }))).toStrictEqual(empty);
  });

  it('does not turn a file used as a directory into a readable config by normalizing the path', () => {
    const root = workspace();
    const file = write(root, { plugins: [{ module: 'P' }] });
    expect(readPluginConfig(`${file}/`)).toStrictEqual(invalid);
    expect(readPluginConfig('plugins.config.json/.', root)).toStrictEqual(invalid);
    expect(readPluginConfig('plugins.config.json/../plugins.config.json', root)).toStrictEqual(invalid);
  });

  it('rejects malformed UTF-8 even inside an otherwise valid string', () => {
    const file = join(workspace(), 'invalid.json');
    writeFileSync(file, Buffer.concat([
      Buffer.from('{"plugins":[{"module":"'), Buffer.from([0xff]), Buffer.from('"}]}'),
    ]));
    expect(readPluginConfig(file)).toStrictEqual(invalid);
  });

  it.each([
    ['null root', null],
    ['array root', []],
    ['missing plugins', {}],
    ['non-array plugins', { plugins: {} }],
    ['null entry', { plugins: [null] }],
    ['array entry', { plugins: [[]] }],
    ['primitive entry', { plugins: ['P'] }],
    ['string enabled', { plugins: [{ enabled: 'false', module: 'P' }] }],
    ['numeric enabled', { plugins: [{ enabled: 0, module: 'P' }] }],
    ['null enabled', { plugins: [{ enabled: null, module: 'P' }] }],
    ['missing module', { plugins: [{ enabled: true }] }],
    ['non-string module', { plugins: [{ module: ['P'] }] }],
    ['empty module', { plugins: [{ module: '' }] }],
    ['blank module', { plugins: [{ module: ' \t\n　' }] }],
  ])('returns exactly one diagnostic and no plugins for %s', (_label, value) => {
    expect(readPluginConfig(write(workspace(), value))).toStrictEqual(invalid);
  });

  it('discards P and R on a bad middle entry but retains the default command', () => {
    const file = write(workspace(), { plugins: [{ module: 'P' }, { module: 0 }, { module: 'R' }] });
    const config = readPluginConfig(file);
    expect(config).toStrictEqual(invalid);
    expect(consume(config)).toStrictEqual({
      calls: [], received: [], diagnostics: ['error: invalid plugin config'], names: ['builtin'],
    });
  });

  it('skips disabled entries before module validation and forwards options to the shared host', () => {
    const file = write(workspace(), { plugins: [
      { module: 'P', options: { nested: [false, null, 0] } },
      { enabled: false, module: {}, options: 1 },
      { enabled: false, module: './missing' },
      { module: 'R', enabled: true, options: false },
    ] });
    const config = readPluginConfig(file);
    const result = consume(config);
    expect(result.calls).toEqual(['P', 'R']);
    expect(result.names).toEqual(['builtin', 'P', 'R']);
    expect(result.diagnostics).toEqual([]);
    expect(result.received).toStrictEqual([{ nested: [false, null, 0] }, false]);
    expect(result.received[0]).toBe(config.plugins[0]?.options);
  });

  it('leaves a valid list intact when only the middle activation fails', () => {
    const file = write(workspace(), { plugins: [{ module: 'P' }, { module: 'broken' }, { module: 'R' }] });
    const result = consume(readPluginConfig(file));
    expect(result.calls).toEqual(['P', 'broken', 'R']);
    expect(result.names).toEqual(['builtin', 'P', 'R']);
    expect(result.diagnostics).toEqual(['error: plugin failed to activate: broken (failed)']);
  });

  it('preserves repeated modules, falsy JSON values and omitted options while ignoring extra fields', () => {
    const options = [null, false, 0, '', [], { fill: '#f5a623', nested: [1, { label: '中文' }] }];
    const file = write(workspace(), {
      version: 1,
      plugins: [{ module: 'z', note: 'ignored' }, ...options.map(value => ({ module: 'a', options: value }))],
    });
    const config = readPluginConfig(file);
    expect(config.plugins).toStrictEqual([
      { module: 'z', target: 'z' },
      ...options.map(value => ({ module: 'a', target: 'a', options: value })),
    ]);
    expect(Object.hasOwn(config.plugins[0]!, 'options')).toBe(false);
    expect(Object.isFrozen(config.plugins)).toBe(true);
    expect(config.plugins.every(Object.isFrozen)).toBe(true);
  });

  it('uses the directory actually reached through a directory symlink followed by ..', () => {
    const root = workspace();
    const directory = join(root, 'actual');
    const nested = join(directory, 'nested');
    mkdirSync(nested, { recursive: true });
    symlinkSync(nested, join(root, 'link'), 'dir');
    write(directory, { plugins: [{ module: './local' }] });
    expect(readPluginConfig('link/../plugins.config.json', root)).toStrictEqual({
      kind: 'valid', directory,
      plugins: [{ module: './local', target: join(directory, 'local') }],
    });
  });

  it('anchors relative targets to each config while keeping package identifiers and original paths', () => {
    const root = workspace();
    const dir = join(root, '项目 A');
    const other = join(root, '项目 B');
    const packages = ['missing', '@scope/plugin', 'pkg/part', '@scope/plugin/subpath'];
    const data = { plugins: ['./本地 插件', '../shared', ...packages].map(module => ({ module })) };
    const file = write(dir, data);
    const second = write(other, data);
    const fromRoot = readPluginConfig('项目 A/plugins.config.json', root);
    expect(readPluginConfig('../项目 A/plugins.config.json', other)).toStrictEqual(fromRoot);
    expect(readPluginConfig(file, other)).toStrictEqual(fromRoot);
    expect(fromRoot).toStrictEqual({
      kind: 'valid', directory: dir, plugins: [
        { module: './本地 插件', target: join(dir, '本地 插件') },
        { module: '../shared', target: join(root, 'shared') },
        ...packages.map(module => ({ module, target: module })),
      ],
    });
    expect(readPluginConfig(second).plugins[0]).toEqual({
      module: './本地 插件', target: join(other, '本地 插件'),
    });
  });
});
