import { expect, it } from 'vitest';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { DomainError } from '../../../src/domain/DomainError.js';
import { Group } from '../../../src/domain/Group.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import type { Shape } from '../../../src/domain/Shape.js';
import type { ShapeParameter } from '../../../src/domain/ShapeTypeDescription.js';
import type { ShapeProvider } from '../../../src/domain/ShapeProvider.js';
import { FakeShape } from './FakeShape.js';
import { FakeShapeProvider } from './FakeShapeProvider.js';

it('registers explicit providers with frozen, ordered metadata', () => {
  const parameters: ShapeParameter[] = [
    { name: 'size', attribute: 'width', kind: 'number' },
    { name: 'caption', attribute: 'text', kind: 'text', optional: true },
  ];
  const factory = new ShapeFactory([new FakeShapeProvider('note', parameters), new FakeShapeProvider('badge', [])]);
  expect(factory.descriptions().map(description => description.type)).toEqual(['note', 'badge']);
  expect(factory.describe('note')).toEqual({ type: 'note', parameters });
  parameters[0] = { name: 'changed', attribute: 'width', kind: 'text' };
  expect(factory.describe('note').parameters[0]?.name).toBe('size');
  expect(() => Object.assign(factory.describe('note').parameters[0]!, { name: 'other' })).toThrow(TypeError);
  expect(() => (factory.descriptions() as unknown[]).pop()).toThrow(TypeError);
});

it('creates through the registered provider and forwards attributes and children', () => {
  const provider = new FakeShapeProvider('note');
  const factory = new ShapeFactory([provider]);
  const shape = factory.create('note', 'n1', { width: 24, text: 'hello' });
  expect(shape).toBeInstanceOf(FakeShape);
  expect(shape.id).toBe('n1');
  expect(shape.type).toBe('note');
  expect(provider.calls).toEqual([{ id: 'n1', attributes: { width: 24, text: 'hello' }, children: [] }]);

  const seen: Array<readonly Shape[]> = [];
  const holder: ShapeProvider = {
    type: 'holder',
    parameters: [],
    create: (id, _attributes, children = []) => {
      seen.push(children);
      return new Group(id, children);
    },
  };
  const layered = new ShapeFactory([holder]);
  const child = new FakeShape('child');
  const group = layered.create('holder', 'h1', {}, [child]);
  expect(group).toBeInstanceOf(Group);
  expect(group.children).toEqual([child]);
  expect(seen).toEqual([[child]]);
});

it('rejects unknown types and invalid provider registrations', () => {
  const factory = new ShapeFactory([new FakeShapeProvider('note')]);
  for (const action of [() => factory.describe('rect'), () => factory.create('rect', 'r')]) {
    expect(action).toThrowError(new DomainError('UNKNOWN_SHAPE_TYPE', 'unknown shape type: rect (is the plugin loaded?)'));
  }
  const empty = new ShapeFactory([]);
  expect(empty.descriptions()).toEqual([]);
  expect(() => empty.create('rect', 'r')).toThrow('unknown shape type: rect (is the plugin loaded?)');
  expect(() => new ShapeFactory([new FakeShapeProvider('dup'), new FakeShapeProvider('dup')]))
    .toThrowError(new DomainError('DUPLICATE_SHAPE_PROVIDER', 'duplicate shape provider: dup'));
  expect(() => new ShapeFactory([new FakeShapeProvider('  ')]))
    .toThrowError(new DomainError('INVALID_SHAPE_PROVIDER', 'shape provider type must not be empty'));
  expect(() => new ShapeFactory([new FakeShapeProvider('note', 'invalid' as unknown as ShapeParameter[])]))
    .toThrowError(new DomainError('INVALID_SHAPE_PROVIDER', 'shape provider note parameters must be an array'));
});

it('keeps the built-in default factory when no provider array is supplied', () => {
  const factory = new ShapeFactory();
  expect(factory.descriptions().map(description => description.type)).toEqual(['rect', 'circle', 'ellipse', 'line', 'text', 'g']);
  const shape = factory.create('rect', 'r', { x: 1, y: 2, width: 3, height: 4 });
  expect(shape.id).toBe('r');
  expect(shape.type).toBe('rect');
  expect(shape.attributes).toEqual({ x: 1, y: 2, width: 3, height: 4 });
});

it('allows the existing create and help commands to use registered provider metadata', () => {
  const provider = new FakeShapeProvider('note', [
    { name: 'size', attribute: 'width', kind: 'number' },
    { name: 'caption', attribute: 'text', kind: 'text' },
  ]);
  const factory = new ShapeFactory([provider]);
  const session = new EditorSession(factory);
  const dispatcher = new CommandDispatcher(session, factory);
  const tokenizer = new Tokenizer();
  const run = (line: string) => dispatcher.execute(tokenizer.tokenize(line));
  expect(run('init 800 600')).toEqual(['canvas 800x600 created']);
  expect(run('create note n1 24 "Hello"')).toEqual(['note#n1 created']);
  expect(provider.calls).toEqual([{ id: 'n1', attributes: { width: 24, text: 'Hello' }, children: [] }]);
  expect(run('help').join('\n')).toContain('create note <id> <size> "caption" [in <containerId>]');
});
