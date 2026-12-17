import type { Shape } from '../../src/domain/Shape.js';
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

it('rolls back a second XML mapping and allows a later shape with the same logical name', async () => {
  const { Group } = await import('../../src/domain/Group.js');
  const mapped = (tag: string): CodePlugin<Extensions> => ({
    manifest: { name: tag, contributes: { shapes: ['layer'] } },
    plugin: { activate(ctx) {
      ctx.register('shapes', 'layer', { type: 'layer', displayKind: tag, parameters: [],
        create: id => new Group(id) });
    } },
  });
  const { dispatcher, diagnostics } = await createEditor({ code: [mapped('g'), mapped('layer')] });
  expect(diagnostics).toHaveLength(1);
  expect(diagnostics[0]).toContain('duplicate XML provider: g');
  const run = (line: string) => dispatcher.execute(new Tokenizer().tokenize(line));
  run('init');
  expect(run('create layer l')).toEqual(['layer#l created (g#l)']);
});

it('binds a custom set to the real transaction and restores it in one undo', async () => {
  const { dispatcher } = await createEditor({ code: [{
    manifest: { name: 'alias', contributes: { attributes: ['color'] } },
    plugin: { activate(ctx) {
      ctx.register('attributes', 'color', {
        handles: (node, attr) => node.kind === 'rect' && attr === 'color',
        apply: (edit, node, _attr, value) => edit.setAllowed(String(node.id), 'fill', value),
      });
    } },
  }] });
  const run = (line: string) => dispatcher.execute(new Tokenizer().tokenize(line)).join('\n');
  run('init');
  run('create rect r 1 2 3 4 red');
  run('set r color blue');
  expect(run('tree')).toContain('fill=blue');
  run('undo');
  expect(run('tree')).toContain('fill=red');
  run('redo');
  expect(run('tree')).toContain('fill=blue');
});

it('uses the same decorator instance for events and tree output, isolating failed observers', async () => {
  const messages: string[] = [];
  const { dispatcher } = await createEditor({ code: [{
    manifest: { name: 'labels', contributes: { decorators: ['first', 'second'] } },
    plugin: { activate(ctx) {
      let count = 0;
      ctx.register('decorators', 'first', { decorate: () => 'A', onDocumentState() { throw new Error(); } });
      ctx.register('decorators', 'second', { decorate: () => String(count), onDocumentState() { count++; } });
    } },
  }] }, message => messages.push(message));
  const run = (line: string) => dispatcher.execute(new Tokenizer().tokenize(line));
  run('init');
  expect(run('tree')).toEqual(['svg (800x600) A 1']);
  run('create g layer');
  expect(run('tree layer')).toEqual(['g#layer A 2']);
  expect(messages).toEqual(Array(2).fill('error: document state observer failed'));
});

it('keeps the registered command name and bound implementation stable after activation', async () => {
  const { diagnostics, dispatcher } = await createEditor({ code: [{
    manifest: { name: 'renamed', contributes: { commands: ['answer'] } },
    plugin: { activate(ctx) {
      const provider = { name: 'answer', syntax: 'answer', description: 'answer a query',
        value: '42', parse() { return { execute: () => [this.value] }; } };
      ctx.register('commands', 'answer', provider);
      provider.name = 'help';
      provider.parse = () => { throw new Error('changed'); };
    } },
  }] });
  expect(diagnostics).toEqual([]);
  expect(dispatcher.execute(new Tokenizer().tokenize('answer'))).toEqual(['42']);
  expect(dispatcher.names()).toContain('help');
});

it.each(['create', 'readElement'])('refuses an asynchronous shape %s and preserves redo', async hook => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'shape-'));
  // Simulate an untyped JavaScript plugin violating the synchronous ShapeProvider API.
  const bad = (() => Object.defineProperty(Promise.reject(Error('late')), 'then', { value: undefined })) as unknown as () => Shape;
  const { dispatcher } = await createEditor({ code: [{
    manifest: { name: 'broken', contributes: { shapes: ['broken'] } },
    plugin: { activate(ctx) {
      ctx.register('shapes', 'broken', { type: 'broken', parameters: [], create: bad, readElement: bad });
    } },
  }] });
  const run = (line: string) => dispatcher.execute(new Tokenizer().tokenize(line));
  try {
    const input = join(dir, 'bad.svg');
    writeFileSync(input, '<svg><broken id="b"/></svg>');
    run('init');
    run('create g before');
    run('create g after');
    run('undo');
    const tree = run('tree');
    expect(() => run(hook === 'create' ? 'create broken b' : `read "${input}"`))
      .toThrow('shape provider must be synchronous');
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(run('tree')).toEqual(tree);
    run('redo');
    expect(run('tree').join('\n')).toContain('g#after');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('rejects a provider returning a different ID without inserting a partial subtree', async () => {
  const { Group } = await import('../../src/domain/Group.js');
  const { dispatcher } = await createEditor({ code: [{
    manifest: { name: 'alias', contributes: { shapes: ['alias'] } },
    plugin: { activate(ctx) {
      ctx.register('shapes', 'alias', { type: 'alias', parameters: [], create: () => new Group('other') });
    } },
  }] });
  const run = (line: string) => dispatcher.execute(new Tokenizer().tokenize(line));
  run('init');
  expect(() => run('create alias requested')).toThrow('invalid shape provider result');
  expect(run('tree')).toEqual(['svg (800x600)']);
});
