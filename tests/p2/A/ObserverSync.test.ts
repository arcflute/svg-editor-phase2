import { expect, it } from 'vitest';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';

it.each(['hidden rejection', 'hidden resolution', 'payload', 'thenable', 'function'])('isolates observer %s and still notifies the next observer', async mode => {
  const errors: unknown[] = [];
  let calls = 0;
  let delivered = 0;
  const observer = {
    onDocumentState() {
      if (mode.startsWith('hidden')) {
        const p = mode === 'hidden rejection' ? Promise.reject(new Error('late')) : Promise.resolve();
        return Object.defineProperty(p, 'then', { value: undefined });
      }
      if (mode === 'payload') {
        const data = {};
        const result = Promise.resolve(data);
        Object.defineProperty(data, 'then', { get() { calls++; return undefined; } });
        return result;
      }
      return Object.assign(mode === 'function' ? () => 0 : {}, { then() { calls++; } });
    },
  };
  const session = new EditorSession(new ShapeFactory(), undefined, undefined,
    [observer, { onDocumentState() { delivered++; } }], error => errors.push(error));
  session.initialize(20, 10);
  await new Promise<void>(resolve => setImmediate(resolve));
  expect(errors).toHaveLength(1);
  expect(errors[0]).toMatchObject({ message: 'document state observers must be synchronous' });
  expect(session.readTree().canvas).toEqual({ width: 20, height: 10 });
  expect({ calls, delivered }).toEqual({ calls: 0, delivered: 1 });
});
