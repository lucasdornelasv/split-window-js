import { Subject, filter, map, type Observable } from 'rxjs';
import type { SplitContainerMode } from '../modes/container-mode.js';
import type { SplitPanelSize } from '../model/types.js';
import type { ContainerRecord } from '../registry/split-container-registry.js';
import type { SplitWindowRef } from './split-window-ref.js';

export interface SplitRefChange<T> {
  readonly previous: T;
  readonly current: T;
}

/** @internal The same presentation rule drives the shell and the Content ref. */
export function showsTabs(record: ContainerRecord): boolean {
  return (
    (record.stack?.size ?? 0) > 1 ||
    (record.tabOptions.enabled !== false && !record.tabOptions.showWhenMultiple)
  );
}

function sameRefs<T>(previous: readonly T[], current: readonly T[]): boolean {
  return previous.length === current.length && previous.every((ref, i) => ref === current[i]);
}

/** @internal Projects changes of one snapshot field. */
export function refField<S, K extends keyof S>(
  key: K,
  equal: (previous: S[K], current: S[K]) => boolean = Object.is,
) {
  return (source: Observable<SplitRefChange<S>>) =>
    source.pipe(
      map(({ previous, current }) => ({ previous: previous[key], current: current[key] })),
      filter(({ previous, current }) => !equal(previous, current)),
    );
}

export interface SplitPanelRefState<THost = any> {
  readonly container: SplitContainerRef<THost> | null;
  readonly contents: readonly SplitWindowRef[];
  readonly activeContent: SplitWindowRef | null;
  readonly isOpen: boolean;
  readonly isExpanded: boolean;
  readonly showTabs: boolean;
  readonly mode: SplitContainerMode | undefined;
  readonly modeKey: string | null;
  readonly size: Readonly<SplitPanelSize> | undefined;
  readonly destroyed: boolean;
}

function sameSize(a: SplitPanelRefState['size'], b: SplitPanelRefState['size']): boolean {
  return a?.width === b?.width && a?.height === b?.height;
}

/** Stable reference to one Panel, including when it moves to another Container. */
export class SplitPanelRef<THost = any> {
  readonly key: string;
  private released = false;
  private previous: SplitPanelRefState<THost>;
  private readonly subject = new Subject<SplitRefChange<SplitPanelRefState<THost>>>();
  readonly changes = this.subject.asObservable();
  readonly containerChanged = this.changes.pipe(refField('container'));
  readonly contentsChanged = this.changes.pipe(refField('contents', sameRefs));
  readonly activeContentChanged = this.changes.pipe(refField('activeContent'));
  readonly openChanged = this.changes.pipe(refField('isOpen'));
  readonly expandedChanged = this.changes.pipe(refField('isExpanded'));
  readonly showTabsChanged = this.changes.pipe(refField('showTabs'));
  readonly modeChanged = this.changes.pipe(refField('mode'));
  readonly modeKeyChanged = this.changes.pipe(refField('modeKey'));
  readonly sizeChanged = this.changes.pipe(refField('size', sameSize));
  readonly opened = this.openChanged.pipe(filter(({ current }) => current));
  readonly closed = this.openChanged.pipe(filter(({ current }) => !current));
  readonly destroyed = this.changes.pipe(refField('destroyed'));

  /** @internal Created by the registry. */
  constructor(
    private readonly record: ContainerRecord<THost>,
    private readonly owner: () => SplitContainerRef<THost> | null,
    private readonly mode: () => SplitContainerMode,
  ) {
    this.key = record.panelKey!;
    this.previous = this.state;
  }

  container(): SplitContainerRef<THost> | null {
    return this.released ? null : this.owner();
  }

  contents(): readonly SplitWindowRef[] {
    return this.released ? [] : [...(this.record.stack?.tabs ?? [])];
  }

  activeContent(): SplitWindowRef | null {
    return this.released ? null : (this.record.stack?.active ?? null);
  }

  get state(): SplitPanelRefState<THost> {
    const { record, released } = this;
    const panel = record.options.panel;
    const defaultSize = panel?.defaultSize;
    return {
      container: this.container(),
      contents: this.contents(),
      activeContent: this.activeContent(),
      isOpen: !released && record.open,
      isExpanded: !released && record.expanded,
      showTabs: !released && showsTabs(record),
      mode: released ? undefined : this.mode(),
      modeKey: released ? null : record.panelModeKey,
      size: released
        ? undefined
        : (record.panelSize ??
          (typeof defaultSize === 'string' ? panel?.sizes?.[defaultSize] : defaultSize)),
      destroyed: released,
    };
  }

  /** @internal Publishes committed state. */
  _sync(): void {
    const previous = this.previous;
    const current = this.state;
    if (
      previous.container === current.container &&
      sameRefs(previous.contents, current.contents) &&
      previous.activeContent === current.activeContent &&
      previous.isOpen === current.isOpen &&
      previous.isExpanded === current.isExpanded &&
      previous.showTabs === current.showTabs &&
      previous.mode === current.mode &&
      previous.modeKey === current.modeKey &&
      sameSize(previous.size, current.size) &&
      previous.destroyed === current.destroyed
    )
      return;
    this.previous = current;
    this.subject.next({ previous, current });
  }

  /** @internal Ends the lifetime of the Panel. */
  _release(): void {
    this.released = true;
    this._sync();
    this.subject.complete();
  }
}

export interface SplitContainerRefState<THost = any> {
  readonly registered: boolean;
  readonly options: ContainerRecord<THost>['options'];
  readonly panels: readonly SplitPanelRef<THost>[];
}

/** Identity of a registered Container. Re-registering a key creates a fresh ref. */
export class SplitContainerRef<THost = any> {
  readonly key: string;
  private registered = true;
  private previous: SplitContainerRefState<THost>;
  private readonly subject = new Subject<SplitRefChange<SplitContainerRefState<THost>>>();
  readonly changes = this.subject.asObservable();
  readonly optionsChanged = this.changes.pipe(refField('options'));
  readonly panelsChanged = this.changes.pipe(refField('panels', sameRefs));
  readonly unregistered = this.changes.pipe(refField('registered'));

  /** @internal Created by the registry. */
  constructor(
    private readonly record: ContainerRecord<THost>,
    private readonly children: () => readonly SplitPanelRef<THost>[],
  ) {
    this.key = record.key;
    this.previous = this.state;
  }

  get name(): string {
    return this.record.name;
  }

  panels(): readonly SplitPanelRef<THost>[] {
    return this.registered ? this.children() : [];
  }

  get state(): SplitContainerRefState<THost> {
    return { registered: this.registered, options: this.record.options, panels: this.panels() };
  }

  /** @internal Publishes committed state. */
  _sync(): void {
    const previous = this.previous;
    const current = this.state;
    if (
      previous.registered === current.registered &&
      previous.options === current.options &&
      sameRefs(previous.panels, current.panels)
    )
      return;
    this.previous = current;
    this.subject.next({ previous, current });
  }

  /** @internal Ends the registration. */
  _unregister(): void {
    this.registered = false;
    this._sync();
    this.subject.complete();
  }
}

/** Controls the visible tab representing a Content, through that Content's own policies. */
export class SplitTabRef<T = unknown> {
  /** @internal Created once by the Content ref. */
  constructor(
    readonly content: SplitWindowRef<T>,
    private readonly position: () => number,
  ) {}

  get id(): string {
    return this.content.id;
  }

  get title(): string {
    return this.content.title;
  }

  get label(): string {
    return this.content.label;
  }

  get index(): number {
    return this.content.isTab ? this.position() : -1;
  }

  get isActive(): boolean {
    return this.content.isTab && this.content.isActive;
  }

  get closable(): boolean {
    return this.content.closable;
  }

  get activated() {
    return this.content.activated;
  }

  get deactivated() {
    return this.content.deactivated;
  }

  get reordered() {
    return this.content.reordered;
  }

  get titleChanged() {
    return this.content.titleChanged;
  }

  get closableChanged() {
    return this.content.closableChanged;
  }

  activate(): void {
    if (this.content.isTab) this.content.activate();
  }

  setTitle(title: string): void {
    this.content.setTitle(title);
  }

  setClosable(closable: boolean): void {
    this.content.setClosable(closable);
  }

  moveTo(panelKey: string, index?: number): boolean {
    return this.content.isTab && this.content.moveToTab(panelKey, index);
  }

  reorder(index: number): boolean {
    const panel = this.content.panel();
    return panel !== null && this.moveTo(panel.key, index);
  }

  close(result?: unknown, options?: { force?: boolean }): Promise<boolean> {
    return this.content.isTab ? this.content.close(result, options) : Promise.resolve(false);
  }

  dismiss(reason?: unknown, options?: { force?: boolean }): Promise<boolean> {
    return this.content.isTab ? this.content.dismiss(reason, options) : Promise.resolve(false);
  }
}
