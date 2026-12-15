import { DomainError } from '../../../src/domain/DomainError.js';
import { Group } from '../../../src/domain/Group.js';
import type { Shape } from '../../../src/domain/Shape.js';
import type { ShapeDescription } from '../../../src/domain/ShapeDescription.js';
import type { ShapeElement } from '../../../src/domain/ShapeElement.js';
import type { ShapeStyle } from '../../../src/domain/ShapeStyle.js';

/** Composite box: displays as g, has logical kind box, and protects its required parts. */
export class Box extends Group {
  public static readonly kind = 'box';

  public constructor(id: string, children: readonly Shape[] = [], style: ShapeStyle = {}) {
    super(id, children, style);
  }

  public override clone(): Box {
    return new Box(this.id, this.children.map(child => child.clone()), this.style);
  }

  public override describe(): ShapeDescription {
    return Object.freeze({ ...super.describe(), kind: Box.kind });
  }

  public override toElement(): ShapeElement {
    const element = super.toElement();
    return Object.freeze({
      ...element,
      attributes: Object.freeze({ ...element.attributes, 'data-kind': Box.kind }),
    });
  }

  protected override assertCanDetachChild(childId: string): void {
    if (childId === `${this.id}-rect` || childId === `${this.id}-label`) {
      throw new DomainError('PROTECTED_CHILD', `cannot detach required child: ${childId}`);
    }
  }

  protected override assertCanUngroup(): void {
    throw new DomainError('UNGROUP_COMPOSITE', `cannot ungroup composite shape: ${this.id}`);
  }
}
