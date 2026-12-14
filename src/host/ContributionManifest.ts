import type { RegistrationStage } from '../registry/PluginRegistry.js';
import type { Category } from '../registry/Registration.js';

type Lists = Record<Category, readonly string[]>;
type StagedNames = Pick<RegistrationStage<Record<Category, object>>, 'names'>;

const categories = ['shapes', 'commands', 'attributes', 'decorators'] as const;

export function isCategory(value: unknown): value is Category {
  return categories.some(category => category === value);
}

export function isRegistrationName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Snapshot of the four name sets, independent of the input and of activation order. */
export class ContributionManifest {
  private constructor(private readonly lists: Lists) {}

  public static capture(input: unknown): ContributionManifest | undefined {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) return undefined;
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    const lists: Lists = { shapes: [], commands: [], attributes: [], decorators: [] };
    for (const key of Reflect.ownKeys(input)) {
      if (!isCategory(key)) return undefined;
      const values: unknown = Object.getOwnPropertyDescriptor(input, key)?.value;
      if (!Array.isArray(values)) return undefined;
      const names = new Set<string>();
      for (let index = 0; index < values.length; index++) {
        const name: unknown = Object.getOwnPropertyDescriptor(values, index)?.value;
        if (!isRegistrationName(name) || names.has(name)) return undefined;
        names.add(name);
      }
      lists[key] = [...names].sort();
    }
    return new ContributionManifest(lists);
  }

  public static registered(stage: StagedNames): ContributionManifest {
    const sorted = (category: Category): string[] => [...stage.names(category)].sort();
    return new ContributionManifest({
      shapes: sorted('shapes'),
      commands: sorted('commands'),
      attributes: sorted('attributes'),
      decorators: sorted('decorators'),
    });
  }

  public matches(other: ContributionManifest): boolean {
    return categories.every(category => {
      const expected = this.lists[category];
      const actual = other.lists[category];
      return expected.length === actual.length && expected.every((name, i) => name === actual[i]);
    });
  }

  public describe(): string {
    return JSON.stringify(this.lists).replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');
  }
}
