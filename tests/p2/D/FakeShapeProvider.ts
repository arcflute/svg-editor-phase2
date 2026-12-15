import { DomainError } from '../../../src/domain/DomainError.js';
import type { Shape } from '../../../src/domain/Shape.js';
import type { ShapeParameter } from '../../../src/domain/ShapeTypeDescription.js';
import type { ShapeProvider } from '../../../src/domain/ShapeProvider.js';
import { FakeShape } from './FakeShape.js';

const defaultParameters: readonly ShapeParameter[] = Object.freeze([
  { name: 'size', attribute: 'width', kind: 'number' },
  { name: 'caption', attribute: 'text', kind: 'text' },
]);

export interface FakeShapeCall {
  readonly id: string;
  readonly attributes: Readonly<Record<string, unknown>>;
  readonly children: readonly Shape[];
}

export class FakeShapeProvider implements ShapeProvider {
  public readonly calls: FakeShapeCall[] = [];

  public constructor(public readonly type = 'fake',
    public readonly parameters: readonly ShapeParameter[] = defaultParameters) {}

  public create(id: string, attributes: Readonly<Record<string, unknown>>, children: readonly Shape[] = []): Shape {
    if (children.length > 0) throw new DomainError('NOT_CONTAINER', `not a container: ${id}`);
    this.calls.push(Object.freeze({ id, attributes: Object.freeze({ ...attributes }), children: Object.freeze([...children]) }));
    return new FakeShape(id, this.type);
  }
}
