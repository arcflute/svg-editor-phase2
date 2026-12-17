import { DirPlugin } from './DirPlugin.js';

export { DirCommand } from './DirCommand.js';
export { DirCommandProvider } from './DirCommandProvider.js';
export { DirPlugin } from './DirPlugin.js';
export { NodeDirectoryAdapter } from './NodeDirectoryAdapter.js';
export type {
  CommandExecutable,
  CommandProvider,
  CommandRegistration,
  CommandToken,
  DirectoryEntry,
  DirectoryEntryKind,
  DirectoryPort,
  DirPluginOptions,
} from './DirPorts.js';

const plugin = new DirPlugin();

export default plugin;
