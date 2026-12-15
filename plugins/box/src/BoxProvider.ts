import { DomainError } from '../../../src/domain/DomainError.js';
import { Rect } from '../../../src/domain/Rect.js';
import { Text } from '../../../src/domain/Text.js';
import { Validation } from '../../../src/domain/Validation.js';
import type { Shape } from '../../../src/domain/Shape.js';
import type { ShapeParameter } from '../../../src/domain/ShapeTypeDescription.js';
import type { ShapeProvider } from '../../../src/domain/ShapeProvider.js';
import { Box } from './Box.js';

const boxParameters: readonly ShapeParameter[] = Object.freeze([
  { name: 'x', attribute: 'x', kind: 'number' },
  { name: 'y', attribute: 'y', kind: 'number' },
  { name: 'w', attribute: 'width', kind: 'number' },
  { name: 'h', attribute: 'height', kind: 'number' },
  { name: 'label', attribute: 'label', kind: 'text' },
]);
const knownAttributes = new Set(['x', 'y', 'width', 'height', 'label']);
const defaultFill = '#4a90d9';
const labelLeftPadding = 20;
const labelCenterOffset = 5;

/** ShapeProvider for creating the composite box and its required rectangle and label parts. */
export class BoxProvider implements ShapeProvider {
  public readonly type = 'box';
  public readonly parameters = boxParameters;

  public create(id: string, attributes: Readonly<Record<string, unknown>>, children: readonly Shape[] = []): Shape {
    const boxId = Validation.nonBlank(id, 'id');
    for (const key of Object.keys(attributes)) {
      if (!knownAttributes.has(key)) throw new DomainError('UNKNOWN_ATTRIBUTE', `unknown attribute: ${key}`);
    }
    const x = Validation.finite(attributes.x, 'x');
    const y = Validation.finite(attributes.y, 'y');
    const width = Validation.nonNegative(attributes.width, 'width');
    const height = Validation.nonNegative(attributes.height, 'height');
    const label = Validation.text(attributes.label, 'label');
    const rect = new Rect(`${boxId}-rect`, x, y, width, height, { fill: defaultFill });
    const text = new Text(`${boxId}-label`, x + labelLeftPadding, y + height / 2 + labelCenterOffset, label);
    return new Box(boxId, [rect, text, ...children]);
  }
}
