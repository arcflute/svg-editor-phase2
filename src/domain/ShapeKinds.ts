import type { ShapeDescription } from './ShapeDescription.js';

/** Maps neutral shape descriptions to their logical extension kind. */
export class ShapeKinds {
  public static kindOf(description: ShapeDescription): string {
    return description.kind ?? description.type;
  }
}
