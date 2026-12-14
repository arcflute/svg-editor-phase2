import { describe, expect, it, vi } from 'vitest';
import { PluginHost, type Validators } from '../../src/host/PluginHost.js';
import { PluginRegistry } from '../../src/registry/PluginRegistry.js';
import type { Registration } from '../../src/registry/Registration.js';
import { TestAttribute } from '../registry/fixtures/TestAttribute.js';
import { TestCommand } from '../registry/fixtures/TestCommand.js';
import { TestDecorator } from '../registry/fixtures/TestDecorator.js';
import { TestShape } from '../registry/fixtures/TestShape.js';
import { TestPlugin, type Extensions } from './TestPlugin.js';

type Context = Registration<Extensions>;
const categories = ['shapes', 'commands', 'attributes', 'decorators'] as const;
const validators: Validators<Extensions> = {
  shapes: (v): v is TestShape => typeof v === 'object' && v !== null && 'create' in v && typeof v.create === 'function',
  commands: (v): v is TestCommand => typeof v === 'object' && v !== null && 'execute' in v && typeof v.execute === 'function',
  attributes: (v): v is TestAttribute => typeof v === 'object' && v !== null && 'apply' in v && typeof v.apply === 'function',
  decorators: (v): v is TestDecorator => typeof v === 'object' && v !== null && 'decorate' in v && typeof v.decorate === 'function',
};

function setup(checks = validators) {
  const registry = new PluginRegistry<Extensions>();
  return { registry, host: new PluginHost(registry, checks) };
}

function instances(): Extensions {
  return {
    shapes: new TestShape(), commands: new TestCommand(),
    attributes: new TestAttribute(), decorators: new TestDecorator(),
  };
}

function all(name: string) {
  return { shapes: [name], commands: [name], attributes: [name], decorators: [name] };
}

function registerAll(ctx: Context, name: string, entries: Extensions): void {
  for (const category of categories) ctx.register(category, name, entries[category]);
}

const empty = '{"shapes":[],"commands":[],"attributes":[],"decorators":[]}';
const draw = '{"shapes":[],"commands":["draw"],"attributes":[],"decorators":[]}';

describe('shared plugin activation', () => {
  it('preserves the receiver, options and four original instances without exposing the stage', () => {
    const { registry, host } = setup();
    const entries = instances();
    const options = Object.freeze({ value: 4 });
    const plugin = new TestPlugin((ctx, received) => {
      expect(received).toBe(options);
      expect(Reflect.ownKeys(ctx)).toEqual(['register']);
      expect(Object.isFrozen(ctx)).toBe(true);
      registerAll(ctx, 'same', entries);
      for (const category of categories) {
        expect(registry.get(category, 'same')).toBeUndefined();
        expect(registry.names(category)).toEqual([]);
      }
    });
    expect(host.activate('one', plugin, all('same'), options)).toBeUndefined();
    for (const category of categories) expect(registry.get(category, 'same')).toBe(entries[category]);
  });

  it('compares only this stage as sets and preserves the declaration and actual registration order', () => {
    const { registry, host } = setup();
    const first = new TestPlugin(ctx => ctx.register('commands', 'old', new TestCommand()));
    expect(host.activate('before', first, { commands: ['old'] })).toBeUndefined();
    const declared = Object.freeze({ commands: Object.freeze(['a', 'z']) });
    const plugin = new TestPlugin((ctx, options) => {
      expect(options).toBeUndefined();
      ctx.register('commands', 'z', new TestCommand());
      ctx.register('commands', 'a', new TestCommand());
    });
    expect(host.activate('order', plugin, declared)).toBeUndefined();
    expect(declared.commands).toEqual(['a', 'z']);
    expect(registry.names('commands')).toEqual(['old', 'z', 'a']);
    expect(host.activate('empty', new TestPlugin(() => undefined), {})).toBeUndefined();
  });

  it.each([
    ['missing declaration', {}, empty],
    ['extra declaration', { commands: ['z', 'draw'] }, '{"shapes":[],"commands":["draw","z"],"attributes":[],"decorators":[]}'],
    ['wrong category', { shapes: ['draw'] }, '{"shapes":["draw"],"commands":[],"attributes":[],"decorators":[]}'],
  ] as const)('rolls back a mismatch with an exact diagnostic for %s', (_, manifest, declared) => {
    const { host, registry } = setup();
    const plugin = new TestPlugin(ctx => ctx.register('commands', 'draw', new TestCommand()));
    expect(host.activate('Q', plugin, manifest)).toBe(
      `error: plugin manifest mismatch: Q (declared: ${declared}, registered: ${draw})`,
    );
    expect(registry.names('commands')).toEqual([]);
    expect(host.activate('R', plugin, { commands: ['draw'] })).toBeUndefined();
    expect(registry.names('commands')).toEqual(['draw']);
  });

  it('renders both sides in code unit order without sorting the source arrays', () => {
    const { host, registry } = setup();
    const manifest = { commands: ['ä', 'a', 'Z'] };
    const plugin = new TestPlugin(ctx => {
      for (const key of ['ä', 'z', 'A']) ctx.register('commands', key, new TestCommand());
    });
    expect(host.activate('sort', plugin, manifest)).toBe(
      'error: plugin manifest mismatch: sort (declared: {"shapes":[],"commands":["Z","a","ä"],"attributes":[],"decorators":[]}, ' +
      'registered: {"shapes":[],"commands":["A","z","ä"],"attributes":[],"decorators":[]})',
    );
    expect(manifest.commands).toEqual(['ä', 'a', 'Z']);
    expect(registry.names('commands')).toEqual([]);
  });

  it('uses a pre-activation snapshot even when a plugin rewrites the input', () => {
    const { host, registry } = setup();
    const manifest = { commands: ['promised'] };
    const plugin = new TestPlugin(ctx => {
      manifest.commands[0] = 'draw';
      ctx.register('commands', 'draw', new TestCommand());
    });
    expect(host.activate('mutator', plugin, manifest)).toBe(
      'error: plugin manifest mismatch: mutator (declared: {"shapes":[],"commands":["promised"],"attributes":[],"decorators":[]}, ' +
      `registered: ${draw})`,
    );
    expect(registry.names('commands')).toEqual([]);
  });

  it('rejects malformed declarations before running plugin code', () => {
    const { host } = setup();
    const run = vi.fn();
    const plugin = new TestPlugin(run);
    for (const input of [
      undefined, null, [], 'commands', 42, { unknown: [] }, { commands: 'draw' }, { commands: null },
      { commands: ['draw', 'draw'] }, { shapes: [''] }, { shapes: ['  '] }, { decorators: [1] },
      { attributes: new Array(1) }, { get commands() { throw new Error('getter should not run'); } },
    ]) {
      expect(host.activate('bad', plugin, input)).toBe(
        `error: plugin manifest mismatch: bad (declared: invalid, registered: ${empty})`,
      );
    }
    expect(run).not.toHaveBeenCalled();
  });

  it('preserves P across a four-category throw in Q and lets R reuse every discarded name', () => {
    const { host, registry } = setup();
    const p = instances();
    const q = instances();
    const r = instances();
    const first = new TestPlugin(ctx => registerAll(ctx, 'p', p));
    const second = new TestPlugin(ctx => {
      registerAll(ctx, 'free', q);
      throw new Error('error: broken');
    });
    const third = new TestPlugin(ctx => registerAll(ctx, 'free', r));
    expect(host.activate('P', first, all('p'))).toBeUndefined();
    expect(host.activate('Q', second, all('free'))).toBe('error: plugin failed to activate: Q (broken)');
    for (const category of categories) {
      expect(registry.get(category, 'p')).toBe(p[category]);
      expect(registry.names(category)).toEqual(['p']);
      expect(registry.get(category, 'free')).toBeUndefined();
    }
    expect(host.activate('R', third, all('free'))).toBeUndefined();
    for (const category of categories) {
      expect(registry.get(category, 'p')).toBe(p[category]);
      expect(registry.get(category, 'free')).toBe(r[category]);
      expect(registry.names(category)).toEqual(['p', 'free']);
    }
  });

  it('reports an uncaught intra-plugin duplicate exactly once and rolls back all categories', () => {
    const { registry, host } = setup();
    const plugin = new TestPlugin(ctx => {
      registerAll(ctx, 'dup', instances());
      ctx.register('commands', 'dup', new TestCommand());
    });
    expect(host.activate('Q', plugin, all('dup'))).toBe('error: duplicate registration: commands/dup');
    for (const category of categories) expect(registry.names(category)).toEqual([]);
  });

  it('retains a swallowed committed-name conflict despite message mutation and a later throw', () => {
    const { registry, host } = setup();
    const original = new TestDecorator();
    const first = new TestPlugin(ctx => ctx.register('decorators', 'kept', original));
    expect(host.activate('P', first, { decorators: ['kept'] })).toBeUndefined();
    const plugin = new TestPlugin(ctx => {
      registerAll(ctx, 'temp', instances());
      try {
        ctx.register('decorators', 'kept', new TestDecorator());
      } catch (error) {
        if (error instanceof Error) error.message = 'changed';
      }
      throw new Error('later');
    });
    expect(host.activate('Q', plugin, all('temp'))).toBe('error: duplicate registration: decorators/kept');
    expect(registry.get('decorators', 'kept')).toBe(original);
    for (const category of categories) expect(registry.get(category, 'temp')).toBeUndefined();
    expect(host.activate('R', new TestPlugin(ctx => registerAll(ctx, 'temp', instances())), all('temp'))).toBeUndefined();
    expect(registry.names('decorators')).toEqual(['kept', 'temp']);
  });

  it('preserves the first duplicate even when the plugin catches it and returns a rejected promise', async () => {
    const { host, registry } = setup();
    const plugin = new TestPlugin(ctx => {
      registerAll(ctx, 'temp', instances());
      try { ctx.register('shapes', 'temp', new TestShape()); } catch { /* plugin continues */ }
      return Promise.reject(new Error('ignored'));
    });
    expect(host.activate('Q', plugin, all('temp'))).toBe('error: duplicate registration: shapes/temp');
    await new Promise<void>(resolve => setImmediate(resolve));
    for (const category of categories) expect(registry.names(category)).toEqual([]);
  });

  it('rejects even a caught bad registration when the remaining names match the manifest', () => {
    for (const args of [
      ['commands', '', new TestCommand()], ['commands', ' \t', new TestCommand()], ['commands', 1, new TestCommand()],
      ['commands', 'bad', null], ['commands', 'bad', undefined], ['commands', 'bad', {}],
      ['commands', 'bad', Object.assign([], { execute() {} })], ['commands', 'bad', new TestShape()],
      ['shapes', 'bad', new TestCommand()], ['attributes', 'bad', new TestDecorator()],
      ['decorators', 'bad', new TestAttribute()], ['constructor', 'bad', new TestCommand()],
      [['commands'], 'bad', new TestCommand()],
    ]) {
      const { host, registry } = setup();
      let caught = 0;
      const plugin = new TestPlugin(ctx => {
        ctx.register('commands', 'draw', new TestCommand());
        try { Reflect.apply(ctx.register, undefined, args); } catch { caught++; }
        try { ctx.register('shapes', 'late', new TestShape()); } catch { caught++; }
      });
      expect(host.activate('Q', plugin, { commands: ['draw'] })).toBe('error: plugin failed to activate: Q (invalid registration)');
      expect(caught).toBe(2);
      for (const category of categories) expect(registry.names(category)).toEqual([]);
    }
  });

  it('accepts behavior across package boundaries and rejects throwing validators even when caught', () => {
    const { registry, host } = setup({ ...validators, shapes: (_value): _value is TestShape => { throw new Error('validator failed'); } });
    const foreign = { execute: () => 'foreign' };
    const good = new TestPlugin(ctx => ctx.register('commands', 'x', foreign));
    expect(host.activate('P', good, { commands: ['x'] })).toBeUndefined();
    expect(registry.get('commands', 'x')).toBe(foreign);
    const bad = new TestPlugin(ctx => {
      try { ctx.register('shapes', 's', new TestShape()); } catch { return; }
    });
    expect(host.activate('Q', bad, {})).toBe('error: plugin failed to activate: Q (validator failed)');
  });

  it('reports a duplicate detected at commit without overwriting a competing stage', () => {
    const { host, registry } = setup();
    const winner = new TestDecorator();
    const outer = new TestPlugin(ctx => {
      registerAll(ctx, 'key', instances());
      const inner = new TestPlugin(other => other.register('decorators', 'key', winner));
      expect(host.activate('other', inner, { decorators: ['key'] })).toBeUndefined();
    });
    expect(host.activate('outer', outer, all('key'))).toBe('error: duplicate registration: decorators/key');
    expect(registry.get('decorators', 'key')).toBe(winner);
    for (const category of ['shapes', 'commands', 'attributes'] as const) expect(registry.names(category)).toEqual([]);
  });

  it('closes captured contexts after success, throw and mismatch', () => {
    const { registry, host } = setup();
    const saved: Context['register'][] = [];
    const plugin = new TestPlugin(ctx => { saved.push(ctx.register); });
    const throws = new TestPlugin(ctx => { saved.push(ctx.register); throw 'error: failed\nagain'; });
    expect(host.activate('ok', plugin, {})).toBeUndefined();
    expect(host.activate('bad', throws, {})).toBe('error: plugin failed to activate: bad (failed again)');
    expect(host.activate('missing', plugin, { commands: ['draw'] })).toBe(
      `error: plugin manifest mismatch: missing (declared: ${draw}, registered: ${empty})`,
    );
    expect(saved).toHaveLength(3);
    for (const register of saved) expect(() => register('commands', 'late', new TestCommand())).toThrow('registration closed');
    expect(registry.names('commands')).toEqual([]);
  });

  it('does not coerce non-Error objects to arbitrary diagnostic text', () => {
    const { host } = setup();
    for (const error of [null, undefined, 42, { toString() { throw new Error('unsafe'); } }]) {
      expect(host.activate('Q', new TestPlugin(() => { throw error; }), {})).toBe(
        'error: plugin failed to activate: Q (unknown error)',
      );
    }
  });

  it('keeps a failed validator fatal even when inspecting its thrown value would throw again', () => {
    const { host, registry } = setup();
    const revoked = Proxy.revocable({}, {});
    revoked.revoke();
    const plugin = new TestPlugin(ctx => {
      ctx.register('commands', 'draw', new TestCommand());
      const broken = { get create(): () => string { throw revoked.proxy; } };
      try { ctx.register('shapes', 'bad', broken); } catch { return; }
    });
    expect(host.activate('Q', plugin, { commands: ['draw'] })).toBe('error: plugin failed to activate: Q (unknown error)');
    expect(registry.names('commands')).toEqual([]);
  });

  it('closes the context before examining a thenable and detects a native promise with a hidden then', () => {
    const { host, registry } = setup();
    const expected = 'error: plugin failed to activate: Q (asynchronous activation is not supported)';
    let late = false;
    const thenable = new TestPlugin(ctx => ({
      get then() {
        try { ctx.register('commands', 'late', new TestCommand()); } catch { late = true; }
        return () => undefined;
      },
    }));
    expect(host.activate('Q', thenable, {})).toBe(expected);
    expect(late).toBe(true);
    const hidden = new TestPlugin(ctx => {
      ctx.register('commands', 'draw', new TestCommand());
      return Object.defineProperty(Promise.reject('hidden rejection'), 'then', { value: null });
    });
    expect(host.activate('Q', hidden, { commands: ['draw'] })).toBe(expected);
    expect(registry.names('commands')).toEqual([]);
  });

  it('keeps Unicode line separators escaped inside a single mismatch diagnostic', () => {
    const { host } = setup();
    expect(host.activate('Q', new TestPlugin(() => undefined), { shapes: ['a\u2028b\u2029c'] })).toBe(
      'error: plugin manifest mismatch: Q (declared: {"shapes":["a\\u2028b\\u2029c"],"commands":[],"attributes":[],"decorators":[]}, ' +
      `registered: ${empty})`,
    );
  });

  it('does not inspect the fulfillment value of an unsupported native Promise again', async () => {
    const { registry, host } = setup();
    let reads = 0;
    const plugin = new TestPlugin(ctx => {
      ctx.register('commands', 'temp', new TestCommand());
      const payload = {};
      const promise = Promise.resolve(payload);
      Object.defineProperty(payload, 'then', {
        get() { reads++; return undefined; },
      });
      return promise;
    });
    expect(host.activate('Q', plugin, { commands: ['temp'] })).toBe(
      'error: plugin failed to activate: Q (asynchronous activation is not supported)',
    );
    expect(registry.names('commands')).toEqual([]);
    const next = new TestCommand();
    const retry = new TestPlugin(ctx => ctx.register('commands', 'temp', next));
    expect(host.activate('R', retry, { commands: ['temp'] })).toBeUndefined();
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(reads).toBe(0);
    expect(registry.get('commands', 'temp')).toBe(next);
  });

  it('rejects resolved and rejected promises and prevents writes after await', async () => {
    const { registry, host } = setup();
    const expected = 'error: plugin failed to activate: Q (asynchronous activation is not supported)';
    let late: unknown;
    const asyncPlugin = new TestPlugin(async ctx => {
      registerAll(ctx, 'temp', instances());
      await Promise.resolve();
      try { ctx.register('commands', 'late', new TestCommand()); } catch (error) { late = error; }
      throw new Error('after await');
    });
    expect(host.activate('Q', asyncPlugin, all('temp'))).toBe(expected);
    expect(host.activate('Q', new TestPlugin(() => Promise.resolve()), {})).toBe(expected);
    expect(host.activate('Q', new TestPlugin(() => Promise.reject('failed')), {})).toBe(expected);
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(late).toMatchObject({ message: 'registration closed' });
    for (const category of categories) expect(registry.names(category)).toEqual([]);
  });
});
