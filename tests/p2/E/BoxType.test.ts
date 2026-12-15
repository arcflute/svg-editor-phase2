import { describe, expect, it } from 'vitest';
import { TreeCommand } from '../../../src/application/TreeCommand.js';
import { TreeDecorators } from '../../../src/application/TreeDecorators.js';
import { boxScene } from './boxScene.js';

describe('E06 box-type with modified-star', () => {
  it('labels only the logical box and keeps the visible group name', () => {
    const { tree } = boxScene();
    expect(tree()).toEqual([
      'svg (800x600)',
      '├── g#flowchart',
      '│   └── g#n1 (box)',
      '│       ├── rect#n1-rect  x=120 y=100 w=160 h=60 fill=red',
      '│       └── text#n1-label  (140,135) "处理数据"',
      '└── rect#outside  x=1 y=2 w=3 h=4 fill=blue',
    ]);
  });

  it('uses registration order for both the full tree and a subtree', () => {
    const { box, star, tree, editLabel } = boxScene();
    editLabel();
    expect(tree()).toEqual([
      'svg (800x600) *',
      '├── g#flowchart *',
      '│   └── g#n1 (box) *',
      '│       ├── rect#n1-rect  x=120 y=100 w=160 h=60 fill=red',
      '│       └── text#n1-label  (140,135) "处理数据 v2" *',
      '└── rect#outside  x=1 y=2 w=3 h=4 fill=blue',
    ]);
    expect(tree([star, box])[2]).toBe('│   └── g#n1 * (box)');
    expect(tree([box, star], 'n1')[0]).toBe('g#n1 (box) *');
    expect(tree([star, box], 'n1')[0]).toBe('g#n1 * (box)');
  });

  it('preserves the type across a failed save and clears only the star on success', () => {
    const { tree, run, editLabel, errors } = boxScene();
    editLabel();
    const edited = tree();
    expect(edited[2]).toContain('g#n1 (box) *');
    expect(() => run('save fail.svg')).toThrow('cannot write file: fail.svg');
    expect(tree()).toEqual(edited);
    run('save changed.svg');
    expect(tree()).toEqual(edited.map(line => line.replace(/ \*$/, '')));
    expect(errors).toEqual([]);
  });

  it('undoes and redoes the label edit as a single unit', () => {
    const { tree, run, editLabel } = boxScene();
    const saved = tree();
    editLabel();
    const edited = tree();
    expect(edited[4]).toContain('"处理数据 v2" *');
    run('undo');
    expect(tree()).toEqual(saved);
    run('redo');
    expect(tree()).toEqual(edited);
  });

  it('can omit either or both labels without affecting edits', () => {
    const { tree, box, star, run, editLabel } = boxScene();
    editLabel();
    expect(tree([star], 'n1')[0]).toBe('g#n1 *');
    expect(tree([box], 'n1')[0]).toBe('g#n1 (box)');
    expect(tree([])).toEqual(run('tree'));
    expect(tree([])[4]).toContain('"处理数据 v2"');
    expect(run('show n1')).toEqual(['g#n1  parent=g#flowchart']);
  });

  it('does not infer a box from the group id or children after ordinary SVG readback', () => {
    const { session, run, box, star } = boxScene();
    run('read base.svg');
    const ordinary = new TreeCommand(undefined, new TreeDecorators([box, star])).execute(session);
    expect(ordinary).toEqual(run('tree'));
    expect(ordinary[2]).toBe('│   └── g#n1');
  });
});
