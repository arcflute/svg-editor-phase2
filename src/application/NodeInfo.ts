/** Read-only plugin view. The canvas has no shape id. */
export interface NodeInfo {
  readonly id: string | null;
  readonly kind: string;
  readonly displayKind: string;
  readonly container: boolean;
  readonly children: readonly NodeInfo[];
}
