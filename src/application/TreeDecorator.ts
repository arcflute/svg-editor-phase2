import type { NodeInfo } from './NodeInfo.js';

/** Return one synchronous, single-line label, or an empty string to skip this node. */
export interface TreeDecorator {
  decorate(node: NodeInfo): string;
}
