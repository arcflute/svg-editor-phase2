import { describe, expect, it, vi } from 'vitest';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import type { DocumentStateEvent, DocumentStateObserver } from '../../../src/application/DocumentStateObserver.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { AttributeHandlers } from '../../../src/application/AttributeHandlers.js';
import { SetCommand } from '../../../src/application/SetCommand.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { Shape } from '../../../src/domain/Shape.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';

function fixture(extra: DocumentStateObserver[] = []) {
  const events: DocumentStateEvent[] = [];
  const errors: unknown[] = [];
  const files = new Map([['/in.svg', '<svg width="40" height="30"><g id="loaded"/></svg>']]);
  const store = {
    resolve: vi.fn((name: string) => name.startsWith('/') ? name : '/' + name),
    read: (path: string) => {
      if (!files.has(path)) throw new Error('missing');
      return files.get(path)!;
    },
    writeAtomic: vi.fn((path: string, xml: string) => { files.set(path, xml); }),
  };
  const factory = new ShapeFactory();
  const codec = new XmlSvgCodec(factory);
  const observers = [...extra, { onDocumentState(event: DocumentStateEvent) { events.push(event); } }];
  const session = new EditorSession(factory, store, codec, observers, error => { errors.push(error); });
  const commands = new CommandDispatcher(session, factory);
  const tokenizer = new Tokenizer();
  const run = (line: string) => commands.execute(tokenizer.tokenize(line));
  const state = () => ({ tree: session.readTree(), path: session.readDefaultPath(), history: session.readHistoryStatus() });
  return { session, run, state, files, store, codec, events, errors, last: () => events.at(-1)! };
}

describe('E04 document state', () => {
  it('notifies once per commit and keeps the save point across edit, undo and redo', () => {
    const { run, last, events, session } = fixture();
    run('init');
    const initial = last();
    expect(initial.current).toEqual(session.readTree());
    expect(initial.baseline).toBe(initial.current);
    run('create rect r 1 2 3 4 red');
    expect(last().baseline).toBe(initial.current);
    run('save out.svg');
    const saved = last().current;
    expect(last().baseline).toBe(saved);
    run('set r fill blue');
    expect(last().current.nodes[0]?.shape.style.fill).toBe('blue');
    expect(last().baseline).toBe(saved);
    run('undo');
    expect(last().current).toEqual(saved);
    run('redo');
    expect(last().current).toEqual(session.readTree());
    expect(last().baseline).toBe(saved);
    expect(saved.nodes[0]?.shape.style.fill).toBe('red');
    expect(events.map(e => e.kind)).toEqual(['init', 'edit', 'save', 'edit', 'undo', 'redo']);
  });

  it('publishes only after file, path, content and history have committed', () => {
    const observed: unknown[] = [];
    const { run, files, session } = fixture([{
      onDocumentState(event) {
        if (event.kind === 'save') observed.push({
          file: files.get('/out.svg'), path: session.readDefaultPath(), history: session.readHistoryStatus(),
          tree: session.readTree(), current: event.current,
        });
      },
    }]);
    run('init');
    run('create g first');
    run('save out.svg');
    expect(observed).toEqual([{ file: expect.stringContaining('id="first"'), path: '/out.svg',
      history: { undoCount: 0, redoCount: 0, blocked: true }, tree: session.readTree(), current: session.readTree() }]);
  });

  it('resets on read and init, but resize keeps the previous canvas as baseline', () => {
    const { run, last, events } = fixture();
    run('read in.svg');
    const loaded = last();
    expect(loaded.current.nodes[0]?.shape.id).toBe('loaded');
    expect(loaded.current).toBe(loaded.baseline);
    run('canvas 90 80');
    expect(last().current.canvas).toEqual({ width: 90, height: 80 });
    expect(last().baseline.canvas).toEqual({ width: 40, height: 30 });
    run('save');
    expect(last().baseline.canvas).toEqual({ width: 90, height: 80 });
    run('init');
    expect(last().baseline.nodes).toEqual([]);
    expect(events.map(e => e.kind)).toEqual(['read', 'canvas', 'save', 'init']);
  });

  it('retains frozen nested content and sibling order through reorder and delete', () => {
    const { run, last } = fixture();
    run('init');
    run('create g group');
    run('create text t 1 2 "old" in group');
    run('create g empty in group');
    run('save out.svg');
    const saved = last();
    const children = saved.baseline.nodes[0]!.children;
    for (const value of [saved, saved.current, saved.current.canvas, saved.current.nodes,
      children, children[0], children[0]!.shape, children[0]!.shape.attributes]) {
      expect(Object.isFrozen(value)).toBe(true);
    }
    run('front t');
    expect(last().current.nodes[0]!.children.map(n => n.shape.id)).toEqual(['empty', 't']);
    run('delete t');
    expect(last().current.nodes[0]!.children).toHaveLength(1);
    expect(last().baseline).toBe(saved.current);
    expect(children.map(n => n.shape.id)).toEqual(['t', 'empty']);
    expect(children[0]!.shape.attributes.text).toBe('old');
  });

  it('ignores queries and failed transitions, including failed undo and redo', () => {
    const { run, events, state } = fixture();
    expect(() => run('save')).toThrow();
    expect(events).toHaveLength(0);
    run('init');
    const before = state();
    for (const line of ['tree', 'canvas', 'help']) run(line);
    for (const line of ['undo', 'redo', 'read missing.svg', 'save', 'canvas 0 1', 'init -1 1', 'delete absent']) {
      expect(() => run(line)).toThrow();
    }
    expect(state()).toEqual(before);
    expect(events.map(e => e.kind)).toEqual(['init']);
  });

  it.each(['encode', 'resolve', 'write', 'snapshot'])('preserves the prior baseline if %s fails', step => {
    const { run, state, events, last, store, codec, files } = fixture();
    run('read in.svg');
    const baseline = last().baseline;
    run('create g kept');
    run('create g future');
    run('undo');
    const before = state();
    const count = events.length;
    const fail = () => { throw new Error('injected failure'); };
    if (step === 'encode') vi.spyOn(codec, 'encode').mockImplementationOnce(fail);
    if (step === 'resolve') store.resolve.mockImplementationOnce(fail);
    if (step === 'write') store.writeAtomic.mockImplementationOnce(fail);
    const spy = step === 'snapshot' ? vi.spyOn(Shape.prototype, 'describe').mockImplementationOnce(fail) : undefined;
    try { expect(() => run('save other.svg')).toThrow(step === 'write' || step === 'resolve'
      ? 'cannot write file: other.svg' : 'injected failure'); }
    finally { spy?.mockRestore(); }
    expect(events).toHaveLength(count);
    expect(files.has('/other.svg')).toBe(false);
    expect(state()).toEqual(before);
    run('redo');
    expect(last().baseline).toBe(baseline);
    expect(last().current.nodes.map(n => n.shape.id)).toEqual(['loaded', 'kept', 'future']);
  });

  it('publishes no event for a partially applied attribute command that rolls back', () => {
    const { run, events, session, state } = fixture();
    run('init');
    run('create g target');
    const before = state();
    const handlers = new AttributeHandlers([{
      handles: () => true,
      apply(edit) {
        edit.setAllowed('target', 'fill', 'red');
        throw new Error('partial write');
      },
    }]);
    const command = SetCommand.parse(new Tokenizer().tokenize('target fill blue'), handlers);
    expect(() => command.execute(session)).toThrow('partial write');
    expect(state()).toEqual(before);
    expect(events.map(e => e.kind)).toEqual(['init', 'edit']);
  });

  it('isolates observer failures and rejects reentrant writes before writing a file', () => {
    const { run, errors, events, files, session } = fixture([
      { onDocumentState() { throw new Error('broken observer'); } },
      { onDocumentState() { session.save('nested.svg'); } },
    ]);
    run('init');
    run('save real.svg');
    expect(events.map(e => e.kind)).toEqual(['init', 'save']);
    expect(errors.map(e => (e as Error).message)).toEqual([
      'broken observer', 'cannot change document during notification',
      'broken observer', 'cannot change document during notification',
    ]);
    expect(files.has('/nested.svg')).toBe(false);
    expect(files.has('/real.svg')).toBe(true);
    expect(session.readDefaultPath()).toBe('/real.svg');
  });

  it('preserves the old baseline and redo if a replacement document fails to decode', () => {
    const { run, files, last, events, state } = fixture();
    run('read in.svg');
    const baseline = last().baseline;
    run('create g future');
    run('undo');
    const before = state();
    files.set('/bad.svg', '<svg><rect id="r" width="-1" height="1" x="0" y="0"/></svg>');
    expect(() => run('read bad.svg')).toThrow('non-negative');
    expect(events.map(e => e.kind)).toEqual(['read', 'edit', 'undo']);
    expect(state()).toEqual(before);
    run('redo');
    expect(last().baseline).toBe(baseline);
    expect(last().current.nodes[1]?.shape.id).toBe('future');
  });

  it('reports an async observer violation and still delivers to the next observer', () => {
    const { run, last, errors } = fixture([{
      async onDocumentState() { throw new Error('late error'); },
    }]);
    run('init');
    expect(last().kind).toBe('init');
    expect(errors).toMatchObject([{ message: 'document state observers must be synchronous' }]);
  });

  it('skips snapshot projection when no observer is installed', () => {
    const factory = new ShapeFactory();
    const session = new EditorSession(factory);
    const dispatcher = new CommandDispatcher(session, factory);
    session.initialize(100, 100);
    const projected = vi.spyOn(Shape.prototype, 'describe');
    try {
      dispatcher.execute(new Tokenizer().tokenize('create g test'));
      session.undo();
      session.redo();
      expect(projected).not.toHaveBeenCalled();
    } finally { projected.mockRestore(); }
  });

  it('keeps observers and baselines local to each session', () => {
    const a = fixture();
    const b = fixture();
    a.run('init 100 100');
    b.run('read in.svg');
    a.run('create g first');
    expect(a.last().baseline.canvas).toEqual({ width: 100, height: 100 });
    expect(b.events.map(e => e.kind)).toEqual(['read']);
    expect(b.last().current.nodes[0]?.shape.id).toBe('loaded');
  });
});
