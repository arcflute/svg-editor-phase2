import { describe, expect, it } from 'vitest';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import type {
  CommandExecutionContext,
  CommandNodeInfo,
  CommandParseContext,
} from '../../../src/application/CommandContext.js';
import type { CommandExecutable, CommandProvider } from '../../../src/application/CommandProvider.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { InputError } from '../../../src/application/InputError.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { FakeCommand } from './FakeCommand.js';
import { FakeCommandProvider } from './FakeCommandProvider.js';

function setup(
  options?: readonly CommandProvider[] | { readonly commands?: readonly CommandProvider[]; readonly readRoot?: () => CommandNodeInfo },
) {
  const factory = new ShapeFactory();
  const session = new EditorSession(factory);
  const dispatcher = new CommandDispatcher(session, factory, options);
  const tokenizer = new Tokenizer();
  const run = (line: string) => dispatcher.execute(tokenizer.tokenize(line));
  return { factory, session, dispatcher, tokenizer, run };
}

describe('CommandDispatcher generic registration and dispatch (C01)', () => {
  it('supports empty provider registration and rejects built-ins and prototype keys as unknown commands', () => {
    const { dispatcher, run } = setup([]);
    expect(dispatcher.names()).toEqual([]);
    expect(dispatcher.descriptions()).toEqual([]);
    expect(dispatcher.has('init')).toBe(false);
    expect(run('')).toEqual([]);
    expect(run('   # comment')).toEqual([]);

    for (const name of ['init', 'help', 'tree', 'stats', 'dir', 'bogus', 'toString', 'constructor', '__proto__', 'valueOf', 'hasOwnProperty']) {
      expect(() => run(name)).toThrow(new InputError(`unknown command: ${name}`));
    }
  });

  it('registers stub providers, preserves receivers and tokens, and enforces case-sensitive command names', () => {
    const ping = new FakeCommandProvider({
      name: 'ping',
      syntax: 'ping [text]',
      description: 'echo stub arguments',
      lines: ['pong'],
    });
    const echo = new FakeCommandProvider({
      name: 'echo',
      syntax: 'echo "value"',
      description: 'return quoted status',
      onParse: args => new FakeCommand({
        args,
        lines: args.map(token => `${token.quoted ? 'Q' : 'U'}:${token.value}`),
      }),
    });

    const { dispatcher, run } = setup([ping, echo]);
    expect(dispatcher.names()).toEqual(['ping', 'echo']);
    expect(dispatcher.has('ping')).toBe(true);
    expect(dispatcher.has('PING')).toBe(false);
    expect(dispatcher.descriptions()).toEqual([
      { syntax: 'ping [text]', description: 'echo stub arguments', implemented: true },
      { syntax: 'echo "value"', description: 'return quoted status', implemented: true },
    ]);

    const pingResult = run('ping');
    expect(pingResult).toEqual(['pong']);
    expect(Object.isFrozen(pingResult)).toBe(true);
    expect(ping.parses).toHaveLength(1);
    expect(ping.createdCommands[0]!.executions).toHaveLength(1);

    expect(run('echo plain "two words"')).toEqual(['U:plain', 'Q:two words']);
    expect(Object.isFrozen(echo.parses[0]!.args)).toBe(true);
    expect(Object.isFrozen(echo.parses[0]!.args[0]!)).toBe(true);

    expect(() => run('PING')).toThrow(new InputError('unknown command: PING'));
    expect(() => run('""')).toThrow(new InputError('unknown command: '));
  });

  it('checks requiresDocument before calling parse and leaves session state unchanged for read-only commands', () => {
    const guarded = new FakeCommandProvider({
      name: 'inspect',
      syntax: 'inspect',
      description: 'requires an active document',
      requiresDocument: true,
      lines: ['inspected'],
    });
    const failing = new FakeCommandProvider({
      name: 'probe-fail',
      syntax: 'probe-fail',
      description: 'throws during execution',
      requiresDocument: true,
      onParse: () => new FakeCommand({
        onExecute: () => { throw new InputError('simulated failure'); },
      }),
    });
    const unguarded = new FakeCommandProvider({
      name: 'ls-stub',
      syntax: 'ls-stub',
      description: 'works without document',
      requiresDocument: false,
      lines: ['listed'],
    });

    const { session, run } = setup([guarded, failing, unguarded]);
    expect(run('ls-stub')).toEqual(['listed']);
    expect(() => run('inspect')).toThrow(new InputError("no document. use 'init' or 'read' first"));
    expect(guarded.parses).toHaveLength(0);

    session.initialize(400, 300);
    const beforeTree = session.readTree();
    const beforeHistory = session.readHistoryStatus();
    expect(run('inspect')).toEqual(['inspected']);
    expect(guarded.parses).toHaveLength(1);
    expect(() => run('probe-fail')).toThrow(new InputError('simulated failure'));
    expect(session.readTree()).toEqual(beforeTree);
    expect(session.readHistoryStatus()).toEqual(beforeHistory);
  });

  it('snapshots provider descriptions and closes parse context once parse returns', () => {
    let retainedContext: CommandParseContext | undefined;
    const provider = new FakeCommandProvider({
      name: 'help-stub',
      syntax: 'help-stub',
      description: 'inspect parse context',
      onParse: (_args, context) => {
        retainedContext = context;
        return new FakeCommand({
          lines: [
            `commands=${context.commands().length}`,
            `shapes=${context.shapes().map(shape => shape.type).join(',')}`,
          ],
        });
      },
    });
    const second = new FakeCommandProvider({
      name: 'second',
      syntax: 'second',
      description: 'second entry',
    });

    const source = [provider, second];
    const { dispatcher, run } = setup(source);
    source.pop();
    provider.syntax = 'mutated-syntax';
    provider.description = 'mutated-description';

    expect(dispatcher.names()).toEqual(['help-stub', 'second']);
    expect(dispatcher.descriptions()).toEqual([
      { syntax: 'help-stub', description: 'inspect parse context', implemented: true },
      { syntax: 'second', description: 'second entry', implemented: true },
    ]);

    expect(run('help-stub')).toEqual(['commands=2', 'shapes=rect,circle,ellipse,line,text,g']);
    expect(retainedContext).toBeDefined();
    expect(() => retainedContext!.commands()).toThrow(new InputError('command parse context is closed'));
    expect(() => retainedContext!.shapes()).toThrow(new InputError('command parse context is closed'));
  });

  it('provides scoped root() access via execution context and rejects missing or expired readers', () => {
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
          children: Object.freeze([]),
        }),
      ]),
    });

    let retainedContext: CommandExecutionContext | undefined;
    const statsStub = new FakeCommandProvider({
      name: 'stats-stub',
      syntax: 'stats-stub',
      description: 'reads node projection',
      requiresDocument: true,
      onParse: () => new FakeCommand({
        readRoot: true,
        onExecute: (root, _args, context) => {
          retainedContext = context;
          return [`children=${root!.children.length}:${root!.children[0]!.kind}`];
        },
      }),
    });

    const configured = setup({ commands: [statsStub], readRoot: () => sampleRoot });
    configured.session.initialize(800, 600);
    expect(configured.run('stats-stub')).toEqual(['children=1:g']);
    expect(() => retainedContext!.root()).toThrow(new InputError('command execution context is closed'));

    const unconfigured = setup({ commands: [statsStub] });
    unconfigured.session.initialize(800, 600);
    expect(() => unconfigured.run('stats-stub')).toThrow(new InputError('document root reader is not configured'));
  });

  it('validates provider metadata and rejects invalid or duplicate registrations', () => {
    const valid = new FakeCommandProvider({
      name: 'ok',
      syntax: 'ok',
      description: 'valid command',
    });

    expect(() => setup([null as unknown as CommandProvider])).toThrow(new InputError('invalid command provider'));
    expect(() => setup([[] as unknown as CommandProvider])).toThrow(new InputError('invalid command provider'));
    expect(() => setup(['bad' as unknown as CommandProvider])).toThrow(new InputError('invalid command provider'));
    expect(() => setup(null as unknown as readonly CommandProvider[])).toThrow(new InputError('invalid command dispatcher options'));
    expect(() => setup({ commands: 'not-array' as unknown as readonly CommandProvider[] })).toThrow(new InputError('command providers must be an array'));
    expect(() => setup({ readRoot: 'not-fn' as unknown as () => CommandNodeInfo })).toThrow(new InputError('document root reader must be a function'));

    expect(() => setup([valid, valid])).toThrow(new InputError('duplicate command: ok'));
    expect(() => setup([new FakeCommandProvider({ name: '', syntax: 'x', description: 'y' })])).toThrow(new InputError('command name must not be empty'));
    expect(() => setup([new FakeCommandProvider({ name: '   ', syntax: 'x', description: 'y' })])).toThrow(new InputError('command name must not be empty'));
    expect(() => setup([{ name: 123 as unknown as string, syntax: 'x', description: 'y', parse: () => new FakeCommand() }])).toThrow(new InputError('command name must not be empty'));
    expect(() => setup([new FakeCommandProvider({ name: 'a', syntax: '   ', description: 'y' })])).toThrow(new InputError('command a syntax must not be empty'));
    expect(() => setup([new FakeCommandProvider({ name: 'a', syntax: 'a', description: '' })])).toThrow(new InputError('command a description must not be empty'));
    expect(() => setup([{
      name: 'a',
      syntax: 'a',
      description: 'desc',
      requiresDocument: 'yes' as unknown as boolean,
      parse: () => new FakeCommand(),
    }])).toThrow(new InputError('command a requiresDocument must be a boolean'));
    expect(() => setup([{
      name: 'a',
      syntax: 'a',
      description: 'desc',
      parse: 'not-fn' as unknown as CommandProvider['parse'],
    }])).toThrow(new InputError('command a parse must be a function'));
  });

  it('rejects asynchronous or malformed parse/execute return values without unhandled rejections', async () => {
    const rejectedParse = Promise.reject(new Error('rejected parse'));
    const rejectedExecute = Promise.reject(new Error('rejected execute'));

    const providers: CommandProvider[] = [
      {
        name: 'async-parse-resolved',
        syntax: 'async-parse-resolved',
        description: 'bad async parse',
        parse: () => Promise.resolve(new FakeCommand()) as unknown as CommandExecutable,
      },
      {
        name: 'async-parse-rejected',
        syntax: 'async-parse-rejected',
        description: 'bad rejected parse',
        parse: () => rejectedParse as unknown as CommandExecutable,
      },
      {
        name: 'thenable-parse',
        syntax: 'thenable-parse',
        description: 'bad thenable parse',
        parse: () => ({ then: () => undefined }) as unknown as CommandExecutable,
      },
      {
        name: 'null-parse',
        syntax: 'null-parse',
        description: 'bad null parse',
        parse: () => null as unknown as CommandExecutable,
      },
      {
        name: 'array-parse',
        syntax: 'array-parse',
        description: 'bad array parse',
        parse: () => [] as unknown as CommandExecutable,
      },
      {
        name: 'missing-exec-parse',
        syntax: 'missing-exec-parse',
        description: 'bad object parse',
        parse: () => ({ execute: 'nope' }) as unknown as CommandExecutable,
      },
      {
        name: 'async-exec-resolved',
        syntax: 'async-exec-resolved',
        description: 'bad async exec',
        parse: () => ({ execute: () => Promise.resolve(['ok']) as unknown as readonly string[] }),
      },
      {
        name: 'async-exec-rejected',
        syntax: 'async-exec-rejected',
        description: 'bad rejected exec',
        parse: () => ({ execute: () => rejectedExecute as unknown as readonly string[] }),
      },
      {
        name: 'thenable-exec',
        syntax: 'thenable-exec',
        description: 'bad thenable exec',
        parse: () => ({ execute: () => ({ then: () => undefined }) as unknown as readonly string[] }),
      },
      {
        name: 'non-array-exec',
        syntax: 'non-array-exec',
        description: 'bad non-array exec',
        parse: () => ({ execute: () => 'ok' as unknown as readonly string[] }),
      },
      {
        name: 'non-string-exec',
        syntax: 'non-string-exec',
        description: 'bad element exec',
        parse: () => ({ execute: () => ['ok', 42] as unknown as readonly string[] }),
      },
      {
        name: 'sparse-array-exec',
        syntax: 'sparse-array-exec',
        description: 'bad sparse array exec',
        parse: () => ({ execute: () => new Array(1) as unknown as readonly string[] }),
      },
    ];

    const { run } = setup(providers);
    expect(() => run('async-parse-resolved')).toThrow(new InputError('command async-parse-resolved parse must be synchronous'));
    expect(() => run('async-parse-rejected')).toThrow(new InputError('command async-parse-rejected parse must be synchronous'));
    expect(() => run('thenable-parse')).toThrow(new InputError('command thenable-parse parse must be synchronous'));
    expect(() => run('null-parse')).toThrow(new InputError('command null-parse parse must return a command'));
    expect(() => run('array-parse')).toThrow(new InputError('command array-parse parse must return a command'));
    expect(() => run('missing-exec-parse')).toThrow(new InputError('command missing-exec-parse parse must return a command'));
    expect(() => run('async-exec-resolved')).toThrow(new InputError('command async-exec-resolved execute must be synchronous'));
    expect(() => run('async-exec-rejected')).toThrow(new InputError('command async-exec-rejected execute must be synchronous'));
    expect(() => run('thenable-exec')).toThrow(new InputError('command thenable-exec execute must be synchronous'));
    expect(() => run('non-array-exec')).toThrow(new InputError('command non-array-exec must return string lines'));
    expect(() => run('non-string-exec')).toThrow(new InputError('command non-string-exec must return string lines'));
    expect(() => run('sparse-array-exec')).toThrow(new InputError('command sparse-array-exec must return string lines'));

    // Allow microtasks to flush so strict unhandled-rejection mode verifies rejected promises were safely handled.
    await Promise.resolve();
  });

  it('preserves Phase 1 legacy 19-command defaults when no providers are passed', () => {
    const { dispatcher, run } = setup();
    const expectedNames = [
      'init', 'read', 'save', 'canvas', 'create', 'delete', 'move', 'scale', 'set',
      'group', 'ungroup', 'addto', 'front', 'back', 'tree', 'show', 'help', 'undo', 'redo',
    ];
    expect(dispatcher.names()).toEqual(expectedNames);
    expect(dispatcher.descriptions()).toHaveLength(19);
    expect(dispatcher.has('init')).toBe(true);
    expect(dispatcher.has('stats')).toBe(false);

    expect(run('init 200 100')).toEqual(['canvas 200x100 created']);
    expect(run('create rect r1 0 0 10 20 red')).toEqual(['rect#r1 created']);
    expect(run('tree')).toEqual(['svg (200x100)', '└── rect#r1  x=0 y=0 w=10 h=20 fill=red']);
    expect(run('help').some(line => line.startsWith('  init [w] [h] —'))).toBe(true);
    expect(() => run('stats')).toThrow(new InputError('unknown command: stats'));
  });
});
