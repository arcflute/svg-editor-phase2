export class BoxTypeLabel {
  public decorate(node: { readonly kind: string }): string {
    return node.kind === 'box' ? '(box)' : '';
  }
}
