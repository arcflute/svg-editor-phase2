import { DuplicateRegistrationError } from './DuplicateRegistrationError.js';
import type { Category, Registration } from './Registration.js';

type Tables<T extends Record<Category, object>> = { [K in Category]: Map<string, T[K]> };

/** Host-side controls for one plugin. Only context leaves the host. */
export interface RegistrationStage<T extends Record<Category, object>> {
  readonly context: Registration<T>;
  /** Only this plugin's pending names, in registration order. */
  names(category: Category): readonly string[];
  /** Closes the stage even if another plugin has won a name in the meantime. */
  commit(): void;
  /** Safe to call after any failure. Never undoes an earlier commit. */
  discard(): void;
}

function emptyTables<T extends Record<Category, object>>(): Tables<T> {
  return { shapes: new Map(), commands: new Map(), attributes: new Map(), decorators: new Map() };
}

export class PluginRegistry<T extends Record<Category, object>> {
  #committed = emptyTables<T>();

  /** Validate a prospective snapshot before making any category visible. */
  public constructor(private readonly beforePublish?: (values: {
    readonly [K in Category]: readonly T[K][];
  }) => void) {}

  public get<K extends Category>(category: K, name: string): T[K] | undefined {
    return this.#committed[category].get(name);
  }

  /** Committed names in commit order, then registration order within each plugin. */
  public names(category: Category): readonly string[] {
    return Object.freeze([...this.#committed[category].keys()]);
  }

  public begin(): RegistrationStage<T> {
    let pending: Tables<T> | undefined = emptyTables<T>();
    let failure: (() => Error) | undefined;

    // A plugin may catch and mutate the thrown error. Keep a fresh diagnostic
    // for the host and invalidate the whole batch before throwing.
    function reject(reason: () => Error): never {
      pending = undefined;
      failure = reason;
      throw reason();
    }

    function current(): Tables<T> {
      if (failure) throw failure();
      if (!pending) throw new Error('registration closed');
      return pending;
    }

    const register = <K extends Category>(category: K, name: string, implementation: T[K]): void => {
      const tables = current();
      if (typeof category !== 'string' || !Object.hasOwn(tables, category) ||
          typeof name !== 'string' || typeof implementation !== 'object' || implementation === null) {
        reject(() => new TypeError('invalid registration'));
      }
      if (tables[category].has(name) || this.#committed[category].has(name)) {
        reject(() => new DuplicateRegistrationError(category, name));
      }
      tables[category].set(name, implementation);
    };

    return {
      context: Object.freeze({ register }),
      names: category => Object.freeze([...current()[category].keys()]),
      commit: () => {
        const staged = current();
        pending = undefined;
        this.#publish(staged);
      },
      discard: () => { pending = undefined; },
    };
  }

  #publish(staged: Tables<T>): void {
    // Other stages can commit in the meantime. Recheck against the latest tables
    // and replace all four together only after every category succeeds.
    const merge = <K extends Category>(category: K): Map<string, T[K]> => {
      const existing = this.#committed[category];
      if (staged[category].size === 0) return existing;
      const next = new Map(existing);
      for (const [name, implementation] of staged[category]) {
        if (next.has(name)) throw new DuplicateRegistrationError(category, name);
        next.set(name, implementation);
      }
      return next;
    };

    const next = {
      shapes: merge('shapes'),
      commands: merge('commands'),
      attributes: merge('attributes'),
      decorators: merge('decorators'),
    };
    this.beforePublish?.({
      shapes: [...next.shapes.values()], commands: [...next.commands.values()],
      attributes: [...next.attributes.values()], decorators: [...next.decorators.values()],
    });
    this.#committed = next;
  }
}
