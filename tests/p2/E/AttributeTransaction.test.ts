import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import type { AttributeHandler } from '../../../src/application/AttributeHandler.js';
import { AttributeHandlers } from '../../../src/application/AttributeHandlers.js';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import type { EditPort } from '../../../src/application/EditPort.js';
import { SetCommand } from '../../../src/application/SetCommand.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';

function fixture() {
  const files = new Map<string, string>();
  const factory = new ShapeFactory();
  const session = new EditorSession(factory, {
    resolve: path => path,
    read: path => files.get(path)!,
    writeAtomic: (path, contents) => { files.set(path, contents); },
  }, new XmlSvgCodec(factory));
  const dispatcher = new CommandDispatcher(session, factory);
  const tokenizer = new Tokenizer();
  const run = (line: string) => dispatcher.execute(tokenizer.tokenize(line));
  run('init');
  run('create g card');
  run('create rect r 1 2 3 4 red in card');
  run('create text t 0 0 "old" in card');
  run('save /card.svg');
  const saved = session.readTree();

  function state() {
    const tree = session.readTree();
    return {
      tree, path: session.readDefaultPath(), history: session.readHistoryStatus(),
      // Compare content at the save point independently of future status notifications.
      dirty: !isDeepStrictEqual(tree, saved), file: files.get('/card.svg'),
    };
  }

  function set(apply: AttributeHandler['apply']) {
    const handlers = new AttributeHandlers([{
      handles: (node, attr) => node.id === 'card' && attr === 'fill', apply,
    }], shape => shape.style.fill === 'blue' ? 'painted' : shape.type);
    return SetCommand.parse(tokenizer.tokenize('card fill blue'), handlers).execute(session);
  }
  return { session, run, state, set, saved };
}

describe('E02 attribute transactions', () => {
  it('commits two child writes together and restores both without replaying the handler', () => {
    const { session, run, state, set, saved } = fixture();
    run('set t text discarded');
    run('undo');
    const apply = vi.fn<AttributeHandler['apply']>((edit, _target, attr, value) => {
      edit.setAllowed('r', attr, value);
      expect(edit.find('r')?.kind).toBe('painted');
      expect(session.readTree()).toEqual(saved);
      edit.setAllowed('t', 'text', 'new');
    });
    const output = set(apply);
    expect(session.readShape('r').shape.style.fill).toBe('blue');
    expect(session.readShape('t').shape.attributes.text).toBe('new');
    const after = state();
    expect(after.history).toEqual({ undoCount: 1, redoCount: 0, blocked: false });
    expect(after.dirty).toBe(true);
    expect(run('undo')).toEqual(['undone: set card fill']);
    expect(state().tree).toEqual(saved);
    expect(state().dirty).toBe(false);
    expect(run('redo')).toEqual(output);
    expect(state()).toEqual(after);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])('preserves both usable stacks after a partial write and throw (dirty=%s)', dirty => {
    const { run, state, set } = fixture();
    run('set r fill green');
    const first = state().tree;
    run(dirty ? 'set r fill orange' : 'set r fill red');
    run('set t text future');
    const future = state();
    run('undo');
    const before = state();
    expect(before.history).toEqual({ undoCount: 2, redoCount: 1, blocked: false });
    expect(before.path).toBe('/card.svg');
    expect(before.dirty).toBe(dirty);
    let retained: EditPort | undefined;
    expect(() => set(edit => {
      retained = edit;
      edit.setAllowed('r', 'fill', 'blue');
      expect(edit.find('r')?.kind).toBe('painted');
      throw new Error('second child failed');
    })).toThrow('second child failed');
    expect(() => retained!.find('r')).toThrow('attribute edit port closed');
    expect(() => retained!.setAllowed('r', 'fill', 'pink')).toThrow('attribute edit port closed');
    expect(state()).toEqual(before);

    expect(run('redo')).toEqual(['text#t updated: text="future"']);
    expect(state()).toEqual(future);
    expect(run('undo')).toEqual(['undone: set t text']);
    expect(state()).toEqual(before);
    expect(run('undo')).toEqual(['undone: set r fill']);
    expect(state().tree).toEqual(first);
    run('redo');
    expect(state()).toEqual(before);
  });

  it('rejects the entire set even when the handler catches a failed second write', () => {
    const { run, set, state, session } = fixture();
    run('set r fill green');
    run('set t text future');
    run('undo');
    const before = state();
    let retryError: unknown;
    expect(() => set(edit => {
      edit.setAllowed('t', 'text', 'temporary');
      try { edit.setAllowed('r', 'width', '-1'); }
      catch {
        try { edit.setAllowed('r', 'width', '5'); }
        catch (error) { retryError = error; }
      }
    })).toThrow('width must be non-negative');
    expect(retryError).toMatchObject({ message: 'width must be non-negative' });
    expect(state()).toEqual(before);
    run('redo');
    expect(session.readShape('t').shape.attributes.text).toBe('future');
    set(edit => edit.setAllowed('r', 'width', '5'));
    expect(session.readShape('r').shape.attributes.width).toBe(5);
  });
});
