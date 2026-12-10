import { computed, signal } from '@angular/core';
import type { SplitCanMove, SplitCloseGuard, SplitContentRef } from '@split-window/core';

/** Content scope provided to an opened component or template. */
export class SplitActiveContentRef<T = unknown> {
  private readonly hierarchy;
  private readonly _title = signal('');
  private readonly _label = signal('');
  private readonly _active = signal(false);
  private readonly _closable = signal(true);

  readonly panel = computed(() => this.hierarchy().panel);
  readonly container = computed(() => this.hierarchy().container);
  readonly tab = computed(() => this.hierarchy().tab);
  readonly isTab = computed(() => this.tab() !== null);
  readonly panelKey = computed(() => this.panel()?.key ?? null);
  readonly containerKey = computed(() => this.container()?.key ?? null);
  readonly title = this._title.asReadonly();
  readonly label = this._label.asReadonly();
  readonly isActive = this._active.asReadonly();
  readonly closable = this._closable.asReadonly();

  readonly panelChanged;
  readonly containerChanged;
  readonly tabChanged;
  readonly attached;
  readonly detached;
  readonly activated;
  readonly deactivated;
  readonly reordered;
  readonly dragStarted;
  readonly dragEnded;
  readonly titleChanged;
  readonly closableChanged;
  readonly closed;
  readonly dismissed;
  readonly closePrevented;
  readonly hidden;
  readonly destroyed;

  /** @internal Created by the engine for each Content. */
  constructor(readonly ref: SplitContentRef<T>) {
    this.hierarchy = signal({
      panel: ref.panel(),
      container: ref.container(),
      tab: ref.tab(),
    });
    this.panelChanged = ref.panelChanged;
    this.containerChanged = ref.containerRefChanged;
    this.tabChanged = ref.tabChanged;
    this.attached = ref.attached;
    this.detached = ref.detached;
    this.activated = ref.activated;
    this.deactivated = ref.deactivated;
    this.reordered = ref.reordered;
    this.dragStarted = ref.dragStarted;
    this.dragEnded = ref.dragEnded;
    this.titleChanged = ref.titleChanged;
    this.closableChanged = ref.closableChanged;
    this.closed = ref.closed;
    this.dismissed = ref.dismissed;
    this.closePrevented = ref.closePrevented;
    this.hidden = ref.hidden;
    this.destroyed = ref.destroyed;
    this.sync();
    ref.hierarchyChanged.subscribe(() => this.sync());
    ref.titleChanged.subscribe(() => this.sync());
    ref.closableChanged.subscribe(({ current }) => this._closable.set(current));
    ref.activated.subscribe(() => this._active.set(true));
    ref.deactivated.subscribe(() => this._active.set(false));
    ref.hidden.subscribe(() => this.sync());
  }

  close(result?: unknown, options?: { force?: boolean }): Promise<boolean> {
    return this.ref.close(result, options);
  }

  dismiss(reason?: unknown, options?: { force?: boolean }): Promise<boolean> {
    return this.ref.dismiss(reason, options);
  }

  activate(): void {
    this.ref.activate();
  }

  moveToTab(panelKey: string, index?: number): boolean {
    return this.ref.moveToTab(panelKey, index);
  }

  moveToPanel(containerKey?: string): boolean {
    return this.ref.moveToPanel(containerKey);
  }

  setTitle(title: string): void {
    this.ref.setTitle(title);
  }

  setClosable(closable: boolean): void {
    this.ref.setClosable(closable);
  }

  setCanClose(guard: SplitCloseGuard | null): void {
    this.ref.setCanClose(guard);
  }

  setCanMove(policy: SplitCanMove | null): void {
    this.ref.setCanMove(policy);
  }

  /** @internal Synchronizes the framework signals with the current core state. */
  sync(): void {
    const panel = this.ref.panel();
    const container = panel?.container() ?? null;
    const tab = this.ref.tab();
    const previous = this.hierarchy();
    if (panel !== previous.panel || container !== previous.container || tab !== previous.tab)
      this.hierarchy.set({ panel, container, tab });
    this._title.set(this.ref.title);
    this._label.set(this.ref.label);
    this._active.set(this.ref.isActive);
    this._closable.set(this.ref.closable);
  }
}
