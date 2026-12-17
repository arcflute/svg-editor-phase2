import { expect, it } from 'vitest';
import { DomainError } from '../../../src/domain/DomainError.js';
import { Group } from '../../../src/domain/Group.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { defaultShapeProviders } from '../../../src/domain/defaultShapes.js';
import type { Shape } from '../../../src/domain/Shape.js';
import type { ShapeProvider } from '../../../src/domain/ShapeProvider.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';
import { BadgeProvider } from './BadgeProvider.js';
import { FakeShape } from './FakeShape.js';

const wrap = (body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">${body}</svg>`;

it('dispatches a marked element to its provider readElement with raw attributes and built children', () => {
  const badge = new BadgeProvider();
  const codec = new XmlSvgCodec(new ShapeFactory([...defaultShapeProviders(), badge]));
  const result = codec.decode(wrap('<g id="b1" data-kind="badge" fill="red"><rect id="r1" x="0" y="0" width="1" height="2"/><text id="t1" x="0" y="0">hi</text></g>'));
  expect(result.warnings).toEqual([]);
  expect(badge.reads).toHaveLength(1);
  const context = badge.reads[0]!;
  expect(context.id).toBe('b1');
  expect(context.attributes).toEqual({ fill: 'red' });
  expect(context.text).toBe('');
  expect(context.children.map(child => child.id)).toEqual(['r1', 't1']);
  expect(result.document.require('b1')).toBeInstanceOf(FakeShape);
  expect(result.document.require('b1').type).toBe('badge');
});

it('rejects an unclaimed container marker by default', () => {
  const codec = new XmlSvgCodec(new ShapeFactory());
  expect(() => codec.decode(wrap('<g id="g1" data-kind="widget"/>'))).toThrow(/^unsupported data-kind: widget$/);
});

it('falls back and warns only for an explicitly allowed legacy pair', () => {
  const codec = new XmlSvgCodec(new ShapeFactory(), (element, kind) => element === 'g' && kind === 'widget');
  const result = codec.decode(wrap('<g id="g1" data-kind="widget"><rect id="r1" x="0" y="0" width="1" height="2"/></g>'));
  expect(result.document.require('g1')).toBeInstanceOf(Group);
  expect(result.document.require('g1').children.map(child => child.id)).toEqual(['r1']);
  expect(result.warnings).toEqual(['warning: imported widget g1 as ordinary g']);
  expect(() => codec.decode(wrap('<g id="other" data-kind="box"/>'))).toThrow('unsupported data-kind: box');
  expect(() => codec.decode(wrap('<g id="blank" data-kind=" "/>'))).toThrow('unsupported data-kind');
});

it('does not let a permissive compatibility rule downgrade leaves or emit multi-line warnings', () => {
  const codec = new XmlSvgCodec(new ShapeFactory(), () => true);
  expect(() => codec.decode(wrap('<rect id="r" x="1" y="2" width="3" height="4" data-kind="box"/>')))
    .toThrow('unsupported data-kind: box');
  expect(() => codec.decode(wrap('<g id="g" data-kind="box&#10;other"/>'))).toThrow('unsupported data-kind');
  const result = codec.decode(wrap('<g id="x&#10;y" data-kind="widget"/>'));
  expect(result.document.require('x\ny')).toBeInstanceOf(Group);
  expect(result.warnings).toEqual(['warning: imported widget x y as ordinary g']);
});

it('does not fall back when a claimed provider readElement fails', () => {
  const provider: ShapeProvider = {
    type: 'strict',
    displayKind: 'g',
    dataKind: 'strict',
    parameters: [],
    create: (id: string): Shape => new Group(id),
    readElement: () => { throw new Error('damaged composite'); },
  };
  const codec = new XmlSvgCodec(new ShapeFactory([...defaultShapeProviders(), provider]), () => true);
  expect(() => codec.decode(wrap('<g id="x" data-kind="strict"/>'))).toThrow('damaged composite');
});

it('rejects duplicate serialized element identities', () => {
  const provider = (type: string): ShapeProvider => ({
    type, displayKind: 'g', dataKind: 'badge', parameters: [],
    create: (id: string): Shape => new FakeShape(id, type),
  });
  expect(() => new ShapeFactory([...defaultShapeProviders(), provider('first'), provider('second')]))
    .toThrowError(new DomainError('DUPLICATE_XML_PROVIDER', 'duplicate XML provider: g (badge)'));
});

it('rejects blank display and data kind metadata', () => {
  const provider = (): ShapeProvider => ({
    type: 'identity', parameters: [], create: (id: string): Shape => new Group(id),
  });
  expect(() => new ShapeFactory([{ ...provider(), displayKind: ' ' }]))
    .toThrowError(new DomainError('INVALID_SHAPE_PROVIDER', 'shape provider identity display kind must not be empty'));
  expect(() => new ShapeFactory([{ ...provider(), dataKind: ' ' }]))
    .toThrowError(new DomainError('INVALID_SHAPE_PROVIDER', 'shape provider identity data kind must not be empty'));
});
