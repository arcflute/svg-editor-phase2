import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Circle } from './Circle.js';
import { Validation } from './Validation.js';
import type { Shape } from './Shape.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';

const parameters: readonly ShapeParameter[] = Object.freeze([
  { name: 'cx', attribute: 'cx', kind: 'number' }, { name: 'cy', attribute: 'cy', kind: 'number' },
  { name: 'r', attribute: 'r', kind: 'number' },
  { name: 'fill', attribute: 'fill', kind: 'paint', optional: true },
]);

export class CircleProvider extends BuiltinShapeProvider {
  public override get type(): string { return 'circle'; }
  public override get parameters(): readonly ShapeParameter[] { return parameters; }

  protected override construct(id: string, attributes: Readonly<Record<string, unknown>>): Shape {
    return new Circle(id, Validation.finite(attributes.cx, 'cx'), Validation.finite(attributes.cy, 'cy'),
      Validation.nonNegative(attributes.r, 'r'));
  }
}
