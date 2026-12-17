import { DomainError } from './DomainError.js';
import type { Shape } from './Shape.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';
import type { ShapeProvider } from './ShapeProvider.js';

/** Shared construction template for the six built-in shape providers. */
export abstract class BuiltinShapeProvider implements ShapeProvider {
  public abstract get type(): string;
  public abstract get parameters(): readonly ShapeParameter[];

  public create(id: string, attributes: Readonly<Record<string, unknown>>, children: readonly Shape[] = []): Shape {
    const shape = this.construct(id, attributes, []);
    if (children.length > 0 && !shape.isContainer) throw new DomainError('NOT_CONTAINER', `not a container: ${id}`);
    for (const [attribute, value] of Object.entries(attributes)) shape.set(attribute, value);
    if (children.length > 0) {
      const container = this.construct(id, attributes, children);
      for (const [attribute, value] of Object.entries(attributes)) container.set(attribute, value);
      return container;
    }
    return shape;
  }

  protected abstract construct(id: string, attributes: Readonly<Record<string, unknown>>, children: readonly Shape[]): Shape;
}
