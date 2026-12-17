import { DomainError } from '../../../src/domain/DomainError.js';
import { Group } from '../../../src/domain/Group.js';
import type { Shape } from '../../../src/domain/Shape.js';
import type { ShapeStyle } from '../../../src/domain/ShapeStyle.js';

/** Test composite that protects one direct child and refuses ungrouping. */
export class GuardedGroup extends Group {
  readonly #protectedId: string;

  public constructor(id: string, protectedId: string, children: readonly Shape[] = [], style: ShapeStyle = {}) {
    super(id, children, style);
    this.#protectedId = protectedId;
  }

  public override clone(): GuardedGroup {
    return new GuardedGroup(this.id, this.#protectedId, this.children.map(child => child.clone()), this.style);
  }

  protected override assertCanDetachChild(childId: string): void {
    if (childId === this.#protectedId) {
      throw new DomainError('PROTECTED_CHILD', `cannot detach required child: ${childId}`);
    }
  }

  protected override assertCanUngroup(): void {
    throw new DomainError('UNGROUP_COMPOSITE', `cannot ungroup composite shape: ${this.id}`);
  }
}
