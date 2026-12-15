import { describe, expect, it, vi } from 'vitest';
import { assembleCodePlugins, type CodePlugin } from '../../src/bootstrap/assembleCodePlugins.js';
import { PluginHost } from '../../src/host/PluginHost.js';
import { PluginRegistry } from '../../src/registry/PluginRegistry.js';
import { TestPlugin, type Extensions } from '../host/TestPlugin.js';
import { TestAttribute } from '../registry/fixtures/TestAttribute.js';
import { TestCommand } from '../registry/fixtures/TestCommand.js';
import { TestDecorator } from '../registry/fixtures/TestDecorator.js';
import { TestShape } from '../registry/fixtures/TestShape.js';

type Entry = CodePlugin<Extensions>;

function setup() {
  const registry = new PluginRegistry<Extensions>();
  const host = new PluginHost<Extensions>(registry, {
    shapes: v => v instanceof TestShape,
    commands: v => v instanceof TestCommand,
    attributes: v => v instanceof TestAttribute,
    decorators: v => v instanceof TestDecorator,
  });
  return { registry, host };
}

function command(name: string, key: string, instance: TestCommand): Entry {
  return {
    manifest: { name, contributes: { commands: [key] } },
    plugin: new TestPlugin(ctx => ctx.register('commands', key, instance)),
  };
}

describe('code assembly', () => {
  it('skips empty lists and never reads business fields or calls the host when disabled', () => {
    const { host } = setup();
    const activate = vi.spyOn(host, 'activate');
    const reads: string[] = [];
    const disabled: Entry = {
      enabled: false,
      get manifest(): never { reads.push('manifest'); throw new Error('disabled'); },
      get plugin(): never { reads.push('plugin'); throw new Error('disabled'); },
      get options(): never { reads.push('options'); throw new Error('disabled'); },
    };
    expect(assembleCodePlugins(host, [])).toEqual([]);
    expect(assembleCodePlugins(host, [disabled])).toEqual([]);
    expect(reads).toEqual([]);
    expect(activate).not.toHaveBeenCalled();
  });

  it('passes frozen declarations, instances and options to one host in order across all categories', () => {
    const { host, registry } = setup();
    const activate = vi.spyOn(host, 'activate');
    const options = Object.freeze({ count: 2 });
    const contributes = Object.freeze({
      commands: Object.freeze(['a', 'z']), shapes: Object.freeze(['z']),
      attributes: Object.freeze(['z']), decorators: Object.freeze(['z']),
    });
    const manifest = Object.freeze({ name: 'first', contributes });
    const shape = new TestShape();
    const attribute = new TestAttribute();
    const decorator = new TestDecorator();
    const z = new TestCommand();
    const a = new TestCommand();
    const plugin = new TestPlugin((ctx, received) => {
      expect(received).toBe(options);
      ctx.register('commands', 'z', z);
      ctx.register('shapes', 'z', shape);
      ctx.register('attributes', 'z', attribute);
      ctx.register('decorators', 'z', decorator);
      ctx.register('commands', 'a', a);
    });
    const last = new TestCommand();
    const entries = Object.freeze([
      Object.freeze({ manifest, plugin, options }),
      Object.freeze({ ...command('second', 'm', last), enabled: true }),
    ]);

    expect(assembleCodePlugins(host, entries)).toEqual([]);
    expect(activate.mock.calls.map(([name]) => name)).toEqual(['first', 'second']);
    expect(activate.mock.calls[0]?.[1]).toBe(plugin);
    expect(activate.mock.calls[0]?.[2]).toBe(contributes);
    expect(activate.mock.calls[0]?.[3]).toBe(options);
    expect(registry.names('commands')).toEqual(['z', 'a', 'm']);
    expect(registry.get('commands', 'z')).toBe(z);
    expect(registry.get('commands', 'a')).toBe(a);
    expect(registry.get('commands', 'm')).toBe(last);
    expect(registry.get('shapes', 'z')).toBe(shape);
    expect(registry.get('attributes', 'z')).toBe(attribute);
    expect(registry.get('decorators', 'z')).toBe(decorator);
  });

  it('runs P, Q, R once, skips D and lets R reclaim both names after Q throws', () => {
    const { host, registry } = setup();
    const activate = vi.spyOn(host, 'activate');
    const calls: string[] = [];
    const saved = new TestCommand();
    const next = new TestCommand();
    const shape = new TestShape();
    const contributes = { commands: ['temp'], shapes: ['item'] };
    const diagnostics = assembleCodePlugins(host, [
      {
        manifest: { name: 'P', contributes: { commands: ['saved'] } },
        plugin: new TestPlugin(ctx => {
          calls.push('P');
          ctx.register('commands', 'saved', saved);
        }),
      },
      {
        enabled: false, manifest: { name: 'D', contributes },
        plugin: new TestPlugin(() => { calls.push('D'); }),
      },
      {
        manifest: { name: 'Q', contributes },
        plugin: new TestPlugin(ctx => {
          calls.push('Q');
          ctx.register('commands', 'temp', new TestCommand());
          ctx.register('shapes', 'item', new TestShape());
          throw new Error('broken');
        }),
      },
      {
        manifest: { name: 'R', contributes },
        plugin: new TestPlugin(ctx => {
          calls.push('R');
          expect(registry.names('commands')).toEqual(['saved']);
          expect(registry.names('shapes')).toEqual([]);
          ctx.register('commands', 'temp', next);
          ctx.register('shapes', 'item', shape);
        }),
      },
    ]);
    expect(calls).toEqual(['P', 'Q', 'R']);
    expect(activate.mock.calls.map(([name]) => name)).toEqual(calls);
    expect(diagnostics).toEqual(['error: plugin failed to activate: Q (broken)']);
    expect(Object.isFrozen(diagnostics)).toBe(true);
    expect(registry.names('commands')).toEqual(['saved', 'temp']);
    expect(registry.get('commands', 'saved')).toBe(saved);
    expect(registry.get('commands', 'temp')).toBe(next);
    expect(registry.get('shapes', 'item')).toBe(shape);
  });

  it('reports mismatches, duplicates and swallowed registration failures once in order between successes', () => {
    const { host, registry } = setup();
    const first = new TestCommand();
    const middle = new TestCommand();
    const last = new TestCommand();
    let caught = false;
    const diagnostics = assembleCodePlugins(host, [
      {
        manifest: { name: 'wrong', contributes: { commands: ['promised'] } },
        plugin: new TestPlugin(ctx => ctx.register('commands', 'actual', new TestCommand())),
      },
      command('first', 'actual', first),
      command('conflict', 'actual', new TestCommand()),
      command('middle', 'safe', middle),
      {
        manifest: { name: 'caught', contributes: { commands: ['temp'] } },
        plugin: new TestPlugin(ctx => {
          ctx.register('commands', 'temp', new TestCommand());
          try {
            ctx.register('commands', ' ', new TestCommand());
          } catch {
            caught = true;
          }
        }),
      },
      command('last', 'temp', last),
    ]);
    expect(caught).toBe(true);
    expect(diagnostics).toEqual([
      'error: plugin manifest mismatch: wrong (declared: {"shapes":[],"commands":["promised"],"attributes":[],"decorators":[]}, registered: {"shapes":[],"commands":["actual"],"attributes":[],"decorators":[]})',
      'error: duplicate registration: commands/actual',
      'error: plugin failed to activate: caught (invalid registration)',
    ]);
    expect(registry.names('commands')).toEqual(['actual', 'safe', 'temp']);
    expect(registry.get('commands', 'actual')).toBe(first);
    expect(registry.get('commands', 'safe')).toBe(middle);
    expect(registry.get('commands', 'temp')).toBe(last);
  });

  it('rejects a Promise without re-reading its value or allowing late writes after the next success', async () => {
    const { host, registry } = setup();
    const next = new TestCommand();
    let reads = 0;
    let late!: () => void;
    const plugin = new TestPlugin(ctx => {
      ctx.register('commands', 'temp', new TestCommand());
      late = () => ctx.register('commands', 'late', new TestCommand());
      const payload = {};
      const promise = Promise.resolve(payload);
      Object.defineProperty(payload, 'then', { get() { reads++; return undefined; } });
      return promise;
    });
    expect(assembleCodePlugins(host, [
      { manifest: { name: 'Q', contributes: { commands: ['temp'] } }, plugin },
      command('R', 'temp', next),
    ])).toEqual(['error: plugin failed to activate: Q (asynchronous activation is not supported)']);
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(reads).toBe(0);
    expect(late).toThrow('registration closed');
    expect(registry.names('commands')).toEqual(['temp']);
    expect(registry.get('commands', 'temp')).toBe(next);
  });

  it('keeps prior registrations on repeat calls but isolates hosts and diagnostic lists', () => {
    const a = setup();
    const b = setup();
    const first = new TestCommand();
    const second = new TestCommand();
    const entry = command('second', 'x', second);
    expect(assembleCodePlugins(a.host, [command('first', 'x', first)])).toEqual([]);
    expect(assembleCodePlugins(a.host, [entry])).toEqual(['error: duplicate registration: commands/x']);
    expect(assembleCodePlugins(a.host, [])).toEqual([]);
    expect(assembleCodePlugins(b.host, [entry])).toEqual([]);
    expect(a.registry.get('commands', 'x')).toBe(first);
    expect(b.registry.get('commands', 'x')).toBe(second);
  });
});
