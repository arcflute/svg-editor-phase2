import type { EditPort } from './EditPort.js';
import type { NodeInfo } from './NodeInfo.js';

export interface AttributeHandler {
  /** Read-only matching must finish before any handler writes. */
  handles(target: NodeInfo, attr: string): boolean;
  apply(edit: EditPort, target: NodeInfo, attr: string, value: string): void;
}
