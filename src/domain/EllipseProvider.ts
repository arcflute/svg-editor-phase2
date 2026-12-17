import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Ellipse } from './Ellipse.js';
import { Validation } from './Validation.js';
import type { Shape } from './Shape.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';

const parameters: readonly ShapeParameter[] = Object.freeze([
  { name: 'cx', attribute: 'cx', kind: 'number' }, { name: 'cy', attribute: 'cy', kind: 'number' },
  { name: 'rx', attribute: 'rx', kind: 'number' }, { name: 'ry', attribute: 'ry', kind: 'number' },
  { name: 'fill', attribute: 'fill', kind: 'paint', optional: true },
]);

export class EllipseProvider extends BuiltinShapeProvider {
  public override get type(): string { return 'ellipse'; }
  public override get parameters(): readonly ShapeParameter[] { return parameters; }

  protected override construct(id: string, attributes: Readonly<Record<string, unknown>>): Shape {
    return new Ellipse(id, Validation.finite(attributes.cx, 'cx'), Validation.finite(attributes.cy, 'cy'),
      Validation.nonNegative(attributes.rx, 'rx'), Validation.nonNegative(attributes.ry, 'ry'));
  }
}
