import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CommandNodeInfo } from '../../../src/application/CommandContext.js';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import type { CommandProvider } from '../../../src/application/CommandProvider.js';
import type { TreeNodeView } from '../../../src/application/DocumentView.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { InputError } from '../../../src/application/InputError.js';
import { registerDefaultCommands } from '../../../src/application/defaultCommands.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import statsPlugin from '../../../plugins/stats/src/index.js';

function toCommandNodeInfo(node: TreeNodeView): CommandNodeInfo {
  const kind = node.shape.type;
  return Object.freeze({
    id: node.shape.id,
    kind,
    displayKind: kind,
    container: kind === 'g' || kind === 'box',
    children: Object.freeze(node.children.map(toCommandNodeInfo)),
  });
}

function sessionRoot(session: EditorSession): CommandNodeInfo {
  const tree = session.readTree();
  return Object.freeze({
    id: null,
    kind: 'svg',
    displayKind: 'svg',
    container: true,
    children: Object.freeze(tree.nodes.map(toCommandNodeInfo)),
  });
}

function setupEditor(options: {
  readonly enableStats?: boolean;
  readonly readRoot?: (session: EditorSession) => CommandNodeInfo;
} = {}) {
  const factory = new ShapeFactory();
  const session = new EditorSession(factory);
  const commands: CommandProvider[] = [];

  registerDefaultCommands((_name, provider) => {
    commands.push(provider);
  }, session, factory);

  if (options.enableStats !== false) {
    statsPlugin.activate({
      register(category, name, implementation) {
        expect(category).toBe('commands');
        expect(name).toBe('stats');
        commands.push(implementation);
      },
    });
  }

  const readRoot = options.readRoot ?? sessionRoot;
  const dispatcher = new CommandDispatcher(session, factory, {
    commands,
    readRoot: () => readRoot(session),
  });
  const tokenizer = new Tokenizer();
  const run = (line: string) => dispatcher.execute(tokenizer.tokenize(line));
  return { session, dispatcher, run };
}

describe('stats command plugin integration (C03)', () => {
  it('declares commands: ["stats"] in package.json and activates without modifying defaults when disabled', () => {
    const manifest = JSON.parse(
      readFileSync(new URL('../../../plugins/stats/package.json', import.meta.url), 'utf8'),
    ) as { readonly contributes?: { readonly commands?: readonly string[] } };
    expect(manifest.contributes).toEqual({ commands: ['stats'] });

    const enabled = setupEditor({ enableStats: true });
    expect(enabled.dispatcher.has('stats')).toBe(true);
    expect(enabled.run('help')).toContain('  stats — show shape statistics');

    const disabled = setupEditor({ enableStats: false });
    expect(disabled.dispatcher.has('stats')).toBe(false);
    expect(disabled.run('help').some(line => line.includes('stats'))).toBe(false);
    expect(() => disabled.run('stats')).toThrow(new InputError('unknown command: stats'));
  });

  it('requires an initialized document and handles empty documents', () => {
    const { run } = setupEditor();
    expect(() => run('stats')).toThrow(new InputError("no document. use 'init' or 'read' first"));
    expect(run('init')).toEqual(['canvas 800x600 created']);
    expect(run('stats')).toEqual(['(total 0, containers 0)']);
  });

  it('traverses real EditorSession trees in DFS order and preserves document and undo/redo history', () => {
    const { run, session } = setupEditor();
    run('init 800 600');
    run('create g outer');
    run('create circle c1 10 20 5 red in outer');
    run('create rect r1 0 0 10 10 blue');
    run('create g emptyGroup');
    run('create text t1 5 5 "hi" in outer');
    run('create rect r2 1 2 3 4 in outer');
    run('delete r2');

    const treeBefore = session.readTree();
    const historyBefore = session.readHistoryStatus();

    expect(run('stats')).toEqual(['circle: 1  text: 1  rect: 1  (total 3, containers 2)']);
    expect(() => run('stats extra')).toThrow('usage: stats');
    expect(session.readTree()).toEqual(treeBefore);
    expect(session.readHistoryStatus()).toEqual(historyBefore);

    expect(run('undo')).toEqual(['undone: delete r2']);
    expect(run('stats')).toEqual(['circle: 1  text: 1  rect: 2  (total 4, containers 2)']);
    expect(run('redo')).toEqual(['rect#r2 deleted']);
    expect(run('stats')).toEqual(['circle: 1  text: 1  rect: 1  (total 3, containers 2)']);
  });

  it('matches the cross-role sample output with nested box and root rect', () => {
    const sampleRoot: CommandNodeInfo = Object.freeze({
      id: null,
      kind: 'svg',
      displayKind: 'svg',
      container: true,
      children: Object.freeze([
        Object.freeze({
          id: 'g1',
          kind: 'g',
          displayKind: 'g',
          container: true,
          children: Object.freeze([
            Object.freeze({
              id: 'b1',
              kind: 'box',
              displayKind: 'g',
              container: true,
              children: Object.freeze([
                Object.freeze({ id: 'b1-rect', kind: 'rect', displayKind: 'rect', container: false, children: Object.freeze([]) }),
                Object.freeze({ id: 'b1-text', kind: 'text', displayKind: 'text', container: false, children: Object.freeze([]) }),
              ]),
            }),
          ]),
        }),
        Object.freeze({ id: 'r1', kind: 'rect', displayKind: 'rect', container: false, children: Object.freeze([]) }),
      ]),
    });

    const { run, session } = setupEditor({ readRoot: () => sampleRoot });
    session.initialize(800, 600);
    expect(run('stats')).toEqual(['rect: 2  text: 1  (total 3, containers 2)']);
  });
});
