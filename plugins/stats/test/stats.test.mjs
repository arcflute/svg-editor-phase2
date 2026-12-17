import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import plugin from '@svgframe/plugin-stats';
import manifest from '../package.json' with { type: 'json' };

function activate() {
  const entries = [];
  plugin.activate({
    register: (category, name, implementation) => entries.push({ category, name, implementation }),
  });
  assert.equal(entries.length, 1);
  const [{ category, name, implementation }] = entries;
  assert.deepEqual(manifest.contributes, { [category]: [name] });
  assert.equal(category, 'commands');
  assert.equal(name, 'stats');
  return implementation;
}

const canvas = (...children) => ({
  id: null,
  kind: 'svg',
  displayKind: 'svg',
  container: true,
  children,
});

const container = (id, kind, ...children) => ({
  id,
  kind,
  displayKind: kind === 'box' ? 'g' : kind,
  container: true,
  children,
});

const leaf = (id, kind) => ({
  id,
  kind,
  displayKind: kind,
  container: false,
  children: [],
});

test('activates independent stats providers matching package manifest contributes', () => {
  const first = activate();
  const second = activate();
  assert.notEqual(first, second);
  assert.equal(first.name, 'stats');
  assert.equal(first.syntax, 'stats');
  assert.equal(first.description, 'show shape statistics');
  assert.equal(first.requiresDocument, true);
});

test('matches the team cross-role sample output with box leaves and container counts', () => {
  const provider = activate();
  const root = canvas(
    container('g1', 'g', container('b1', 'box', leaf('b1-rect', 'rect'), leaf('b1-text', 'text'))),
    leaf('r1', 'rect'),
  );
  const output = provider.parse([]).execute({ root: () => root });
  assert.deepEqual(output, ['rect: 2  text: 1  (total 3, containers 2)']);
});

test('orders leaf types by depth-first first-appearance order across containers and siblings', () => {
  const provider = activate();
  const root = canvas(
    container('g1', 'g', leaf('c1', 'circle')),
    leaf('r1', 'rect'),
    container('g2', 'g', container('b1', 'box', leaf('t1', 'text'), leaf('r2', 'rect'), leaf('l1', 'line'))),
  );
  const output = provider.parse([]).execute({ root: () => root });
  assert.deepEqual(output, ['circle: 1  rect: 2  text: 1  line: 1  (total 5, containers 3)']);
});

test('matches the phase 2 specification sample counts', () => {
  const provider = activate();
  const root = canvas(
    container('g1', 'g', leaf('r1', 'rect'), leaf('r2', 'rect'), leaf('c1', 'circle')),
    container('b1', 'box', leaf('r3', 'rect'), leaf('t1', 'text'), leaf('t2', 'text')),
  );
  const output = provider.parse([]).execute({ root: () => root });
  assert.deepEqual(output, ['rect: 3  circle: 1  text: 2  (total 6, containers 2)']);
});

test('outputs empty totals when the document is empty or has only empty containers', () => {
  const provider = activate();
  const command = provider.parse([]);
  assert.deepEqual(command.execute({ root: () => canvas() }), ['(total 0, containers 0)']);
  assert.deepEqual(
    command.execute({ root: () => canvas(container('g1', 'g'), container('b1', 'box')) }),
    ['(total 0, containers 2)'],
  );
});

test('counts prototype property names as shape kinds without collision and rejects extra args', () => {
  const provider = activate();
  const root = canvas(leaf('s1', 'toString'), leaf('s2', 'constructor'), leaf('s3', 'toString'));
  assert.deepEqual(
    provider.parse([]).execute({ root: () => root }),
    ['toString: 2  constructor: 1  (total 3, containers 0)'],
  );
  assert.throws(
    () => provider.parse([{ value: 'extra', quoted: false }]),
    { message: 'usage: stats' },
  );
});
