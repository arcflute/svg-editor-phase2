import type { NodeInfo } from './NodeInfo.js';

/** Valid only during this synchronous apply. Writes use the original shape whitelist. */
export interface EditPort {
  find(id: string): NodeInfo | undefined;
  setAllowed(id: string, attr: string, value: string): void;
}
