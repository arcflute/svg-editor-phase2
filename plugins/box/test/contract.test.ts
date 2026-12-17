import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditPort, NodeInfo } from '../src/AttributePorts.js';
import { Box } from '../src/Box.js';
import { BoxFillHandler } from '../src/BoxFillHandler.js';
import { BoxLabelHandler } from '../src/BoxLabelHandler.js';
import { BoxProvider } from '../src/BoxProvider.js';

const attributes = { x: 120, y: 100, width: 160, height: 60, label: '开始' };

test('creates, serializes and reads a complete box through the provider', () => {
  const provider = new BoxProvider();
  const created = provider.create('n1', attributes);
  if (!(created instanceof Box)) throw new Error('expected a Box');
  assert.equal(provider.displayKind, 'g');
  assert.equal(provider.dataKind, 'box');
  assert.equal(created.type, 'g');
  assert.equal(created.describe().kind, 'box');
  assert.deepEqual(created.children.map(child => child.id), ['n1-rect', 'n1-label']);
  assert.equal(created.toElement().attributes['data-kind'], 'box');

  const children = created.children.map(child => child.clone());
  const read = provider.readElement({
    id: 'n1',
    attributes: { stroke: 'blue', 'stroke-width': '2' },
    text: '',
    children,
  });
  if (!(read instanceof Box)) throw new Error('expected a Box');
  assert.deepEqual(read.style, { stroke: 'blue', 'stroke-width': 2 });
  assert.deepEqual(read.children.map(child => child.id), ['n1-rect', 'n1-label']);
  assert.equal(read.toElement().attributes['data-kind'], 'box');
});

test('rejects a box read that lacks a required direct child', () => {
  const provider = new BoxProvider();
  const created = provider.create('n1', attributes);
  if (!(created instanceof Box)) throw new Error('expected a Box');
  assert.throws(() => provider.readElement({
    id: 'n1',
    attributes: {},
    text: '',
    children: [created.children[0]!.clone()],
  }), /missing required child: n1-label/);
});

test('matches logical box kind and writes fill and label through the edit port', () => {
  const target: NodeInfo = { id: 'n1', kind: 'box', displayKind: 'g', container: true, children: [] };
  const lookalike: NodeInfo = { id: 'g1', kind: 'g', displayKind: 'box', container: true, children: [] };
  const fill = new BoxFillHandler();
  const label = new BoxLabelHandler();
  assert.equal(fill.handles(target, 'fill'), true);
  assert.equal(fill.handles(target, 'label'), false);
  assert.equal(label.handles(target, 'label'), true);
  assert.equal(label.handles(target, 'fill'), false);
  assert.equal(fill.handles(lookalike, 'fill'), false);
  assert.equal(label.handles(lookalike, 'label'), false);

  const calls: Array<[string, string, string]> = [];
  const edit: EditPort = {
    find: () => undefined,
    setAllowed: (id, attr, value) => { calls.push([id, attr, value]); },
  };
  fill.apply(edit, target, 'fill', '#f5a623');
  label.apply(edit, target, 'label', '处理数据 v2');
  assert.deepEqual(calls, [
    ['n1-rect', 'fill', '#f5a623'],
    ['n1-label', 'text', '处理数据 v2'],
  ]);
});
