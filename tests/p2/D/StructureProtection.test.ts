import { expect, it } from 'vitest';
import { Group } from '../../../src/domain/Group.js';
import { Rect } from '../../../src/domain/Rect.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { SvgDocument } from '../../../src/domain/SvgDocument.js';
import { GuardedGroup } from './GuardedGroup.js';

it('vetoes detaching protected children and ungrouping the composite without changing the tree', () => {
  const factory = new ShapeFactory();
  const protectedChild = factory.create('rect', 'p', { x: 0, y: 0, width: 1, height: 1 });
  const other = factory.create('rect', 'o', { x: 2, y: 0, width: 1, height: 1 });
  const guarded = new GuardedGroup('g', 'p', [protectedChild, other]);
  const document = new SvgDocument(800, 600, [guarded]);
  const assertIntact = () => {
    expect(document.roots.map(shape => shape.id)).toEqual(['g']);
    expect(guarded.children.map(shape => shape.id)).toEqual(['p', 'o']);
    expect(document.require('p').parent).toBe(guarded);
    expect(document.elementCount).toBe(3);
  };

  expect(() => document.remove('p')).toThrow('cannot detach required child: p');
  assertIntact();
  expect(() => document.reparent('p')).toThrow('cannot detach required child: p');
  assertIntact();
  const detached = factory.create('g', 'new-group');
  expect(() => document.group(detached, ['p'])).toThrow('cannot detach required child: p');
  expect(detached.parent).toBeNull();
  expect(document.find('new-group')).toBeUndefined();
  assertIntact();
  expect(() => document.ungroup('g')).toThrow('cannot ungroup composite shape: g');
  assertIntact();

  document.remove('o');
  expect(guarded.children.map(shape => shape.id)).toEqual(['p']);
  expect(document.elementCount).toBe(2);
});

it('applies the parent detach guard when ungrouping a protected container child', () => {
  const inner = new Group('inner', [new Rect('leaf', 0, 0, 1, 1)]);
  const outer = new GuardedGroup('outer', 'inner', [inner]);
  const document = new SvgDocument(800, 600, [outer]);
  expect(() => document.ungroup('inner')).toThrow('cannot detach required child: inner');
  expect(document.roots.map(shape => shape.id)).toEqual(['outer']);
  expect(outer.children.map(shape => shape.id)).toEqual(['inner']);
  expect(inner.children.map(shape => shape.id)).toEqual(['leaf']);
  expect(document.find('inner')?.parent).toBe(outer);
});

it('rejects conflicting or internally duplicated subtree IDs before changing the document', () => {
  const document = new SvgDocument(800, 600, [new Rect('existing', 0, 0, 1, 1)]);
  const conflicting = new Group('new-group', [new Rect('existing', 0, 0, 1, 1)]);
  expect(() => document.insert(conflicting)).toThrow('id already exists: existing');
  expect(document.elementCount).toBe(1);
  expect(document.roots.map(shape => shape.id)).toEqual(['existing']);
  expect(document.find('new-group')).toBeUndefined();
  expect(conflicting.parent).toBeNull();

  const duplicated = new Group('duplicated', [new Rect('dup', 0, 0, 1, 1), new Rect('dup', 0, 0, 1, 1)]);
  expect(() => document.insert(duplicated)).toThrow('id already exists: dup');
  expect(document.elementCount).toBe(1);
  expect(document.find('dup')).toBeUndefined();
  expect(duplicated.parent).toBeNull();

  const valid = new Group('valid', [new Rect('valid-r', 0, 0, 1, 1)]);
  document.insert(valid);
  expect(document.elementCount).toBe(3);
  expect(document.require('valid-r').parent).toBe(valid);
});
