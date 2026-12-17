import { expect, it } from 'vitest';
import { TreeDecorators } from '../../../src/application/TreeDecorators.js';

it.each(['hidden rejection', 'payload', 'thenable', 'function'])('rejects an invalid label without invoking %s', async mode => {
  const view = { canvas: { width: 10, height: 20 }, nodes: [] };
  let calls = 0;
  const invalid = () => {
    if (mode === 'hidden rejection') {
      return Object.defineProperty(Promise.reject(new Error('late')), 'then', { value: undefined });
    }
    if (mode === 'payload') {
      const data = {};
      const result = Promise.resolve(data);
      Object.defineProperty(data, 'then', { get() { calls++; return undefined; } });
      return result;
    }
    return Object.assign(mode === 'function' ? () => 0 : {}, { then() { calls++; } });
  };
  const bad = new TreeDecorators([{ decorate: () => invalid() as unknown as string }]);
  expect(() => bad.suffixes(view)).toThrow('tree decorator must return a single-line string');
  await new Promise<void>(resolve => setImmediate(resolve));
  expect(calls).toBe(0);
  expect(new TreeDecorators([{ decorate: () => 'ok' }]).suffixes(view).get(null)).toBe(' ok');
});
