import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import plugin from '../src/index.js';
import { BoxFillHandler } from '../src/BoxFillHandler.js';
import { BoxLabelHandler } from '../src/BoxLabelHandler.js';
import { BoxProvider } from '../src/BoxProvider.js';

interface RegistrationCall {
  readonly category: string;
  readonly name: string;
  readonly implementation: unknown;
}

function activate(): readonly RegistrationCall[] {
  const calls: RegistrationCall[] = [];
  plugin.activate({
    register: (category: string, name: string, implementation: unknown): void => {
      calls.push({ category, name, implementation });
    },
  });
  return calls;
}

test('registers the box shape provider and both attribute handlers', () => {
  const calls = activate();
  assert.deepEqual(calls.map(({ category, name }) => [category, name]), [
    ['shapes', 'box'],
    ['attributes', 'box-fill'],
    ['attributes', 'box-label'],
  ]);
  assert.ok(calls[0]?.implementation instanceof BoxProvider);
  assert.ok(calls[1]?.implementation instanceof BoxFillHandler);
  assert.ok(calls[2]?.implementation instanceof BoxLabelHandler);
});

test('creates fresh provider and handler instances on every activation', () => {
  const first = activate();
  const second = activate();
  for (let index = 0; index < first.length; index += 1) {
    assert.notEqual(first[index]?.implementation, second[index]?.implementation);
  }
});

test('the manifest contributes exactly the registered names', () => {
  const calls = activate();
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    contributes: Record<string, readonly string[]>;
  };
  const registered: Record<string, string[]> = { shapes: [], attributes: [] };
  for (const call of calls) {
    const list = registered[call.category];
    if (list === undefined) throw new Error(`unexpected category: ${call.category}`);
    list.push(call.name);
  }
  const sorted = (values: Readonly<Record<string, readonly string[]>>): Record<string, readonly string[]> =>
    Object.fromEntries(Object.entries(values).map(([category, names]) => [category, [...names].sort()]));
  assert.deepEqual(sorted(registered), sorted(manifest.contributes));
});
