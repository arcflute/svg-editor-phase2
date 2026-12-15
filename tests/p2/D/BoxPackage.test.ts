import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { Group } from '../../../src/domain/Group.js';
import { Rect } from '../../../src/domain/Rect.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { ShapeKinds } from '../../../src/domain/ShapeKinds.js';
import { Text } from '../../../src/domain/Text.js';
import { defaultShapeProviders } from '../../../src/domain/defaultShapes.js';
import boxPlugin from '../../../plugins/box/src/index.js';
import { Box } from '../../../plugins/box/src/Box.js';
import { BoxFillHandler } from '../../../plugins/box/src/BoxFillHandler.js';
import { BoxLabelHandler } from '../../../plugins/box/src/BoxLabelHandler.js';
import { BoxProvider } from '../../../plugins/box/src/BoxProvider.js';

function boxEditor() {
  const factory = new ShapeFactory([...defaultShapeProviders(), new BoxProvider()]);
  const session = new EditorSession(factory);
  const dispatcher = new CommandDispatcher(session, factory);
  const tokenizer = new Tokenizer();
  return { factory, session, run: (line: string) => dispatcher.execute(tokenizer.tokenize(line)) };
}

it('activates the plugin as shapes/box and both attribute handlers', () => {
  const registrations: Array<{ category: string; name: string; implementation: unknown }> = [];
  const context = {
    register: (category: string, name: string, implementation: unknown): void => {
      registrations.push({ category, name, implementation });
    },
  };
  boxPlugin.activate(context);
  expect(registrations.map(({ category, name }) => [category, name])).toEqual([
    ['shapes', 'box'],
    ['attributes', 'box-fill'],
    ['attributes', 'box-label'],
  ]);
  expect(registrations[0]?.implementation).toBeInstanceOf(BoxProvider);
  expect(registrations[1]?.implementation).toBeInstanceOf(BoxFillHandler);
  expect(registrations[2]?.implementation).toBeInstanceOf(BoxLabelHandler);
  const manifest = JSON.parse(readFileSync(new URL('../../../plugins/box/package.json', import.meta.url), 'utf8')) as {
    contributes: Record<string, string[]>;
  };
  expect(manifest.contributes).toEqual({
    shapes: ['box'],
    attributes: ['box-fill', 'box-label'],
  });
});

it('creates a complete box subtree with the documented layout and logical kind', () => {
  const factory = new ShapeFactory([...defaultShapeProviders(), new BoxProvider()]);
  expect(factory.describe('box').parameters).toEqual([
    { name: 'x', attribute: 'x', kind: 'number' },
    { name: 'y', attribute: 'y', kind: 'number' },
    { name: 'w', attribute: 'width', kind: 'number' },
    { name: 'h', attribute: 'height', kind: 'number' },
    { name: 'label', attribute: 'label', kind: 'text' },
  ]);
  const box = factory.create('box', 'n1', { x: 120, y: 100, width: 160, height: 60, label: '开始' });
  expect(box).toBeInstanceOf(Box);
  expect(box).toBeInstanceOf(Group);
  expect(box.type).toBe('g');
  expect(box.isContainer).toBe(true);
  expect(box.describe().kind).toBe('box');
  expect(ShapeKinds.kindOf(box.describe())).toBe('box');
  const rect = box.children[0]!;
  const text = box.children[1]!;
  expect(rect).toBeInstanceOf(Rect);
  expect(rect.id).toBe('n1-rect');
  expect(rect.attributes).toMatchObject({ x: 120, y: 100, width: 160, height: 60, fill: '#4a90d9' });
  expect(rect.style).toEqual({ fill: '#4a90d9' });
  expect(ShapeKinds.kindOf(rect.describe())).toBe('rect');
  expect(text).toBeInstanceOf(Text);
  expect(text.id).toBe('n1-label');
  expect(text.attributes).toEqual({ x: 140, y: 135, text: '开始' });
});

it('uses the existing create command for box output and exposes the result in tree queries', () => {
  const { run, session } = boxEditor();
  run('init 800 600');
  expect(run('create box n1 120 100 160 60 "开始"'))
    .toEqual(['box#n1 created (g#n1 + rect#n1-rect + text#n1-label)']);
  const view = session.readTree('n1');
  expect(view.nodes).toHaveLength(1);
  expect(view.nodes[0]!.shape.type).toBe('g');
  expect(view.nodes[0]!.shape.kind).toBe('box');
  expect(view.nodes[0]!.children.map(child => child.shape.id)).toEqual(['n1-rect', 'n1-label']);
  expect(run('create box n2 520 100 160 60 "处理数据" in n1')[0]).toContain('box#n2 created');
  const nested = session.readTree('n1').nodes[0]!;
  expect(nested.children.map(child => child.shape.id)).toEqual(['n1-rect', 'n1-label', 'n2']);
});

it('moves, groups, nests, undoes and refuses ungrouping as one composite', () => {
  const { run, session } = boxEditor();
  run('init');
  run('create box n1 120 100 160 60 "开始"');
  run('create box n2 520 100 160 60 "处理数据"');
  run('create line arrow1 280 130 520 130 black');
  expect(run('group flowchart n1 n2 arrow1')).toEqual(['g#flowchart grouped 3 shapes']);
  run('move n2 0 100');
  let n2 = session.readTree('n2').nodes[0]!;
  expect(n2.children[0]!.shape.attributes).toMatchObject({ x: 520, y: 200 });
  expect(n2.children[1]!.shape.attributes).toMatchObject({ x: 540, y: 235, text: '处理数据' });
  run('undo');
  n2 = session.readTree('n2').nodes[0]!;
  expect(n2.children[0]!.shape.attributes).toMatchObject({ x: 520, y: 100 });
  expect(n2.children[1]!.shape.attributes).toMatchObject({ x: 540, y: 135 });
  run('create box n3 10 10 80 40 "子框" in n1');
  expect(session.readTree('n1').nodes[0]!.children[2]!.children.map(child => child.shape.id))
    .toEqual(['n3-rect', 'n3-label']);
  expect(() => run('ungroup n2')).toThrow('cannot ungroup composite shape: n2');
  run('delete n2');
  expect(() => run('show n2')).toThrow('no such shape: n2');
  run('undo');
  expect(session.readTree('n2').nodes[0]!.shape.kind).toBe('box');
});

it('rejects required-part detach operations and keeps the composite intact', () => {
  const { run, session } = boxEditor();
  run('init');
  run('create box n1 120 100 160 60 "开始"');
  run('create g other');
  for (const line of ['delete n1-rect', 'delete n1-label', 'addto other n1-rect', 'group fresh n1-rect', 'ungroup n1']) {
    expect(() => run(line)).toThrow(line === 'ungroup n1' ? 'cannot ungroup composite shape: n1' : 'cannot detach required child');
  }
  expect(session.readTree('n1').nodes[0]!.children.map(child => child.shape.id)).toEqual(['n1-rect', 'n1-label']);
  run('delete n1');
  expect(session.readTree().nodes.map(node => node.shape.id)).toEqual(['other']);
});

it('fails atomically when derived or box IDs already exist', () => {
  const { run, session } = boxEditor();
  run('init');
  run('create rect n1-rect 0 0 10 10 red');
  expect(() => run('create box n1 120 100 160 60 "开始"')).toThrow('id already exists: n1-rect');
  expect(session.readTree().nodes.map(node => node.shape.id)).toEqual(['n1-rect']);
  run('create box n2 0 0 20 20 "existing"');
  expect(() => run('create box n2 10 10 20 20 "again"')).toThrow('id already exists: n2');
  expect(session.readTree().nodes.map(node => node.shape.id)).toEqual(['n1-rect', 'n2']);
  run('create text n3-label 0 0 "occupied"');
  expect(() => run('create box n3 10 10 20 20 "box"')).toThrow('id already exists: n3-label');
  expect(session.readTree().nodes.map(node => node.shape.id)).toEqual(['n1-rect', 'n2', 'n3-label']);
});
