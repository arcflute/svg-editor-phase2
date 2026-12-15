import type { Shape } from '../../../src/domain/Shape.js';
import type { ShapeProvider } from '../../../src/domain/ShapeProvider.js';
import type { ShapeReadContext } from '../../../src/domain/ShapeReadContext.js';
import type { ShapeParameter } from '../../../src/domain/ShapeTypeDescription.js';
import { FakeShape } from './FakeShape.js';

export class BadgeProvider implements ShapeProvider {
  public readonly type = 'badge';
  public readonly displayKind = 'g';
  public readonly dataKind = 'badge';
  public readonly parameters: readonly ShapeParameter[] = Object.freeze([]);
  public readonly reads: ShapeReadContext[] = [];

  public create(id: string): Shape { return new FakeShape(id, this.type); }

  public readElement(context: ShapeReadContext): Shape {
    this.reads.push(context);
    return new FakeShape(context.id, this.type);
  }
}
