import type { CommandExecutable, CommandExecutionContext, NodeInfo } from './StatsPorts.js';

/** Counts non-container shapes and nested containers in depth-first order without mutating state. */
export class StatsCommand implements CommandExecutable {
  public execute(context: CommandExecutionContext): readonly string[] {
    const root = context.root();
    if (root === null || typeof root !== 'object' || !Array.isArray(root.children)) {
      throw new Error('invalid document root');
    }

    const counts = new Map<string, number>();
    let total = 0;
    let containers = 0;

    const visit = (nodes: readonly NodeInfo[]): void => {
      for (const node of nodes) {
        if (node === null || typeof node !== 'object' || typeof node.container !== 'boolean' ||
            typeof node.kind !== 'string' || !Array.isArray(node.children)) {
          throw new Error('invalid document node');
        }
        if (node.container) {
          containers++;
          visit(node.children);
        } else {
          total++;
          counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1);
        }
      }
    };

    visit(root.children);

    const parts = [...counts.entries()].map(([kind, count]) => `${kind}: ${count}`);
    parts.push(`(total ${total}, containers ${containers})`);
    return Object.freeze([parts.join('  ')]);
  }
}
