import { StatsPlugin } from './StatsPlugin.js';

export { StatsCommand } from './StatsCommand.js';
export { StatsCommandProvider } from './StatsCommandProvider.js';
export { StatsPlugin } from './StatsPlugin.js';
export type {
  CommandExecutable,
  CommandExecutionContext,
  CommandProvider,
  CommandRegistration,
  CommandToken,
  NodeInfo,
} from './StatsPorts.js';

const plugin = new StatsPlugin();

export default plugin;
