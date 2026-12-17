import { isPromise } from 'node:util/types';
import { InputError } from './InputError.js';
import type { TreeNodeView, TreeView } from './DocumentView.js';
import type { NodeInfo } from './NodeInfo.js';
import type { TreeDecorator } from './TreeDecorator.js';
import type { ShapeDescription } from '../domain/ShapeDescription.js';

/** Registration order is fixed, but each query projects the current document. */
export class TreeDecorators {
  readonly #decorators: readonly TreeDecorator[];

  public constructor(decorators: readonly TreeDecorator[] = [],
    private readonly kindOf: (shape: ShapeDescription) => string = shape => shape.type) {
    this.#decorators = Object.freeze([...decorators]);
  }

  public suffixes(view: TreeView): ReadonlyMap<string | null, string> {
    const result = new Map<string | null, string>();
    if (this.#decorators.length === 0) return result;

    const visit = (node: NodeInfo) => {
      let suffix = '';
      for (const decorator of this.#decorators) {
        const label = this.label(decorator.decorate(node));
        if (label) suffix += ' ' + label;
      }
      if (suffix) result.set(node.id, suffix);
      node.children.forEach(visit);
    };

    const nodes = this.describe(view.nodes);
    if (view.canvas === null) nodes.forEach(visit);
    else visit(Object.freeze({ id: null, kind: 'svg', displayKind: 'svg', container: false, children: nodes }));
    return result;
  }

  private describe(nodes: readonly TreeNodeView[]): readonly NodeInfo[] {
    return Object.freeze(nodes.map(node => Object.freeze({
      id: node.shape.id, kind: this.kindOf(node.shape), displayKind: node.shape.type,
      container: node.container, children: this.describe(node.children),
    })));
  }

  private label(value: unknown): string {
    if (typeof value !== 'string' || /[\p{Cc}\u2028\u2029]/u.test(value)) {
      // Invalid async plugins must not leave a rejected promise behind after the CLI reports the error.
      if (isPromise(value)) {
        void Promise.prototype.then.call(value, () => undefined, () => undefined);
      }
      throw new InputError('tree decorator must return a single-line string');
    }
    return value.trim();
  }
}
