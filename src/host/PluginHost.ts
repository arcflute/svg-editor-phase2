import { isPromise } from 'node:util/types';
import { DuplicateRegistrationError } from '../registry/DuplicateRegistrationError.js';
import type { PluginRegistry, RegistrationStage } from '../registry/PluginRegistry.js';
import type { Category, Registration } from '../registry/Registration.js';
import { ContributionManifest, isCategory, isRegistrationName } from './ContributionManifest.js';

type Extensions = Record<Category, object>;

export interface Plugin<T extends Extensions> {
  activate(context: Registration<T>, options?: unknown): unknown;
}

export type Validators<T extends Extensions> = {
  readonly [K in Category]: (value: unknown, key: string) => value is T[K];
};

/** Optional composition-root adapters capture stable public ports, preserving the plugin receiver. */
export type Bindings<T extends Extensions> = {
  readonly [K in Category]: (value: T[K]) => T[K];
};

function line(text: string): string {
  return text.replace(/[\r\n\u2028\u2029]/gu, ' ');
}

function asynchronous(result: unknown): boolean {
  if (isPromise(result)) {
    // Bypass a shadowed then. Consume rejections and drop fulfillment values so
    // the derived promise cannot read a then property added after fulfillment.
    void Promise.prototype.then.call(result, () => undefined, () => undefined);
    return true;
  }
  return result !== null && (typeof result === 'object' || typeof result === 'function') &&
    'then' in result && typeof result.then === 'function';
}

function failed(name: string, error: unknown, source: 'plugin' | 'registry' = 'plugin'): string {
  let reason = '';
  try {
    if (source === 'registry' && error instanceof DuplicateRegistrationError) return `error: ${line(error.message)}`;
    const message: unknown = error instanceof Error ? error.message : error;
    if (typeof message === 'string') reason = line(message).trim().replace(/^(?:error:\s*)+/iu, '');
  } catch {
    // An arbitrary thrown value can have an unreadable message.
  }
  return `error: plugin failed to activate: ${name} (${reason || 'unknown error'})`;
}

/** Synchronous, single-plugin operation shared by both assembly paths. */
export class PluginHost<T extends Extensions> {
  public constructor(
    private readonly registry: PluginRegistry<T>,
    private readonly validators: Validators<T>,
    private readonly bindings?: Bindings<T>,
  ) {}

  /** Returns one complete diagnostic on failure, undefined on success. No I/O. */
  public activate(name: string, plugin: Plugin<T>, contributes: unknown, options?: unknown): string | undefined {
    const label = line(name);
    const stage = this.registry.begin();
    let committed = false;
    try {
      const declared = ContributionManifest.capture(contributes);
      if (declared) {
        const failure = this.invoke(label, plugin, stage, options);
        if (failure) return failure;
      }
      const registered = ContributionManifest.registered(stage);
      if (!declared?.matches(registered)) {
        return `error: plugin manifest mismatch: ${label} (declared: ${declared?.describe() ?? 'invalid'}, registered: ${registered.describe()})`;
      }
      stage.commit();
      committed = true;
      return undefined;
    } catch (error) {
      return failed(label, error, 'registry');
    } finally {
      if (!committed) stage.discard();
    }
  }

  private invoke(name: string, plugin: Plugin<T>, stage: RegistrationStage<T>, options: unknown): string | undefined {
    let open = true;
    let failure: string | undefined;
    const register = <K extends Category>(category: K, key: string, implementation: T[K]): void => {
      if (!open) throw new Error('registration closed');
      let validated = false;
      try {
        if (!isCategory(category) || !isRegistrationName(key) || implementation === null ||
            typeof implementation !== 'object' || Array.isArray(implementation) ||
            this.validators[category](implementation, key) !== true) {
          throw new TypeError('invalid registration');
        }
        const port = this.bindings ? this.bindings[category](implementation) : implementation;
        if (this.bindings && !this.validators[category](port, key)) throw new TypeError('invalid registration');
        validated = true;
        stage.context.register(category, key, port);
      } catch (error) {
        // Invalidate before inspecting an arbitrary thrown value or giving control back.
        open = false;
        stage.discard();
        failure ??= failed(name, error, validated ? 'registry' : 'plugin');
        throw error;
      }
    };

    try {
      let result: unknown;
      try {
        result = plugin.activate(Object.freeze({ register }), options);
      } finally {
        open = false;
      }
      if (asynchronous(result)) {
        return failure ?? failed(name, 'asynchronous activation is not supported');
      }
      return failure;
    } catch (error) {
      return failure ?? failed(name, error);
    }
  }
}
