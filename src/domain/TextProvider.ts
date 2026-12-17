import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Text } from './Text.js';
import { Validation } from './Validation.js';
import type { Shape } from './Shape.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';

const parameters: readonly ShapeParameter[] = Object.freeze([
  { name: 'x', attribute: 'x', kind: 'number' }, { name: 'y', attribute: 'y', kind: 'number' },
  { name: 'content', attribute: 'text', kind: 'text' },
]);

export class TextProvider extends BuiltinShapeProvider {
  public override get type(): string { return 'text'; }
  public override get parameters(): readonly ShapeParameter[] { return parameters; }

  protected override construct(id: string, attributes: Readonly<Record<string, unknown>>): Shape {
    return new Text(id, Validation.finite(attributes.x, 'x'), Validation.finite(attributes.y, 'y'),
      Validation.text(attributes.text, 'text'));
  }
}
