import type { TreeView } from './DocumentView.js';

/** Complete, immutable trees. Compare their content, not their object identity. */
export interface DocumentStateEvent {
  readonly kind: 'init' | 'read' | 'save' | 'edit' | 'canvas' | 'undo' | 'redo';
  readonly current: TreeView;
  /** Last successful init, read or save in this session. */
  readonly baseline: TreeView;
}

/** Called synchronously after the document, history, path and any file write have committed. */
export interface DocumentStateObserver {
  onDocumentState(event: DocumentStateEvent): void;
}
