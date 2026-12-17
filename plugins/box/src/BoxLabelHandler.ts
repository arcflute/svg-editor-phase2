import type { AttributeHandler, EditPort, NodeInfo } from './AttributePorts.js';

/** Writes the convenience label attribute into a box's derived text child. */
export class BoxLabelHandler implements AttributeHandler {
  public handles(target: NodeInfo, attr: string): boolean {
    return target.kind === 'box' && attr === 'label';
  }

  public apply(edit: EditPort, target: NodeInfo, _attr: string, value: string): void {
    if (target.id === null) throw new Error('box target must have an id');
    edit.setAllowed(`${target.id}-label`, 'text', value);
  }
}
