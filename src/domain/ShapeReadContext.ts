import type { Shape } from './Shape.js';

/**
 * Neutral input for provider-owned serialized-element readback. Attributes are
 * raw strings without id or data-kind; text is the element's raw text.
 */
export interface ShapeReadContext {
  readonly id: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly text: string;
  readonly children: readonly Shape[];
}
