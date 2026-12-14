import type { NodeInfo } from './NodeInfo.js';

/** Valid only during this synchronous apply. Writes use the original shape whitelist.
 * A thrown port error aborts the whole set even if caught by the handler.
 * A missing find result is an ordinary optional lookup. */
export interface EditPort {
  find(id: string): NodeInfo | undefined;
  setAllowed(id: string, attr: string, value: string): void;
}
