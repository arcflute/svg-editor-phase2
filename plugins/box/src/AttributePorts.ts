/**
 * Minimal structural mirrors of the v4 application ports. A will bind the
 * real shared kernel exports when the host assembly is finalized.
 */
export interface NodeInfo {
  readonly id: string | null;
  readonly kind: string;
  readonly displayKind: string;
  readonly container: boolean;
  readonly children: readonly NodeInfo[];
}

export interface EditPort {
  find(id: string): NodeInfo | undefined;
  setAllowed(id: string, attr: string, value: string): void;
}

export interface AttributeHandler {
  handles(target: NodeInfo, attr: string): boolean;
  apply(edit: EditPort, target: NodeInfo, attr: string, value: string): void;
}
