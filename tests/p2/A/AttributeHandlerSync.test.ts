import { describe, expect, it } from 'vitest';
import { AttributeHandlers } from '../../../src/application/AttributeHandlers.js';
import { SetCommand } from '../../../src/application/SetCommand.js';
import type { AttributeHandler } from '../../../src/application/AttributeHandler.js';
import type { EditPort } from '../../../src/application/EditPort.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { createEditor } from '../../helpers/createEditor.js';

const asynchronous = 'attribute handlers must be synchronous';

function fixture() {
  const { run, session } = createEditor();
  for (const line of ['init', 'create rect r 1 2 3 4 red', 'move r 1 0', 'undo']) run(line);
  function state() {
    const { style, attributes } = session.readShape('r').shape;
    const { undoCount, redoCount } = session.readHistoryStatus();
    return [style.fill, attributes.x, undoCount, redoCount];
  }
  expect(state()).toEqual(['red', 1, 1, 1]);

  const set = (handler: AttributeHandler) => SetCommand.parse(
    new Tokenizer().tokenize('r fill blue'), new AttributeHandlers([handler]),
  ).execute(session);

  async function verifyRollback() {
    expect(state()).toEqual(['red', 1, 1, 1]);
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(state()).toEqual(['red', 1, 1, 1]);
    run('redo');
    expect(state()).toEqual(['red', 2, 2, 0]);
    run('set r fill green');
    expect(state()).toEqual(['green', 2, 3, 0]);
  }
  return { set, state, run, verifyRollback };
}

function shadow(promise: Promise<unknown>) {
  return Object.defineProperty(promise, 'then', { value: undefined });
}

describe('E01 synchronous attribute boundary', () => {
  it('commits a synchronous edit once and drops the redo branch', () => {
    const { set, state } = fixture();
    set({ handles: () => true, apply: edit => edit.setAllowed('r', 'fill', 'blue') });
    expect(state()).toEqual(['blue', 1, 2, 0]);
  });

  it.each(['object', 'function'])('closes the port before inspecting a returned %s', kind => {
    const { set, state, run } = fixture();
    const access: unknown[] = [];
    const output = set({
      handles: () => true,
      apply(edit) {
        edit.setAllowed('r', 'fill', 'blue');
        return Object.defineProperty(kind === 'object' ? {} : () => {}, 'then', {
          get() {
            for (const op of [() => edit.find('r'), () => edit.setAllowed('r', 'fill', 'green')]) {
              try { op(); access.push('accepted'); }
              catch (error) { access.push(error instanceof Error ? error.message : error); }
            }
            return undefined;
          },
        });
      },
    });
    expect(output).toEqual(['rect#r updated: fill=blue']);
    expect(state()).toEqual(['blue', 1, 2, 0]);
    expect(access).toEqual(['attribute edit port closed', 'attribute edit port closed']);
    run('undo');
    expect(state()).toEqual(['red', 1, 1, 1]);
    expect(run('redo')).toEqual(output);
    expect(state()).toEqual(['blue', 1, 2, 0]);
  });

  it('rolls back an uncaught port write from a then getter and preserves the old redo', async () => {
    const { set, verifyRollback } = fixture();
    expect(() => set({
      handles: () => true,
      apply(edit) {
        edit.setAllowed('r', 'fill', 'blue');
        return { get then() { edit.setAllowed('r', 'fill', 'green'); return undefined; } };
      },
    })).toThrow('attribute edit port closed');
    await verifyRollback();
  });

  it.each([
    ['ordinary promise', () => Promise.resolve()],
    ['shadowed fulfillment', () => shadow(Promise.resolve())],
    ['shadowed rejection', () => shadow(Promise.reject(new Error('rejected edit')))],
  ] as const)('rejects %s without fallback or late access', async (_, result) => {
    const { set, verifyRollback } = fixture();
    let retained: EditPort;
    expect(() => set({
      handles: () => true,
      apply(edit) {
        retained = edit;
        edit.setAllowed('r', 'fill', 'blue');
        return result();
      },
    })).toThrow(asynchronous);
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(() => retained.find('r')).toThrow('attribute edit port closed');
    expect(() => retained.setAllowed('r', 'fill', 'blue')).toThrow('attribute edit port closed');
    await verifyRollback();
  });

  it('does not assimilate the fulfillment value again', async () => {
    const { set, verifyRollback } = fixture();
    let reads = 0;
    expect(() => set({
      handles: () => true,
      apply() {
        const payload = {};
        const promise = Promise.resolve(payload);
        Object.defineProperty(payload, 'then', { get() { reads++; return undefined; } });
        return promise;
      },
    })).toThrow(asynchronous);
    await verifyRollback();
    expect(reads).toBe(0);
  });

  it.each(['object', 'function'])('does not call a custom then on a custom %s thenable', async kind => {
    const { set, verifyRollback } = fixture();
    let calls = 0;
    const value = Object.assign(kind === 'object' ? {} : () => {}, { then() { calls++; } });
    expect(() => set({ handles: () => true, apply: () => value })).toThrow(asynchronous);
    await verifyRollback();
    expect(calls).toBe(0);
  });

  it.each([
    ['invalid boolean', (): string => 'yes', 'attribute handler must return a boolean from handles'],
    ['hidden promise', () => shadow(Promise.reject(new Error('rejected match'))), asynchronous],
  ] as const)('rejects handles returning %s before apply', async (_, result, message) => {
    const { set, verifyRollback } = fixture();
    let applied = false;
    // Simulate a JavaScript handler violating the declared boolean contract.
    const handles = () => result() as unknown as boolean;
    expect(() => set({ handles, apply() { applied = true; } })).toThrow(message);
    await verifyRollback();
    expect(applied).toBe(false);
  });
});
