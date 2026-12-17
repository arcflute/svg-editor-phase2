import { isPromise } from 'node:util/types';
import { ShapeFactory } from '../domain/ShapeFactory.js';
import { SvgDocument } from '../domain/SvgDocument.js';
import { InputError } from './InputError.js';
import { HistoryEntry } from './HistoryEntry.js';
import { HistoryManager } from './HistoryManager.js';
import type { Shape } from '../domain/Shape.js';
import type { ShowView, TreeNodeView, TreeView } from './DocumentView.js';
import type { EditCommand } from './EditCommand.js';
import type { HistoryStatus } from './HistoryStatus.js';
import type { DocumentStateEvent, DocumentStateObserver } from './DocumentStateObserver.js';
import type { DocumentStore } from './DocumentStore.js';
import type { SvgCodec } from './SvgCodec.js';

export class EditorSession {
  readonly #observers: readonly DocumentStateObserver[];
  #notifying = false;
  #state: Readonly<{
    document: SvgDocument | null;
    history: HistoryManager;
    path: string | null;
    baseline: TreeView | null;
  }> = Object.freeze({
    document: null, history: HistoryManager.afterDocumentOperation(), path: null, baseline: null,
  });

  public constructor(private readonly factory: ShapeFactory, private readonly store?: DocumentStore,
    private readonly codec?: SvgCodec, observers: readonly DocumentStateObserver[] = [],
    private readonly onObserverError?: (error: unknown) => void) {
    this.#observers = Object.freeze([...observers]);
  }

  public ensureDocument(): void { this.requireDocument(); }

  public initialize(width: number, height: number): Readonly<{ width: number; height: number }> {
    const candidate = new SvgDocument(width, height);
    const result = Object.freeze({ width: candidate.width, height: candidate.height });
    this.commit('init', candidate, HistoryManager.afterDocumentOperation(), null);
    return result;
  }

  public executeEdit(command: EditCommand): readonly string[] {
    const before = this.requireDocument();
    const candidate = before.clone();
    const result = Object.freeze([...command.apply(candidate, this.factory)]);
    const entry = new HistoryEntry(command, before, candidate, result);
    const history = this.#state.history.record(entry);
    this.commit('edit', candidate, history);
    return result;
  }

  public readHistoryStatus(): HistoryStatus { return this.#state.history.status(); }
  public readDefaultPath(): string | null { return this.#state.path; }

  public read(path: string): readonly string[] {
    const { store, codec } = this.io();
    let location: string;
    let xml: string;
    try { location = store.resolve(path); xml = store.read(location); }
    catch { throw new InputError(`cannot read file: ${path}`); }
    const decoded = codec.decode(xml);
    const candidate = decoded.document.clone();
    const output = Object.freeze([...decoded.warnings, `read ${path} (${candidate.elementCount} elements)`]);
    this.commit('read', candidate, HistoryManager.afterDocumentOperation(), location);
    return output;
  }

  public save(path?: string): readonly string[] {
    const document = this.requireDocument();
    const requested = path ?? this.#state.path;
    if (requested === null) throw new InputError('no default file. use save <file.svg>');
    const { store, codec } = this.io();
    const xml = codec.encode(document.clone());
    let location: string;
    try { location = store.resolve(requested); }
    catch { throw new InputError(`cannot write file: ${requested}`); }
    const output = Object.freeze([`saved to ${requested} (${document.elementCount} elements)`]);
    this.commit('save', document, HistoryManager.afterDocumentOperation(), location, () => {
      try { store.writeAtomic(location, xml); }
      catch { throw new InputError(`cannot write file: ${requested}`); }
    });
    return output;
  }

  public canvas(width?: number, height?: number): readonly string[] {
    const document = this.requireDocument();
    if (width === undefined && height === undefined) return Object.freeze([`canvas ${document.width}x${document.height}`]);
    if (width === undefined || height === undefined) throw new InputError('canvas requires both width and height');
    const candidate = document.clone();
    candidate.resize(width, height);
    const output = Object.freeze([`canvas resized to ${candidate.width}x${candidate.height}`]);
    this.commit('canvas', candidate, HistoryManager.afterDocumentOperation());
    return output;
  }

  public undo(): readonly string[] {
    this.requireDocument();
    const next = this.#state.history.undo();
    this.commit('undo', next.document, next.history);
    return next.output;
  }

  public redo(): readonly string[] {
    this.requireDocument();
    const next = this.#state.history.redo();
    this.commit('redo', next.document, next.history);
    return next.output;
  }

  public readTree(id?: string): TreeView {
    return this.treeView(this.requireDocument(), id);
  }

  private treeView(document: SvgDocument, id?: string): TreeView {
    return Object.freeze({
      canvas: id === undefined ? Object.freeze({ width: document.width, height: document.height }) : null,
      nodes: Object.freeze((id === undefined ? document.roots : [document.require(id)]).map(shape => this.describeTree(shape))),
    });
  }

  public readShape(id: string): ShowView {
    const document = this.requireDocument();
    const shape = document.require(id);
    const parent = shape.parent;
    return Object.freeze({ shape: shape.describe(), parent: parent !== null && 'id' in parent ? `${parent.type}#${parent.id}` : 'svg' });
  }

  private describeTree(shape: Shape): TreeNodeView {
    return Object.freeze({
      shape: shape.describe(), container: shape.isContainer,
      children: Object.freeze(shape.children.map(child => this.describeTree(child))),
    });
  }

  private commit(kind: DocumentStateEvent['kind'], document: SvgDocument, history: HistoryManager,
    path = this.#state.path, persist?: () => void): void {
    if (this.#notifying) throw new InputError('cannot change document during notification');

    // Prepare all fallible projections before a save can replace the file.
    const current = this.#observers.length ? this.treeView(document) : null;
    const baseline = kind === 'init' || kind === 'read' || kind === 'save' ? current : this.#state.baseline;
    const next = Object.freeze({ document, history, path, baseline });
    const event = current && baseline && Object.freeze({ kind, current, baseline });
    persist?.();
    this.#state = next;
    if (event) this.notify(event);
  }

  private notify(event: DocumentStateEvent): void {
    this.#notifying = true;
    try {
      for (const observer of this.#observers) {
        try {
          const result: unknown = observer.onDocumentState(event);
          const native = isPromise(result);
          if (native) {
            // Observe both outcomes without reading an overridden then or reusing the payload.
            void Promise.prototype.then.call(result, () => undefined, () => undefined);
          }
          if (native || (result !== null && (typeof result === 'object' || typeof result === 'function') &&
            'then' in result && typeof result.then === 'function')) {
            throw new InputError('document state observers must be synchronous');
          }
        } catch (error) {
          // A listener failure cannot undo a completed write or suppress the next listener.
          try { this.onObserverError?.(error); }
          catch { /* Diagnostics must not change the command result either. */ }
        }
      }
    } finally {
      this.#notifying = false;
    }
  }

  private requireDocument(): SvgDocument {
    if (this.#state.document === null) throw new InputError("no document. use 'init' or 'read' first");
    return this.#state.document;
  }

  private io(): Readonly<{ store: DocumentStore; codec: SvgCodec }> {
    if (this.store === undefined || this.codec === undefined) throw new InputError('document storage is not configured');
    return { store: this.store, codec: this.codec };
  }
}
