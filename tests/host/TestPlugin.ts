import type { Plugin } from '../../src/host/PluginHost.js';
import type { Registration } from '../../src/registry/Registration.js';
import type { TestAttribute } from '../registry/fixtures/TestAttribute.js';
import type { TestCommand } from '../registry/fixtures/TestCommand.js';
import type { TestDecorator } from '../registry/fixtures/TestDecorator.js';
import type { TestShape } from '../registry/fixtures/TestShape.js';

export interface Extensions {
  shapes: TestShape;
  commands: TestCommand;
  attributes: TestAttribute;
  decorators: TestDecorator;
}

export class TestPlugin implements Plugin<Extensions> {
  readonly #run: Plugin<Extensions>['activate'];

  public constructor(run: Plugin<Extensions>['activate']) {
    this.#run = run;
  }

  public activate(context: Registration<Extensions>, options?: unknown): unknown {
    // Accessing the private field also verifies that the host preserved the receiver.
    return this.#run(context, options);
  }
}
