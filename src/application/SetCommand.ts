import { ShapeKinds } from '../domain/ShapeKinds.js';
import { AttributeHandlers } from './AttributeHandlers.js';
import { ArgumentParser } from './ArgumentParser.js';
import { EditCommand } from './EditCommand.js';
import { TextPresenter } from './TextPresenter.js';
import type { CommandToken } from './CommandToken.js';
import type { SvgDocument } from '../domain/SvgDocument.js';

export class SetCommand extends EditCommand {
  public static readonly syntax = 'set <id> <attr> <value>';
  readonly #value: CommandToken;

  public constructor(private readonly id: string, private readonly attribute: string, value: CommandToken,
    private readonly handlers = new AttributeHandlers()) {
    super(`set ${id} ${attribute}`);
    this.#value = Object.freeze({ ...value });
  }

  public static parse(args: readonly CommandToken[], handlers?: AttributeHandlers): SetCommand {
    ArgumentParser.count(args, 3, 3, this.syntax);
    return new SetCommand(ArgumentParser.identifier(args[0]!), ArgumentParser.identifier(args[1]!, 'attribute'), args[2]!, handlers);
  }

  public override apply(candidate: SvgDocument): readonly string[] {
    const shape = candidate.require(this.id);
    const value = this.handlers.set(candidate, shape, this.attribute, this.#value);
    return [`${ShapeKinds.kindOf(shape.describe())}#${shape.id} updated: ${new TextPresenter().attribute(this.attribute, value)}`];
  }
}
