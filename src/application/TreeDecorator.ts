import type { DocumentStateObserver } from './DocumentStateObserver.js';
import type { NodeInfo } from './NodeInfo.js';

/** Return one synchronous, single-line label, or an empty string to skip this node. */
export interface TreeDecorator extends Partial<DocumentStateObserver> {
  decorate(node: NodeInfo): string;
}
