import { describe, expect, it, vi } from 'vitest';
import { AttributeHandlers } from '../../../src/application/AttributeHandlers.js';
import { SetCommand } from '../../../src/application/SetCommand.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import type { AttributeHandler } from '../../../src/application/AttributeHandler.js';
import type { EditPort } from '../../../src/application/EditPort.js';
import { createEditor } from '../../helpers/createEditor.js';

function fixture(...handlers: AttributeHandler[]) {
  const { session, run } = createEditor();
  run('init');
  run('create g card');
  run('create rect r 1 2 3 4 red in card');
  run('create text t 0 0 "old" in card');
  run('create g empty in card');
  const attributes = new AttributeHandlers(handlers, shape => shape.id === 'card' ? 'test-card' : shape.type);
  const set = (args: string) => SetCommand.parse(new Tokenizer().tokenize(args), attributes).execute(session);
  return { session, set };
}

describe('E01 attribute handlers', () => {
  it('falls back to the original whitelist, numeric parser and output when no handler matches', () => {
    const apply = vi.fn();
    const { session, set } = fixture({ handles: () => false, apply });
    expect(set('r width 1e2')).toEqual(['rect#r updated: width=100']);
    expect(session.readShape('r').shape.attributes.width).toBe(100);
    expect(() => set('r width 10px')).toThrow('width must be a finite number');
    expect(() => set('r label hello')).toThrow('unknown attribute: label');
    expect(apply).not.toHaveBeenCalled();
  });

  it('matches a logical type before whitelist validation and forwards the unmodified string once', () => {
    const apply = vi.fn<AttributeHandler['apply']>((edit, target, attr, value) => {
      expect(target.displayKind).toBe('g');
      expect(target.children.map(child => child.id)).toEqual(['r', 't', 'empty']);
      expect(target.children[2]?.container).toBe(true);
      expect(Object.isFrozen(target)).toBe(true);
      expect(Object.isFrozen(target.children)).toBe(true);
      expect(Object.isFrozen(target.children[0])).toBe(true);
      expect(edit.find('missing')).toBeUndefined();
      expect(edit.find('t')?.kind).toBe('text');
      expect(attr).toBe('label');
      edit.setAllowed('t', 'text', value);
    });
    const { session, set } = fixture(
      { handles: () => false, apply },
      { handles: (node, attr) => node.kind === 'test-card' && attr === 'label', apply },
    );
    expect(set('card label "  标题 2 "')).toEqual(['g#card updated: label="  标题 2 "']);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(session.readShape('t').shape.attributes.text).toBe('  标题 2 ');
    expect(() => set('r label other')).toThrow('unknown attribute: label');
  });

  it('rejects two matches before either can apply, even for an allowed attribute', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { session, set } = fixture({ handles: () => true, apply: first }, { handles: () => true, apply: second });
    expect(() => set('r fill blue')).toThrow('multiple attribute handlers for r.fill');
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    expect(session.readShape('r').shape.style.fill).toBe('red');
  });

  it('does not retry a failing handler as a default edit', () => {
    const { session, set } = fixture({
      handles: () => true,
      apply: edit => {
        edit.setAllowed('t', 'text', 'temporary');
        throw new Error('handler failed');
      },
    });
    expect(() => set('r fill blue')).toThrow('handler failed');
    expect(session.readShape('r').shape.style.fill).toBe('red');
    expect(session.readShape('t').shape.attributes.text).toBe('old');
  });

  it('uses the whitelist without redispatch and closes retained write access after apply', () => {
    let retained: EditPort | undefined;
    const { session, set } = fixture({
      handles: (_node, attr) => attr === 'fill',
      apply: (edit, _node, attr, value) => {
        retained = edit;
        edit.setAllowed('r', attr, value);
      },
    });
    set('card fill blue');
    expect(session.readShape('r').shape.style.fill).toBe('blue');
    expect(session.readShape('card').shape.style.fill).toBeUndefined();
    expect(() => retained!.setAllowed('r', 'fill', 'green')).toThrow('attribute edit port closed');
    expect(session.readShape('r').shape.style.fill).toBe('blue');
  });

  it.each([
    ['missing', 'fill', 'red', 'no such shape: missing'],
    ['r', 'label', 'text', 'unknown attribute: label'],
    ['r', 'width', '4px', 'width must be a finite number'],
    ['r', 'width', '-1', 'width must be non-negative'],
  ])('validates handler writes to %s.%s (%s)', (id, attr, value, error) => {
    const { set } = fixture({ handles: () => true, apply: edit => edit.setAllowed(id, attr, value) });
    expect(() => set('card label new')).toThrow(error);
  });

  it('rejects an async apply before the candidate can be committed', () => {
    const { session, set } = fixture({
      handles: () => true,
      apply: async edit => {
        edit.setAllowed('r', 'fill', 'blue');
        await Promise.resolve();
        edit.setAllowed('r', 'fill', 'green');
      },
    });
    expect(() => set('r fill blue')).toThrow('attribute handlers must be synchronous');
    expect(session.readShape('r').shape.style.fill).toBe('red');
  });

  it('resolves the target before matching and refuses non-boolean results', () => {
    const handles = vi.fn(() => 'yes' as unknown as boolean);
    const apply = vi.fn();
    const { set } = fixture({ handles, apply });
    expect(() => set('missing fill blue')).toThrow('no such shape: missing');
    expect(handles).not.toHaveBeenCalled();
    expect(() => set('r fill blue')).toThrow('attribute handler must return a boolean from handles');
    expect(apply).not.toHaveBeenCalled();
  });
});
