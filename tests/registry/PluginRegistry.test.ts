import { describe, expect, expectTypeOf, it } from 'vitest';
import { DuplicateRegistrationError } from '../../src/registry/DuplicateRegistrationError.js';
import { PluginRegistry } from '../../src/registry/PluginRegistry.js';
import { TestAttribute } from './fixtures/TestAttribute.js';
import { TestCommand } from './fixtures/TestCommand.js';
import { TestDecorator } from './fixtures/TestDecorator.js';
import { TestShape } from './fixtures/TestShape.js';

interface Extensions {
  shapes: TestShape;
  commands: TestCommand;
  attributes: TestAttribute;
  decorators: TestDecorator;
}

const categories = ['shapes', 'commands', 'attributes', 'decorators'] as const;

describe('PluginRegistry', () => {
  it('publishes four distinct instances under the same name only on commit', () => {
    const registry = new PluginRegistry<Extensions>();
    const stage = registry.begin();
    const shape = new TestShape();
    const command = new TestCommand();
    const attribute = new TestAttribute();
    const decorator = new TestDecorator();
    stage.context.register('shapes', 'same', shape);
    stage.context.register('commands', 'same', command);
    stage.context.register('attributes', 'same', attribute);
    stage.context.register('decorators', 'same', decorator);

    for (const category of categories) {
      expect(stage.names(category)).toEqual(['same']);
      expect(registry.names(category)).toEqual([]);
      expect(registry.get(category, 'same')).toBeUndefined();
    }
    stage.commit();
    expect(registry.get('shapes', 'same')).toBe(shape);
    expect(registry.get('commands', 'same')).toBe(command);
    expect(registry.get('attributes', 'same')).toBe(attribute);
    expect(registry.get('decorators', 'same')).toBe(decorator);
    expectTypeOf(registry.get('shapes', 'same')).toEqualTypeOf<TestShape | undefined>();
    expectTypeOf(registry.get('commands', 'same')).toEqualTypeOf<TestCommand | undefined>();
    expectTypeOf(registry.get('attributes', 'same')).toEqualTypeOf<TestAttribute | undefined>();
    expectTypeOf(registry.get('decorators', 'same')).toEqualTypeOf<TestDecorator | undefined>();
  });

  it('discards a whole stage without changing successful registrations', () => {
    const registry = new PluginRegistry<Extensions>();
    const first = registry.begin();
    const original = new TestShape();
    first.context.register('shapes', 'kept', original);
    first.commit();

    const stage = registry.begin();
    stage.context.register('shapes', 'lost', new TestShape());
    stage.context.register('commands', 'lost', new TestCommand());
    stage.context.register('attributes', 'lost', new TestAttribute());
    stage.context.register('decorators', 'lost', new TestDecorator());
    expect(stage.names('shapes')).toEqual(['lost']);
    stage.discard();
    for (const category of categories) expect(registry.get(category, 'lost')).toBeUndefined();
    expect(registry.get('shapes', 'kept')).toBe(original);
  });

  it('rejects the whole cross-category stage even if the plugin catches a duplicate', () => {
    const registry = new PluginRegistry<Extensions>();
    const stage = registry.begin();
    const { register } = stage.context;
    register('commands', 'draw', new TestCommand());
    register('shapes', 's', new TestShape());
    register('attributes', 'a', new TestAttribute());
    register('decorators', 'd', new TestDecorator());
    expect(() => register('commands', 'draw', new TestCommand())).toThrow(DuplicateRegistrationError);
    expect(() => stage.commit()).toThrow(/^duplicate registration: commands\/draw$/);
    expect(() => register('commands', 'late', new TestCommand())).toThrow();
    for (const category of categories) expect(registry.names(category)).toEqual([]);
  });

  it('keeps the old instance on conflict and gives the host an exact single-prefix diagnostic', () => {
    const registry = new PluginRegistry<Extensions>();
    const first = registry.begin();
    const kept = new TestAttribute();
    first.context.register('attributes', 'color', kept);
    first.commit();

    const stage = registry.begin();
    stage.context.register('shapes', 's', new TestShape());
    try {
      stage.context.register('attributes', 'color', new TestAttribute());
      expect.fail('expected a duplicate');
    } catch (error) {
      expect(error).toBeInstanceOf(DuplicateRegistrationError);
      if (!(error instanceof Error)) throw error;
      expect(`error: ${error.message}`).toBe('error: duplicate registration: attributes/color');
    }
    expect(() => stage.commit()).toThrow(DuplicateRegistrationError);
    stage.discard();
    expect(registry.names('shapes')).toEqual([]);
    expect(registry.get('attributes', 'color')).toBe(kept);
    const retry = registry.begin();
    retry.context.register('shapes', 's', new TestShape());
    retry.commit();
    expect(registry.names('shapes')).toEqual(['s']);
  });

  it('keeps the original diagnostic independent of a caught error object', () => {
    const stage = new PluginRegistry<Extensions>().begin();
    stage.context.register('shapes', 's', new TestShape());
    try {
      stage.context.register('shapes', 's', new TestShape());
    } catch (error) {
      if (!(error instanceof DuplicateRegistrationError)) throw error;
      Reflect.set(error, 'message', 'changed');
    }
    expect(() => stage.commit()).toThrow(/^duplicate registration: shapes\/s$/);
  });

  it('rejects invalid JavaScript registrations without coercing keys or leaking earlier entries', () => {
    for (const args of [
      [['commands'], 'c', new TestCommand()],
      ['constructor', 'c', new TestCommand()],
      ['commands', 1, new TestCommand()],
      ['commands', 'c', null],
    ]) {
      const registry = new PluginRegistry<Extensions>();
      const stage = registry.begin();
      stage.context.register('shapes', 's', new TestShape());
      expect(() => Reflect.apply(stage.context.register, undefined, args)).toThrow(TypeError);
      expect(() => stage.commit()).toThrow(TypeError);
      for (const category of categories) expect(registry.names(category)).toEqual([]);
    }
  });

  it('isolates registry instances, including duplicate checks', () => {
    const left = new PluginRegistry<Extensions>();
    const right = new PluginRegistry<Extensions>();
    const first = left.begin();
    const second = right.begin();
    const a = new TestCommand();
    const b = new TestCommand();
    first.context.register('commands', 'run', a);
    first.commit();
    expect(right.get('commands', 'run')).toBeUndefined();
    second.context.register('commands', 'run', b);
    second.commit();
    expect(left.get('commands', 'run')).toBe(a);
    expect(right.get('commands', 'run')).toBe(b);
  });

  it('preserves insertion order and returns frozen snapshots across commits', () => {
    const registry = new PluginRegistry<Extensions>();
    const first = registry.begin();
    first.context.register('decorators', 'z', new TestDecorator());
    const staged = first.names('decorators');
    first.context.register('decorators', 'a', new TestDecorator());
    expect(staged).toEqual(['z']);
    expect(() => Object.assign(staged, { 0: 'changed' })).toThrow(TypeError);
    first.commit();
    const published = registry.names('decorators');
    expect(() => Object.assign(published, { 0: 'changed' })).toThrow(TypeError);

    const second = registry.begin();
    second.context.register('decorators', 'm', new TestDecorator());
    second.commit();
    expect(published).toEqual(['z', 'a']);
    expect(registry.names('decorators')).toEqual(['z', 'a', 'm']);
  });

  it.each(['commit', 'discard'] as const)('revokes even a detached register after %s', end => {
    const registry = new PluginRegistry<Extensions>();
    const stage = registry.begin();
    expect(Reflect.ownKeys(stage.context)).toEqual(['register']);
    expect(Object.isFrozen(stage.context)).toBe(true);
    const { register } = stage.context;
    register('shapes', 'early', new TestShape());
    stage[end]();
    expect(() => register('shapes', 'late', new TestShape())).toThrow('registration closed');
    expect(() => stage.names('shapes')).toThrow('registration closed');
    expect(() => stage.commit()).toThrow('registration closed');
    stage.discard();
    expect(registry.names('shapes')).toEqual(end === 'commit' ? ['early'] : []);
  });

  it('rechecks an overlapping conflict in the last category before publishing any category', () => {
    const registry = new PluginRegistry<Extensions>();
    const earlier = registry.begin();
    const later = registry.begin();
    const winner = new TestDecorator();
    earlier.context.register('shapes', 's', new TestShape());
    earlier.context.register('commands', 'c', new TestCommand());
    earlier.context.register('attributes', 'a', new TestAttribute());
    earlier.context.register('decorators', 'd', new TestDecorator());
    later.context.register('decorators', 'd', winner);
    later.commit();
    expect(() => earlier.commit()).toThrow(/^duplicate registration: decorators\/d$/);
    expect(() => earlier.commit()).toThrow('registration closed');
    expect(() => earlier.context.register('shapes', 'late', new TestShape())).toThrow('registration closed');
    expect(registry.get('decorators', 'd')).toBe(winner);
    for (const category of ['shapes', 'commands', 'attributes'] as const) expect(registry.names(category)).toEqual([]);
  });

  it('retains both disjoint stages in commit order', () => {
    const registry = new PluginRegistry<Extensions>();
    const first = registry.begin();
    const second = registry.begin();
    first.context.register('commands', 'first', new TestCommand());
    second.context.register('commands', 'second', new TestCommand());
    second.commit();
    expect(first.names('commands')).toEqual(['first']);
    first.commit();
    expect(registry.names('commands')).toEqual(['second', 'first']);
  });
});
