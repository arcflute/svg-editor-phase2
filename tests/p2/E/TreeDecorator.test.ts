import { describe, expect, it, vi } from 'vitest';
import type { NodeInfo } from '../../../src/application/NodeInfo.js';
import { TreeCommand } from '../../../src/application/TreeCommand.js';
import type { TreeDecorator } from '../../../src/application/TreeDecorator.js';
import { TreeDecorators } from '../../../src/application/TreeDecorators.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { createEditor } from '../../helpers/createEditor.js';

function fixture() {
  const { session, run } = createEditor();
  run('init');
  run('create g outer');
  run('create text t 10 20 "  空格 中文  " in outer');
  run('create g empty in outer');
  run('create rect r -1 2.5 100 50 #4a90d9');
  const tree = (decorators?: TreeDecorators, args = '') =>
    TreeCommand.parse(new Tokenizer().tokenize(args), decorators).execute(session);
  return { session, run, tree };
}

const plain = [
  'svg (800x600)',
  '├── g#outer',
  '│   ├── text#t  (10,20) "  空格 中文  "',
  '│   └── g#empty',
  '└── rect#r  x=-1 y=2.5 w=100 h=50 fill=#4a90d9',
];

describe('E03 tree decorators', () => {
  it('preserves the original UTF-8 bytes with no registrations or only empty labels', () => {
    const { tree, run } = fixture();
    const kindOf = vi.fn(() => 'unused');
    const bytes = (lines: readonly string[]) => Buffer.from(lines.join('\n') + '\n');
    expect(bytes(run('tree'))).toEqual(bytes(plain));
    expect(bytes(tree(new TreeDecorators([], kindOf)))).toEqual(bytes(plain));
    expect(kindOf).not.toHaveBeenCalled();
    expect(bytes(tree(new TreeDecorators([{ decorate: () => '   ' }])))).toEqual(bytes(plain));
    expect(bytes(tree(undefined, 'outer'))).toEqual(bytes([
      'g#outer', '├── text#t  (10,20) "  空格 中文  "', '└── g#empty',
    ]));
  });

  it('appends labels once per visible line in registration order without changing connectors', () => {
    const { tree, run } = fixture();
    const calls: (string | null)[] = [];
    const first: TreeDecorator = { decorate(node) { calls.push(node.id); return '  A  '; } };
    const second: TreeDecorator = { decorate: node => node.id === 'outer' ? 'B' : '' };
    const list = [first, { decorate: () => '' }, second];
    const decorators = new TreeDecorators(list);
    list.reverse();
    expect(tree(decorators)).toEqual(plain.map((line, i) => line + (i === 1 ? ' A B' : ' A')));
    expect(calls).toEqual([null, 'outer', 't', 'empty', 'r']);
    expect(tree(new TreeDecorators(list), 'outer')[0]).toBe('g#outer B A');
    expect(run('tree')).toEqual(plain);
    expect(run('show outer')).toEqual(['g#outer  parent=svg']);
  });

  it('exposes only frozen ordered nodes, including an empty container and distinct logical type', () => {
    const { tree } = fixture();
    const nodes: NodeInfo[] = [];
    const decorators = new TreeDecorators([{
      decorate(node) { nodes.push(node); return node.kind === 'card' ? '[card]' : ''; },
    }], shape => shape.id === 'outer' ? 'card' : shape.type);
    expect(tree(decorators)[1]).toBe('├── g#outer [card]');
    expect(nodes[0]).toMatchObject({ id: null, kind: 'svg', displayKind: 'svg', container: false });
    expect(nodes[0]!.children.map(child => child.id)).toEqual(['outer', 'r']);
    expect(nodes[1]).toMatchObject({ kind: 'card', displayKind: 'g', container: true });
    expect(nodes[1]!.children.map(child => child.id)).toEqual(['t', 'empty']);
    expect(nodes[2]!.container).toBe(false);
    expect(nodes[3]).toMatchObject({ id: 'empty', container: true, children: [] });
    for (const node of nodes) {
      expect(Object.isFrozen(node)).toBe(true);
      expect(Object.isFrozen(node.children)).toBe(true);
      expect(node).not.toHaveProperty('shape');
    }
  });

  it('decorates a subtree without synthesizing a canvas or visiting siblings', () => {
    const { tree } = fixture();
    const seen: (string | null)[] = [];
    const decorators = new TreeDecorators([{
      decorate(node) { seen.push(node.id); return '[visible]'; },
    }]);
    expect(tree(decorators, 'outer')).toEqual([
      'g#outer [visible]', '├── text#t  (10,20) "  空格 中文  " [visible]', '└── g#empty [visible]',
    ]);
    expect(tree(decorators, 'r')).toEqual(['rect#r  x=-1 y=2.5 w=100 h=50 fill=#4a90d9 [visible]']);
    expect(() => tree(decorators, 'missing')).toThrow('no such shape: missing');
    expect(seen).toEqual(['outer', 't', 'empty', 'r']);
  });

  it('decorates an empty canvas and refreshes node snapshots after edits', () => {
    const { session, run } = createEditor();
    run('init');
    const command = new TreeCommand(undefined, new TreeDecorators([{
      decorate: node => node.id === null ? '[' + node.children.length + ']' : '',
    }]));
    expect(command.execute(session)).toEqual(['svg (800x600) [0]']);
    run('create g next');
    expect(command.execute(session)).toEqual(['svg (800x600) [1]', '└── g#next']);
    run('undo');
    expect(command.execute(session)).toEqual(['svg (800x600) [0]']);
  });

  it.each([123, 'split\nline', 'bad\r', 'before\u2028after', '\u001b[2J'])(
    'rejects invalid label %j before output', label => {
      const { tree } = fixture();
      expect(() => tree(new TreeDecorators([{ decorate: () => label as string }])))
        .toThrow('tree decorator must return a single-line string');
    });

  it('rejects asynchronous decorators without leaking a rejected promise', () => {
    const { tree } = fixture();
    const decorate = async () => { throw new Error('async failure'); };
    expect(() => tree(new TreeDecorators([{ decorate } as unknown as TreeDecorator])))
      .toThrow('tree decorator must return a single-line string');
  });

  it('propagates decorator failures and leaves both history stacks usable', () => {
    const { session, tree, run } = fixture();
    run('set r fill blue');
    run('undo');
    const before = session.readHistoryStatus();
    const decorators = new TreeDecorators([{
      decorate(node) {
        if (node.id === 'empty') throw new Error('label failed');
        return 'temporary';
      },
    }]);
    expect(() => tree(decorators)).toThrow('label failed');
    expect(session.readHistoryStatus()).toEqual(before);
    expect(run('tree')).toEqual(plain);
    run('redo');
    expect(session.readShape('r').shape.style.fill).toBe('blue');
    run('undo');
    expect(run('tree')).toEqual(plain);
  });
});
