import { expect, it } from 'vitest';
import { createEditor, type Extensions } from '../../src/bootstrap/editor.js';
import type { CodePlugin } from '../../src/bootstrap/assembleCodePlugins.js';
import { Tokenizer } from '../../src/cli/Tokenizer.js';

function command(key: string, name = key): CodePlugin<Extensions> {
  return { manifest: { name, contributes: { commands: [key] } }, plugin: {
    activate(ctx) {
      ctx.register('commands', key, { name, syntax: name, description: 'counts roots', requiresDocument: true,
        parse: () => ({ execute: ctx => [String(ctx.root().children.length)] }) });
    },
  } };
}

it('protects built-ins, rejects aliases before commit and allows the next provider', async () => {
  const { dispatcher, diagnostics } = await createEditor({ code: [command('init'), command('roots', 'bad'), command('roots')] });
  expect(diagnostics).toEqual(['error: duplicate registration: commands/init', 'error: plugin failed to activate: bad (invalid registration)']);
  const run = (line: string) => dispatcher.execute(new Tokenizer().tokenize(line));
  expect(() => run('roots')).toThrow('no document');
  run('init');
  run('create g r');
  expect(run('roots')).toEqual(['1']);
  expect((await createEditor({ code: [] })).dispatcher.has('roots')).toBe(false);
});

it('preserves all default commands after configuration failure', async () => {
  const { dispatcher, diagnostics } = await createEditor({ config: {
    kind: 'invalid', plugins: [], diagnostic: 'error: invalid plugin config',
  } });
  expect(dispatcher.descriptions()).toHaveLength(19);
  expect(diagnostics).toEqual(['error: invalid plugin config']);
});
