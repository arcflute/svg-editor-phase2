import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Rect } from './Rect.js';
import { Validation } from './Validation.js';
import type { Shape } from './Shape.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';

const parameters: readonly ShapeParameter[] = Object.freeze([
  { name: 'x', attribute: 'x', kind: 'number' }, { name: 'y', attribute: 'y', kind: 'number' },
  { name: 'w', attribute: 'width', kind: 'number' }, { name: 'h', attribute: 'height', kind: 'number' },
  { name: 'fill', attribute: 'fill', kind: 'paint', optional: true },
]);

export class RectProvider extends BuiltinShapeProvider {
  public override get type(): string { return 'rect'; }
  public override get parameters(): readonly ShapeParameter[] { return parameters; }

  protected override construct(id: string, attributes: Readonly<Record<string, unknown>>): Shape {
    return new Rect(id, Validation.finite(attributes.x, 'x'), Validation.finite(attributes.y, 'y'),
      Validation.nonNegative(attributes.width, 'width'), Validation.nonNegative(attributes.height, 'height'));
  }
}
