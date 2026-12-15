import { expect, it } from 'vitest';
import { Circle } from '../../../src/domain/Circle.js';
import { Ellipse } from '../../../src/domain/Ellipse.js';
import { Group } from '../../../src/domain/Group.js';
import { Line } from '../../../src/domain/Line.js';
import { Rect } from '../../../src/domain/Rect.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { Text } from '../../../src/domain/Text.js';
import { defaultShapeProviders, registerDefaultShapes } from '../../../src/domain/defaultShapes.js';
import type { ShapeProvider } from '../../../src/domain/ShapeProvider.js';

it('registers exactly the six default providers in the established order', () => {
  const registrations: Array<{ name: string; provider: ShapeProvider }> = [];
  registerDefaultShapes((name, provider) => { registrations.push({ name, provider }); });
  expect(registrations.map(entry => entry.name)).toEqual(['rect', 'circle', 'ellipse', 'line', 'text', 'g']);
  expect(registrations.map(entry => entry.provider.type)).toEqual(['rect', 'circle', 'ellipse', 'line', 'text', 'g']);
  for (const { name, provider } of registrations) expect(provider.type).toBe(name);
  expect(defaultShapeProviders().map(provider => provider.type)).toEqual(['rect', 'circle', 'ellipse', 'line', 'text', 'g']);
});

it('keeps the legacy create results and metadata through the default providers', () => {
  const factory = new ShapeFactory();
  expect(factory.descriptions().map(description => description.type)).toEqual(['rect', 'circle', 'ellipse', 'line', 'text', 'g']);
  const cases = [
    { type: 'rect', ctor: Rect, attributes: { x: 1, y: 2, width: 3, height: 4 } },
    { type: 'circle', ctor: Circle, attributes: { cx: 1, cy: 2, r: 3 } },
    { type: 'ellipse', ctor: Ellipse, attributes: { cx: 1, cy: 2, rx: 3, ry: 4 } },
    { type: 'line', ctor: Line, attributes: { x1: 1, y1: 2, x2: 3, y2: 4 } },
    { type: 'text', ctor: Text, attributes: { x: 1, y: 2, text: 'Hello' } },
    { type: 'g', ctor: Group, attributes: {} },
  ];
  for (const { type, ctor, attributes } of cases) {
    const shape = factory.create(type, 'shape', attributes);
    expect(shape).toBeInstanceOf(ctor);
    expect(shape.type).toBe(type);
    expect(shape.attributes).toEqual(attributes);
  }
});

it('builds a factory from providers supplied through the registration callback', () => {
  const providers: ShapeProvider[] = [];
  registerDefaultShapes((_name, provider) => providers.push(provider));
  const factory = new ShapeFactory(providers);
  const rect = factory.create('rect', 'r', { x: 0, y: 0, width: 10, height: 20, fill: 'red' });
  const group = factory.create('g', 'g', { fill: 'blue' }, [rect]);
  expect(group).toBeInstanceOf(Group);
  expect(group.children).toEqual([rect]);
  expect(group.fill).toBe('blue');
  expect(rect.fill).toBe('red');
  expect(() => factory.create('rect', 'bad', { x: 1, y: 2, width: 3, height: 4 }, [new Rect('child', 0, 0, 1, 1)]))
    .toThrow('not a container: bad');
  expect(() => factory.create('rect', 'bad2', { x: 1, y: 2, width: 3, height: 4, extra: 1 })).toThrow('unknown attribute: extra');
});
