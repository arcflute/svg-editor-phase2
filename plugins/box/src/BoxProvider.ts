import { DomainError } from '../../../src/domain/DomainError.js';
import { Rect } from '../../../src/domain/Rect.js';
import { Text } from '../../../src/domain/Text.js';
import { Validation } from '../../../src/domain/Validation.js';
import type { Shape } from '../../../src/domain/Shape.js';
import type { ShapeReadContext } from '../../../src/domain/ShapeReadContext.js';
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
const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function numberAttribute(value: string, name: string): number {
  if (!numberPattern.test(value.trim()) || !Number.isFinite(Number(value))) {
    throw new DomainError('INVALID_NUMBER', `${name} must be a finite number`);
  }
  return Number(value);
}

function requireDirectChild(children: readonly Shape[], id: string, type: string, boxId: string): void {
  const child = children.find(candidate => candidate.id === id);
  if (child === undefined) throw new DomainError('INVALID_BOX', `box ${boxId} is missing required child: ${id}`);
  if (child.type !== type) throw new DomainError('INVALID_BOX', `box ${boxId} requires ${id} to be a ${type}`);
}

/** ShapeProvider for creating the composite box and its required rectangle and label parts. */
export class BoxProvider implements ShapeProvider {
  public readonly type = Box.kind;
  public readonly displayKind = 'g';
  public readonly dataKind = Box.kind;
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

  public readElement(context: ShapeReadContext): Shape {
    const boxId = Validation.nonBlank(context.id, 'id');
    if (context.text.trim() !== '') throw new DomainError('INVALID_BOX', `unexpected text in box ${boxId}`);
    const rectId = `${boxId}-rect`;
    const labelId = `${boxId}-label`;
    requireDirectChild(context.children, rectId, 'rect', boxId);
    requireDirectChild(context.children, labelId, 'text', boxId);
    const box = new Box(boxId, context.children);
    for (const [name, value] of Object.entries(context.attributes)) {
      if (name === 'fill' || name === 'stroke') box.set(name, value);
      else if (name === 'stroke-width') box.set(name, numberAttribute(value, name));
      else throw new DomainError('UNKNOWN_ATTRIBUTE', `unknown attribute: ${name}`);
    }
    return box;
  }
}
