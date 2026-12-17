import type { AttributeHandler, EditPort, NodeInfo } from './AttributePorts.js';

/** Propagates fill on a logical box to its derived rectangle through the candidate edit port. */
export class BoxFillHandler implements AttributeHandler {
  public handles(target: NodeInfo, attr: string): boolean {
    return target.kind === 'box' && attr === 'fill';
  }

  public apply(edit: EditPort, target: NodeInfo, _attr: string, value: string): void {
    if (target.id === null) throw new Error('box target must have an id');
    edit.setAllowed(`${target.id}-rect`, 'fill', value);
  }
}
