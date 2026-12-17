import { expect, it } from 'vitest';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { Group } from '../../../src/domain/Group.js';
import { Rect } from '../../../src/domain/Rect.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { SvgDocument } from '../../../src/domain/SvgDocument.js';
import { Text } from '../../../src/domain/Text.js';
import { defaultShapeProviders } from '../../../src/domain/defaultShapes.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';
import { Box } from '../../../plugins/box/src/Box.js';
import { BoxProvider } from '../../../plugins/box/src/BoxProvider.js';

const boxFactory = () => new ShapeFactory([...defaultShapeProviders(), new BoxProvider()]);
const wrap = (body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">${body}</svg>`;

it('serializes the box marker and round-trips parts and outer styles', () => {
  const factory = boxFactory();
  const codec = new XmlSvgCodec(factory);
  const box = factory.create('box', 'n1', { x: 120, y: 100, width: 160, height: 60, label: '开始' });
  box.set('stroke', 'blue');
  box.set('stroke-width', 2);
  const xml = codec.encode(new SvgDocument(800, 600, [box]));
  expect(xml).toContain('<g id="n1" stroke="blue" stroke-width="2" data-kind="box">');
  expect(xml).toContain('id="n1-rect"');
  expect(xml).toContain('id="n1-label"');
  expect(xml).toContain('>开始</text>');
  const result = codec.decode(xml);
  expect(result.warnings).toEqual([]);
  const read = result.document.require('n1');
  expect(read).toBeInstanceOf(Box);
  expect(read.describe().kind).toBe('box');
  expect(read.style).toEqual({ stroke: 'blue', 'stroke-width': 2 });
  expect(read.children.map(child => child.id)).toEqual(['n1-rect', 'n1-label']);
  expect(read.children[0]).toBeInstanceOf(Rect);
  expect(read.children[1]).toBeInstanceOf(Text);
  expect(read.children[0]!.attributes).toMatchObject({ x: 120, y: 100, width: 160, height: 60, fill: '#4a90d9' });
  expect(read.children[1]!.attributes).toMatchObject({ x: 140, y: 135, text: '开始' });
  expect(codec.encode(result.document)).toBe(xml);
});

it('round-trips nested boxes and preserves extra children', () => {
  const factory = boxFactory();
  const codec = new XmlSvgCodec(factory);
  const document = new SvgDocument(800, 600);
  const outer = factory.create('box', 'outer', { x: 0, y: 0, width: 100, height: 50, label: '外' });
  document.insert(outer);
  const inner = factory.create('box', 'inner', { x: 10, y: 10, width: 40, height: 20, label: '内' });
  document.insert(inner, 'outer');
  const xml = codec.encode(document);
  expect(xml.match(/data-kind="box"/gu)).toHaveLength(2);
  const result = codec.decode(xml);
  expect(result.warnings).toEqual([]);
  const readOuter = result.document.require('outer');
  expect(readOuter).toBeInstanceOf(Box);
  expect(readOuter.children.map(child => child.id)).toEqual(['outer-rect', 'outer-label', 'inner']);
  const readInner = result.document.require('inner');
  expect(readInner).toBeInstanceOf(Box);
  expect(readInner.parent).toBe(readOuter);
  expect(readInner.children.map(child => child.id)).toEqual(['inner-rect', 'inner-label']);
});

it('downgrades box elements to ordinary groups without the plugin and drops the marker on save', () => {
  const factory = boxFactory();
  const codec = new XmlSvgCodec(factory);
  const box = factory.create('box', 'n1', { x: 120, y: 100, width: 160, height: 60, label: '开始' });
  const xml = codec.encode(new SvgDocument(800, 600, [box]));
  const plainCodec = new XmlSvgCodec(new ShapeFactory());
  const result = plainCodec.decode(xml);
  expect(result.warnings).toEqual(['warning: imported box n1 as ordinary g']);
  const read = result.document.require('n1');
  expect(read).toBeInstanceOf(Group);
  expect(read).not.toBeInstanceOf(Box);
  expect(read.children.map(child => child.id)).toEqual(['n1-rect', 'n1-label']);
  expect(plainCodec.encode(result.document)).not.toContain('data-kind');
});

it('rejects incomplete or mismatched box structures before returning a document', () => {
  const codec = new XmlSvgCodec(boxFactory());
  const cases: Array<[string, string]> = [
    [wrap('<g id="b1" data-kind="box"><rect id="b1-rect" x="0" y="0" width="10" height="10"/></g>'),
      'box b1 is missing required child: b1-label'],
    [wrap('<g id="b2" data-kind="box"><text id="b2-rect" x="0" y="0">x</text><text id="b2-label" x="0" y="0">y</text></g>'),
      'box b2 requires b2-rect to be a rect'],
    [wrap('<g id="b3" data-kind="box">stray<rect id="b3-rect" x="0" y="0" width="1" height="1"/><text id="b3-label" x="0" y="0">x</text></g>'),
      'unexpected text in box b3'],
    [wrap('<g id="b4" data-kind="box" x="1"><rect id="b4-rect" x="0" y="0" width="1" height="1"/><text id="b4-label" x="0" y="0">x</text></g>'),
      'unknown attribute: x'],
    [wrap('<g id="b5" data-kind="box"><rect id="b5-rect" x="0" y="0" width="1" height="1"/><text id="b5-label" x="0" y="0">x</text></g><rect id="b5-rect" x="2" y="2" width="1" height="1"/>'),
      'id already exists: b5-rect'],
  ];
  for (const [xml, message] of cases) expect(() => codec.decode(xml)).toThrow(message);
});

it('keeps the existing document when a damaged box cannot be imported', () => {
  const factory = boxFactory();
  const codec = new XmlSvgCodec(factory);
  const xml = wrap('<g id="bad" data-kind="box"></g>');
  const store = {
    resolve: (path: string) => path,
    read: (_path: string) => xml,
    writeAtomic: (_path: string, _contents: string) => {},
  };
  const session = new EditorSession(factory, store, codec);
  session.initialize(800, 600);
  expect(() => session.read('bad.svg')).toThrow('box bad is missing required child: bad-rect');
  expect(session.readDefaultPath()).toBeNull();
  expect(session.readTree()).toEqual({ canvas: { width: 800, height: 600 }, nodes: [] });
});
