import {
  EMPTY,
  Subject,
  isObservable,
  firstValueFrom,
  type Observable,
  type Subscription,
} from 'rxjs';
import type { SplitWindowEngine } from '../engine/split-window-engine.js';
import {
  SplitContainerFullError,
  SplitContainerNotFoundError,
  SplitInvalidOptionError,
} from '../errors/errors.js';
import {
  mergeSplitWindowConfig,
  type SplitCapacityContext,
  type SplitCloseAllResult,
  type SplitCloseGuard,
  type SplitCloseTrigger,
  type SplitContainerStateChange,
  type SplitContainerView,
  type SplitDismissAllOptions,
  type SplitPanelCapacityContext,
  type SplitPanelSize,
  type SplitReopenOptions,
  type SplitPanelMovedEvent,
  type SplitTabMovedEvent,
  type SplitTabRejectedEvent,
  type SplitWindowConfig,
  type SplitWindowConfigInput,
  type SplitWindowOptions,
  type TabState,
} from '../model/types.js';
import { validateWindowOptions } from '../model/validation.js';
import {
  pickReplacement,
  resolveReject,
  resolvePanelReject,
  isFull,
} from '../policies/capacity.js';
import {
  ContainerRecord,
  type RegistryEvent,
  type SplitContainerRegistry,
} from '../registry/split-container-registry.js';
import { SplitContainerStack } from '../stack/split-container-stack.js';
import { isPromiseLike } from '../utils/promise.js';
import { SplitWindowRef, type SplitRefHost } from './split-window-ref.js';
import { showsTabs, type SplitPanelRef } from './split-hierarchy-refs.js';

/** Where a move request comes from. Drags respect the expanded-container restriction. */
export type SplitMoveSource = 'drag' | 'api';

/** A container that can receive the dragged tab. */
export interface SplitDropTarget<THost = unknown> {
  key: string;
  container: ContainerRecord<THost>;
}

/**
 * Organizes opening, rules, numbering, limits, closing and moving, and calls the engine.
 * One manager per application.
 */
export class SplitWindowManager<
  TContent = unknown,
  THost = unknown,
  TAdapterOptions = unknown,
> implements SplitRefHost {
  readonly config: SplitWindowConfig;
  /** Opening, closing and attention transitions reported by the engine. */
  readonly containerTransitions: NonNullable<
    SplitWindowEngine<TContent, THost, TAdapterOptions>['transitions']
  >;
  private readonly changesSubject = new Subject<string>();
  private readonly tabMovedSubject = new Subject<SplitTabMovedEvent>();
  private readonly tabRejectedSubject = new Subject<SplitTabRejectedEvent>();
  private readonly panelMovedSubject = new Subject<SplitPanelMovedEvent>();
  readonly panelMoved: Observable<SplitPanelMovedEvent> = this.panelMovedSubject.asObservable();
  private readonly stateSubject = new Subject<SplitContainerStateChange>();
  private readonly closingAll = new Map<string, number>();
  private readonly removing = new Set<ContainerRecord<THost>>();
  private readonly registrySubscription: Subscription;
  private readonly contents = new Map<
    SplitWindowRef,
    {
      content: TContent;
      options: SplitWindowOptions & TAdapterOptions;
      eager: boolean;
      finishing?: Promise<void>;
      destroying?: boolean;
    }
  >();
  private seq = 0;
  private dragging: SplitWindowRef | null = null;
  private dragCancelled = false;

  /** Key of a container whose state changed (tabs, labels, active tab, open, expanded...). */
  readonly changes: Observable<string> = this.changesSubject.asObservable();
  /** Any `reordered` or `containerChanged`. */
  readonly tabMoved: Observable<SplitTabMovedEvent> = this.tabMovedSubject.asObservable();
  /** A tab refused by the tab limit. */
  readonly tabRejected: Observable<SplitTabRejectedEvent> = this.tabRejectedSubject.asObservable();
  /** Container opened, closed, expanded or restored. */
  readonly containerStateChanged: Observable<SplitContainerStateChange> =
    this.stateSubject.asObservable();

  constructor(
    readonly registry: SplitContainerRegistry<THost>,
    readonly engine: SplitWindowEngine<TContent, THost, TAdapterOptions>,
    config?: SplitWindowConfigInput,
  ) {
    this.config = mergeSplitWindowConfig(config);
    this.containerTransitions = engine.transitions ?? EMPTY;
    this.registrySubscription = registry._events.subscribe((event) => this.onRegistryEvent(event));
    engine.connect?.(this);
    for (const record of registry._all()) engine.prepareContainer?.(record);
  }

  // ---------------------------------------------------------------- container state

  isContainerOpen(key: string): boolean {
    return this.registry.hasContainer(key)
      ? this.registry._panels(key).some((panel) => panel.open)
      : (this.registry._panel(key)?.open ?? false);
  }

  isContainerExpanded(key: string): boolean {
    return this.registry.hasContainer(key)
      ? this.registry._panels(key).some((panel) => panel.expanded)
      : (this.registry._panel(key)?.expanded ?? false);
  }

  /** Key of the expanded container, if any. */
  getExpandedContainer(): string | null {
    for (const record of this.registry._panels()) if (record.expanded) return record.key;
    return null;
  }

  /**
   * Expands a container, restoring the one that was expanded. Ignored when the container
   * is closed or has `expand: false`.
   */
  expandContainer(key: string): void {
    const record =
      this.registry._panel(key) ?? this.registry._panels(key).find((panel) => panel.open);
    if (!record) {
      this.registry.assertExists(key);
      return;
    }
    if (record.expanded || !record.open || record.options.expand === false) return;
    const current = this.getExpandedContainer();
    if (current) this.restoreContainer(current);
    this.setExpanded(record, true);
  }

  restoreContainer(key: string): void {
    const record =
      this.registry._panel(key) ?? this.registry._panels(key).find((panel) => panel.open);
    if (!record) {
      this.registry.assertExists(key);
      return;
    }
    if (record.expanded) this.setExpanded(record, false);
  }

  // ---------------------------------------------------------------- opening

  /** Opens a tab. Resolves the container, applies the tab limit and asks the engine to create it. */
  open(content: TContent, options?: SplitWindowOptions & TAdapterOptions): SplitWindowRef {
    const { ref } = this.newRef(content, options, false);
    try {
      ref.open();
      return ref;
    } catch (error) {
      void this._destroyRef(ref);
      throw error;
    }
  }

  /** Creates the Content instance without choosing or occupying a Panel. */
  create(content: TContent, options?: SplitWindowOptions & TAdapterOptions): SplitWindowRef {
    const { ref, options: storedOptions } = this.newRef(content, options, true);
    try {
      ref._state.handle = this.engine.createTab(content, this.tabState(ref), ref, storedOptions);
      this.engine.initializeTab?.(ref._state.handle);
      return ref;
    } catch (error) {
      void this._destroyRef(ref);
      throw error;
    }
  }

  private newRef(
    content: TContent,
    input: (SplitWindowOptions & TAdapterOptions) | undefined,
    eager: boolean,
  ) {
    validateWindowOptions(input);
    const options = { ...input } as SplitWindowOptions & TAdapterOptions;
    if (options.persist && !this.engine.detachTab)
      throw new SplitInvalidOptionError('persist', true, 'adaptador que implemente detachTab');
    const ref = new SplitWindowRef(
      this,
      {
        ...options,
        title: options.title ?? this.config.labels.defaultTitle,
        closable: options.closable ?? this.config.closable,
      },
      ++this.seq,
    );
    this.contents.set(ref, { content, options, eager });
    return { ref, options };
  }

  /** @internal */
  _openRef(ref: SplitWindowRef, overrides?: SplitReopenOptions): boolean {
    const entry = this.contents.get(ref);
    if (!entry || entry.destroying || ref._state.status === 'closing' || ref.isOpen) return false;
    const options = { ...entry.options, ...overrides };
    if (overrides?.containerKey !== undefined && overrides.panelKey === undefined)
      delete options.panelKey;
    if (overrides?.panelKey !== undefined && overrides.containerKey === undefined)
      delete options.containerKey;
    validateWindowOptions(options);
    const explicit =
      options.panelKey === undefined ? undefined : this.requirePanel(options.panelKey);
    if (
      explicit &&
      options.containerKey !== undefined &&
      options.containerKey !== explicit.containerKey
    ) {
      throw new SplitInvalidOptionError(
        'panelKey',
        options.panelKey,
        'painel do container informado',
      );
    }
    let key = explicit?.containerKey ?? this.registry.resolveKey(options.containerKey);
    const tried: string[] = [];
    const incoming = { ...options, title: ref.title };

    for (;;) {
      tried.push(key);
      const container = this.registry.assertExists(key);
      if (key === 'body-toast') {
        if (explicit)
          throw new SplitInvalidOptionError('panelKey', options.panelKey, 'ausente para toast');
        if (options.openMode === 'tab')
          throw new SplitInvalidOptionError(
            'openMode',
            options.openMode,
            'auto | painel para toast',
          );
      }
      const panelContext = this.panelContext(container, incoming);
      const candidates = explicit
        ? [explicit]
        : this.registry._panels(key).filter((panel) => panel.open && !panel.closingPanel);
      const order = explicit
        ? ['tab']
        : options.openMode && options.openMode !== 'auto'
          ? [options.openMode]
          : container.options.openPreference === 'painel'
            ? ['painel', 'tab']
            : ['tab', 'painel'];
      let rejectedByStack = false;
      let rejectedPanel: ContainerRecord<THost> = container;
      for (const attempt of order) {
        if (attempt === 'tab') {
          for (const panel of candidates) {
            if (!panel.open || panel.closingPanel) continue;
            const context = this.contentContext(panel, incoming);
            rejectedPanel = panel;
            if (order[0] === 'tab') rejectedByStack = false;
            if (panel.tabOptions.enabled === false || !this.contentAllowed(panel, context))
              continue;
            const full = isFull(panel, context);
            const victim = full ? pickReplacement(panel, context) : null;
            if (full && !victim) continue;
            const size = this.panelSizeFor(panel, options);
            if (victim) this.finalizeClose(victim, 'dismiss', 'replaced', true);
            this.placeNewTab(ref, panel, entry, options.activate, size);
            return true;
          }
        } else {
          if (!this.panelAllowed(container, panelContext)) {
            if (order[0] === 'painel' || candidates.length === 0) rejectedByStack = true;
            continue;
          }
          if (order[0] === 'painel' || candidates.length === 0) rejectedByStack = false;
          const dormant = !container.stackEnabled
            ? this.registry._panels(key).find((panel) => !panel.open && !panel.closingPanel)
            : undefined;
          const context = this.contentContext(dormant ?? container, incoming);
          if (
            !this.contentAllowed(dormant ?? container, context) ||
            isFull(dormant ?? container, context)
          )
            continue;
          const size = this.panelSizeFor(dormant ?? container, options);
          this.placeNewTab(
            ref,
            dormant ?? this.registry._createPanel(container),
            entry,
            options.activate,
            size,
          );
          return true;
        }
      }

      const context = this.contentContext(rejectedPanel, incoming);
      const fallback = this.registry.getDefaultContainer();
      const decision = rejectedByStack
        ? resolvePanelReject(container.stackOptions, panelContext, fallback)
        : resolveReject(rejectedPanel, context, fallback);
      if (decision.action === 'cancel') {
        this.tabRejectedSubject.next({ context, resolution: 'cancel' });
        const retry = entry.eager || ref._state.persist;
        if (!retry) this.contents.delete(ref);
        ref._markRejected(retry);
        return false;
      }
      if (decision.action === 'throw' || explicit) {
        this.tabRejectedSubject.next({ context, resolution: 'throw' });
        throw new SplitContainerFullError(key, tried);
      }
      this.tabRejectedSubject.next({
        context,
        resolution: 'redirect',
        redirectTo: decision.containerKey ?? undefined,
      });
      if (decision.containerKey === null || tried.includes(decision.containerKey)) {
        throw new SplitContainerFullError(key, tried);
      }
      key = this.registry.assertExists(decision.containerKey).key;
    }
  }

  private contentContext(
    record: ContainerRecord<THost>,
    incoming: SplitWindowOptions,
  ): SplitCapacityContext {
    return {
      containerKey: record.containerKey,
      ...(record.panelKey && { panelKey: record.panelKey }),
      tabs: record.stack?.tabs ?? [],
      incoming,
      source: 'open',
    };
  }

  private contentAllowed(record: ContainerRecord<THost>, context: SplitCapacityContext): boolean {
    return record.tabOptions.canOpen?.(context) ?? true;
  }

  private panelContext(
    container: ContainerRecord<THost>,
    incoming: SplitWindowOptions,
    moving?: ContainerRecord<THost>,
  ): SplitPanelCapacityContext {
    return {
      containerKey: container.key,
      panels: this.registry
        ._panels(container.key)
        .filter((panel) => panel.open || panel.closingPanel)
        .map((panel) => ({ panelKey: panel.panelKey!, contents: panel.stack?.tabs ?? [] })),
      incoming,
      ...(moving?.panelKey && { incomingPanelKey: moving.panelKey }),
      source: moving ? 'move' : 'open',
    };
  }

  private panelAllowed(
    container: ContainerRecord<THost>,
    context: SplitPanelCapacityContext,
  ): boolean {
    const policy = container.stackOptions;
    if (policy.canOpen && !policy.canOpen(context)) return false;
    const limit = policy.enabled ? policy.max : 1;
    const full =
      typeof limit === 'function'
        ? limit(context)
        : limit !== undefined && context.panels.length >= limit;
    if (full && typeof policy.onFull === 'function') policy.onFull(context);
    return !full;
  }

  private requirePanel(key: string): ContainerRecord<THost> {
    const panel = this.registry._panel(key);
    if (panel) return panel;
    throw new SplitContainerNotFoundError(key, this.registry.getContainerKeys());
  }

  private panelSizeFor(
    record: ContainerRecord<THost>,
    options: SplitWindowOptions,
  ): SplitPanelSize | undefined {
    const requested = options.panel?.size;
    if (requested === undefined) return undefined;
    const sizes = record.options.panel?.sizes ?? {};
    if (typeof requested === 'string') {
      if (!Object.hasOwn(sizes, requested))
        throw new SplitInvalidOptionError('panel.size', requested, 'preset do Container');
      return { ...sizes[requested] };
    }
    const defaultSize = record.options.panel?.defaultSize;
    return {
      ...(record.panelSize ?? (typeof defaultSize === 'string' ? sizes[defaultSize] : defaultSize)),
      ...requested,
    };
  }

  private placeNewTab(
    ref: SplitWindowRef,
    record: ContainerRecord<THost>,
    entry: { content: TContent; options: SplitWindowOptions & TAdapterOptions },
    activate: boolean | undefined,
    size?: SplitPanelSize,
  ): void {
    const previousSize = record.panelSize;
    const previousStatus = ref._state.status;
    if (size !== undefined) {
      record.panelSize = size;
      record.panelRevision++;
    }
    const stack = this.ensureStack(record);
    const wasEmpty = stack.size === 0;
    const state = ref._state;
    state.containerKey = record.containerKey;
    state.panelKey = record.panelKey ?? null;
    state.ordinal = stack.numbering.reserve(state.groupKey, state.title);
    const index = stack.insert(ref);
    try {
      this.ensureMounted(record);
      state.handle ??= this.engine.createTab(entry.content, this.tabState(ref), ref, entry.options);
      this.engine.attach(state.handle, record, index);
    } catch (error) {
      stack.remove(ref);
      stack.numbering.release(state.groupKey, state.title, state.ordinal);
      state.containerKey = null;
      state.panelKey = null;
      state.status = previousStatus;
      if (size !== undefined) {
        record.panelSize = previousSize;
        record.panelRevision++;
      }
      if (wasEmpty && !record.open) this.releasePanel(record);
      else this.emitChange(record.key);
      throw error;
    }
    ref._beginOpen();
    this.openContainer(record);
    if (ref.isOpen)
      ref._emitAttachment('attached', {
        containerKey: record.containerKey,
        panelKey: record.panelKey!,
        reason: 'open',
      });
    if (ref.isOpen && ((activate ?? this.config.activate) || wasEmpty))
      this.activateRef(ref, false);
    this.emitChange(record.key);
  }

  // ---------------------------------------------------------------- queries

  /** Whether a container (or any container) has open tabs. */
  hasOpenWindows(containerKey?: string): boolean {
    return this.getPanels(containerKey).some((panel) => (panel.stack?.size ?? 0) > 0);
  }

  /** Open tabs of a container, in strip order. */
  getTabs(containerKey: string): readonly SplitWindowRef[] {
    return this.getPanels(containerKey).flatMap((panel) => [...(panel.stack?.tabs ?? [])]);
  }

  /** Registered panel identities in opening order, optionally limited to one container. */
  getPanelKeys(containerKey?: string): string[] {
    return this.getPanels(containerKey)
      .filter((panel) => panel.open)
      .map((panel) => panel.panelKey!);
  }

  private getPanels(key?: string): ContainerRecord<THost>[] {
    if (key === undefined || this.registry.hasContainer(key)) return this.registry._panels(key);
    const panel = this.registry._panel(key);
    return panel ? [panel] : [];
  }

  private panelOf(ref: SplitWindowRef): ContainerRecord<THost> | undefined {
    return ref.panelKey ? this.registry._panel(ref.panelKey) : undefined;
  }

  /** Immutable snapshot of a container for rendering, or `null` if it does not exist. */
  getContainerView(key: string): SplitContainerView<THost> | null {
    const record = this.registry._get(key);
    if (!record) return null;
    const stack = record.stack;
    const activeId = stack?.activeId ?? null;
    return {
      key,
      container: record,
      activeId,
      showTabs: showsTabs(record),
      closingAll: (this.closingAll.get(key) ?? 0) > 0,
      canExpand: record.options.expand !== false,
      dragging: this.dragging !== null,
      tabs: (stack?.tabs ?? []).map((ref) => ({
        id: ref.id,
        title: ref.title,
        label: ref.label,
        closable: ref.closable,
        active: ref.id === activeId,
        canDrag: this.canDragContent(ref),
        ref,
      })),
    };
  }

  /** @internal */
  _isActive(ref: SplitWindowRef): boolean {
    return this.panelOf(ref)?.stack?.activeId === ref.id;
  }

  /** @internal */
  _panelRef(ref: SplitWindowRef): SplitPanelRef | null {
    return ref.panelKey === null ? null : this.registry.getPanelRef(ref.panelKey);
  }

  /** @internal */
  _tabIndex(ref: SplitWindowRef): number {
    return this.stackOf(ref)?.indexOf(ref) ?? -1;
  }

  /** @internal */
  _isTab(ref: SplitWindowRef): boolean {
    const panel = this.panelOf(ref);
    return !!panel && showsTabs(panel) && (panel.stack?.indexOf(ref) ?? -1) >= 0;
  }

  // ---------------------------------------------------------------- activation

  /** @internal */
  _activate(ref: SplitWindowRef): void {
    this.activateRef(ref);
  }

  private activateRef(ref: SplitWindowRef, notifyRefs = true): void {
    const record = this.panelOf(ref);
    const stack = record?.stack;
    if (!record || !stack || stack.activeId === ref.id) return;
    const previous = stack.active;
    if (previous) {
      this.engine.deactivate(previous._state.handle);
      previous._emit('deactivated');
    }
    stack.activeId = ref.id;
    ref._state.activatedSeq = ++this.seq;
    this.engine.activate(ref._state.handle);
    ref._emit('activated');
    this.emitChange(record.key, notifyRefs);
  }

  // ---------------------------------------------------------------- titles and flags

  /** @internal */
  _setTitle(ref: SplitWindowRef, title: string): void {
    const stack = this.stackOf(ref);
    const state = ref._state;
    if (stack) stack.numbering.release(state.groupKey, state.title, state.ordinal);
    state.title = title;
    state.ordinal = stack ? stack.numbering.reserve(state.groupKey, title) : 1;
    ref._emitTitleChanged();
    const panel = this.panelOf(ref);
    if (panel) this.emitChange(panel.key);
  }

  /** @internal */
  _changed(ref: SplitWindowRef): void {
    const panel = this.panelOf(ref);
    if (panel) this.emitChange(panel.key);
  }

  /** @internal */
  _setInputs(ref: SplitWindowRef, inputs: Readonly<Record<string, unknown>>): void {
    this.engine.setInputs?.(ref._state.handle, inputs);
  }

  // ---------------------------------------------------------------- closing

  /**
   * Close request from the strip (the tab X button). Goes through `canClose`.
   */
  requestTabClose(ref: SplitWindowRef): Promise<boolean> {
    return this._requestClose(ref, 'dismiss', 'tab-button', 'tab-button', false);
  }

  /** @internal */
  _requestClose(
    ref: SplitWindowRef,
    kind: 'close' | 'dismiss',
    value: any,
    trigger: SplitCloseTrigger,
    force: boolean,
  ): Promise<boolean> {
    if (!ref.isOpen) return Promise.resolve(false);
    if (force) {
      this.finalizeClose(ref, kind, value);
      return Promise.resolve(true);
    }
    const state = ref._state;
    if (state.closing) return state.closing;
    const guard = state.canClose;
    if (!guard) {
      this.finalizeClose(ref, kind, value);
      return Promise.resolve(true);
    }
    const verdict = evaluateGuard(guard, { ref, trigger, reason: value });
    const settle = (ok: boolean): boolean => {
      state.closing = null;
      if (!ref.isOpen) return true; // closed with `force` meanwhile
      if (ok) {
        this.finalizeClose(ref, kind, value);
        return true;
      }
      ref._emitClosePrevented(trigger, value);
      return false;
    };
    if (typeof verdict === 'boolean') return Promise.resolve(settle(verdict));
    state.closing = verdict.then(settle);
    return state.closing;
  }

  /**
   * Closes the tabs of one container (or of all containers) in sequence. Tabs with
   * `closable: false` are skipped; tabs with `canClose` are activated and awaited.
   */
  async dismissAll(options: SplitDismissAllOptions = {}): Promise<SplitCloseAllResult> {
    if (options.containerKey !== undefined && options.panelKey === undefined)
      this.registry.assertExists(options.containerKey);
    const records =
      options.panelKey !== undefined
        ? [this.requirePanel(options.panelKey)]
        : this.getPanels(options.containerKey);
    const snapshot = records.flatMap((record) => [...(record.stack?.tabs ?? [])]);
    const keys = records.map((record) => record.key);
    for (const key of keys) {
      this.closingAll.set(key, (this.closingAll.get(key) ?? 0) + 1);
      this.emitChange(key);
    }
    const result: SplitCloseAllResult = { closed: [], kept: [] };
    try {
      for (const ref of snapshot) {
        if (!ref.isOpen) continue;
        if (!ref.closable) {
          result.kept.push(ref);
          continue;
        }
        if (options.force || !ref.hasCanClose) {
          this.finalizeClose(ref, 'dismiss', options.reason);
          result.closed.push(ref);
          continue;
        }
        this.activateRef(ref);
        const closed = await this._requestClose(ref, 'dismiss', options.reason, 'close-all', false);
        (closed ? result.closed : result.kept).push(ref);
      }
    } finally {
      for (const key of keys) {
        const count = (this.closingAll.get(key) ?? 1) - 1;
        if (count > 0) this.closingAll.set(key, count);
        else this.closingAll.delete(key);
        this.emitChange(key);
      }
    }
    return result;
  }

  /** @internal Handles a backdrop dismissal using the normal tab guards. */
  async dismissFromBackdrop(key: string): Promise<boolean> {
    const record = this.registry._get(key);
    if (!record?.open || this.isClosingAll(key)) return false;
    await this.dismissAll({ panelKey: record.panelKey, reason: 'backdrop' });
    if (this.registry._get(key) !== record) return true;
    if (record.open && !record.stack?.size) this.closeContainer(record);
    return !record.open;
  }

  /** Whether a "close all" is running on a container. */
  isClosingAll(containerKey: string): boolean {
    return (this.closingAll.get(containerKey) ?? 0) > 0;
  }

  /** @internal Checks all guards before closing any Content for a Panel gesture. */
  async dismissPanelByGesture(panelKey: string, onAccepted: () => void): Promise<boolean> {
    const panel = this.registry._panel(panelKey);
    if (!panel?.open || this.isClosingAll(panel.key)) return false;
    const snapshot = [...(panel.stack?.tabs ?? [])];
    if (!snapshot.length || snapshot.some((ref) => !ref.closable || ref._state.closing))
      return false;
    this.closingAll.set(panel.key, 1);
    this.emitChange(panel.key);
    try {
      for (const ref of snapshot) {
        const guard = ref._state.canClose;
        if (
          guard &&
          !(await evaluateGuard(guard, { ref, trigger: 'gesture', reason: 'gesture' }))
        ) {
          ref._emitClosePrevented('gesture', 'gesture');
          return false;
        }
      }
      const tabs = panel.stack?.tabs;
      if (
        !panel.open ||
        tabs?.length !== snapshot.length ||
        !snapshot.every((ref, index) => ref.isOpen && ref.closable && tabs[index] === ref)
      )
        return false;
      onAccepted();
      this.closeContainer(panel);
      for (const ref of snapshot) this.finalizeClose(ref, 'dismiss', 'gesture', true);
      return true;
    } finally {
      this.closingAll.delete(panel.key);
      this.emitChange(panel.key);
    }
  }

  /** @internal Commits the selected stop on the axis handled by the gesture. */
  snapPanel(panelKey: string, axis: 'width' | 'height', size: number): boolean {
    const panel = this.registry._panel(panelKey);
    if (!panel?.open || !Number.isFinite(size) || size <= 0) return false;
    const current = this.registry.modeResolver.resolve(panel);
    panel.panelSize = { width: current.width, height: current.height, [axis]: size };
    panel.panelRevision++;
    this.emitChange(panel.key);
    return true;
  }

  /** @internal */
  async _destroyRef(ref: SplitWindowRef): Promise<void> {
    const entry = this.contents.get(ref);
    if (!entry) return;
    entry.destroying = true;
    if (ref.isOpen) this.finalizeClose(ref, 'destroy', undefined);
    if (entry.finishing) await entry.finishing;
    if (this.contents.get(ref) !== entry) return;
    this.contents.delete(ref);
    if (ref._state.handle !== undefined) {
      const handle = ref._state.handle;
      ref._state.handle = undefined;
      const operation = this.engine.destroy(handle);
      if (isPromiseLike(operation)) await operation;
    }
    ref._destroy();
  }

  private finalizeClose(
    ref: SplitWindowRef,
    kind: 'close' | 'dismiss' | 'destroy',
    value: any,
    replacing = false,
  ): void {
    if (!ref.isOpen) return;
    const state = ref._state;
    const record = this.panelOf(ref);
    const stack = record?.stack;
    const entry = this.contents.get(ref)!;
    const retain = state.persist && kind !== 'destroy';
    const attachment = record?.panelKey
      ? { containerKey: record.containerKey, panelKey: record.panelKey, reason: kind }
      : undefined;
    let neighbor: SplitWindowRef | null = null;
    if (record && stack) {
      const { index, wasActive } = stack.remove(ref);
      stack.numbering.release(state.groupKey, state.title, state.ordinal);
      if (wasActive) neighbor = stack.neighborOf(index);
    }
    const handle = state.handle;
    let finishLifetime!: () => void;
    entry.finishing = new Promise<void>((resolve) => {
      finishLifetime = resolve;
    });
    ref._settle(kind, value);
    if (neighbor) this.activateRef(neighbor, false);
    if (
      record &&
      stack &&
      stack.size === 0 &&
      record.closeWhenEmpty &&
      !replacing &&
      !this.removing.has(record)
    ) {
      this.closeContainer(record);
    }
    if (!retain) state.handle = undefined;
    const finish = () => {
      entry.finishing = undefined;
      if (!retain) this.contents.delete(ref);
      if (attachment) ref._emitAttachment('detached', attachment);
      ref._finish(retain);
      finishLifetime();
    };
    try {
      const operation = retain ? this.engine.detachTab!(handle) : this.engine.destroy(handle);
      if (isPromiseLike(operation)) void Promise.resolve(operation).then(finish, finish);
      else finish();
    } catch (error) {
      finish();
      throw error;
    } finally {
      if (record && stack) this.emitChange(record.key, !replacing);
    }
  }

  // ---------------------------------------------------------------- moving

  /**
   * Whether the tab can be dropped on a container. Applies `canMove`, `maxTabs` (with
   * `source: 'move'`) and, for drags, the expanded-container restriction. No side effects.
   */
  canDrop(
    ref: SplitWindowRef,
    targetKey: string,
    index?: number,
    source: SplitMoveSource = 'drag',
    destination?: ContainerRecord<THost>,
  ): boolean {
    if (!ref.isOpen || ref.containerKey === null) return false;
    const target = destination ?? this.registry._get(targetKey);
    if (!target || target.closingPanel) return false;
    if (source === 'drag' && this.dragCancelled) return false;
    if (source === 'drag') {
      const expanded = this.getExpandedContainer();
      if (expanded !== null && (this.panelOf(ref)?.key !== expanded || target.key !== expanded)) {
        return false;
      }
    }
    if (!this.canMoveContent(ref, target, targetKey, index)) return false;
    if (target === this.panelOf(ref)) return true;
    const ctx = this.moveContext(target, ref);
    return (
      this.contentAllowed(target, ctx) &&
      (target.panelKey !== undefined ||
        this.panelAllowed(target, this.panelContext(target, ctx.incoming))) &&
      (!isFull(target, ctx) || pickReplacement(target, ctx) !== null)
    );
  }

  /** @internal */
  _moveTo(ref: SplitWindowRef, containerKey: string, index: number | undefined): boolean {
    const target = this.registry._panel(containerKey);
    if (
      target &&
      (!this.registry.hasContainer(containerKey) || target.containerKey === containerKey)
    ) {
      return this.moveTab(ref, containerKey, index, 'api');
    }
    const container = this.registry.assertExists(containerKey);
    const panels = this.registry._panels(containerKey);
    const panel = panels.find((candidate) => this.canDrop(ref, candidate.panelKey!, index, 'api'));
    if (panel) return this.moveTab(ref, panel.panelKey!, index, 'api');
    return panels.length === 0 && this.moveTab(ref, container.key, index, 'api', container);
  }

  /** @internal */
  _moveToTab(ref: SplitWindowRef, panelKey: string, index: number | undefined): boolean {
    const target = this.registry._panel(panelKey);
    if (!target?.open) return false;
    const samePanel = target === this.panelOf(ref);
    if (samePanel ? index === undefined : target.tabOptions.enabled === false) return false;
    return this.moveTab(ref, target.panelKey!, index, 'api', target);
  }

  /** @internal */
  _moveToPanel(ref: SplitWindowRef, containerKey: string | undefined): boolean {
    const target = this.registry.assertExists(containerKey ?? ref.containerKey!);
    const dormant = !target.stackEnabled
      ? this.registry._panels(target.key).find((panel) => !panel.open && !panel.closingPanel)
      : undefined;
    if (
      dormant &&
      !this.panelAllowed(target, this.panelContext(target, this.moveContext(dormant, ref).incoming))
    )
      return false;
    return this.moveTab(ref, target.key, undefined, 'api', dormant ?? target);
  }

  /**
   * Moves a tab without destroying it: reorders inside the container or moves to another one.
   * Returns `true` when the tab changed place.
   */
  moveTab(
    ref: SplitWindowRef,
    targetKey: string,
    index?: number,
    source: SplitMoveSource = 'api',
    destination?: ContainerRecord<THost>,
  ): boolean {
    if (!ref.isOpen || ref.containerKey === null) return false;
    let target = destination ?? this.registry._get(targetKey);
    const from = this.panelOf(ref);
    if (!target || target.closingPanel || !from?.stack) return false;
    if (source === 'drag') {
      if (this.dragCancelled) return false;
      const expanded = this.getExpandedContainer();
      if (expanded !== null && (from.key !== expanded || target.key !== expanded)) return false;
    }
    if (!this.canMoveContent(ref, target, targetKey, index)) return false;

    const fromStack = from.stack;
    const fromIndex = fromStack.indexOf(ref);

    if (target === from) {
      const { from: f, to } = fromStack.move(ref, index ?? fromStack.size - 1);
      if (f === to) return false;
      ref._emitReordered(f, to);
      this.tabMovedSubject.next({
        ref,
        type: 'reordered',
        fromKey: from.key,
        toKey: from.key,
        fromIndex: f,
        toIndex: to,
        label: ref.label,
      });
      this.emitChange(from.key);
      return true;
    }

    const ctx = this.moveContext(target, ref);
    if (
      !this.contentAllowed(target, ctx) ||
      (!target.panelKey && !this.panelAllowed(target, this.panelContext(target, ctx.incoming)))
    )
      return false;
    if (isFull(target, ctx)) {
      const victim = pickReplacement(target, ctx);
      if (!victim) {
        this.tabRejectedSubject.next({ context: ctx, resolution: 'move-refused' });
        return false;
      }
      this.finalizeClose(victim, 'dismiss', 'replaced', true);
    }

    const state = ref._state;
    const previousLabel = ref.label;
    const { index: removedAt, wasActive } = fromStack.remove(ref);
    fromStack.numbering.release(state.groupKey, state.title, state.ordinal);

    if (!target.panelKey) target = this.registry._createPanel(target);
    const targetStack = this.ensureStack(target);
    this.ensureMounted(target);
    const toIndex = targetStack.insert(ref, index);
    state.ordinal = targetStack.numbering.reserve(state.groupKey, state.title);
    state.containerKey = target.containerKey;
    state.panelKey = target.panelKey ?? null;
    this.engine.move(state.handle, target, toIndex);
    this.openContainer(target);
    ref._emitAttachment('detached', {
      containerKey: from.containerKey,
      panelKey: from.panelKey!,
      reason: 'move',
    });
    ref._emitAttachment('attached', {
      containerKey: target.containerKey,
      panelKey: target.panelKey!,
      reason: 'move',
    });

    if (wasActive) {
      const neighbor = fromStack.neighborOf(removedAt);
      if (neighbor) this.activateRef(neighbor, false);
    }
    this.activateRef(ref, false);
    if (fromStack.size === 0 && from.closeWhenEmpty) {
      // Render the empty source first: a hiding animation must not show the tab that left.
      this.emitChange(from.key, false);
      this.closeContainer(from);
    }

    if (ref.label !== previousLabel) ref._emitTitleChanged();
    ref._emitContainerChanged(from.containerKey, target.containerKey, toIndex);
    this.tabMovedSubject.next({
      ref,
      type: 'containerChanged',
      fromKey: from.containerKey,
      toKey: target.containerKey,
      ...((from.key !== from.containerKey || target.key !== target.containerKey) && {
        fromPanelKey: from.panelKey,
        toPanelKey: target.panelKey,
      }),
      fromIndex,
      toIndex,
      label: ref.label,
    });
    this.emitChange(from.key);
    this.emitChange(target.key);
    return true;
  }

  /** Containers (other than the tab's own) that can receive the dragged tab right now. */
  getDropTargets(ref: SplitWindowRef): SplitDropTarget<THost>[] {
    return this.registry
      ._all()
      .flatMap((container) => {
        const panels = this.registry._panels(container.key);
        return panels.length ? panels : [container];
      })
      .filter(
        (record) =>
          record !== this.panelOf(ref) &&
          this.canDrop(ref, record.panelKey ?? record.key, undefined, 'drag', record),
      )
      .map((record) => ({ key: record.key, container: record }));
  }

  private canMoveContent(
    ref: SplitWindowRef,
    target: ContainerRecord<THost>,
    key: string,
    index?: number,
  ): boolean {
    const from = this.panelOf(ref);
    if (!from || from.options.canMoveContent === false || target.options.canMoveContent === false)
      return false;
    return this.allowsMove(ref, this.moveGuardTarget(target, key, index), from === target);
  }

  private allowsMove(
    ref: SplitWindowRef,
    target: { containerKey: string; panelKey?: string; index?: number },
    samePanel: boolean,
  ): boolean {
    const policy = ref._state.canMove;
    if (typeof policy === 'function') return policy(target);
    if (policy === 'same-panel') return samePanel;
    if (policy === 'same-container') return ref.containerKey === target.containerKey;
    return policy !== false;
  }

  /** Whether an interactive drag can start for this Content. */
  canDragContent(ref: SplitWindowRef): boolean {
    const panel = this.panelOf(ref);
    if (!panel || panel.options.canMoveContent === false || ref._state.canMove === false)
      return false;
    return ref._state.canMove !== 'same-panel' || (panel.stack?.size ?? 0) > 1;
  }

  /** The presentation choices configured for the Panel's registration. */
  getPanelModes(panelKey: string): { key: string | null; name: string; selected: boolean }[] {
    const panel = this.registry._panel(panelKey);
    const registration = panel?.registration;
    if (!panel?.open || !registration) return [];
    const options = this.registry
      ._modeChoices(registration)
      .filter((choice) => choice.mode !== registration.options.mode);
    if (!options.length) return [];
    return [
      { key: null, name: 'Padrão do Container', selected: panel.panelModeKey === null },
      ...options.map(({ key, name }) => ({ key, name, selected: panel.panelModeKey === key })),
    ];
  }

  /** Changes the presentation of an open Panel in its existing Container. */
  setPanelMode(panelKey: string, modeKey: string | null): boolean {
    const panel = this.requirePanel(panelKey);
    if (
      !panel.open ||
      panel.closingPanel ||
      this.isClosingAll(panel.key) ||
      modeKey === panel.panelModeKey
    )
      return false;
    const choice =
      modeKey === null
        ? undefined
        : this.registry._modeChoices(panel.registration!).find(({ key }) => key === modeKey);
    if (modeKey !== null && !choice) return false;
    panel.panelMode = choice?.mode;
    panel.panelModeKey = modeKey;
    panel.panelRevision++;
    this.emitChange(panel.key);
    return true;
  }

  private moveGuardTarget(target: ContainerRecord<THost>, key: string, index?: number) {
    return {
      containerKey: target.containerKey,
      ...(target.panelKey &&
        (key === target.panelKey || target.stackEnabled) && { panelKey: target.panelKey }),
      ...(index !== undefined && { index }),
    };
  }

  /** Lists registered containers and whether they can receive this panel. */
  getPanelDestinations(panelKey: string): { key: string; name: string; allowed: boolean }[] {
    const panel = this.registry._panel(panelKey);
    if (!panel?.open) return [];
    return this.registry
      ._all()
      .filter((container) => container !== panel.registration)
      .map((container) => ({
        key: container.key,
        name: container.name,
        allowed: this.canMovePanel(panel, container),
      }));
  }

  /** Moves a panel and its contents to a different registered container. */
  movePanel(panelKey: string, containerKey: string): boolean {
    const panel = this.requirePanel(panelKey);
    const target = this.registry.assertExists(containerKey);
    if (!this.canMovePanel(panel, target)) return false;
    if (!target.stackEnabled) {
      for (const dormant of this.registry._panels(target.key)) {
        if (!dormant.open && !dormant.closingPanel) this.releasePanel(dormant);
      }
    }
    const previous = panel.registration!;
    const from = panel.containerKey;
    if (panel.expanded) this.setExpanded(panel, false);
    panel.transferTo(target);
    panel.panelMode = undefined;
    panel.panelModeKey = null;
    panel.panelRevision++;
    const tabs = panel.stack?.tabs ?? [];
    tabs.forEach((ref) => {
      ref._state.containerKey = target.key;
    });
    this.engine.movePanel?.(panel);
    if (!this.registry._panels(from).some((item) => item.mounted))
      this.engine.prepareContainer?.(previous);
    tabs.forEach((ref, index) => ref._emitContainerChanged(from, target.key, index));
    this.panelMovedSubject.next({
      panelKey: panel.panelKey!,
      fromContainerKey: from,
      toContainerKey: target.key,
    });
    this.registry._syncContainerRef(previous);
    this.emitAll();
    return true;
  }

  private canMovePanel(panel: ContainerRecord<THost>, target: ContainerRecord<THost>): boolean {
    if (
      !this.engine.movePanel ||
      !panel.open ||
      panel.closingPanel ||
      panel.registration === target ||
      panel.options.canMovePanel === false ||
      target.options.canMovePanel === false ||
      this.isClosingAll(panel.key)
    )
      return false;
    const context = this.panelContext(target, { containerKey: target.key }, panel);
    return (
      this.panelAllowed(target, context) &&
      (panel.stack?.tabs.every((ref) =>
        this.allowsMove(ref, { containerKey: target.key, panelKey: panel.panelKey }, false),
      ) ??
        true)
    );
  }

  /** The engine reports the start of a drag. */
  beginDrag(ref: SplitWindowRef): void {
    this.dragging = ref;
    this.dragCancelled = false;
    ref._emit('dragStarted');
    this.emitAll();
  }

  /** The engine reports the end of a drag (valid or cancelled). */
  endDrag(ref: SplitWindowRef, moved: boolean): void {
    if (this.dragging !== ref) return;
    this.dragging = null;
    this.dragCancelled = false;
    if (ref.isOpen) ref._emitDragEnded(moved);
    this.emitAll();
  }

  /** The tab being dragged, if any. */
  get draggingTab(): SplitWindowRef | null {
    return this.dragging;
  }

  // ---------------------------------------------------------------- lifecycle

  /** Completes the observables and stops listening to the registry. */
  destroy(): void {
    this.registrySubscription.unsubscribe();
    for (const ref of this.contents.keys()) void this._destroyRef(ref);
    this.engine.disconnect?.();
    this.changesSubject.complete();
    this.tabMovedSubject.complete();
    this.panelMovedSubject.complete();
    this.tabRejectedSubject.complete();
    this.stateSubject.complete();
  }

  // ---------------------------------------------------------------- helpers

  private onRegistryEvent(event: RegistryEvent<THost>): void {
    const { record } = event;
    switch (event.type) {
      case 'registered':
        this.engine.prepareContainer?.(record);
        break;
      case 'removing': {
        for (const panel of this.registry._panels(record.key)) {
          this.removing.add(panel);
          try {
            for (const ref of [...(panel.stack?.tabs ?? [])]) {
              this.finalizeClose(ref, 'dismiss', 'container-removed');
            }
          } finally {
            this.removing.delete(panel);
          }
          const changed = panel.open || panel.expanded;
          panel.open = false;
          panel.expanded = false;
          this.releasePanel(panel);
          if (changed) this.emitState(panel);
        }
        this.engine.releaseContainer?.(record);
        break;
      }
      case 'updated': {
        const panels = this.registry._panels(record.key);
        if (!panels.some((panel) => panel.mounted)) this.engine.prepareContainer?.(record);
        for (const panel of panels) {
          if (panel.panelModeKey !== null) {
            const choice = this.registry
              ._modeChoices(record)
              .find(({ key }) => key === panel.panelModeKey);
            panel.panelMode = choice?.mode;
            panel.panelModeKey = choice?.key ?? null;
            panel.panelRevision++;
          }
          this.emitChange(panel.key);
        }
        if (!panels.some((panel) => panel.key === record.key)) this.emitChange(record.key);
        break;
      }
    }
  }

  private setExpanded(record: ContainerRecord<THost>, expanded: boolean): void {
    record.expanded = expanded;
    if (record.mounted) this.engine.setExpanded(record, expanded);
    if (this.dragging) {
      this.dragCancelled = true;
      this.engine.cancelDrag();
    }
    this.emitChange(record.key);
    this.emitState(record);
  }

  private setOpen(record: ContainerRecord<THost>, open: boolean): void {
    if (record.open === open) return;
    if (!open && record.expanded) this.setExpanded(record, false);
    record.open = open;
    this.emitState(record);
  }

  private emitState(record: ContainerRecord<THost>): void {
    this.stateSubject.next({
      key: record.key,
      open: record.open,
      expanded: record.expanded,
      ...(record.panelKey && { panelKey: record.panelKey, containerKey: record.containerKey }),
    });
  }

  private moveContext(target: ContainerRecord<THost>, ref: SplitWindowRef): SplitCapacityContext {
    return {
      containerKey: target.containerKey,
      ...(target.panelKey && { panelKey: target.panelKey }),
      tabs: target.stack?.tabs ?? [],
      incoming: {
        title: ref.title,
        ...(ref.groupKey !== null ? { groupKey: ref.groupKey } : {}),
        closable: ref.closable,
      },
      incomingRef: ref,
      source: 'move',
    };
  }

  private ensureStack(record: ContainerRecord<THost>): SplitContainerStack {
    return (record.stack ??= new SplitContainerStack());
  }

  private ensureMounted(record: ContainerRecord<THost>): void {
    if (record.mounted) return;
    this.engine.mountContainer(record);
    record.mounted = true;
  }

  private openContainer(record: ContainerRecord<THost>): void {
    if (record.open) return;
    this.setOpen(record, true);
    this.engine.setContainerOpen(record, true);
  }

  private closeContainer(record: ContainerRecord<THost>): void {
    if (!record.open) return;
    record.closingPanel = record.retireWhenClosed;
    this.setOpen(record, false); // restores it first when expanded
    if (record.open) return;
    const transition = this.engine.setContainerOpen(record, false);
    if (record.closingPanel) {
      const retire = () => {
        if (
          record.closingPanel &&
          !record.open &&
          this.registry._panel(record.panelKey!) === record
        ) {
          this.releasePanel(record);
          this.emitAll();
        }
      };
      void Promise.resolve(transition).then(retire, retire);
    }
  }

  private releasePanel(record: ContainerRecord<THost>): void {
    if (record.mounted) this.engine.unmountContainer(record);
    record.mounted = false;
    record.stack = null;
    this.registry._releasePanel(record);
  }

  private stackOf(ref: SplitWindowRef): SplitContainerStack | null {
    return this.panelOf(ref)?.stack ?? null;
  }

  private tabState(ref: SplitWindowRef): TabState {
    return {
      id: ref.id,
      title: ref.title,
      label: ref.label,
      groupKey: ref.groupKey,
      ordinal: ref.ordinal,
      closable: ref.closable,
      containerKey: ref.containerKey,
      panelKey: ref.panelKey ?? undefined,
    };
  }

  private emitChange(key: string, notifyRefs = true): void {
    if (notifyRefs) {
      const panel = this.registry._panel(key);
      if (panel) {
        this.registry._syncPanelRef(panel);
        for (const ref of [...(panel.stack?.tabs ?? [])]) ref._syncHierarchy();
      }
    }
    this.changesSubject.next(key);
  }

  private emitAll(): void {
    for (const record of this.registry._panels()) if (record.mounted) this.emitChange(record.key);
  }
}

/**
 * Runs a `canClose`. Returns a boolean synchronously when the guard did, or a promise.
 * Errors, rejections and Observables that complete without a value keep the tab open.
 */
export function evaluateGuard(
  guard: SplitCloseGuard,
  ctx: Parameters<SplitCloseGuard>[0],
): boolean | Promise<boolean> {
  const logAndKeep = (error: unknown): boolean => {
    console.error('[split-window] canClose falhou; a aba continua aberta.', error);
    return false;
  };
  let verdict: ReturnType<SplitCloseGuard>;
  try {
    verdict = guard(ctx);
  } catch (error) {
    return logAndKeep(error);
  }
  if (typeof verdict === 'boolean') return verdict;
  if (isObservable(verdict)) {
    return firstValueFrom(verdict, { defaultValue: false }).then((v) => v === true, logAndKeep);
  }
  if (verdict && typeof (verdict as PromiseLike<boolean>).then === 'function') {
    return Promise.resolve(verdict).then((v) => v === true, logAndKeep);
  }
  return false;
}

// The core targets ES2022 without DOM or Node types; `console` exists in every runtime.
declare const console: { error(...args: unknown[]): void };
