import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import plugin from '../../../plugins/modified-star/src/index.js';
import { starEditor } from './starEditor.js';

function savedScene() {
  const editor = starEditor();
  for (const line of [
    'init', 'create g outer', 'create g inner in outer',
    'create rect r 1 2 3 4 red in inner', 'create text t 5 6 "old" in inner',
    'create g empty in outer', 'save scene.svg',
  ]) editor.run(line);
  return editor;
}

const plain = [
  'svg (800x600)', '└── g#outer', '    ├── g#inner',
  '    │   ├── rect#r  x=1 y=2 w=3 h=4 fill=red',
  '    │   └── text#t  (5,6) "old"', '    └── g#empty',
];

describe('E05 modified-star', () => {
  it('matches the manifest, creates a fresh instance per activation and propagates registration errors', () => {
    const manifest = JSON.parse(readFileSync(new URL('../../../plugins/modified-star/package.json', import.meta.url), 'utf8'));
    expect(manifest.contributes).toEqual({ decorators: ['modified-star'] });
    expect(starEditor().star).not.toBe(starEditor().star);
    expect(() => plugin.activate({ register() { throw new Error('duplicate'); } })).toThrow('duplicate');
  });

  it('marks a new node immediately and clears it on save or removal back to the empty baseline', () => {
    const { run, tree } = starEditor();
    run('init');
    expect(tree()).toEqual(['svg (800x600)']);
    run('create g new');
    expect(tree()).toEqual(['svg (800x600) *', '└── g#new *']);
    run('delete new');
    expect(tree()).toEqual(['svg (800x600)']);
    run('undo');
    run('save new.svg');
    expect(tree()).toEqual(['svg (800x600)', '└── g#new']);
  });

  it('propagates to all ancestors, but not to siblings, and follows undo and redo', () => {
    const { run, tree, errors } = savedScene();
    expect(tree()).toEqual(plain);
    run('set r fill blue');
    const changed = plain.map((line, i) => i <= 3 ? line.replace('red', 'blue') + ' *' : line);
    expect(tree()).toEqual(changed);
    expect(tree('inner')).toEqual([
      'g#inner *', '├── rect#r  x=1 y=2 w=3 h=4 fill=blue *', '└── text#t  (5,6) "old"',
    ]);
    run('undo');
    expect(tree()).toEqual(plain);
    run('redo');
    expect(tree()).toEqual(changed);
    run('save');
    expect(tree()).toEqual(plain.map(line => line.replace('red', 'blue')));
    expect(errors).toEqual([]);
  });

  it('compares content after same-value edits and manual restoration, independent of history length', () => {
    const { run, tree } = savedScene();
    run('set r fill red');
    expect(tree()).toEqual(plain);
    run('set t text "新标题"');
    expect(tree('t')).toEqual(['text#t  (5,6) "新标题" *']);
    run('set t text "old"');
    expect(tree()).toEqual(plain);
  });

  it('keeps the other dirty branch when one change is reverted', () => {
    const { run, tree } = savedScene();
    run('move r 10 0');
    run('set empty fill green');
    run('move r -10 0');
    expect(tree()).toEqual([plain[0] + ' *', plain[1] + ' *', ...plain.slice(2, 5), plain[5] + '  fill=green *']);
  });

  it('marks the surviving parent after deletion and handles recreation with the same id', () => {
    const { run, tree } = savedScene();
    run('delete t');
    expect(tree('inner')).toEqual(['g#inner *', '└── rect#r  x=1 y=2 w=3 h=4 fill=red']);
    expect(tree()[0]).toBe('svg (800x600) *');
    run('create text t 5 6 "old" in inner');
    expect(tree()).toEqual(plain);
    run('delete t');
    run('create g t in inner');
    expect(tree('t')).toEqual(['g#t *']);
  });

  it('marks the owner of a reordered list without dirtying unchanged children', () => {
    const { run, tree } = savedScene();
    run('front r');
    expect(tree('inner')).toEqual([
      'g#inner *', '├── text#t  (5,6) "old"', '└── rect#r  x=1 y=2 w=3 h=4 fill=red',
    ]);
    expect(tree().slice(0, 2)).toEqual(['svg (800x600) *', '└── g#outer *']);
    run('back r');
    expect(tree()).toEqual(plain);
  });

  it('marks a moved node and both old and new parent paths', () => {
    const { run, tree } = savedScene();
    run('addto empty r');
    expect(tree()).toEqual([
      'svg (800x600) *', '└── g#outer *', '    ├── g#inner *',
      '    │   └── text#t  (5,6) "old"', '    └── g#empty *',
      '        └── rect#r  x=1 y=2 w=3 h=4 fill=red *',
    ]);
    run('undo');
    expect(tree()).toEqual(plain);
  });

  it('marks only the canvas for root order or size changes', () => {
    const { run, tree } = savedScene();
    run('create g second');
    run('save');
    run('front outer');
    expect(tree().filter(line => line.endsWith(' *'))).toEqual(['svg (800x600) *']);
    run('undo');
    run('canvas 400 300');
    expect(tree().filter(line => line.endsWith(' *'))).toEqual(['svg (400x300) *']);
    run('canvas 800 600');
    expect(tree().some(line => line.endsWith(' *'))).toBe(false);
  });

  it('keeps the last good state on write, read or edit failure and resets on read and init', () => {
    const { run, tree, session } = savedScene();
    run('set r fill blue');
    const changed = tree();
    expect(changed[3]).toMatch(/fill=blue \*$/);
    for (const line of ['save fail.svg', 'read missing.svg', 'set r width -1']) {
      expect(() => run(line)).toThrow();
      expect(tree()).toEqual(changed);
    }
    expect(session.readDefaultPath()).toBe('scene.svg');
    run('read scene.svg');
    expect(tree()).toEqual(plain);
    run('create g unsaved');
    run('init');
    expect(tree()).toEqual(['svg (800x600)']);
  });

  it('keeps sessions with the same ids independent and leaves undecorated output alone', () => {
    const a = savedScene();
    const b = savedScene();
    a.run('set r fill blue');
    expect(a.tree('r')[0]).toMatch(/blue \*$/);
    expect(a.run('tree r')[0]).toMatch(/blue$/);
    expect(b.tree()).toEqual(plain);
    b.run('init');
    expect(a.tree('r')[0]).toMatch(/blue \*$/);
  });
});
