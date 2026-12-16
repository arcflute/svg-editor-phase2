import type { CommandExecutionContext, CommandNodeInfo } from '../../../src/application/CommandContext.js';
import type { CommandExecutable } from '../../../src/application/CommandProvider.js';
import type { CommandToken } from '../../../src/application/CommandToken.js';

export interface FakeCommandOptions {
  readonly args?: readonly CommandToken[];
  readonly lines?: readonly string[];
  readonly readRoot?: boolean;
  readonly onExecute?: (root: CommandNodeInfo | undefined, args: readonly CommandToken[], context: CommandExecutionContext) => readonly string[] | undefined;
}

/** Test double executable capturing receiver identity and scoped execution context usage. */
export class FakeCommand implements CommandExecutable {
  readonly #marker = 'fake-command-instance';
  readonly #args: readonly CommandToken[];
  readonly #lines: readonly string[];
  readonly #readRoot: boolean;
  readonly #onExecute: FakeCommandOptions['onExecute'];
  readonly #executions: { readonly args: readonly CommandToken[]; readonly root: CommandNodeInfo | undefined }[] = [];

  public constructor(options: FakeCommandOptions = {}) {
    this.#args = Object.freeze([...(options.args ?? [])]);
    this.#lines = Object.freeze([...(options.lines ?? ['ok'])]);
    this.#readRoot = options.readRoot ?? false;
    this.#onExecute = options.onExecute;
  }

  public get executions(): readonly Readonly<{ args: readonly CommandToken[]; root: CommandNodeInfo | undefined }>[] {
    return Object.freeze([...this.#executions]);
  }

  public execute(context: CommandExecutionContext): readonly string[] {
    if (this.#marker !== 'fake-command-instance') {
      throw new Error('receiver lost in FakeCommand.execute');
    }
    const root = this.#readRoot ? context.root() : undefined;
    this.#executions.push(Object.freeze({ args: this.#args, root }));
    if (this.#onExecute !== undefined) {
      const override = this.#onExecute(root, this.#args, context);
      if (override !== undefined) return override;
    }
    return this.#lines;
  }
}
