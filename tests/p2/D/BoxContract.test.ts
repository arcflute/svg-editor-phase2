import { expect, it } from 'vitest';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { Rect } from '../../../src/domain/Rect.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { SvgDocument } from '../../../src/domain/SvgDocument.js';
import { defaultShapeProviders } from '../../../src/domain/defaultShapes.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';
import { Box } from '../../../plugins/box/src/Box.js';
import { BoxProvider } from '../../../plugins/box/src/BoxProvider.js';

const boxFactory = () => new ShapeFactory([...defaultShapeProviders(), new BoxProvider()]);

function boxEditorWithStore() {
  const files = new Map<string, string>();
  const store = {
    resolve: (path: string) => path,
    read: (path: string) => {
      const contents = files.get(path);
      if (contents === undefined) throw new Error(`missing: ${path}`);
      return contents;
    },
    writeAtomic: (path: string, contents: string) => { files.set(path, contents); },
  };
  const factory = boxFactory();
  const codec = new XmlSvgCodec(factory);
  const session = new EditorSession(factory, store, codec);
  const dispatcher = new CommandDispatcher(session, factory);
  const tokenizer = new Tokenizer();
  return { files, session, run: (line: string) => dispatcher.execute(tokenizer.tokenize(line)) };
}

it('protects only the required box parts and frees IDs after deleting a composite', () => {
  const factory = boxFactory();
  const document = new SvgDocument(800, 600);
  const outer = factory.create('box', 'outer', { x: 0, y: 0, width: 100, height: 50, label: '外' });
  document.insert(outer);
  const inner = factory.create('box', 'inner', { x: 10, y: 10, width: 40, height: 20, label: '内' });
  document.insert(inner, 'outer');
  document.remove('inner');
  expect(document.find('inner')).toBeUndefined();
  expect(document.require('outer').children.map(child => child.id)).toEqual(['outer-rect', 'outer-label']);

  const copy = outer.clone();
  const copyDocument = new SvgDocument(800, 600, [copy]);
  expect(copy).toBeInstanceOf(Box);
  expect(() => copyDocument.remove('outer-label')).toThrow('cannot detach required child: outer-label');

  document.remove('outer');
  expect(document.find('outer')).toBeUndefined();
  document.insert(factory.create('box', 'outer', { x: 0, y: 0, width: 10, height: 10, label: '新' }));
  expect(document.find('outer-rect')).toBeInstanceOf(Rect);
});

it('saves and reopens boxes through the session as protected Box instances', () => {
  const { files, run, session } = boxEditorWithStore();
  run('init 800 600');
  run('create box n1 120 100 160 60 "开始"');
  run('create box n2 520 100 160 60 "处理数据"');
  expect(run('group flowchart n1 n2')).toEqual(['g#flowchart grouped 2 shapes']);
  run('save "boxes.svg"');
  const saved = files.get('boxes.svg');
  expect(saved).toContain('data-kind="box"');
  expect(saved).toContain('id="flowchart"');
  run('read "boxes.svg"');
  const n1 = session.readTree('n1').nodes[0]!;
  expect(n1.shape.kind).toBe('box');
  expect(n1.children.map(child => child.shape.id)).toEqual(['n1-rect', 'n1-label']);
  expect(() => run('delete n1-rect')).toThrow('cannot detach required child: n1-rect');
  expect(() => run('ungroup n2')).toThrow('cannot ungroup composite shape: n2');
  run('move n2 0 100');
  expect(session.readTree('n2').nodes[0]!.children[0]!.shape.attributes).toMatchObject({ x: 520, y: 200 });
});

it('scales a box and its derived parts as one undoable composite', () => {
  const { run, session } = boxEditorWithStore();
  run('init 800 600');
  run('create box n1 120 100 160 60 "开始"');
  run('scale n1 2');
  let n1 = session.readTree('n1').nodes[0]!;
  expect(n1.shape.kind).toBe('box');
  expect(n1.children[0]!.shape.attributes).toMatchObject({ x: 240, y: 200, width: 320, height: 120 });
  expect(n1.children[1]!.shape.attributes).toMatchObject({ x: 280, y: 270, text: '开始' });
  run('undo');
  n1 = session.readTree('n1').nodes[0]!;
  expect(n1.children[0]!.shape.attributes).toMatchObject({ x: 120, y: 100, width: 160, height: 60 });
  expect(n1.children[1]!.shape.attributes).toMatchObject({ x: 140, y: 135 });
});

it('keeps active boxes and the default path when a later box import is damaged', () => {
  const { files, run, session } = boxEditorWithStore();
  run('init');
  run('create box n1 120 100 160 60 "开始"');
  run('save "good.svg"');
  files.set('bad.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><g id="bad" data-kind="box"></g></svg>');
  expect(() => run('read "bad.svg"')).toThrow('box bad is missing required child: bad-rect');
  expect(session.readDefaultPath()).toBe('good.svg');
  const n1 = session.readTree('n1').nodes[0]!;
  expect(n1.shape.kind).toBe('box');
  expect(n1.children.map(child => child.shape.id)).toEqual(['n1-rect', 'n1-label']);
});
