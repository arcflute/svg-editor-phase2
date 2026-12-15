import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Group } from './Group.js';
import type { Shape } from './Shape.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';

const parameters: readonly ShapeParameter[] = Object.freeze([]);

export class GroupProvider extends BuiltinShapeProvider {
  public override get type(): string { return 'g'; }
  public override get parameters(): readonly ShapeParameter[] { return parameters; }

  protected override construct(id: string, _attributes: Readonly<Record<string, unknown>>, children: readonly Shape[]): Shape {
    return new Group(id, children);
  }
}
