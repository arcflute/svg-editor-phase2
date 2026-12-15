import { expect, it } from 'vitest';
import type { EditPort, NodeInfo } from '../../../plugins/box/src/AttributePorts.js';
import { BoxFillHandler } from '../../../plugins/box/src/BoxFillHandler.js';
import { BoxLabelHandler } from '../../../plugins/box/src/BoxLabelHandler.js';

const box = (id: string | null = 'n1'): NodeInfo => Object.freeze({
  id, kind: 'box', displayKind: 'g', container: true, children: Object.freeze([]),
});

const ordinaryGroup = (): NodeInfo => Object.freeze({
  id: 'g1', kind: 'g', displayKind: 'box', container: true, children: Object.freeze([]),
});

it('matches only fill or label on logical box nodes, ignoring display kind', () => {
  const fill = new BoxFillHandler();
  const label = new BoxLabelHandler();
  expect(fill.handles(box(), 'fill')).toBe(true);
  expect(fill.handles(box(), 'label')).toBe(false);
  expect(label.handles(box(), 'label')).toBe(true);
  expect(label.handles(box(), 'fill')).toBe(false);
  expect(fill.handles(ordinaryGroup(), 'fill')).toBe(false);
  expect(label.handles(ordinaryGroup(), 'label')).toBe(false);
});

it('routes fill and label to the derived parts through the candidate edit port', () => {
  const calls: Array<[string, string, string]> = [];
  const edit: EditPort = {
    find: () => { throw new Error('find must not be called'); },
    setAllowed: (id, attr, value) => { calls.push([id, attr, value]); },
  };
  new BoxFillHandler().apply(edit, box(), 'fill', '#f5a623');
  new BoxLabelHandler().apply(edit, box(), 'label', '处理数据 v2');
  expect(calls).toEqual([
    ['n1-rect', 'fill', '#f5a623'],
    ['n1-label', 'text', '处理数据 v2'],
  ]);
});

it('propagates candidate port failures and rejects a box target without an id', () => {
  const edit: EditPort = {
    find: () => undefined,
    setAllowed: () => { throw new Error('no such shape: n1-label'); },
  };
  expect(() => new BoxLabelHandler().apply(edit, box(), 'label', '新')).toThrow('no such shape: n1-label');
  expect(() => new BoxFillHandler().apply(edit, box(null), 'fill', 'red')).toThrow('box target must have an id');
});
