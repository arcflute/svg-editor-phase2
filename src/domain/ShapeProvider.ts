import type { Shape } from './Shape.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';

/** Kernel extension point for one registered shape type. */
export interface ShapeProvider {
  /** Type name used by create/describe and provider registration. */
  readonly type: string;
  /** Ordered positional parameters used by CLI parsing and help. */
  readonly parameters: readonly ShapeParameter[];
  /**
   * Build a detached shape from neutral attributes. Providers validate their
   * own attributes and reject children on non-container shapes before
   * modifying caller-owned detached subtrees.
   */
  create(id: string, attributes: Readonly<Record<string, unknown>>, children?: readonly Shape[]): Shape;
}
