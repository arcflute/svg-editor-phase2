import { describe, expect, it } from 'vitest';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import type { CommandProvider } from '../../../src/application/CommandProvider.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { InputError } from '../../../src/application/InputError.js';
import { defaultCommandProviders, registerDefaultCommands } from '../../../src/application/defaultCommands.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { FakeCommandProvider } from './FakeCommandProvider.js';

const EXPECTED_BUILTIN_ORDER = [
  'init', 'read', 'save', 'canvas', 'create', 'delete', 'move', 'scale', 'set',
  'group', 'ungroup', 'addto', 'front', 'back', 'tree', 'show', 'help', 'undo', 'redo',
];

function collectRegistered(session: EditorSession, factory: ShapeFactory): CommandProvider[] {
  const registered: CommandProvider[] = [];
  registerDefaultCommands((name, provider) => {
    expect(name).toBe(provider.name);
    registered.push(provider);
  }, session, factory);
  return registered;
}

function assemble(options: {
  readonly exclude?: readonly string[];
  readonly append?: readonly CommandProvider[];
} = {}) {
  const factory = new ShapeFactory();
  const session = new EditorSession(factory);
  const excluded = new Set(options.exclude ?? []);
  const providers = [
    ...collectRegistered(session, factory).filter(provider => !excluded.has(provider.name)),
    ...(options.append ?? []),
  ];
  const dispatcher = new CommandDispatcher(session, factory, providers);
  const tokenizer = new Tokenizer();
  const run = (line: string) => dispatcher.execute(tokenizer.tokenize(line));
  return { factory, session, dispatcher, run };
}

describe('Default command registration and dynamic help (C02)', () => {
  it('registers all 19 Phase 1 built-in commands in exact order via registerDefaultCommands', () => {
    const factory = new ShapeFactory();
    const session = new EditorSession(factory);
    const registered = collectRegistered(session, factory);
    const fromDefaultList = defaultCommandProviders(session, factory);

    expect(registered.map(provider => provider.name)).toEqual(EXPECTED_BUILTIN_ORDER);
    expect(fromDefaultList.map(provider => provider.name)).toEqual(EXPECTED_BUILTIN_ORDER);

    const implicit = new CommandDispatcher(session, factory);
    const explicit = new CommandDispatcher(session, factory, registered);
    const tokenizer = new Tokenizer();
    expect(explicit.names()).toEqual(implicit.names());
    expect(explicit.descriptions()).toEqual(implicit.descriptions());
    expect(explicit.execute(tokenizer.tokenize('help'))).toEqual(implicit.execute(tokenizer.tokenize('help')));
  });

  it('produces exact Phase 1 help lines and order without unimplemented markers or extra plugins', () => {
    const { run } = assemble();
    const lines = run('help');

    expect(lines).toEqual([
      'Commands:',
      '  init [w] [h] — create an empty canvas',
      '  read <file.svg> — read SVG',
      '  save [file.svg] — save SVG',
      '  canvas [w h] — query or resize canvas',
      '  create <type> <id> [params...] [in <containerId>] — create a shape',
      '  delete <id> — delete a subtree',
      '  move <id> <dx> <dy> — translate a shape',
      '  scale <id> <factor> — scale geometry',
      '  set <id> <attr> <value> — set an attribute',
      '  group <newGid> <id1> <id2>... — group existing shapes',
      '  ungroup <gid> — ungroup a nested container',
      '  addto <gid> <id> — reparent a shape',
      '  front <id> — move to front among siblings',
      '  back <id> — move to back among siblings',
      '  tree [id] — show document or subtree',
      '  show <id> — show attributes and parent',
      '  help — show commands',
      '  undo — undo an edit',
      '  redo — redo an edit',
      'Built-in create forms:',
      '  create rect <id> <x> <y> <w> <h> [fill] [in <containerId>]',
      '  create circle <id> <cx> <cy> <r> [fill] [in <containerId>]',
      '  create ellipse <id> <cx> <cy> <rx> <ry> [fill] [in <containerId>]',
      '  create line <id> <x1> <y1> <x2> <y2> [stroke] [in <containerId>]',
      '  create text <id> <x> <y> "content" [in <containerId>]',
      '  create g <id> [in <containerId>]',
      'Whole-line # comments only; no trailing comments. EOF ends the session.',
    ]);
    expect(lines.join('\n')).not.toContain('[not implemented yet]');
    expect(() => run('stats')).toThrow(new InputError('unknown command: stats'));
    expect(() => run('dir')).toThrow(new InputError('unknown command: dir'));
  });

  it('appends registered extension commands dynamically to help while preserving built-in order', () => {
    const statsStub = new FakeCommandProvider({
      name: 'stats',
      syntax: 'stats',
      description: 'show shape statistics',
      requiresDocument: true,
      lines: ['(total 0, containers 0)'],
    });

    const { dispatcher, run } = assemble({ append: [statsStub] });
    expect(dispatcher.names()).toEqual([...EXPECTED_BUILTIN_ORDER, 'stats']);

    const helpLines = run('help');
    const redoIndex = helpLines.indexOf('  redo — redo an edit');
    const statsIndex = helpLines.indexOf('  stats — show shape statistics');
    expect(redoIndex).toBeGreaterThan(0);
    expect(statsIndex).toBe(redoIndex + 1);

    expect(() => run('stats')).toThrow(new InputError("no document. use 'init' or 'read' first"));
    expect(run('init')).toEqual(['canvas 800x600 created']);
    expect(run('stats')).toEqual(['(total 0, containers 0)']);
    expect(run('create rect r1 0 0 10 20 red')).toEqual(['rect#r1 created']);
    expect(run('tree')).toEqual(['svg (800x600)', '└── rect#r1  x=0 y=0 w=10 h=20 fill=red']);
  });

  it('supports selectively disabling built-in commands including help', () => {
    const { dispatcher, run } = assemble({ exclude: ['save', 'redo'] });
    expect(dispatcher.has('save')).toBe(false);
    expect(dispatcher.has('redo')).toBe(false);

    const helpLines = run('help');
    expect(helpLines.some(line => line.startsWith('  save '))).toBe(false);
    expect(helpLines.some(line => line.startsWith('  redo '))).toBe(false);
    expect(helpLines.some(line => line.startsWith('  undo '))).toBe(true);

    expect(() => run('save out.svg')).toThrow(new InputError('unknown command: save'));
    expect(run('init')).toEqual(['canvas 800x600 created']);
    expect(run('create rect r1 0 0 10 20')).toEqual(['rect#r1 created']);
    expect(run('undo')).toEqual(['undone: create rect#r1']);
    expect(() => run('redo')).toThrow(new InputError('unknown command: redo'));
    expect(run('tree')).toEqual(['svg (800x600)']);

    const withoutHelp = assemble({ exclude: ['help'] });
    expect(withoutHelp.dispatcher.has('help')).toBe(false);
    expect(() => withoutHelp.run('help')).toThrow(new InputError('unknown command: help'));
    expect(withoutHelp.run('init')).toEqual(['canvas 800x600 created']);
  });

  it('preserves Phase 1 token quoting, document guards, parameter validation, and all editing/query flows', () => {
    const { run, session } = assemble();

    expect(() => run('tree a b')).toThrow(new InputError("no document. use 'init' or 'read' first"));
    expect(() => run('help extra')).toThrow(new InputError('usage: help'));

    expect(run('init 640 480')).toEqual(['canvas 640x480 created']);
    expect(run('canvas')).toEqual(['canvas 640x480']);
    expect(run('create g g1')).toEqual(['g#g1 created']);
    expect(run('create text t1 10 20 "  空格 中文  "')).toEqual(['text#t1 created']);
    expect(run('create text t2 0 0 "in" in g1')).toEqual(['text#t2 created in g#g1']);
    expect(run('create rect r1 1 2 3 4 red')).toEqual(['rect#r1 created']);
    expect(run('move r1 5 6')).toEqual(['rect#r1 moved by (5,6)']);
    expect(run('scale r1 2')).toEqual(['rect#r1 scaled by 2']);
    expect(run('set r1 fill blue')).toEqual(['rect#r1 updated: fill=blue']);
    expect(run('addto g1 r1')).toEqual(['rect#r1 added to g#g1']);
    expect(run('back r1')).toEqual(['shape#r1 moved to back']);
    expect(run('front r1')).toEqual(['shape#r1 moved to front']);
    expect(run('group g2 t2 r1')).toEqual(['g#g2 grouped 2 shapes']);
    expect(run('ungroup g2')).toEqual(['g#g2 ungrouped']);
    expect(run('delete t1')).toEqual(['text#t1 deleted']);
    expect(run('undo')).toEqual(['undone: delete t1']);
    expect(run('redo')).toEqual(['text#t1 deleted']);
    expect(run('show t2')).toEqual(['text#t2  parent=g#g1', '  x=0 y=0 text="in"']);
    expect(run('tree g1')).toEqual([
      'g#g1',
      '├── text#t2  (0,0) "in"',
      '└── rect#r1  x=12 y=16 w=6 h=8 fill=blue',
    ]);
    expect(session.readTree().canvas).toEqual({ width: 640, height: 480 });
  });
});
