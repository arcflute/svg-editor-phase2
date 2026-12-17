import { StatsCommandProvider } from './StatsCommandProvider.js';
import type { CommandRegistration } from './StatsPorts.js';

/** Plugin entrypoint registering the stats command without external side effects. */
export class StatsPlugin {
  public activate(context: CommandRegistration, _options?: unknown): void {
    context.register('commands', 'stats', new StatsCommandProvider());
  }
}
