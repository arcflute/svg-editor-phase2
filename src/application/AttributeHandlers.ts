import { isPromise } from 'node:util/types';
import { ArgumentParser } from './ArgumentParser.js';
import { InputError } from './InputError.js';
import type { AttributeHandler } from './AttributeHandler.js';
import type { CommandToken } from './CommandToken.js';
import type { EditPort } from './EditPort.js';
import type { NodeInfo } from './NodeInfo.js';
import type { Shape } from '../domain/Shape.js';
import type { ShapeDescription } from '../domain/ShapeDescription.js';
import type { SvgDocument } from '../domain/SvgDocument.js';

/** Resolves one set against a snapshot of the host's registered handlers. */
export class AttributeHandlers {
  readonly #handlers: readonly AttributeHandler[];

  public constructor(handlers: readonly AttributeHandler[] = [],
    private readonly kindOf: (shape: ShapeDescription) => string = shape => shape.type) {
    this.#handlers = Object.freeze([...handlers]);
  }

  public set(candidate: SvgDocument, shape: Shape, attr: string, token: CommandToken): string | number {
    if (this.#handlers.length === 0) return this.setAllowed(shape, attr, token);
    const target = this.describe(shape);
    const match = this.match(target, attr);
    if (!match) return this.setAllowed(shape, attr, token);
    this.apply(match, candidate, target, attr, token.value);
    return token.value;
  }

  private match(target: NodeInfo, attr: string): AttributeHandler | undefined {
    let match: AttributeHandler | undefined;
    for (const handler of this.#handlers) {
      const result = handler.handles(target, attr);
      this.requireSynchronous(result);
      if (typeof result !== 'boolean') throw new InputError('attribute handler must return a boolean from handles');
      if (!result) continue;
      if (match) throw new InputError(`multiple attribute handlers for ${target.id}.${attr}`);
      match = handler;
    }
    return match;
  }

  private apply(match: AttributeHandler, candidate: SvgDocument, target: NodeInfo, attr: string, value: string): void {
    // Keep the first port failure even if the handler catches it and returns normally.
    let current: SvgDocument | undefined = candidate;
    let failure: { error: unknown } | undefined;
    const withCandidate = <T>(operation: (document: SvgDocument) => T): T => {
      if (!current) throw new InputError('attribute edit port closed');
      if (failure) throw failure.error;
      try {
        return operation(current);
      } catch (error) {
        failure = { error };
        throw error;
      }
    };
    const edit: EditPort = {
      find: id => withCandidate(document => {
        const found = document.find(id);
        return found && this.describe(found);
      }),
      setAllowed: (id, name, raw) => withCandidate(document => {
        this.setAllowed(document.require(id), name, { value: raw, quoted: false });
      }),
    };
    try {
      const result: unknown = match.apply(Object.freeze(edit), target, attr, value);
      current = undefined; // Inspecting the return value can run plugin getters.
      this.requireSynchronous(result);
      if (failure) throw failure.error;
    } finally {
      current = undefined;
      failure = undefined;
    }
  }

  // A TypeScript void callback can still be async. It cannot complete a synchronous set.
  private requireSynchronous(result: unknown): void {
    if (isPromise(result)) {
      // Bypass a shadowed then and discard both outcomes to avoid re-assimilating the fulfillment value.
      void Promise.prototype.then.call(result, () => undefined, () => undefined);
      throw new InputError('attribute handlers must be synchronous');
    }
    if (result !== null && (typeof result === 'object' || typeof result === 'function') &&
      'then' in result && typeof result.then === 'function') {
      throw new InputError('attribute handlers must be synchronous');
    }
  }

  private setAllowed(shape: Shape, attr: string, token: CommandToken): string | number {
    const value = shape.attributeKind(attr) === 'number'
      ? ArgumentParser.number(token, attr) : token.value;
    shape.set(attr, value);
    return value;
  }

  private describe(shape: Shape): NodeInfo {
    return Object.freeze({
      id: shape.id, kind: this.kindOf(shape.describe()), displayKind: shape.type, container: shape.isContainer,
      children: Object.freeze(shape.children.map(child => this.describe(child))),
    });
  }
}
