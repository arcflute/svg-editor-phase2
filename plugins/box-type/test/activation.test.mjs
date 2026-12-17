import assert from 'node:assert/strict';
import test from 'node:test';
import plugin from '@svgframe/plugin-box-type';
import manifest from '../package.json' with { type: 'json' };

function activate() {
  const calls = [];
  plugin.activate({ register: (...args) => calls.push(args) });
  assert.equal(calls.length, 1);
  const [category, name, label] = calls[0];
  assert.equal(category, 'decorators');
  assert.equal(name, 'box-type-label');
  assert.deepEqual(manifest.contributes, { [category]: [name] });
  return label;
}

test('the built package registers a fresh decorator per activation', () => {
  assert.notEqual(activate(), activate());
});

test('only the logical kind is read, even for a box displayed as a group', () => {
  const label = activate();
  const node = Object.freeze({
    kind: 'box',
    get displayKind() { throw new Error('display kind should not be read'); },
    get children() { throw new Error('children should not be read'); },
    get id() { throw new Error('id should not be read'); },
    get container() { throw new Error('container should not be read'); },
  });
  assert.equal(label.decorate(node), '(box)');
});

test('lookalikes and near matches are skipped', () => {
  const label = activate();
  for (const kind of ['svg', 'g', 'rect', 'text', 'Box', 'box ', 'box-type', '']) {
    assert.equal(label.decorate({ kind, displayKind: 'box', id: 'box', container: true }), '');
  }
});

test('activation propagates registration failures to the host', () => {
  const failure = new Error('duplicate registration');
  assert.throws(() => plugin.activate({ register() { throw failure; } }), error => error === failure);
});
