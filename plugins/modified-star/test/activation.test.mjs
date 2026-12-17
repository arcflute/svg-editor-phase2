import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import plugin from '@svgframe/plugin-modified-star';
import manifest from '../package.json' with { type: 'json' };

function activate() {
  const entries = [];
  plugin.activate({ register: (...entry) => entries.push(entry) });
  assert.equal(entries.length, 1);
  const [[category, name, star]] = entries;
  assert.deepEqual(manifest.contributes, { [category]: [name] });
  assert.equal(category, 'decorators');
  assert.equal(name, 'modified-star');
  return star;
}

const tree = (...nodes) => ({ canvas: { width: 800, height: 600 }, nodes });
const group = (...children) => ({ shape: { id: 'g' }, container: true, children });
const rect = (id, fill) => ({ shape: { id, style: { fill } }, container: false, children: [] });

test('the built package activates an independent decorator for each registration', () => {
  const a = activate();
  const b = activate();
  assert.notEqual(a, b);
  a.onDocumentState({ kind: 'edit', baseline: tree(), current: tree(group()) });
  assert.equal(a.decorate({ id: 'g' }), '*');
  assert.equal(b.decorate({ id: 'g' }), '');
});

test('edit, save, edit and undo compare full content and visit all changed siblings', () => {
  const star = activate();
  const saved = tree(group(rect('a', 'red'), rect('b', 'red')));
  const edited = tree(group(rect('a', 'blue'), rect('b', 'blue')));
  const labels = () => [null, 'g', 'a', 'b'].map(id => star.decorate({ id }));
  star.onDocumentState({ kind: 'edit', baseline: tree(), current: saved });
  assert.deepEqual(labels(), ['*', '*', '*', '*']);
  star.onDocumentState({ kind: 'save', baseline: saved, current: saved });
  assert.deepEqual(labels(), ['', '', '', '']);
  star.onDocumentState({ kind: 'edit', baseline: saved, current: edited });
  assert.deepEqual(labels(), ['*', '*', '*', '*']);
  star.onDocumentState({ kind: 'undo', baseline: saved, current: structuredClone(saved) });
  assert.deepEqual(labels(), ['', '', '', '']);
});

test('a shape id string cannot collide with the canvas or an object property', () => {
  const star = activate();
  const baseline = tree(rect('null', 'red'), rect('__proto__', 'red'));
  const current = tree(rect('null', 'red'), rect('__proto__', 'blue'));
  star.onDocumentState({ kind: 'edit', baseline, current });
  assert.equal(star.decorate({ id: 'null' }), '');
  assert.equal(star.decorate({ id: '__proto__' }), '*');
  assert.equal(star.decorate({ id: null }), '*');
});
