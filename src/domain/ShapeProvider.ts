import type { Shape } from './Shape.js';
import type { ShapeReadContext } from './ShapeReadContext.js';
import type { ShapeParameter } from './ShapeTypeDescription.js';

/** Kernel extension point for one registered shape type. */
export interface ShapeProvider {
  /** Type name used by create/describe and provider registration. */
  readonly type: string;
  /** Serialized element name and displayed kind; defaults to type. */
  readonly displayKind?: string;
  /** Optional data-kind marker that selects this provider for an element. */
  readonly dataKind?: string;
  /** Ordered positional parameters used by CLI parsing and help. */
  readonly parameters: readonly ShapeParameter[];
  /**
   * Optional custom serialized-element readback. When omitted, the XML codec
   * reads attributes through parameters and calls create. Providers taking
   * this hook own attribute and text validation.
   */
  readonly readElement?: (context: ShapeReadContext) => Shape;
  /**
   * Build a detached shape from neutral attributes. Providers validate their
   * own attributes and reject children on non-container shapes before
   * modifying caller-owned detached subtrees.
   */
  create(id: string, attributes: Readonly<Record<string, unknown>>, children?: readonly Shape[]): Shape;
}
