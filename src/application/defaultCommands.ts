import type { TreeDecorators } from './TreeDecorators.js';
import type { AttributeHandlers } from './AttributeHandlers.js';
import { AddToCommand } from './AddToCommand.js';
import { BackCommand } from './BackCommand.js';
import { BuiltinCommandProvider } from './BuiltinCommandProvider.js';
import { CanvasCommand } from './CanvasCommand.js';
import { CreateCommand } from './CreateCommand.js';
import { DeleteCommand } from './DeleteCommand.js';
import { FrontCommand } from './FrontCommand.js';
import { GroupCommand } from './GroupCommand.js';
import { HelpCommand } from './HelpCommand.js';
import { InitCommand } from './InitCommand.js';
import { MoveCommand } from './MoveCommand.js';
import { ReadCommand } from './ReadCommand.js';
import { RedoCommand } from './RedoCommand.js';
import { SaveCommand } from './SaveCommand.js';
import { ScaleCommand } from './ScaleCommand.js';
import { SetCommand } from './SetCommand.js';
import { ShowCommand } from './ShowCommand.js';
import { TreeCommand } from './TreeCommand.js';
import { UndoCommand } from './UndoCommand.js';
import { UngroupCommand } from './UngroupCommand.js';
import type { BuiltinCommandSpec } from './BuiltinCommandProvider.js';
import type { CommandProvider } from './CommandProvider.js';
import type { EditorSession } from './EditorSession.js';
import type { ShapeFactory } from '../domain/ShapeFactory.js';

export interface CommandBindings {
  readonly attributes?: AttributeHandlers;
  readonly decorators?: TreeDecorators;
  readonly session: EditorSession;
  readonly factory: ShapeFactory;
}

/** Reserve built-in names before any plugin activates. Resolve the final session only at parse time. */
export function boundCommands(bind: () => CommandBindings): readonly CommandProvider[] {
  return Object.freeze(builtinSpecs(bind).map(spec => new BuiltinCommandProvider(spec, () => bind().session)));
}

function builtinSpecs(bind: () => CommandBindings): readonly BuiltinCommandSpec[] {
  return [
    { name: 'init', syntax: InitCommand.syntax, description: 'create an empty canvas', requiresDocument: false, parse: args => InitCommand.parse(args) },
    { name: 'read', syntax: ReadCommand.syntax, description: 'read SVG', requiresDocument: false, parse: args => ReadCommand.parse(args) },
    { name: 'save', syntax: SaveCommand.syntax, description: 'save SVG', requiresDocument: true, parse: args => SaveCommand.parse(args) },
    { name: 'canvas', syntax: CanvasCommand.syntax, description: 'query or resize canvas', requiresDocument: true, parse: args => CanvasCommand.parse(args) },
    { name: 'create', syntax: CreateCommand.syntax, description: 'create a shape', requiresDocument: true, parse: args => CreateCommand.parse(args, bind().factory) },
    { name: 'delete', syntax: DeleteCommand.syntax, description: 'delete a subtree', requiresDocument: true, parse: args => DeleteCommand.parse(args) },
    { name: 'move', syntax: MoveCommand.syntax, description: 'translate a shape', requiresDocument: true, parse: args => MoveCommand.parse(args) },
    { name: 'scale', syntax: ScaleCommand.syntax, description: 'scale geometry', requiresDocument: true, parse: args => ScaleCommand.parse(args) },
    { name: 'set', syntax: SetCommand.syntax, description: 'set an attribute', requiresDocument: true, parse: args => SetCommand.parse(args, bind().attributes) },
    { name: 'group', syntax: GroupCommand.syntax, description: 'group existing shapes', requiresDocument: true, parse: args => GroupCommand.parse(args) },
    { name: 'ungroup', syntax: UngroupCommand.syntax, description: 'ungroup a nested container', requiresDocument: true, parse: args => UngroupCommand.parse(args) },
    { name: 'addto', syntax: AddToCommand.syntax, description: 'reparent a shape', requiresDocument: true, parse: args => AddToCommand.parse(args) },
    { name: 'front', syntax: FrontCommand.syntax, description: 'move to front among siblings', requiresDocument: true, parse: args => FrontCommand.parse(args) },
    { name: 'back', syntax: BackCommand.syntax, description: 'move to back among siblings', requiresDocument: true, parse: args => BackCommand.parse(args) },
    { name: 'tree', syntax: TreeCommand.syntax, description: 'show document or subtree', requiresDocument: true, parse: args => TreeCommand.parse(args, bind().decorators) },
    { name: 'show', syntax: ShowCommand.syntax, description: 'show attributes and parent', requiresDocument: true, parse: args => ShowCommand.parse(args) },
    { name: 'help', syntax: HelpCommand.syntax, description: 'show commands', requiresDocument: false, parse: (args, context) => HelpCommand.parse(args, context.commands(), context.shapes()) },
    { name: 'undo', syntax: UndoCommand.syntax, description: 'undo an edit', requiresDocument: true, parse: args => UndoCommand.parse(args) },
    { name: 'redo', syntax: RedoCommand.syntax, description: 'redo an edit', requiresDocument: true, parse: args => RedoCommand.parse(args) },
  ];
}

/** Creates the 19 built-in Phase 1 command providers in the established help order. */
export function defaultCommandProviders(session: EditorSession, factory: ShapeFactory): readonly CommandProvider[] {
  return boundCommands(() => ({ session, factory }));
}

/** Registers the 19 built-in command providers through a caller-supplied callback. */
export function registerDefaultCommands(
  register: (name: string, provider: CommandProvider) => void,
  session: EditorSession,
  factory: ShapeFactory,
): void {
  for (const provider of defaultCommandProviders(session, factory)) {
    register(provider.name, provider);
  }
}
