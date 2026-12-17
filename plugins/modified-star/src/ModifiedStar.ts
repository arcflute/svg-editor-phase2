import { isDeepStrictEqual } from 'node:util';

// Structural subsets of the read-only host ports. Compare the full shape, including
// geometry, style and text, even though only its id is accessed directly.
interface SnapshotNode {
  readonly shape: { readonly id: string };
  readonly container: boolean;
  readonly children: readonly SnapshotNode[];
}

interface Snapshot {
  readonly canvas: Readonly<{ width: number; height: number }> | null;
  readonly nodes: readonly SnapshotNode[];
}

type Id = string | null;

function sameOrder(current: readonly SnapshotNode[], saved: readonly SnapshotNode[]): boolean {
  return current.length === saved.length && current.every((node, i) => node.shape.id === saved[i]!.shape.id);
}

export class ModifiedStar {
  #marked = new Set<Id>();

  public decorate(node: { readonly id: Id }): string {
    return this.#marked.has(node.id) ? '*' : '';
  }

  public onDocumentState({ current, baseline }: { readonly current: Snapshot; readonly baseline: Snapshot }): void {
    const saved = new Map<string, { node: SnapshotNode; parent: Id }>();
    function index(node: SnapshotNode, parent: Id): void {
      saved.set(node.shape.id, { node, parent });
      for (const child of node.children) index(child, node.shape.id);
    }
    for (const root of baseline.nodes) index(root, null);

    const marked = new Set<Id>();
    function visit(node: SnapshotNode, parent: Id): boolean {
      const id = node.shape.id;
      const before = saved.get(id);
      let changed = !before || before.parent !== parent || before.node.container !== node.container ||
        !isDeepStrictEqual(node.shape, before.node.shape) || !sameOrder(node.children, before.node.children);
      // Always visit every child, even when this parent or an earlier sibling is dirty.
      for (const child of node.children) {
        if (visit(child, id)) changed = true;
      }
      if (changed) marked.add(id);
      return changed;
    }

    let canvasChanged = !isDeepStrictEqual(current.canvas, baseline.canvas) || !sameOrder(current.nodes, baseline.nodes);
    for (const root of current.nodes) {
      if (visit(root, null)) canvasChanged = true;
    }
    if (canvasChanged) marked.add(null);
    this.#marked = marked;
  }
}
