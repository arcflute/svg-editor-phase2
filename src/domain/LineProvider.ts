import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Line } from './Line.js';
import { Validation } from './Validation.js';
import type { Shape } from './Shape.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';

const parameters: readonly ShapeParameter[] = Object.freeze([
  { name: 'x1', attribute: 'x1', kind: 'number' }, { name: 'y1', attribute: 'y1', kind: 'number' },
  { name: 'x2', attribute: 'x2', kind: 'number' }, { name: 'y2', attribute: 'y2', kind: 'number' },
  { name: 'stroke', attribute: 'stroke', kind: 'paint', optional: true },
]);

export class LineProvider extends BuiltinShapeProvider {
  public override get type(): string { return 'line'; }
  public override get parameters(): readonly ShapeParameter[] { return parameters; }

  protected override construct(id: string, attributes: Readonly<Record<string, unknown>>): Shape {
    return new Line(id, Validation.finite(attributes.x1, 'x1'), Validation.finite(attributes.y1, 'y1'),
      Validation.finite(attributes.x2, 'x2'), Validation.finite(attributes.y2, 'y2'));
  }
}
