import { DirCommandProvider } from './DirCommandProvider.js';
import { NodeDirectoryAdapter } from './NodeDirectoryAdapter.js';
import type { CommandRegistration, DirectoryPort } from './DirPorts.js';

function isDirectoryPort(value: unknown): value is DirectoryPort {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    'currentPath' in value && typeof value.currentPath === 'function' &&
    'readEntries' in value && typeof value.readEntries === 'function';
}

function resolveDirectory(options: unknown): DirectoryPort {
  if (options === undefined || options === null || typeof options !== 'object' || Array.isArray(options)) {
    return new NodeDirectoryAdapter();
  }
  if ('directory' in options && options.directory !== undefined) {
    if (!isDirectoryPort(options.directory)) throw new TypeError('invalid directory adapter');
    return options.directory;
  }
  if ('cwd' in options && options.cwd !== undefined) {
    if (typeof options.cwd === 'string') {
      const fixedCwd = options.cwd;
      return new NodeDirectoryAdapter(() => fixedCwd);
    }
    if (typeof options.cwd === 'function') {
      return new NodeDirectoryAdapter(options.cwd as () => string);
    }
    throw new TypeError('invalid cwd option');
  }
  return new NodeDirectoryAdapter();
}

/** Plugin entrypoint registering the dir command with a DirectoryPort adapter. */
export class DirPlugin {
  public activate(context: CommandRegistration, options?: unknown): void {
    context.register('commands', 'dir', new DirCommandProvider(resolveDirectory(options)));
  }
}
