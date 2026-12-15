import { CircleProvider } from './CircleProvider.js';
import { EllipseProvider } from './EllipseProvider.js';
import { GroupProvider } from './GroupProvider.js';
import { LineProvider } from './LineProvider.js';
import { RectProvider } from './RectProvider.js';
import { TextProvider } from './TextProvider.js';
import type { ShapeProvider } from './ShapeProvider.js';

/** Creates the six explicitly registered Phase 1 providers in the established order. */
export function defaultShapeProviders(): readonly ShapeProvider[] {
  return Object.freeze([
    new RectProvider(), new CircleProvider(), new EllipseProvider(),
    new LineProvider(), new TextProvider(), new GroupProvider(),
  ]);
}

/** Registers the six default providers through a caller-supplied name/provider callback. */
export function registerDefaultShapes(register: (name: string, provider: ShapeProvider) => void): void {
  for (const provider of defaultShapeProviders()) register(provider.type, provider);
}
